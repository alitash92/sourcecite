import express from 'express';
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { mockDeps, realDeps, realModeEnabled } from './rag/deps.js';
import { ask } from './rag/pipeline.js';

const PORT = Number(process.env.PORT ?? 4830);
const WEB_DIST = new URL('../../web/dist', import.meta.url).pathname;
const REAL_MODE = realModeEnabled();

const askSchema = z.object({
  corpusId: z.string().min(1),
  question: z.string().min(1).max(2000),
  k: z.number().int().min(1).max(20).optional(),
  n: z.number().int().min(1).max(10).optional(),
});

async function main() {
  const deps = REAL_MODE ? await realDeps() : await mockDeps();

  const app = express();
  app.use(express.json());

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: REAL_MODE ? 'real' : 'mock', version: '0.1.0' });
  });

  // List corpora
  app.get('/api/corpora', (_req, res) => {
    res.json(Array.from(deps.corpora.values()));
  });

  // Documents in a corpus
  app.get('/api/corpora/:id/documents', (req, res) => {
    const corpusId = req.params.id;
    const docs = Array.from(deps.documents.values())
      .filter((d) => d.corpusId === corpusId)
      .map(({ id, corpusId, title, docType, source }) => ({ id, corpusId, title, docType, source }));
    if (!deps.corpora.has(corpusId)) return res.status(404).json({ error: 'Corpus not found' });
    res.json(docs);
  });

  // Full document with chunk map (for source panel)
  app.get('/api/documents/:id', (req, res) => {
    const doc = deps.documents.get(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    // Include chunks for this document
    const docChunks = Array.from(deps.chunks.values())
      .filter((c) => c.documentId === req.params.id)
      .sort((a, b) => a.ordinal - b.ordinal);

    res.json({ ...doc, chunks: docChunks });
  });

  // Ask (the core RAG endpoint)
  app.post('/api/ask', async (req, res) => {
    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten() });
    }

    if (!deps.corpora.has(parsed.data.corpusId)) {
      return res.status(404).json({ error: `Corpus '${parsed.data.corpusId}' not found` });
    }

    try {
      const answer = await ask(parsed.data, deps);
      res.json(answer);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Pipeline error';
      const message = raw.replace(/sk-[A-Za-z0-9*_-]+/g, 'sk-***');
      res.status(502).json({ error: message, mode: REAL_MODE ? 'real' : 'mock' });
    }
  });

  // Ingest (real mode only)
  app.post('/api/ingest', (req, res) => {
    if (!REAL_MODE) {
      return res.status(501).json({
        error: 'Real-mode ingest requires OPENAI_API_KEY and MOCK_MODE=false. This instance is running key-free mock mode — corpus is loaded from committed fixtures only.',
        mode: 'mock',
      });
    }
    res.status(501).json({ error: 'Ingest not yet implemented in this build.', mode: 'real' });
  });

  // Serve SPA
  if (existsSync(WEB_DIST)) {
    app.use(express.static(WEB_DIST));
    app.get('*', (_req, res) => res.sendFile(`${WEB_DIST}/index.html`));
  } else {
    app.get('/', (_req, res) =>
      res.type('text/plain').send('SourceCite API is up. Run `npm run build` to serve the web app, or use /api/*.'),
    );
  }

  app.listen(PORT, () => {
    console.log(`SourceCite · ${REAL_MODE ? 'REAL mode (live frontier LLM)' : 'mock mode (key-free)'} · http://localhost:${PORT}`);
    console.log(`  demo: http://localhost:${PORT}/demo`);
    console.log(`  api:  http://localhost:${PORT}/api/health`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

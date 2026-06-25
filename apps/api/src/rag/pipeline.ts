import type { Answer, Chunk, Corpus, Document, Query, RetrievedChunk } from './types.js';
import type { Embedder } from './embedder.js';
import type { VectorStore } from './vector-store.js';
import type { Answerer } from './answerer.js';
import { normalizeVector } from './embedder.js';
import { rerank } from './rerank.js';
import { checkFaithfulness } from './faithfulness.js';
import { computeConfidence } from './confidence.js';
import { chunkDocument } from './chunker.js';

const DEFAULT_RELEVANCE_FLOOR = 0.25; // below this score, abstain immediately

export interface PipelineDeps {
  embedder: Embedder;
  vectorStore: VectorStore;
  answerer: Answerer;
  chunks: Map<string, Chunk>;
  documents: Map<string, Document>;
  corpora: Map<string, Corpus>;
}

export interface PipelineState {
  corpora: Map<string, Corpus>;
  documents: Map<string, Document>;
  chunks: Map<string, Chunk>;
}

/** Build the index: chunk all documents, embed, store. */
export async function buildIndex(
  documents: Document[],
  deps: Pick<PipelineDeps, 'embedder' | 'vectorStore'>,
): Promise<Map<string, Chunk>> {
  const allChunks = new Map<string, Chunk>();

  for (const doc of documents) {
    const chunks = chunkDocument(doc);
    for (const chunk of chunks) {
      allChunks.set(chunk.id, chunk);
    }

    // Embed all chunks for this document
    const texts = chunks.map((c) => c.text);
    if (texts.length === 0) continue;

    const vectors = await deps.embedder.embed(texts);
    const records = chunks.map((chunk, i) => ({
      chunkId: chunk.id,
      vector: normalizeVector(vectors[i]),
      metadata: { documentId: chunk.documentId },
    }));
    await deps.vectorStore.upsert(records);
  }

  return allChunks;
}

/** Ask phase: embed query → retrieve → re-rank → generate → faithfulness gate */
export async function ask(query: Query, deps: PipelineDeps): Promise<Answer> {
  const k = query.k ?? 8;
  const n = query.n ?? 5;
  const relevanceFloor = query.relevanceFloor ?? DEFAULT_RELEVANCE_FLOOR;

  // 1. Embed the query
  const [queryVector] = await deps.embedder.embed([query.question]);
  const normalizedQuery = normalizeVector(queryVector);

  // 2. Retrieve top-k by cosine similarity
  const topK = await deps.vectorStore.query(normalizedQuery, k);

  // 3. Hydrate with chunk + document metadata
  const retrieved: RetrievedChunk[] = [];
  for (const { chunkId, score } of topK) {
    const chunk = deps.chunks.get(chunkId);
    if (!chunk) continue;
    const doc = deps.documents.get(chunk.documentId);
    if (!doc) continue;
    retrieved.push({ chunk, documentTitle: doc.title, score });
  }

  // 4. Relevance floor check — abstain if nothing is relevant enough
  if (retrieved.length === 0 || retrieved[0].score < relevanceFloor) {
    return {
      type: 'abstain',
      reason: 'The documents in this corpus do not appear to cover this question.',
      confidence: computeConfidence(retrieved, false),
      retrieved,
      model: deps.answerer.model,
    };
  }

  // 5. Lexical re-rank → top-n
  const reranked = rerank(query.question, retrieved, n);

  // 6. Generate grounded answer
  const raw = await deps.answerer.answer({
    question: query.question,
    retrieved: reranked,
    corpusId: query.corpusId,
  });

  if (raw.type === 'abstain') {
    return { ...raw, retrieved: reranked };
  }

  // 7. Faithfulness gate
  const { faithful, reason } = checkFaithfulness(raw.answer, raw.citations, reranked);
  if (!faithful) {
    return {
      type: 'abstain',
      reason: `Faithfulness check failed: ${reason}. The answer could not be verified against the retrieved passages.`,
      confidence: computeConfidence(reranked, false),
      retrieved: reranked,
      model: raw.model,
    };
  }

  // 8. Compute final confidence
  const confidence = computeConfidence(reranked, true);

  return { ...raw, confidence, retrieved: reranked };
}

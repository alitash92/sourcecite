import type { PipelineDeps } from './pipeline.js';
import { FileVectorIndex } from './vector-store.js';
import { MockEmbedder } from './mock/mock-embedder.js';
import { MockAnswerer } from './mock/mock-answerer.js';
import { loadCorpusFixtures } from './ingest.js';
import { buildIndex } from './pipeline.js';
import { readFileSync, existsSync } from 'node:fs';
import type { Answer } from './types.js';

const VECTOR_INDEX_PATH = new URL('../../../../fixtures/vector-index.json', import.meta.url).pathname;
const EMBEDDINGS_FIXTURES_PATH = new URL('../../../../fixtures/embeddings/embeddings.json', import.meta.url).pathname;
const ANSWERS_FIXTURES_PATH = new URL('../../../../fixtures/answers/answers.json', import.meta.url).pathname;

export function realModeEnabled(): boolean {
  return process.env.MOCK_MODE === 'false' && !!process.env.OPENAI_API_KEY;
}

function loadEmbeddingFixtures(): Map<string, number[]> {
  if (!existsSync(EMBEDDINGS_FIXTURES_PATH)) return new Map();
  try {
    const raw = JSON.parse(readFileSync(EMBEDDINGS_FIXTURES_PATH, 'utf8')) as Record<string, number[]>;
    return new Map(Object.entries(raw));
  } catch {
    return new Map();
  }
}

function loadAnswerFixtures(): Map<string, Answer> {
  if (!existsSync(ANSWERS_FIXTURES_PATH)) return new Map();
  try {
    const raw = JSON.parse(readFileSync(ANSWERS_FIXTURES_PATH, 'utf8')) as Record<string, Answer>;
    return new Map(Object.entries(raw));
  } catch {
    return new Map();
  }
}

let _mockDeps: PipelineDeps | null = null;

export async function mockDeps(): Promise<PipelineDeps> {
  if (_mockDeps) return _mockDeps;

  const { corpora: corpusList, documents: docList } = loadCorpusFixtures();
  const corpora = new Map(corpusList.map((c) => [c.id, c]));
  const documents = new Map(docList.map((d) => [d.id, d]));

  const embeddingFixtures = loadEmbeddingFixtures();
  const answerFixtures = loadAnswerFixtures();

  const embedder = new MockEmbedder(embeddingFixtures);
  const vectorStore = new FileVectorIndex(VECTOR_INDEX_PATH);
  const answerer = new MockAnswerer(answerFixtures);

  // Build index if empty
  let chunks: Map<string, import('./types.js').Chunk>;
  if (vectorStore.size() === 0) {
    chunks = await buildIndex(docList, { embedder, vectorStore });
  } else {
    // Re-chunk documents to rebuild the chunk map (deterministic)
    const { chunkDocument } = await import('./chunker.js');
    const allChunks = new Map<string, import('./types.js').Chunk>();
    for (const doc of docList) {
      for (const chunk of chunkDocument(doc)) {
        allChunks.set(chunk.id, chunk);
      }
    }
    chunks = allChunks;
  }

  _mockDeps = { embedder, vectorStore, answerer, chunks, documents, corpora };
  return _mockDeps;
}

export async function realDeps(): Promise<PipelineDeps> {
  if (!realModeEnabled()) {
    throw new Error('Real mode requires MOCK_MODE=false and OPENAI_API_KEY to be set.');
  }

  const { OpenAIEmbedder } = await import('./real/openai-embedder.js');
  const { OpenAIAnswerer } = await import('./real/openai-answerer.js');

  const { corpora: corpusList, documents: docList } = loadCorpusFixtures();
  const corpora = new Map(corpusList.map((c) => [c.id, c]));
  const documents = new Map(docList.map((d) => [d.id, d]));

  const embedder = OpenAIEmbedder.create();
  const vectorStore = new FileVectorIndex(VECTOR_INDEX_PATH.replace('vector-index.json', 'vector-index-real.json'));
  const answerer = OpenAIAnswerer.create();

  const chunks = await buildIndex(docList, { embedder, vectorStore });

  return { embedder, vectorStore, answerer, chunks, documents, corpora };
}

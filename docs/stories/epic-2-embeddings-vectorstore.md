# Epic 2 — Embeddings & vector index

**Goal:** embed chunks (mock-replayed or live) and make them searchable by cosine top-k.
**Depends on:** Epic 1 (chunks).
**Unblocks:** Epic 3 (retrieval).

---

## Story 2.1 — Embed chunks behind a seam

**As an** engineer, **I want** embedding hidden behind one `Embedder` interface, **so that** mock and real modes are a constructor swap.

**Acceptance criteria**
- [ ] `interface Embedder { embed(texts: string[]): Promise<number[][]> }`; the pipeline depends only on the interface.
- [ ] `MockEmbedder` returns committed vectors from `fixtures/embeddings/` keyed by chunk id (and by question text for queries); throws a clear error naming the missing key if a fixture is absent.
- [ ] `OpenAIEmbedder` is import-guarded: instantiating/using it without `OPENAI_API_KEY` throws `"set OPENAI_API_KEY to use real embeddings"`.
- [ ] Vectors are unit-normalized at the seam so cosine == dot product downstream.

**Technical notes**
- `apps/api/src/rag/embedder.interface.ts`, `embedder.mock.ts`, `embedder.openai.ts`.
- Mock fixture format: `fixtures/embeddings/<corpusId>.json` → `{ chunks: {chunkId: number[]}, queries: {questionText: number[]} }`, recorded by `scripts/record.ts` (Epic 6).
- Real embedder uses the embeddings API (OpenAI SDK shape); batch chunks; copy/comments say "frontier embedding model," not a brand.

---

## Story 2.2 — File-based vector index with top-k cosine search

**As an** engineer, **I want** a file-based in-process vector store with cosine top-k, **so that** the demo needs no external database.

**Acceptance criteria**
- [ ] `interface VectorStore { upsert(records: {chunkId,vector,metadata}[]): Promise<void>; query(vector: number[], k: number): Promise<{chunkId: string; score: number}[]> }`.
- [ ] `query` returns cosine-similarity-sorted (desc) top-k.
- [ ] `FileVectorIndex` persists to a file under the repo (e.g. `data/index/<corpusId>.ndjson`) and rebuilds from chunks + embeddings.
- [ ] Code comments + architecture doc note the pgvector (`DATABASE_URL`) / managed-store swap behind the same interface.

**Technical notes**
- `apps/api/src/rag/vectorstore.interface.ts`, `vectorstore.file.ts`.
- Brute-force cosine over unit vectors (dot product) — sub-100ms at demo scale; no ANN.
- `PgVectorStore` is **not implemented** in MVP — leave a guarded stub + comment so the seam is visible.

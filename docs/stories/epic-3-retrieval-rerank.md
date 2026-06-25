# Epic 3 — Retrieval & re-ranking

**Goal:** given a question, return the most relevant passages, transparently scored.
**Depends on:** Epic 2 (embeddings + index).
**Unblocks:** Epic 4 (generation needs retrieved context).

---

## Story 3.1 — Embed query and retrieve top-k

**As a** user, **I want** my question matched to the most similar passages, **so that** the answer is built from relevant context.

**Acceptance criteria**
- [ ] The query is embedded via the same `Embedder` used for chunks.
- [ ] Top-k (default k=8) chunks are retrieved by cosine from the `VectorStore`.
- [ ] Each retrieved item is hydrated into a `RetrievedChunk` (`chunk`, `documentTitle`, `score`).

**Technical notes**
- `apps/api/src/rag/retriever.ts` → `retrieve(query, deps): Promise<RetrievedChunk[]>`.
- Hydrate `documentTitle` from the corpus so the UI/citations don't need a second lookup.

---

## Story 3.2 — Lexical re-rank pass

**As an** engineer, **I want** a lightweight lexical re-rank over the vector top-k, **so that** exact-term matches (codes, payer names, SOP titles) aren't lost to pure semantic similarity.

**Acceptance criteria**
- [ ] Pure function `rerank(query: string, chunks: RetrievedChunk[]): RetrievedChunk[]` reorders by a combined score (semantic similarity + term-overlap/BM25-style boost) and returns top-n (default n=5).
- [ ] Pure and deterministic; unit-tested with a fixed example where an exact-term chunk outranks a higher-cosine but term-poor chunk.
- [ ] A comment flags a cross-encoder re-ranker as the heavier-weight documented option (out of scope for MVP).

**Technical notes**
- `apps/api/src/rag/rerank.ts`. Tokenize query + chunk on word boundaries (lowercase, strip punctuation); boost = overlap count / query-term count, blended with the normalized cosine score (e.g. `0.7*cosine + 0.3*overlap`). Tune blend in tests.
- Keep it pure (no I/O) so it's trivially unit-tested and reused in mock + real modes.

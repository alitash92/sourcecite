# Story shards — SourceCite

The PRD (`../prd.md`) sharded into dev-ready, sequenced epic files. Implement top to
bottom; each epic unblocks the next. Every story carries acceptance criteria +
technical notes.

| # | Epic | Theme | Key deliverable |
|---|------|-------|-----------------|
| 1 | [Corpus ingestion & chunking](epic-1-ingestion-chunking.md) | Index phase | Offset-tracked `Chunk`s from synthetic corpus |
| 2 | [Embeddings & vector index](epic-2-embeddings-vectorstore.md) | Index phase | `Embedder` seam + file-based cosine `VectorStore` |
| 3 | [Retrieval & re-ranking](epic-3-retrieval-rerank.md) | Ask phase | Top-k retrieval + pure lexical re-rank |
| 4 | [Grounded answer, citations & abstention](epic-4-grounded-answer-citations-abstention.md) | **The core** | Cite-or-abstain faithfulness gate (the product) |
| 5 | [Chat UI & source highlighting](epic-5-chat-ui-source-highlighting.md) | Frontend | Citation chips + highlighted source panel |
| 6 | [Mock/real seam & eval](epic-6-mock-real-seam-eval.md) | Trust/repro | Key-free replay + reproducible eval harness |
| 7 | [Landing & guided demo](epic-7-landing-demo.md) | Portfolio surface | Marketing landing + guided pipeline demo |
| 8 | [Deployment & ops parity](epic-8-deployment.md) | Ship | PM2/Caddy entry, port 4830, mock mode |

**Suggested build order for a thin end-to-end slice first:** 1.1 → 1.2 → 2.1 → 2.2 →
3.1 → 4.1 → 4.2 → 4.3 (this is a working cite-or-abstain `POST /api/ask` on mock
deps), then 5.x (UI), 6.x (eval + real seam), 7.x (surfaces), 8.x (deploy docs).

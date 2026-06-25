# Product Requirements Document — SourceCite

**Grounded question-answering over a healthcare-operations document corpus, with citations and honest abstention.**

| | |
|---|---|
| **Author** | Product Manager (BMAD planning phase) |
| **Status** | PRD — planning artifact, pre-build |
| **Domain** | Healthcare operations document intelligence |
| **Data** | Synthetic fixtures only — no real PHI, no real payers/companies |
| **Companion to** | DocFlow AI (extraction). SourceCite is the *ask-across-the-corpus* layer. |

> Scope discipline (same bar as DocFlow): this PRD is written so the eventual code
> can satisfy it honestly. The RAG pipeline, the citation-faithfulness/abstention
> logic, the retrieval, and the eval harness are real and executable. The demo runs
> **key-free in mock mode** by replaying committed fixtures (pre-computed embeddings,
> recorded retrievals + answers) and offers a **real mode** (`OPENAI_API_KEY`) that
> swaps live embeddings + a live frontier LLM in behind the *same seams*. Any quality
> number on screen is **computed at runtime from a committed eval set**, never typed.

---

## 1. Vision

Give clinic ops, care-coordination, and billing teams a single ask-box over their
governing documents that answers in natural language, **cites the exact source
passage for every answer**, and **says "I don't know" when the corpus doesn't
support an answer** — turning a pile of policy PDFs, payer manuals, and SOPs into a
trustworthy, auditable knowledge surface. Where DocFlow's product thesis is "auto-
route only what crosses a defensible confidence bar," SourceCite's is **"answer only
what the corpus defensibly supports, and show the proof."**

---

## 2. Functional Requirements

**FR-1 — Corpus ingestion.** Load a corpus of synthetic healthcare-ops documents
(clinical policies, payer/prior-auth criteria, SOPs, sample patient records) from
committed fixtures on boot. In real mode, accept uploaded `.txt`/`.md`/text-layer
`.pdf` documents into a corpus. Each document records `id`, `title`, `docType`,
`source`, and raw text. *(ingest seam)*

**FR-2 — Chunking.** Split each document into overlapping, sentence/heading-aware
chunks of a configured target size (default ~800 tokens, ~120-token overlap). Each
chunk records `id`, `documentId`, ordinal, character offsets into the source, and
text — so a citation can map back to an exact span. *(`chunker`)*

**FR-3 — Embedding.** Produce a vector embedding per chunk. In **mock mode**,
embeddings are **pre-computed and committed** (`fixtures/embeddings/`) and replayed.
In **real mode**, a live frontier embedding model embeds chunks (and queries) via the
embeddings API. Both go through one `Embedder` seam. *(`Embedder`)*

**FR-4 — Vector store / index.** Persist `{chunkId, vector, metadata}` in a
file-based, in-process vector index that supports cosine top-k similarity search.
The store sits behind a `VectorStore` seam with a documented pgvector/managed swap.
*(`VectorStore`)*

**FR-5 — Retrieval.** For a query, embed it, retrieve top-k (default k=8) chunks by
cosine similarity, then apply a lightweight **lexical re-rank** (term-overlap /
BM25-style boost) to reorder, returning the top-n (default n=5) with per-chunk
similarity scores. *(`Retriever`)*

**FR-6 — Grounded answer generation with citations.** Given the query and retrieved
chunks, generate an answer **constrained to the provided context**, where every
factual claim is attributed to one or more retrieved chunks by id. The response is a
structured object: `answer` text with inline citation markers, an ordered
`citations[]` list (each → `chunkId`, `documentId`, `documentTitle`, the quoted
passage, char offsets), and a `confidence` signal. *(`Answerer`)*

**FR-7 — Citation faithfulness check (anti-hallucination).** After generation,
verify every cited claim is actually supported by its cited chunk and that the answer
introduces no claim lacking a citation. If the check fails, downgrade to abstention
rather than returning an unsupported answer. *(`faithfulness` gate — pure, tested)*

**FR-8 — Honest abstention ("no-answer").** When retrieval returns nothing above a
relevance floor, or the faithfulness check fails, return an explicit **abstention**
response ("The documents in this corpus don't cover that") — *with the chunks that
were retrieved still shown* — instead of a fabricated answer. Abstention is a
first-class response type, not an error. *(`Answerer` + gate)*

**FR-9 — Confidence & sources surfacing.** Every response carries a `confidence`
score derived from retrieval similarity + faithfulness outcome, and the list of
sources actually used, so the UI can show "answered from N sources · confidence X."

**FR-10 — Chat UI.** A single-question ask-box over a selectable corpus, rendering:
the answer with **inline citation chips**, an abstention state when applicable, a
confidence/sources indicator, and a list of suggested example questions (including at
least one designed to trigger abstention). *(React/Vite web app)*

**FR-11 — Source highlighting.** Clicking a citation chip opens a **source panel**
showing the cited document with the cited passage **highlighted** at its character
offsets, plus the other retrieved chunks beneath it (the glass-box retrieval view).

**FR-12 — Mock vs real mode.** `MOCK_MODE=true` (default) runs the entire pipeline
key-free from committed fixtures (pre-computed embeddings, recorded retrievals,
recorded answers keyed by question). `MOCK_MODE=false` + `OPENAI_API_KEY` swaps live
`Embedder` and `Answerer` behind the identical seams. The pipeline, retrieval, gate,
types, and UI are **identical across modes**.

**FR-13 — HTTP API.** Expose:
`GET /api/health`, `GET /api/corpora`, `GET /api/corpora/:id/documents`,
`GET /api/documents/:id` (full text + chunk map for the source panel),
`POST /api/ask` (`{ corpusId, question }` → grounded answer | abstention),
`POST /api/ingest` (real mode only; upload a document into a corpus → `501` in mock
mode with a clear message).

**FR-14 — Eval harness.** A committed synthetic Q&A set (`fixtures/eval/`) with
labeled answerable questions (→ gold chunk) and adversarial unanswerable questions.
A script computes **citation coverage**, **abstention correctness on unanswerable
questions**, and **recall@k**, printing the results. No number is hardcoded in the
UI. *(`scripts/eval`)*

**FR-15 — Marketing landing + guided demo.** A public marketing landing (hero,
"try the live demo" band, the problem, the three trust pillars, the RAG "how it
works" strip, CTAs) and a guided `/demo` that walks one question through the pipeline
(retrieve → re-rank → ground → cite → answer-or-abstain) with the retrieved chunks
and citations shown live — including a one-click "ask an unanswerable question" to
demonstrate abstention.

---

## 3. Non-Functional Requirements

**NFR-1 — Key-free by default.** The full demo (pipeline, UI, eval, tests) runs
offline with no API key, no external vector DB, no GPU. Every external dependency
sits behind a typed interface with a `Mock*` implementation as the default.

**NFR-2 — Determinism.** Mock-mode runs are fully deterministic: embeddings,
retrievals, and answers replay committed fixtures, so the demo and tests produce
identical output every run.

**NFR-3 — Provider neutrality at the seam.** The pipeline talks only to `Embedder`,
`VectorStore`, and `Answerer` interfaces. Mock ↔ real is a constructor swap, not a
refactor. Real implementations are import-guarded and fail with a precise "set
`OPENAI_API_KEY`" message when invoked without a key; key fragments are scrubbed from
any error returned upstream.

**NFR-4 — Grounding guarantee.** A non-abstaining answer **must** carry ≥1 citation,
enforced by the faithfulness gate, not by prompt alone. This is the central
correctness property and is unit-tested.

**NFR-5 — PHI / data safety.** No real PHI, payers, or company names in the repo; all
fixtures synthetic and fictional. `.env` gitignored; keys read from env only.

**NFR-6 — Schema-enforced generation (real mode).** The `Answerer` requests a strict
JSON schema (`temperature: 0`), falling back to `json_object` mode if rejected;
requests retry up to 3× with exponential backoff on HTTP 429.

**NFR-7 — Performance.** Mock-mode `POST /api/ask` returns in well under a second
(no network). Real-mode latency is bounded by one embedding call + one chat call;
retrieval over the file-based index is in-memory and sub-100ms at demo scale.

**NFR-8 — Portability of the vector store.** File-based index is the default; the
`VectorStore` seam documents a pgvector (`DATABASE_URL`) / managed-vector-store swap
for scale, with no change to the retrieval contract.

**NFR-9 — Testability.** The chunker, the lexical re-rank, the retrieval contract,
the faithfulness/abstention gate, and an end-to-end ask flow are covered by an
offline, network-free test suite.

**NFR-10 — Deployability.** Runs on the existing Hetzner + PM2 + Caddy setup in mock
mode on its own port/subdomain; `npm start` serves the built SPA + API from one Node
process, like the other Node apps in the portfolio.

**NFR-11 — Node baseline.** Node ≥ 20, TypeScript (ESM), React 18 + Vite 5.

---

## 4. Epics & User Stories

Sequenced so each epic builds on the last; a dev could implement them top to bottom.

### Epic 1 — Corpus ingestion & chunking

**Goal:** turn committed synthetic documents into a queryable set of offset-tracked chunks.

- **US-1.1 — Load the synthetic corpus.**
  *As a* developer, *I want* the synthetic healthcare-ops corpus loaded from committed
  fixtures on boot, *so that* the system has documents to answer over with no setup.
  **AC:**
  - On boot, ≥1 corpus with multiple documents (policies, payer/prior-auth criteria,
    SOPs, a sample patient record) is loaded from `fixtures/corpus/`.
  - Each document exposes `id`, `title`, `docType`, `source`, `text`.
  - `GET /api/corpora` and `GET /api/corpora/:id/documents` return them.

- **US-1.2 — Chunk documents with offset tracking.**
  *As an* engineer, *I want* documents split into overlapping, offset-tracked chunks,
  *so that* a citation can point back to an exact passage in the source.
  **AC:**
  - Chunks target ~800 tokens with ~120-token overlap; splitting prefers
    heading/sentence boundaries.
  - Each chunk records `documentId`, ordinal, `startOffset`/`endOffset`, and text;
    `text === document.text.slice(startOffset, endOffset)` holds (verified by a test).
  - Chunking is deterministic for a given document + config.

### Epic 2 — Embeddings & vector index

**Goal:** embed chunks (mock-replayed or live) and make them searchable.

- **US-2.1 — Embed chunks behind a seam.**
  *As an* engineer, *I want* embedding hidden behind one `Embedder` interface, *so that*
  mock and real modes are a constructor swap.
  **AC:**
  - `Embedder.embed(texts) → number[][]`; pipeline depends only on the interface.
  - Mock: `MockEmbedder` returns committed vectors from `fixtures/embeddings/`
    (keyed by chunk id / query text); throws clearly if a fixture is missing.
  - Real: `OpenAIEmbedder` is import-guarded; throws "set `OPENAI_API_KEY`" if used
    without a key.

- **US-2.2 — File-based vector index with top-k cosine search.**
  *As an* engineer, *I want* a file-based in-process vector store with cosine top-k,
  *so that* the demo needs no external database.
  **AC:**
  - `VectorStore.upsert(records)` and `VectorStore.query(vector, k) → {chunkId, score}[]`
    (cosine), sorted descending.
  - Index persists to a file under the repo; rebuildable from chunks + embeddings.
  - A documented pgvector/managed swap is noted in code comments + architecture doc.

### Epic 3 — Retrieval & re-ranking

**Goal:** given a question, return the most relevant passages, transparently scored.

- **US-3.1 — Embed query and retrieve top-k.**
  *As a* user, *I want* my question matched to the most similar passages, *so that* the
  answer is built from relevant context.
  **AC:**
  - Query is embedded via the same `Embedder`; top-k (k=8) chunks retrieved by cosine.
  - Each retrieved chunk carries its similarity score and source metadata.

- **US-3.2 — Lexical re-rank pass.**
  *As an* engineer, *I want* a lightweight lexical re-rank over the vector top-k, *so
  that* exact-term matches (codes, payer names, SOP titles) aren't lost to pure
  semantic similarity.
  **AC:**
  - A pure `rerank(query, chunks)` reorders top-k by a combined semantic + term-overlap
    score; returns top-n (n=5).
  - The function is pure and unit-tested with a fixed example.
  - A documented note flags a cross-encoder re-ranker as the heavier-weight option.

### Epic 4 — Grounded answer, citations & abstention (the core)

**Goal:** the trust behavior — cite or abstain, never fabricate.

- **US-4.1 — Generate a grounded, cited answer.**
  *As a* user, *I want* an answer built only from the retrieved passages with citations,
  *so that* I can verify it and trust it.
  **AC:**
  - `POST /api/ask` returns `{ type: 'answer', answer, citations[], confidence,
    retrieved[] }`.
  - Every claim-bearing sentence maps to ≥1 citation; each citation resolves to a
    retrieved chunk with `documentId`, `documentTitle`, quoted passage, and offsets.
  - Mock: answer + citations replayed from `fixtures/answers/` keyed by question.
  - Real: `OpenAIAnswerer` produces schema-enforced JSON from query + context only,
    `temperature: 0`.

- **US-4.2 — Citation-faithfulness gate.**
  *As a* compliance lead, *I want* the system to refuse to surface a claim that isn't
  backed by a cited passage, *so that* answers can't drift beyond the sources.
  **AC:**
  - A pure `checkFaithfulness(answer, citations, retrieved)` verifies each citation's
    quoted passage exists in its chunk and that no claim lacks a citation.
  - On failure, the response is converted to an abstention (US-4.3), not returned as-is.
  - Unit-tested with a supported case and an unsupported (fabricated-claim) case.

- **US-4.3 — Honest abstention on unsupported questions.**
  *As a* user, *I want* a clear "the documents don't cover this" when the corpus can't
  answer, *so that* I'm never misled by a confident guess.
  **AC:**
  - When top similarity is below a relevance floor, or the faithfulness gate fails,
    `POST /api/ask` returns `{ type: 'abstain', reason, retrieved[] }`.
  - The retrieved chunks are still returned so the user sees what *was* found.
  - An adversarial out-of-corpus question in the eval set triggers abstention.

- **US-4.4 — Confidence & sources signal.**
  *As an* evaluator, *I want* each response to report confidence and the sources used,
  *so that* I can gauge how much to trust it.
  **AC:**
  - Response includes a `confidence` in [0,1] derived from retrieval similarity +
    faithfulness outcome, and the count/list of sources used.
  - Confidence derivation is deterministic and unit-tested.

### Epic 5 — Chat UI & source highlighting

**Goal:** the glass-box ask surface.

- **US-5.1 — Ask-box chat with citation chips.**
  *As a* user, *I want* to type a question and get an answer with clickable citation
  chips, *so that* I can read the answer and jump to its sources.
  **AC:**
  - Corpus selector + ask-box; the answer renders with inline numbered citation chips.
  - An abstention renders as a distinct, clearly-worded state (not an error toast).
  - A "confidence · N sources" indicator is shown for every response.
  - Example-question shortcuts include at least one that abstains.

- **US-5.2 — Source panel with passage highlighting.**
  *As a* user, *I want* clicking a citation to open the source document with the cited
  passage highlighted, *so that* I can confirm the answer in context.
  **AC:**
  - Clicking a chip opens a panel rendering the source document via
    `GET /api/documents/:id` with the cited span highlighted at its offsets.
  - The other retrieved chunks are listed beneath (the glass-box retrieval view).

### Epic 6 — Mock/real seam & eval harness

**Goal:** reproducible quality + a real-mode path, both honest.

- **US-6.1 — Mock/real mode selection behind one seam.**
  *As an* engineer, *I want* mock the default and real a key-gated swap, *so that* the
  public demo is key-free and the architecture is still real.
  **AC:**
  - `realModeEnabled() === (MOCK_MODE === 'false' && !!OPENAI_API_KEY)`.
  - Mock mode: full ask flow works offline from fixtures, deterministic.
  - Real mode: `Embedder` + `Answerer` swap to live implementations; identical
    pipeline, types, gate, and UI.
  - `POST /api/ingest` returns `501` with a clear message in mock mode.

- **US-6.2 — Eval harness over a synthetic Q&A set.**
  *As an* evaluator, *I want* a committed eval computing citation coverage, abstention
  correctness, and recall@k, *so that* the quality claims are reproducible, not typed.
  **AC:**
  - `fixtures/eval/` holds labeled answerable Q→gold-chunk pairs and adversarial
    unanswerable questions.
  - `npm run eval` prints citation coverage, abstention rate on unanswerable Qs, and
    recall@k, computed at runtime.
  - The README quotes these as *computed from the committed set*, not as a real-world
    clinical benchmark.

### Epic 7 — Marketing landing & guided demo

**Goal:** the portfolio-facing surfaces, in the DocFlow style.

- **US-7.1 — Marketing landing.**
  *As a* visitor, *I want* a landing page that explains the product and the trust
  pillars, *so that* I understand it before trying it.
  **AC:**
  - Public `/` with hero, a highlighted "Try the live demo" band, the problem, the
    three trust pillars (exact-passage citations · abstention · glass-box retrieval),
    a RAG "how it works" strip, and CTAs.
  - Express serves `index.html` for all routes so deep links survive refresh.

- **US-7.2 — Guided demo of the pipeline.**
  *As a* visitor, *I want* a guided walkthrough that shows one question flow end-to-end,
  *so that* I can see retrieval, citation, and abstention without setup.
  **AC:**
  - `/demo` runs one question through the real pipeline (mock deps), animating
    retrieve → re-rank → ground → cite → answer.
  - A one-click "ask an unanswerable question" demonstrates abstention with the
    retrieved-but-insufficient chunks shown.
  - No signup, no key.

### Epic 8 — Deployment & ops parity

**Goal:** ship on the existing portfolio infrastructure, safely.

- **US-8.1 — Single-process serve + PM2/Caddy parity.**
  *As the* portfolio owner, *I want* SourceCite to build + serve from one Node process on
  its own port/subdomain in mock mode, *so that* it deploys like the other apps.
  **AC:**
  - `npm run build` builds the SPA; `npm start` serves SPA + API on `PORT` (default
    **4830**).
  - A PM2 app entry (`sourcecite`, port 4830) and a Caddy `sourcecite.__DOMAIN__` block are
    documented for the deploy kit.
  - No `.env`/key on the public box (mock mode only), per portfolio policy.

---

## 5. Success metrics

> Computed at runtime by `npm run eval` over `fixtures/eval/` — reproducible from the
> repo, honest about being a synthetic-corpus property (not a clinical benchmark).

| Metric | Target | Derivation |
|---|---|---|
| Citation coverage | 100% of answered Qs carry a grounding citation | every answered Q in the eval set has a citation containing the answer span |
| Abstention correctness | high abstain rate on adversarial unanswerable Qs | abstain count ÷ unanswerable-Q count |
| Retrieval recall@k | gold chunk in top-k for answerable Qs | hits ÷ answerable-Q count |
| Demo key-free | passes in CI offline | mock-mode demo + tests run with no network/key |

Process-level criteria the code enforces directly:

- A non-abstaining answer **always** carries ≥1 citation (faithfulness gate, unit-tested).
- Unsupported questions **abstain** rather than fabricate; retrieved chunks are still shown.
- No quality number is hand-typed into the UI.

---

## 6. Out of scope

- Real authentication / RBAC / multi-tenant isolation (labeled demo-session gateway only).
- Live EHR / SharePoint / Drive / S3 connectors (documented seams; mock replay ships).
- Managed/clustered vector DB (file-based index ships; pgvector/managed is the scale path).
- Multi-turn conversational memory and agentic tool-use beyond single-question RAG
  (optional query-rewrite only).
- Learned cross-encoder re-ranker (lexical re-rank ships; cross-encoder is documented).
- PDF rasterization / OCR of scanned docs (text-layer PDFs + text/markdown only; OCR is
  DocFlow's job — the portfolio's division of labor).
- Real PHI, real payers, or real company names — synthetic data only.
- Write-back to downstream systems.

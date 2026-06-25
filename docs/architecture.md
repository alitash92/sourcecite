# Architecture — SourceCite

**Grounded RAG question-answering over a healthcare-operations document corpus, with citations and honest abstention.**

This document describes the system as it is intended to be built in this repository.
The RAG pipeline, retrieval, the citation-faithfulness/abstention gate, and the eval
harness are real and executable. The demo runs **key-free in mock mode** (committed
fixtures replayed behind every external seam) and offers an optional **real mode**
that swaps a live **frontier embedding model + frontier LLM** in behind the same
interfaces. Provider names are avoided in prose — the design is provider-neutral by
construction (real mode uses the OpenAI-compatible embeddings + chat-completions API
shape, the same as the portfolio's flagship).

Companion product: **DocFlow AI extracts structured fields from incoming documents;
SourceCite answers questions across a standing corpus of them.** Same vertical, same
stack, same mock-first discipline.

---

## 1. System context

```
        ┌─────────────────┐         ┌──────────────────────────────┐
        │  Ops user        │  HTTPS  │  Caddy (TLS, reverse proxy)   │
        │  (clinic ops /   │ ───────►│  sourcecite.__DOMAIN__ :443      │
        │  care coord /    │         └───────────────┬──────────────┘
        │  billing)        │                         │ :4830
        └─────────────────┘                          ▼
                                       ┌──────────────────────────────┐
                                       │  SourceCite Node process (PM2)   │
                                       │  Express API + built React SPA│
                                       │  MOCK_MODE on public box      │
                                       └───────┬───────────────┬───────┘
                                               │               │
                          (real mode only)     │               │ (default: fixtures)
                                               ▼               ▼
                                   ┌────────────────┐  ┌───────────────────────┐
                                   │ Frontier LLM + │  │ Committed fixtures      │
                                   │ embedding API  │  │ corpus · embeddings ·   │
                                   │ (OPENAI_API_KEY)│  │ retrievals · answers    │
                                   └────────────────┘  └───────────────────────┘
```

---

## 2. Component diagram

```
   ┌──────────────────────────────────────────────────────────────────────────┐
   │  RAG PIPELINE  (apps/api/src/rag/pipeline.ts)                              │
   │                                                                            │
   │  INGEST ─► CHUNK ─► EMBED ─► STORE          (build time, on boot)          │
   │                                                                            │
   │  ASK:  embed(query) ─► RETRIEVE top-k ─► RE-RANK ─► GENERATE ─► FAITHFUL?  │
   │                                                          │         │        │
   │                                                          │   ┌─────┴─────┐  │
   │                                                          ▼   ▼           ▼  │
   │                                                    {answer + citations} {abstain}
   └───────┬──────────────┬───────────────┬───────────────────┬────────────────┘
           │              │               │                   │
           ▼              ▼               ▼                   ▼
   ┌──────────────┐ ┌───────────┐ ┌───────────────┐ ┌────────────────────────┐
   │ Chunker      │ │ Embedder  │ │ VectorStore   │ │ Answerer + Faithfulness │
   │ offset-      │ │ (seam)    │ │ (seam)        │ │ gate (pure, tested)     │
   │ tracked      │ │ Mock▸OpenAI│ │ FileIndex     │ │ Mock▸OpenAI             │
   └──────────────┘ └───────────┘ │ ▸pgvector/mgd │ └────────────────────────┘
                                   └───────────────┘
           PROVIDER SEAMS (mock default · real import-guarded):
             Embedder    : MockEmbedder (committed vectors)  ▸  OpenAIEmbedder
             VectorStore : FileVectorIndex (cosine top-k)    ▸  PgVectorStore (DATABASE_URL)
             Answerer    : MockAnswerer (recorded answers)   ▸  OpenAIAnswerer (schema JSON)

   ┌──────────────────────────────────────────────────────────────────────────┐
   │  Express API  (apps/api/src/server.ts)                                    │
   │  /api/health · /api/corpora · /api/corpora/:id/documents                  │
   │  /api/documents/:id · POST /api/ask · POST /api/ingest (real)             │
   └───────┬────────────────────────────────────────────────────────────────────┘
           │  static + JSON
           ▼
   ┌──────────────────────────────────────────────────────────────────────────┐
   │  React + Vite SPA  (apps/web)                                             │
   │  Landing · /demo (guided pipeline) · /ask (chat)                          │
   │  ChatPane (citation chips) · SourcePanel (highlighted passage + retrieved)│
   │  ConfidenceBadge · AbstentionCard                                         │
   └──────────────────────────────────────────────────────────────────────────┘
```

---

## 3. The RAG pipeline design

Two phases: an **index phase** (build time / boot) and an **ask phase** (per query).

### Index phase — `ingest → chunk → embed → store`

| Step | What it does | Module |
|---|---|---|
| **Ingest** | Load corpus documents (fixtures in mock; uploaded in real). Normalize to `{id,title,docType,source,text}`. | `rag/ingest.ts` |
| **Chunk** | Split each doc into ~800-token, ~120-token-overlap, boundary-aware chunks, tracking `startOffset`/`endOffset` so a citation maps to an exact span. | `rag/chunker.ts` |
| **Embed** | Vectorize each chunk via the `Embedder` seam (mock = committed vectors; real = live embedding model). | `Embedder` |
| **Store** | Upsert `{chunkId, vector, metadata}` into the `VectorStore` (file-based cosine index by default). | `VectorStore` |

### Ask phase — `embed → retrieve → re-rank → generate → cite/abstain`

| Step | What it does | Module |
|---|---|---|
| **Embed query** | Embed the question via the same `Embedder`. | `Embedder` |
| **Retrieve** | Cosine top-k (k=8) from the `VectorStore`, each with similarity + source metadata. | `Retriever` |
| **Re-rank** | Pure lexical re-rank (semantic score + term-overlap boost) → top-n (n=5). Keeps exact matches (codes, payer names, SOP titles) that pure cosine can miss. *(cross-encoder = documented heavier option)* | `rag/rerank.ts` |
| **Relevance floor** | If top similarity < floor, short-circuit to **abstain** (still return retrieved chunks). | `rag/pipeline.ts` |
| **Generate** | `Answerer` produces an answer constrained to the retrieved context, with inline citation markers + a structured `citations[]` (mock = recorded; real = schema-enforced JSON, `temperature 0`). | `Answerer` |
| **Faithfulness gate** | Pure check: every citation's quoted passage exists in its chunk; no claim lacks a citation. On failure → **abstain**. | `rag/faithfulness.ts` |
| **Confidence** | Deterministic score from retrieval similarity + faithfulness outcome. | `rag/confidence.ts` |

The **gate is the product** (mirroring DocFlow's routing gate): everything upstream
exists so a small, pure, unit-tested function can decide **cite-or-abstain**. A
non-abstaining answer *cannot* leave the pipeline without a grounding citation.

---

## 4. Data models

```ts
type DocType = 'policy' | 'payer_criteria' | 'prior_auth' | 'sop' | 'patient_record';

interface Document {
  id: string;
  corpusId: string;
  title: string;
  docType: DocType;
  source: string;        // e.g. "Synthetic Payer Manual v3 (fictional)"
  text: string;          // full normalized text
}

interface Chunk {
  id: string;            // `${documentId}#${ordinal}`
  documentId: string;
  ordinal: number;
  startOffset: number;   // into Document.text
  endOffset: number;     // text === document.text.slice(start, end)
  text: string;
}

interface Embedding {
  chunkId: string;
  vector: number[];      // unit-normalized; cosine == dot product
  model: string;         // e.g. "mock-embed-v1" | the real embedding model id
}

interface Query {
  corpusId: string;
  question: string;
  k?: number;            // retrieval breadth (default 8)
  n?: number;            // post-rerank count (default 5)
}

interface RetrievedChunk {
  chunk: Chunk;
  documentTitle: string;
  score: number;         // similarity after re-rank
}

interface Citation {
  index: number;         // matches inline marker [1], [2], …
  chunkId: string;
  documentId: string;
  documentTitle: string;
  quote: string;         // exact passage backing the claim
  startOffset: number;
  endOffset: number;     // for source-panel highlighting
}

type Answer =
  | { type: 'answer'; answer: string; citations: Citation[];
      confidence: number; retrieved: RetrievedChunk[]; model: string }
  | { type: 'abstain'; reason: string;
      confidence: number; retrieved: RetrievedChunk[]; model: string };
```

---

## 5. API surface

| Method & path | Purpose |
|---|---|
| `GET /api/health` | Liveness + `{ mode: 'mock' \| 'real' }`. |
| `GET /api/corpora` | List available corpora. |
| `GET /api/corpora/:id/documents` | Documents in a corpus (metadata). |
| `GET /api/documents/:id` | Full document text + chunk map (powers the source panel + highlighting). |
| `POST /api/ask` | `{ corpusId, question }` → `Answer` (answer-with-citations **or** abstention). |
| `POST /api/ingest` | **Real mode only:** upload a `.txt`/`.md`/text-layer `.pdf` into a corpus (chunk + embed + store). Returns `501` with a clear message in mock mode. |

---

## 6. Vector store: choice, rationale, scale path

**Choice (MVP): a file-based, in-process vector index.** Chunk vectors are
unit-normalized and held in memory for cosine (= dot-product) top-k; the index
serializes to a JSON/NDJSON file under the repo, rebuildable from chunks + committed
embeddings.

**Rationale**

- **Key-free, dependency-light demo.** No external database, no service to run, no
  GPU — the whole point of the portfolio's mock-first posture. Matches DocFlow's
  "in-memory default" choice.
- **Determinism.** With committed vectors, retrieval is byte-for-byte reproducible,
  so the demo and tests are stable.
- **Right-sized.** At demo scale (tens of documents, low-hundreds of chunks),
  brute-force cosine is sub-100ms; an ANN index would be premature complexity.

**Scale path (documented, behind the `VectorStore` seam)**

1. **pgvector** (`DATABASE_URL`) — the first step up; persistent, transactional,
   supports IVFFlat/HNSW ANN indexes. The retrieval contract (`query(vector,k)`) is
   unchanged; only the implementation swaps. *(Same env var DocFlow reserves.)*
2. **Managed vector store** (e.g. a hosted vector DB) — for larger corpora / multi-
   tenant scale, same seam, adds metadata filtering + horizontal scale.

Trade-off: the file-based index has no ANN and rebuilds fully on corpus change —
acceptable at demo scale, and the seam makes the upgrade a swap, not a rewrite.

---

## 7. The mock/real seam — key-free replay

```
realModeEnabled()  ==  process.env.MOCK_MODE === 'false'  &&  !!process.env.OPENAI_API_KEY
```

| | Mock mode (default) | Real mode |
|---|---|---|
| Trigger | anything other than the real-mode condition | `MOCK_MODE=false` **and** key set |
| Embeddings | `MockEmbedder` — **pre-computed vectors** committed in `fixtures/embeddings/`, keyed by chunk id; **query embeddings** keyed by question text | `OpenAIEmbedder` — live embedding model for chunks + queries |
| Vector store | `FileVectorIndex` (cosine top-k) | `FileVectorIndex` (or pgvector swap) |
| Answer generation | `MockAnswerer` — **recorded answers + citations** in `fixtures/answers/`, keyed by question; falls back to an abstention for unknown questions so the API stays honest without a key | `OpenAIAnswerer` — schema-enforced JSON from query + retrieved context, `temperature 0`, 429 retry/backoff |
| Ingest endpoint | `501` explaining mock mode | accepts upload → chunk + embed + store |
| Determinism | fully deterministic | depends on live model |

**How replay stays honest.** The mock fixtures are **recorded from a real run** in
real mode (a `scripts/record` step embeds the corpus + a set of questions and saves
the live retrievals + answers). Because the **pipeline, retrieval, re-rank, gate,
types, and UI are identical across modes** — only the `Embedder` and `Answerer`
implementations change (`mockDeps()` vs `realDeps()` in `pipeline.ts`) — the mock
demo exercises the exact same code path the real system would, with replayed I/O at
the two seams. The README states plainly which parts are replayed. For a question
with no recorded answer, the `MockAnswerer` abstains rather than inventing one — so
even the fallback respects the product's central promise.

---

## 8. Tech stack

| Layer | Technology |
|---|---|
| Language / runtime | TypeScript (ESM), Node ≥ 20, `tsx` |
| API | Express 4, `multer` (real-mode ingest), Zod (request + schema enforcement) |
| Web | React 18, Vite 5, React Router 6 |
| Embeddings (real) | Frontier embedding model via embeddings API (`openai` SDK shape) |
| Generation (real) | Frontier LLM via chat-completions API; schema-enforced JSON, `temperature 0`, 429 retry/backoff |
| Vector store | File-based in-process cosine index (default); pgvector (`DATABASE_URL`) / managed swap behind the `VectorStore` seam |
| Document parsing | `pdfjs-dist` (text-layer PDF, real-mode ingest); text/markdown native |
| Persistence | in-memory corpus + file-based vector index (no DB required) |
| Tests | `node:test` — chunker, re-rank, faithfulness/abstention gate, end-to-end ask (offline) |
| Eval | `scripts/eval.ts` — citation coverage, abstention correctness, recall@k over `fixtures/eval/` |
| Deploy | Hetzner + PM2 + Caddy, mock mode, port 4830, subdomain `sourcecite.__DOMAIN__` |

---

## 9. Key design decisions & trade-offs

**D-1 — RAG as a linear, typed pipeline, not a graph framework.**
*Decision:* `embed → retrieve → re-rank → generate → faithfulness-gate` as ordered
typed functions over one state, no LangChain/LlamaIndex.
*Why:* matches DocFlow's "typed reducers, no framework weight" choice; fully typed,
trivially testable, no heavy deps.
*Trade-off:* no dynamic agentic branching — fine for single-question grounded RAG;
multi-turn/agentic is explicitly out of scope.

**D-2 — The cite-or-abstain gate is the product.**
*Decision:* isolate the trust decision in a pure, unit-tested faithfulness gate; a
non-abstaining answer cannot exit without a grounding citation.
*Why:* the safety-critical behavior is the easiest to read, test, and defend;
everything upstream serves it. Direct parallel to DocFlow's routing gate.
*Trade-off:* a faithfulness check that's stricter than prompt-only grounding can
abstain on borderline-supported answers — a deliberate bias toward honesty.

**D-3 — Abstention is a first-class response type.**
*Decision:* `{ type: 'abstain' }` with the retrieved chunks attached, not an error or
an empty answer.
*Why:* "the documents don't cover this" is a correct, valuable answer in a
clinical/billing context; showing what *was* retrieved keeps it glass-box.
*Trade-off:* the UI must handle two response shapes — modeled in `Answer` from day one.

**D-4 — File-based vector index by default; pgvector/managed as the scale path.**
*Decision:* in-process cosine index; `VectorStore` seam for pgvector/managed.
*Why:* key-free, dependency-light, deterministic demo; ANN is premature at demo scale.
*Trade-off:* no ANN, full rebuild on corpus change — acceptable now, a swap later.

**D-5 — Lexical re-rank over the vector top-k.**
*Decision:* a cheap term-overlap re-rank, not a learned cross-encoder.
*Why:* recovers exact-term matches (codes, payer names) cheaply with no extra model
call; pure and unit-testable.
*Trade-off:* less powerful than a cross-encoder — documented as the heavier option.

**D-6 — Mock-first by design, not apology.**
*Decision:* every external dependency has a `Mock*` behind a seam; real impls are
import-guarded; mock fixtures are recorded from a real run.
*Why:* deterministic, key-free, CI-friendly demo that still runs the real code path;
the mock answerer abstains rather than inventing answers it has no record for.
*Trade-off:* mock-mode answers/latency are replayed, framed as such; real mode
validates the seams end-to-end.

**D-7 — Offset-tracked chunks so citations map to exact spans.**
*Decision:* chunks carry char offsets; citations carry the quote + offsets.
*Why:* enables exact-passage highlighting in the source panel — the first trust
pillar — and lets the faithfulness gate verify a quote against its chunk.
*Trade-off:* chunking must preserve offsets through normalization — enforced by a test.

**D-8 — Provider-neutral seam; real mode uses the OpenAI-compatible API shape.**
*Decision:* `Embedder`/`Answerer` interfaces; real impls use the embeddings + chat-
completions shape, copy says "frontier LLM / embedding model."
*Why:* matches the portfolio flagship's stack and keeps the design provider-agnostic.
*Trade-off:* a price/model table must be kept current if cost metering is added later.

**D-9 — PHI / data safety as a constraint, not a feature.**
*Decision:* synthetic fixtures only (fictional payers/policies/patients); keys from
env only; key fragments scrubbed from upstream errors; `.env` gitignored.
*Why:* the system would handle PHI in production, so the demo models safe handling
even with synthetic data.
*Trade-off:* none material — it constrains what can be committed and logged.

---

## 10. Security & PHI note

- **No real PHI, payers, or company names** anywhere in the repo. Every document,
  policy, payer rule, SOP, and patient record is synthetic and fictional.
- **Keys from environment only.** `OPENAI_API_KEY` is never committed or logged;
  `.env` is gitignored. Real-mode provider errors are scrubbed of any key fragment
  before being returned upstream.
- **Public box runs mock mode only.** Per portfolio policy, the Hetzner/PM2/Caddy
  deployment carries no `.env` and no key — it physically cannot spend a key or call
  a live model. Real mode is local/private only.
- **Production posture (documented, not claimed-as-built):** in a real deployment the
  corpus would carry PHI, so production would add tenant isolation, encryption at
  rest for the vector store, access logging of every query + the documents it
  retrieved (the citation trail doubles as an audit log), and a data-retention policy.
  These are out of scope for the demo and labeled as such.

---

## 11. Deploy configuration (US-8.1)

SourceCite deploys on the portfolio's existing Hetzner + PM2 + Caddy stack in mock mode
(no `.env`, no key on the public box).

### PM2 ecosystem entry

Add to `ecosystem.config.cjs` (or the equivalent portfolio config):

```js
{
  name: 'sourcecite',
  cwd: '/home/deploy/apps/sourcecite',
  script: 'npm',
  args: 'start',
  env: {
    PORT: '4830',
    NODE_ENV: 'production',
    // MOCK_MODE defaults to true (no key on the public box — intentional)
  },
  watch: false,
  autorestart: true,
}
```

### Caddy block

Add to the portfolio's `Caddyfile`:

```caddy
sourcecite.__DOMAIN__ {
  reverse_proxy localhost:4830
}
```

Replace `__DOMAIN__` with the portfolio domain (e.g. `sourcecite.example.com`).

### Deploy checklist

1. `npm install && npm run build` — builds the React SPA into `apps/web/dist/`.
2. `pm2 start ecosystem.config.cjs --only sourcecite` (or `pm2 reload sourcecite`).
3. Caddy picks up the new block on next `caddy reload`.
4. Smoke-test: `curl https://sourcecite.__DOMAIN__/api/health` → `{"ok":true,"mode":"mock"}`.

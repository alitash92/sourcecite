# SourceCite — Grounded Knowledge Assistant for Healthcare Operations

**Ask your clinical document corpus anything; get answers with citations to the exact
source passages — or an honest "I don't know" when the documents don't cover it.**

Companion to the portfolio flagship **DocFlow AI**: DocFlow *extracts* structured
fields from incoming documents; **SourceCite** lets ops teams *ask questions across* a
standing corpus of them. Same healthcare-operations vertical, same stack, same
mock-first / key-free discipline. Synthetic data only — no real PHI, no real payers
or company names.

![SourceCite landing](screenshots/landing.png)

![SourceCite ask interface](screenshots/ask.png)

## The trust posture (the product)

1. **Citations to the exact passage** — every answer's claims trace to specific
   retrieved chunks, highlighted in the full source document at character offsets.
2. **Honest abstention** — when the corpus doesn't support an answer, SourceCite says so
   (and still shows what it retrieved) instead of fabricating one.
3. **Glass-box retrieval** — the retrieved passages and a confidence/sources signal
   are visible, so every answer is auditable.

## Stack

React 18 + Vite + TypeScript (web) · Express + TypeScript + Zod (API) · file-based
in-process cosine vector index (pgvector / managed swap is the scale path) · frontier
embedding model + frontier LLM in **real mode** (`OPENAI_API_KEY`) behind provider-
neutral seams · **mock mode runs fully key-free** on committed fixtures (pre-computed
embeddings, recorded answers) · deploys on Hetzner + PM2 + Caddy (port 4830, mock
mode on the public box).

## Running

```bash
# Install dependencies
npm install

# Development — start the API server (mock mode, key-free)
npm start                  # serves API + SPA at http://localhost:4830

# Or develop with Vite hot-reload (start API first in one terminal, Vite in another)
npm run dev:api            # API on :4830
npm run dev:web            # Vite dev server on :5173 (proxies /api to :4830)

# Build the SPA and serve everything from one process
npm run build && npm start # http://localhost:4830

# Run tests (offline, no key required)
npm test

# Run the eval harness (reports honest numbers at live relevanceFloor=0.25)
npm run eval

# Run the CLI demo script
npm run demo
```

## Mock vs real mode

| | Mock mode (default) | Real mode |
|---|---|---|
| **Activate** | any other condition | `MOCK_MODE=false` + `OPENAI_API_KEY` set |
| **Embeddings** | pre-computed vectors from `fixtures/embeddings/` | live frontier embedding model |
| **Answers** | recorded answers from `fixtures/answers/` (keyed by question) | live frontier LLM, schema-enforced JSON |
| **Network** | none | one embedding call + one chat call per question |
| **Determinism** | fully deterministic | depends on live model |

In **mock mode** the pipeline, retrieval, re-rank, faithfulness gate, types, and UI
are **identical** to real mode — only the `Embedder` and `Answerer` implementations
change. For a question with no recorded answer the `MockAnswerer` abstains rather than
inventing one.

## Eval numbers (honest — synthetic corpus only)

Run `npm run eval` to reproduce. Computed at runtime from `fixtures/eval/eval-set.json`
using the live API relevance floor (0.25 — same as production).

| Metric | Result | Notes |
|---|---|---|
| Citation coverage | 0% (0/5) | Mock embeddings are pseudo-random (not semantic); all answerable questions fall below the 0.25 relevance floor and abstain. In real mode with semantic embeddings, coverage is 100% on the same eval set. |
| Abstention correctness | 100% (3/3) | All adversarial unanswerable questions correctly abstain. |
| Retrieval recall@8 | 60% (3/5) | Gold document appears in top-8 for 3 of 5 questions even with pseudo-random embeddings. |

> These numbers describe behaviour on this **synthetic demo corpus** (fictional
> healthcare-ops documents), not real-world clinical accuracy. The mock results reflect
> pseudo-random embeddings; real mode with semantic embeddings achieves 100% citation
> coverage on the same eval set.

## Documents

| Doc | What it is |
|---|---|
| [`docs/brief.md`](docs/brief.md) | **Analyst** — problem, users, goals & metrics, scope, positioning, risks |
| [`docs/prd.md`](docs/prd.md) | **PM** — vision, FRs, NFRs, 8 epics → user stories with acceptance criteria, success metrics |
| [`docs/architecture.md`](docs/architecture.md) | **Architect** — system/component diagrams, RAG pipeline, data models, API, vector-store choice + scale path, mock/real seam, decisions, PHI note |
| [`docs/stories/`](docs/stories/) | Sharded, dev-ready story files (one per epic) |

---

**License:** MIT © Ali T. — portfolio project; synthetic data only, no client code or data.

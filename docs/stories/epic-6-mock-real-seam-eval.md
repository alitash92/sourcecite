# Epic 6 — Mock/real seam & eval harness

**Goal:** reproducible quality + an honest real-mode path.
**Depends on:** Epics 2–4 (the seams + ask flow).
**Unblocks:** trustworthy README numbers; Epic 7 demo runs on mock deps.

---

## Story 6.1 — Mock/real mode selection behind one seam

**As an** engineer, **I want** mock the default and real a key-gated swap, **so that** the public demo is key-free and the architecture is still real.

**Acceptance criteria**
- [ ] `realModeEnabled() === (process.env.MOCK_MODE === 'false' && !!process.env.OPENAI_API_KEY)`.
- [ ] `mockDeps()` wires `MockEmbedder` + `FileVectorIndex` + `MockAnswerer`; `realDeps()` wires `OpenAIEmbedder` + `FileVectorIndex` (or pgvector) + `OpenAIAnswerer`. The pipeline, types, gate, and UI are identical across modes.
- [ ] Mock mode: the full ask flow works offline from fixtures, deterministically.
- [ ] `POST /api/ingest` returns `501` with a clear message in mock mode; accepts an upload in real mode (chunk + embed + store).
- [ ] `GET /api/health` reports `{ mode }`.

**Technical notes**
- `apps/api/src/rag/pipeline.ts` exports `mockDeps()` / `realDeps()` (mirror DocFlow's `graph.ts`). `scripts/record.ts` runs the corpus + a question list through real mode and writes `fixtures/embeddings/` + `fixtures/answers/` so mock replays a *real* run.

---

## Story 6.2 — Eval harness over a synthetic Q&A set

**As an** evaluator, **I want** a committed eval computing citation coverage, abstention correctness, and recall@k, **so that** the quality claims are reproducible, not hand-typed.

**Acceptance criteria**
- [ ] `fixtures/eval/<corpusId>.json` holds labeled answerable questions (each → gold chunk id) and adversarial unanswerable questions.
- [ ] `npm run eval` computes and prints, at runtime:
  - **Citation coverage** — % of answered Qs whose citations include a span containing the gold answer.
  - **Abstention correctness** — abstain rate on the unanswerable questions.
  - **Recall@k** — % of answerable Qs whose gold chunk appears in the top-k retrieved.
- [ ] No eval number is hardcoded in the UI; the README quotes them as *computed from the committed set*, explicitly **not** a real-world clinical benchmark.

**Technical notes**
- `scripts/eval.ts` runs each eval question through the mock pipeline and scores against labels. Keep some intentionally-imperfect cases (e.g. a recall miss) so the score reflects reality, not a fabricated 100% — same honesty posture as DocFlow's benchmark.

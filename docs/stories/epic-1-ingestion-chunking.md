# Epic 1 — Corpus ingestion & chunking

**Goal:** turn committed synthetic healthcare-ops documents into a queryable set of offset-tracked chunks.
**Depends on:** repo scaffold only.
**Unblocks:** Epic 2 (embeddings need chunks).

---

## Story 1.1 — Load the synthetic corpus

**As a** developer, **I want** the synthetic healthcare-ops corpus loaded from committed fixtures on boot, **so that** the system has documents to answer over with no setup.

**Acceptance criteria**
- [ ] On boot, ≥1 corpus with multiple `Document`s is loaded from `fixtures/corpus/`.
- [ ] Document types cover `policy`, `payer_criteria`, `prior_auth`, `sop`, `patient_record`.
- [ ] Each `Document` exposes `id`, `corpusId`, `title`, `docType`, `source`, `text`.
- [ ] `GET /api/corpora` lists corpora; `GET /api/corpora/:id/documents` returns document metadata (no full text).
- [ ] `GET /api/documents/:id` returns full text + chunk map (needed later by the source panel).

**Technical notes**
- Fixtures: `fixtures/corpus/<corpusId>/<docId>.json` (or `.md` + a manifest). Synthetic only — fictional payers ("Meridian Health Plan"), fictional policies, fictional patients. **No real PHI, no real company names.**
- Suggested seed corpus (~6–10 docs): a fictional payer prior-auth manual, a clinical policy on imaging referrals, 2–3 ops SOPs (referral intake, discharge follow-up, claim resubmission), and 1–2 synthetic patient records.
- Keep `text` as normalized plain text; offsets in Epic 1.2 index into this exact string.

---

## Story 1.2 — Chunk documents with offset tracking

**As an** engineer, **I want** documents split into overlapping, offset-tracked chunks, **so that** a citation can point back to an exact passage in the source.

**Acceptance criteria**
- [ ] Chunks target ~800 tokens with ~120-token overlap; splitting prefers heading/sentence boundaries.
- [ ] Each `Chunk` records `id` (`${documentId}#${ordinal}`), `documentId`, `ordinal`, `startOffset`, `endOffset`, `text`.
- [ ] Invariant test: `chunk.text === document.text.slice(chunk.startOffset, chunk.endOffset)` for every chunk.
- [ ] Chunking is deterministic for a given document + config.

**Technical notes**
- Module: `apps/api/src/rag/chunker.ts` → `chunk(doc, config): Chunk[]`.
- Token estimate ≈ chars/4 (same heuristic DocFlow uses) — no tokenizer dependency needed for the demo.
- Split on paragraph/heading boundaries first; only hard-split a paragraph that exceeds the target. Overlap = re-include the trailing ~120 tokens of the previous chunk, **but keep offsets pointing at the true source positions** (overlap means adjacent chunk ranges intersect — that's fine and expected).
- Unit test with a fixed multi-paragraph fixture asserting offsets + the slice invariant.

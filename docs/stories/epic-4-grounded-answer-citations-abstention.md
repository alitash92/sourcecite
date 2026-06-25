# Epic 4 — Grounded answer, citations & abstention (the core)

**Goal:** the trust behavior — cite or abstain, never fabricate. This is the product.
**Depends on:** Epic 3 (retrieved + re-ranked context).
**Unblocks:** Epic 5 (UI renders these), Epic 6 (eval scores these).

---

## Story 4.1 — Generate a grounded, cited answer

**As a** user, **I want** an answer built only from the retrieved passages with citations, **so that** I can verify it and trust it.

**Acceptance criteria**
- [ ] `POST /api/ask` `{ corpusId, question }` returns `{ type: 'answer', answer, citations[], confidence, retrieved[], model }`.
- [ ] `answer` text carries inline citation markers (`[1]`, `[2]`, …) matching `citations[].index`.
- [ ] Each `Citation` resolves to a retrieved chunk and carries `chunkId`, `documentId`, `documentTitle`, `quote`, `startOffset`, `endOffset`.
- [ ] **Mock:** answer + citations replayed from `fixtures/answers/` keyed by question.
- [ ] **Real:** `OpenAIAnswerer` produces schema-enforced JSON from query + retrieved context **only**, `temperature: 0`.

**Technical notes**
- `apps/api/src/rag/answerer.interface.ts`, `answerer.mock.ts`, `answerer.openai.ts`.
- `interface Answerer { answer(query, retrieved): Promise<Answer> }` (`Answer` union from architecture §4).
- Real prompt: system instruction = "Answer ONLY from the provided context; cite each claim by chunk index; if the context does not support an answer, say so." Request strict JSON schema (Zod-validated); fall back to `json_object` mode; 3× retry with backoff on 429.
- Mock fixture: `fixtures/answers/<corpusId>.json` → `{ [questionText]: Answer }`, recorded by `scripts/record.ts`.

---

## Story 4.2 — Citation-faithfulness gate

**As a** compliance lead, **I want** the system to refuse to surface a claim that isn't backed by a cited passage, **so that** answers can't drift beyond the sources.

**Acceptance criteria**
- [ ] Pure `checkFaithfulness(answer, citations, retrieved): { ok: boolean; reason?: string }`.
- [ ] Verifies each citation's `quote` actually occurs in its referenced chunk's text, and that every claim-bearing sentence has ≥1 citation marker.
- [ ] On failure, `pipeline.ask()` converts the response to an abstention (Story 4.3) — the unfaithful answer is **never** returned.
- [ ] Unit-tested: a supported case passes; a fabricated-claim case (quote not in chunk, or an uncited sentence) is caught and abstains.

**Technical notes**
- `apps/api/src/rag/faithfulness.ts` — pure, no I/O. Quote check = normalized substring match (collapse whitespace, case-insensitive) against the cited chunk's text. This is the central correctness property (NFR-4); keep it small and well-tested, like DocFlow's `route()`.

---

## Story 4.3 — Honest abstention on unsupported questions

**As a** user, **I want** a clear "the documents don't cover this" when the corpus can't answer, **so that** I'm never misled by a confident guess.

**Acceptance criteria**
- [ ] When top retrieval similarity < relevance floor, **or** the faithfulness gate fails, `POST /api/ask` returns `{ type: 'abstain', reason, confidence, retrieved[], model }`.
- [ ] The retrieved chunks are still returned so the user sees what *was* found.
- [ ] An adversarial out-of-corpus question (from the eval set) triggers abstention.
- [ ] In mock mode, a question with no recorded answer abstains (never invents one).

**Technical notes**
- Relevance floor is a tunable constant (e.g. top score < 0.2 → abstain); document it. Abstention is a normal response type, **not** an HTTP error.

---

## Story 4.4 — Confidence & sources signal

**As an** evaluator, **I want** each response to report confidence and the sources used, **so that** I can gauge how much to trust it.

**Acceptance criteria**
- [ ] Every response includes `confidence` ∈ [0,1], derived deterministically from retrieval similarity + faithfulness outcome.
- [ ] The response exposes the count/list of sources actually used (distinct documents behind the citations).
- [ ] Confidence derivation is unit-tested.

**Technical notes**
- `apps/api/src/rag/confidence.ts` — e.g. blend top-n mean similarity with a faithfulness factor; abstentions get a low confidence. Pure + tested.

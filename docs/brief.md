# Project Brief — SourceCite

**Grounded answers from your clinical document corpus — with citations, or an honest "I don't know."**

| | |
|---|---|
| **Author** | Analyst (BMAD planning phase) |
| **Status** | Brief — planning artifact, pre-build |
| **Domain** | Healthcare operations document intelligence |
| **Working name** | "Lumen" (proposed); **recommended: SourceCite** (veritas + index) |
| **Data** | Synthetic fixtures only — fictional policies/payers/patients, no real PHI, no real company names |
| **Portfolio role** | Companion to the flagship DocFlow AI. DocFlow **extracts** structured fields from incoming documents; SourceCite lets ops teams **ask questions across** a standing corpus of those documents. One vertical, two complementary products. |

> Honesty note (carried through every artifact): this brief describes a buildable
> system. Nothing here fabricates accuracy benchmarks, customers, or live metrics.
> Where a number would normally appear (retrieval quality, latency), the plan calls
> for it to be **computed at runtime from committed fixtures** or framed explicitly
> as a modeled engagement result — never typed into the UI.

---

## 1. Problem statement

Clinic operations, care-coordination, and billing teams make decisions all day that
are *governed by documents they cannot quickly search*: payer-specific prior-auth
criteria, clinical policies, standard operating procedures (SOPs), benefit rules,
and patient records. The authoritative answer to "does this payer require a PCP
referral for an out-of-network MRI?" exists — buried across a 40-page payer manual,
a policy PDF, and an internal SOP — but finding it means a human reading three
documents, and getting it wrong means a denied claim, a delayed authorization, or a
compliance exposure.

Two failure modes dominate:

1. **The search problem.** Keyword search over a document store returns *documents*,
   not *answers*. Staff still have to read and synthesize, so the slow manual step
   is only moved, not removed.
2. **The trust problem.** A generic LLM chatbot pointed at these documents will
   answer fluently even when the corpus does **not** support the answer — a
   confidently-wrong prior-auth requirement is worse than no answer at all. In a
   clinical/billing context, an ungrounded answer is a liability, not a feature.

The unmet need is a question-answering layer that is **grounded** (every answer
traces to exact source passages), **honest** (it abstains — "I don't know / not
covered by these documents" — when the corpus doesn't support an answer), and
**auditable** (a reviewer can see *why* it answered what it did).

---

## 2. Target users & their pain

| User | What they do today | Pain | What SourceCite gives them |
|---|---|---|---|
| **Prior-authorization / utilization-mgmt coordinator** | Reads payer manuals + internal criteria to decide if a service needs auth and what to submit | Each payer differs; manuals are long; the wrong answer = denial/rework | Ask in natural language, get the rule **with the exact clause cited**; abstains if the payer manual in the corpus doesn't cover it |
| **Care coordinator** | Looks up SOPs, discharge protocols, referral pathways | Tribal knowledge; SOPs scattered; new staff onboard slowly | Single ask-box over all SOPs; cited answer plus the source passage to confirm |
| **Billing / claims specialist** | Cross-references coding rules, benefit/coverage docs | Conflicting/overlapping rules; "where does it say that?" | Answer + citation; conflicting sources surfaced rather than averaged away |
| **Compliance / quality lead** | Audits whether staff followed documented policy | No trail showing which document an answer came from | Every answer carries citations + retrieved-passage provenance — an audit trail |
| **Ops / engineering lead (evaluator)** | Decides whether to trust/deploy the tool | Black-box chatbots; no way to see retrieval | Glass-box "show sources / confidence / what was retrieved" surface; mock-mode demo runnable with no key |

---

## 3. Goals & success metrics

**Product goals**

- **G1 — Grounded answers.** Every answer the system gives is backed by citations to
  specific source passages the user can open and verify.
- **G2 — Honest abstention.** When the retrieved context does not support an answer,
  the system says so plainly instead of guessing. This is the headline behavior.
- **G3 — Transparency.** The user can always see *what was retrieved* and *how
  confident* the system is — retrieval is not hidden behind the answer.
- **G4 — One coherent portfolio story.** Reads as the natural sequel to DocFlow:
  same vertical, same stack, same mock-first/real-mode discipline, same honesty bar.

**Success metrics** — *measured against a committed, synthetic evaluation set so the
numbers are reproducible from the repo, never hand-typed:*

| Metric | Target | How it's measured |
|---|---|---|
| **Citation coverage** | 100% of non-abstaining answers carry ≥1 citation that contains the answer span | Eval harness checks every answered Q has a grounding citation in the committed Q&A set |
| **Abstention correctness** | On a held-out set of "unanswerable" questions, the system abstains (does not fabricate) | Eval set includes adversarial out-of-corpus questions; score = abstain rate on them |
| **Retrieval hit rate (recall@k)** | The gold passage appears in top-k retrieved chunks for answerable questions | Computed by the eval harness over labeled Q→gold-chunk pairs |
| **Demo is key-free** | The public demo runs end-to-end with no API key | Mock mode default; CI runs the demo offline |

> These are computed by a committed eval harness over a synthetic Q&A set
> (`fixtures/eval/`). They are honest, reproducible properties of *this corpus*, not
> a claim about real-world clinical accuracy.

---

## 4. Scope

### MVP (in scope)

- **Corpus ingestion** of synthetic healthcare-ops documents (policies, payer/prior-
  auth criteria, SOPs, sample patient records) from committed fixtures, plus an
  upload path in real mode.
- **RAG pipeline:** chunk → embed → store (file-based vector index) → retrieve →
  generate-with-citations → abstain-when-unsupported.
- **Chat UI** with a corpus selector, an answer pane that renders inline citation
  chips, a **source panel** that opens the cited passage with the relevant span
  highlighted, and a visible confidence / "sources used" indicator.
- **Anti-hallucination / abstention** as a first-class, tested behavior.
- **Mock mode (default, key-free):** pre-computed embeddings + canned retrievals +
  recorded answers replayed from fixtures. **Real mode** (`OPENAI_API_KEY`): live
  embeddings + live grounded generation behind the same seams.
- **Marketing landing + guided demo** surface, in the DocFlow style.
- **Eval harness** over the synthetic Q&A set (citation coverage, abstention,
  recall@k).

### Out of scope (MVP)

- Real authentication / RBAC / multi-tenant isolation (a demo "session" gateway only,
  like DocFlow — explicitly labeled, not real auth).
- Live connectors to EHR / SharePoint / Google Drive / S3 (documented seams only;
  mock replay ships).
- A managed/clustered vector database (file-based index ships; pgvector / managed
  vector store is the documented scale path).
- Conversational memory across long multi-turn dialogues / agentic tool-use beyond
  single-question RAG with optional query rewrite.
- Fine-tuning, model training, or a learned re-ranker (a lexical/heuristic re-rank
  step is in scope; a cross-encoder re-ranker is a documented option).
- Real PHI, real payers, or real company names — synthetic data only, always.
- Write-back to any downstream system.

---

## 5. Competitive / positioning note

The market splits into (a) generic "chat-with-PDF" tools and enterprise RAG
chatbots, and (b) horizontal enterprise search. Both under-serve the trust
requirement of clinical/billing work: they answer fluently and rarely abstain, and
they surface a document link rather than the **exact passage** that justifies the
answer.

**SourceCite's wedge is the trust posture, not the RAG plumbing.** Three positioning
pillars, each demonstrable in the demo:

1. **Citations to the exact passage**, with the span highlighted — not just a
   document link.
2. **Abstention as a feature** — "the documents don't cover this" is a correct,
   designed answer, shown alongside what *was* retrieved.
3. **Glass-box retrieval** — the user sees the retrieved chunks and a confidence
   signal, so the answer is auditable.

This mirrors DocFlow's thesis (DocFlow: "auto-route only what crosses a defensible
confidence bar"; SourceCite: "answer only what the corpus defensibly supports"), giving
the portfolio one coherent point of view on trustworthy clinical AI.

---

## 6. Risks & assumptions

**Risks**

- **R1 — Hallucination despite RAG.** A model can still answer beyond its context.
  *Mitigation:* a strict grounding prompt + a post-generation **citation-faithfulness
  check** (every claim must map to a retrieved chunk; if not, abstain), plus an
  eval set of adversarial unanswerable questions.
- **R2 — Retrieval misses the gold passage** (chunking too coarse/fine, poor
  embeddings). *Mitigation:* tuned chunk size + overlap, top-k with a lexical
  re-rank pass, and a recall@k metric in the eval harness to catch regressions.
- **R3 — Mock fixtures drift from real behavior**, making the demo misleading.
  *Mitigation:* fixtures are *recorded from a real run* in real mode; the seam is
  identical in both modes; README states plainly what is replayed.
- **R4 — Scope creep toward agents/memory.** *Mitigation:* MVP fixes single-question
  grounded RAG; multi-turn/agentic is explicitly out of scope.
- **R5 — Accidental PHI / real-org leakage** in fixtures. *Mitigation:* synthetic-
  only data rule; no real names; `.env` gitignored; keys from env only.

**Assumptions**

- A1 — Frontier embedding + chat models via the OpenAI-compatible chat-completions /
  embeddings APIs are available in real mode; copy stays provider-neutral ("frontier
  LLM / embedding model").
- A2 — Corpus scale for the demo is small (tens of documents), so a file-based
  in-process vector index is sufficient; pgvector/managed is the scale path.
- A3 — Deploys to the same Hetzner + PM2 + Caddy box as the rest of the portfolio,
  **in mock mode** (no key on the public box).
- A4 — The audience for this repo is technical evaluators / hiring managers; the demo
  must run offline and read as process-mature.

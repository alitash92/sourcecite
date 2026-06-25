# Epic 7 — Marketing landing & guided demo

**Goal:** the portfolio-facing surfaces, in the DocFlow style.
**Depends on:** Epic 5 components, Epic 4 ask flow (mock deps).

---

## Story 7.1 — Marketing landing

**As a** visitor, **I want** a landing page that explains the product and the trust pillars, **so that** I understand it before trying it.

**Acceptance criteria**
- [ ] Public `/` with: hero, a highlighted "Try the live demo" band, the problem statement, the **three trust pillars** (exact-passage citations · honest abstention · glass-box retrieval), a RAG "how it works" strip (ingest → chunk → embed → retrieve → cite/abstain), and CTAs.
- [ ] Express serves `index.html` for all non-API routes so deep links survive refresh (`/`, `/demo`, `/ask`).

**Technical notes**
- `apps/web/src/pages/Landing.tsx`, React Router 6. Match the visual register of the flagship; copy stays provider-neutral ("frontier LLM / embedding model") and makes no fabricated metric claims.

---

## Story 7.2 — Guided demo of the pipeline

**As a** visitor, **I want** a guided walkthrough that shows one question flow end-to-end, **so that** I can see retrieval, citation, and abstention without setup.

**Acceptance criteria**
- [ ] `/demo` runs one question through the real pipeline on mock deps, animating a stage rail: **embed query → retrieve → re-rank → ground → cite → answer**.
- [ ] The retrieved chunks (scored) and the resulting citations are shown live, reusing the Epic 5 `SourcePanel`/`CitationChip` components.
- [ ] A one-click **"ask an unanswerable question"** demonstrates abstention, showing the retrieved-but-insufficient chunks and the abstention card.
- [ ] A "What you're seeing" panel frames it as the real pipeline on replayed I/O. No signup, no key.
- [ ] Optional `?screenshot=1` freezes animations for clean screenshots (DocFlow parity).

**Technical notes**
- `apps/web/src/pages/Demo.tsx`. The centerpiece surface — open it first. Stage rail labels the technique behind each step (parity with DocFlow's `/demo`).

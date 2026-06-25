# Epic 5 — Chat UI & source highlighting

**Goal:** the glass-box ask surface — answer with citation chips, and a source panel that highlights the cited passage.
**Depends on:** Epic 4 (the `Answer` shape), `GET /api/documents/:id`.
**Unblocks:** Epic 7 (the guided demo reuses these components).

---

## Story 5.1 — Ask-box chat with citation chips

**As a** user, **I want** to type a question and get an answer with clickable citation chips, **so that** I can read the answer and jump to its sources.

**Acceptance criteria**
- [ ] `/ask` route: corpus selector + ask-box; submitting calls `POST /api/ask`.
- [ ] An `answer` response renders the text with inline numbered citation chips (`[1]`,`[2]`) that are clickable.
- [ ] An `abstain` response renders a distinct, clearly-worded `AbstentionCard` (not an error toast), still listing the retrieved sources.
- [ ] A `ConfidenceBadge` ("confidence X · N sources") shows for every response.
- [ ] Example-question shortcuts are offered, including **at least one that abstains**.

**Technical notes**
- `apps/web/src/pages/Ask.tsx`, components `ChatPane`, `CitationChip`, `AbstentionCard`, `ConfidenceBadge`.
- Parse inline `[n]` markers in `answer` and bind each to `citations[n-1]`. Keep the two `Answer` union shapes explicit in the component (discriminate on `type`).

---

## Story 5.2 — Source panel with passage highlighting

**As a** user, **I want** clicking a citation to open the source document with the cited passage highlighted, **so that** I can confirm the answer in context.

**Acceptance criteria**
- [ ] Clicking a citation chip opens a `SourcePanel` that loads the document via `GET /api/documents/:id`.
- [ ] The cited passage is highlighted at its `startOffset`/`endOffset`; the panel scrolls to it.
- [ ] Beneath the cited passage, the other retrieved chunks are listed (the glass-box retrieval view) with their scores.

**Technical notes**
- `apps/web/src/components/SourcePanel.tsx`. Highlight by slicing the document text at the citation offsets (pre / match / post) and wrapping the match — offsets come straight from the `Chunk`/`Citation` model, which is why Epic 1.2 tracks them.
- Render the retrieved chunks (scored) so the panel doubles as the retrieval transparency view used in the demo.

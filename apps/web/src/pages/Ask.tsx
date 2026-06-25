import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { fetchCorpora, fetchDocument, fetchHealth, postAsk } from '../api';
import type { Answer, CorpusMeta, DocumentFull } from '../api';
import { CATEGORIES, categoryById } from '../lib/categories';
import { getSession, signOut } from '../lib/session';

/* ── Answer-state ───────────────────────────────────────────── */
interface ResultState {
  question: string;
  answer?: Answer;
  error?: string;
  loading: boolean;
}

/* ── Render the answer text with inline numbered citation chips ──
   The model emits markers like "[1]" / "[2]" inline. We replace each with a
   clickable superscript chip that activates that citation. */
function AnswerBody({
  text,
  onCite,
  active,
}: {
  text: string;
  onCite: (idx: number) => void;
  active: number | null;
}) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <p className="ans-text">
      {parts.map((part, i) => {
        const m = part.match(/^\[(\d+)\]$/);
        if (m) {
          const idx = Number(m[1]);
          return (
            <button
              key={i}
              type="button"
              className={`cite-chip${active === idx ? ' active' : ''}`}
              onClick={() => onCite(idx)}
              aria-label={`View source ${idx}`}
            >
              {idx}
            </button>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </p>
  );
}

/* ── Full-document view with the cited passage highlighted ────── */
function HighlightedDoc({ doc, start, end }: { doc: DocumentFull; start: number; end: number }) {
  const text = doc.text;
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  return (
    <div className="src-doc-text">
      {text.slice(0, s)}
      <mark>{text.slice(s, e)}</mark>
      {text.slice(e)}
    </div>
  );
}

export default function Ask() {
  const navigate = useNavigate();
  const session = getSession();
  const [params, setParams] = useSearchParams();

  const [corpus, setCorpus] = useState<CorpusMeta | null>(null);
  const [mode, setMode] = useState('');
  const [categoryId, setCategoryId] = useState<string>(params.get('category') ?? '');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<ResultState | null>(null);
  const [activeCite, setActiveCite] = useState<number | null>(null);
  const [docCache, setDocCache] = useState<Map<string, DocumentFull>>(new Map());
  const [docLoading, setDocLoading] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const category = categoryById(categoryId);

  /* load corpus + health */
  useEffect(() => {
    fetchCorpora()
      .then((cs) => { if (cs[0]) setCorpus(cs[0]); })
      .catch(() => setCorpus({ id: 'clinical-ops', name: 'Clinical Operations Corpus', description: '' }));
    fetchHealth().then((h) => setMode(h.mode)).catch(() => setMode('mock'));
  }, []);

  const corpusId = corpus?.id ?? 'clinical-ops';

  const submit = useCallback(
    async (q: string) => {
      const text = q.trim();
      if (!text) return;
      setResult({ question: text, loading: true });
      setQuestion('');
      setActiveCite(null);
      if (inputRef.current) inputRef.current.style.height = '';
      try {
        const answer = await postAsk(corpusId, text);
        setResult({ question: text, loading: false, answer });
        /* auto-open the first citation's source for an answer-first feel */
        if (answer.type === 'answer' && answer.citations[0]) {
          setActiveCite(answer.citations[0].index);
        }
      } catch (err) {
        setResult({ question: text, loading: false, error: err instanceof Error ? err.message : 'Request failed' });
      }
    },
    [corpusId],
  );

  /* Honor ?q= from dashboard deep-links (run once corpus is known). */
  const qParam = params.get('q');
  useEffect(() => {
    if (qParam) {
      submit(qParam);
      const next = new URLSearchParams(params);
      next.delete('q');
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qParam, corpus]);

  /* fetch full doc for the active citation */
  const activeCitation = useMemo(() => {
    if (result?.answer?.type === 'answer' && activeCite !== null) {
      return result.answer.citations.find((c) => c.index === activeCite) ?? null;
    }
    return null;
  }, [result, activeCite]);

  useEffect(() => {
    if (!activeCitation) return;
    const id = activeCitation.documentId;
    if (docCache.has(id)) return;
    setDocLoading(true);
    fetchDocument(id)
      .then((doc) => setDocCache((prev) => new Map(prev).set(id, doc)))
      .catch(() => { /* fall back to quote-only */ })
      .finally(() => setDocLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCitation?.documentId]);

  function handleInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setQuestion(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  }
  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(question); }
  }
  function pickCategory(id: string) {
    setCategoryId(id);
    setCatMenuOpen(false);
    const next = new URLSearchParams(params);
    if (id) next.set('category', id); else next.delete('category');
    setParams(next, { replace: true });
  }
  function logout() { signOut(); navigate('/'); }

  const examples = category ? category.examples : CATEGORIES.flatMap((c) => c.examples).slice(0, 5);
  const activeDoc = activeCitation ? docCache.get(activeCitation.documentId) : undefined;

  return (
    <div className="ask">
      {/* App bar */}
      <header className="app-bar">
        <div className="shell app-bar-inner">
          <Link to="/dashboard" className="brand" aria-label="Back to categories">
            <div className="logo-mark" aria-hidden="true">SC</div>
            <span className="brand-text">SourceCite</span>
          </Link>
          <div className="app-bar-right">
            {mode && <span className="mode-badge">{mode} mode</span>}
            <Link to="/dashboard" className="btn ghost sm">&larr; Categories</Link>
            {session && <button className="btn ghost sm" onClick={logout}>Sign out</button>}
          </div>
        </div>
      </header>

      <main className="shell ask-main">
        {/* Ask box (with active category) */}
        <div className={`ask-box${inputFocused ? ' focused' : ''}`}>
          <div className="ask-scope">
            <span className="ask-scope-label">Asking in</span>
            <div className="cat-picker">
              <button
                className="cat-picker-btn"
                onClick={() => setCatMenuOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={catMenuOpen}
              >
                {category ? category.label : 'All categories'}
                <span className="cat-picker-caret" aria-hidden="true">▾</span>
              </button>
              {catMenuOpen && (
                <ul className="cat-menu" role="listbox">
                  <li>
                    <button role="option" aria-selected={!categoryId} onClick={() => pickCategory('')}>
                      All categories
                    </button>
                  </li>
                  {CATEGORIES.map((c) => (
                    <li key={c.id}>
                      <button role="option" aria-selected={categoryId === c.id} onClick={() => pickCategory(c.id)}>
                        {c.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="ask-input">
            <textarea
              ref={inputRef}
              value={question}
              onChange={handleInput}
              onKeyDown={handleKey}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              rows={1}
              placeholder={
                category
                  ? `Ask about ${category.label.toLowerCase()}…`
                  : 'Ask a question across the clinical corpus…'
              }
              aria-label="Ask a question"
            />
            <button
              className="btn primary ask-send"
              onClick={() => submit(question)}
              disabled={!question.trim() || result?.loading}
              aria-label="Ask"
            >
              {result?.loading ? <span className="spinner" /> : 'Ask'}
            </button>
          </div>
        </div>

        {/* ── No result yet → welcome + examples ── */}
        {!result && (
          <div className="ask-welcome">
            <h1 className="ask-welcome-title">
              {category ? category.label : 'Ask your clinical corpus'}
            </h1>
            <p className="ask-welcome-sub">
              {category ? category.blurb : 'Plain-language questions, grounded answers, every claim cited.'}
              {' '}Pick a working example below — answers come back with the source highlighted.
            </p>
            <div className="ex-list">
              {examples.map((ex, i) => (
                <button
                  key={i}
                  className={`ex-item${ex.abstain ? ' abstain' : ''}`}
                  onClick={() => submit(ex.text)}
                  title={ex.abstain ? 'Shows an honest abstention' : 'Working example'}
                >
                  <span className="ex-icon" aria-hidden="true">{ex.abstain ? '⚠' : '?'}</span>
                  <span>{ex.text}</span>
                </button>
              ))}
            </div>
            <p className="ex-hint">
              <span className="ex-dot working" /> Working example
              <span className="ex-dot abstaining" /> Honest abstention
            </p>
          </div>
        )}

        {/* ── Result ── */}
        {result && (
          <div className="ask-result">
            <h1 className="result-q">{result.question}</h1>

            {result.loading && (
              <div className="ans-skeleton" aria-live="polite" aria-busy="true">
                <div className="sk-head">
                  <span className="sk-badge" />
                  <span className="sk-spin"><span className="spinner dark" /> Retrieving passages and grounding the answer…</span>
                </div>
                <span className="sk-line w90" />
                <span className="sk-line w100" />
                <span className="sk-line w80" />
                <span className="sk-line w60" />
                <div className="sk-chips">
                  <span className="sk-chip" /><span className="sk-chip" />
                </div>
              </div>
            )}

            {result.error && (
              <div className="result-error" role="alert">⚠ {result.error}</div>
            )}

            {/* Answer — the hero */}
            {result.answer?.type === 'answer' && (
              <>
                <div className="ans-card">
                  <div className="ans-head">
                    <span className="ans-badge">Answer</span>
                    <span className="ans-meta">
                      grounded · {result.answer.citations.length} source
                      {result.answer.citations.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <AnswerBody text={result.answer.answer} onCite={setActiveCite} active={activeCite} />
                  <div className="ans-chips">
                    {result.answer.citations.map((c) => (
                      <button
                        key={c.index}
                        className={`src-chip${activeCite === c.index ? ' active' : ''}`}
                        onClick={() => setActiveCite(c.index)}
                      >
                        <span className="src-chip-n">{c.index}</span>
                        {c.documentTitle}
                      </button>
                    ))}
                  </div>
                  <div className="ans-foot">
                    Confidence {Math.round(result.answer.confidence * 100)}% ·
                    model <code>{result.answer.model}</code>
                  </div>
                </div>

                {/* Source passage view */}
                <div className="src-section">
                  <h2 className="src-heading">Sources</h2>
                  {activeCitation ? (
                    <div className="src-active">
                      <div className="src-active-head">
                        <span className="src-active-n">{activeCitation.index}</span>
                        {activeCitation.documentTitle}
                      </div>
                      {docLoading ? (
                        <div className="src-loading">Loading source document…</div>
                      ) : activeDoc ? (
                        <HighlightedDoc
                          doc={activeDoc}
                          start={activeCitation.startOffset}
                          end={activeCitation.endOffset}
                        />
                      ) : (
                        <p className="src-quote"><mark>{activeCitation.quote}</mark></p>
                      )}
                    </div>
                  ) : (
                    <p className="src-empty">Click a citation chip to see the exact passage.</p>
                  )}

                  {/* Retrieved chunks */}
                  {result.answer.retrieved.length > 0 && (
                    <div className="retrieved">
                      <div className="retrieved-label">
                        Retrieved passages ({result.answer.retrieved.length})
                      </div>
                      {result.answer.retrieved.map((rc, i) => (
                        <div className="retrieved-item" key={rc.chunk.id ?? i}>
                          <div className="retrieved-head">
                            <span>{rc.documentTitle} · chunk #{rc.chunk.ordinal + 1}</span>
                            <span className="retrieved-score">{Math.round(rc.score * 100)}%</span>
                          </div>
                          <div className="retrieved-text">{rc.chunk.text}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Abstain */}
            {result.answer?.type === 'abstain' && (
              <div className="abstain-card">
                <div className="abstain-head">
                  <span className="abstain-icon" aria-hidden="true">⚠</span>
                  Not in the records
                </div>
                <p className="abstain-text">{result.answer.reason}</p>
                <div className="ans-foot">
                  Best match {Math.round(result.answer.confidence * 100)}% ·
                  model <code>{result.answer.model}</code>
                </div>
                {result.answer.retrieved.length > 0 && (
                  <div className="retrieved">
                    <div className="retrieved-label">
                      Closest passages (below the support threshold)
                    </div>
                    {result.answer.retrieved.map((rc, i) => (
                      <div className="retrieved-item" key={rc.chunk.id ?? i}>
                        <div className="retrieved-head">
                          <span>{rc.documentTitle} · chunk #{rc.chunk.ordinal + 1}</span>
                          <span className="retrieved-score">{Math.round(rc.score * 100)}%</span>
                        </div>
                        <div className="retrieved-text">{rc.chunk.text}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Follow-up examples */}
            {result.answer && (
              <div className="followup">
                <span className="followup-label">Try another</span>
                <div className="followup-list">
                  {examples.map((ex, i) => (
                    <button key={i} className="followup-item" onClick={() => submit(ex.text)}>
                      {ex.text}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

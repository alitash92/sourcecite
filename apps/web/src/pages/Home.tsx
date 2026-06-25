import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { fetchCorpora, fetchDocument, fetchHealth, postAsk } from '../api';
import type { Answer, CorpusMeta, DocumentFull } from '../api';
import { CATEGORIES, categoryById } from '../lib/categories';
import { getSession, signOut } from '../lib/session';

/* ── Types ─────────────────────────────────────────────────────── */
interface ResultState {
  question: string;
  answer?: Answer;
  error?: string;
  loading: boolean;
}

/* ── Render answer text with inline citation chips ─────────────── */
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
    <p className="h-ans-text">
      {parts.map((part, i) => {
        const m = part.match(/^\[(\d+)\]$/);
        if (m) {
          const idx = Number(m[1]);
          return (
            <button
              key={i}
              type="button"
              className={`h-cite-chip${active === idx ? ' active' : ''}`}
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

/* ── Full-document view with cited passage highlighted ─────────── */
function HighlightedDoc({ doc, start, end }: { doc: DocumentFull; start: number; end: number }) {
  const text = doc.text;
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  return (
    <div className="h-src-doc-text">
      {text.slice(0, s)}
      <mark>{text.slice(s, e)}</mark>
      {text.slice(e)}
    </div>
  );
}

/* ── Category icon SVGs (inline, no CDN) ────────────────────────── */
function CatIcon({ id }: { id: string }) {
  const p = { viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true as const, width: 16, height: 16 };
  if (id === 'guidelines') return (
    <svg {...p}>
      <rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.6"/>
      <path d="M6 7h8M6 10h8M6 13h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
  if (id === 'payer') return (
    <svg {...p}>
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6"/>
      <path d="M10 6v1.5M10 12.5V14M8 9.5c0-.83.67-1.5 1.5-1.5h1a1.5 1.5 0 010 3h-1a1.5 1.5 0 000 3h1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
  if (id === 'sops') return (
    <svg {...p}>
      <path d="M4 4h8l4 4v8a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/>
      <path d="M12 4v4h4M7 9h6M7 12h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  );
  return (
    <svg {...p}>
      <circle cx="10" cy="7" r="3" stroke="currentColor" strokeWidth="1.6"/>
      <path d="M4 17c0-3.31 2.69-6 6-6s6 2.69 6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
  );
}

/* ── Main component ──────────────────────────────────────────────── */
export default function Home() {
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
  const [inputFocused, setInputFocused] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const category = categoryById(categoryId);

  /* Load corpus + health on mount */
  useEffect(() => {
    fetchCorpora()
      .then((cs) => { if (cs[0]) setCorpus(cs[0]); })
      .catch(() => setCorpus({ id: 'clinical-ops', name: 'Clinical Operations Corpus', description: '' }));
    fetchHealth().then((h) => setMode(h.mode)).catch(() => setMode('mock'));
  }, []);

  const corpusId = corpus?.id ?? 'clinical-ops';

  /* Submit a question to the API */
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
        if (answer.type === 'answer' && answer.citations[0]) {
          setActiveCite(answer.citations[0].index);
        }
      } catch (err) {
        setResult({ question: text, loading: false, error: err instanceof Error ? err.message : 'Request failed' });
      }
    },
    [corpusId],
  );

  /* Honor ?q= deep-links */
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

  /* Resolve active citation */
  const activeCitation = useMemo(() => {
    if (result?.answer?.type === 'answer' && activeCite !== null) {
      return result.answer.citations.find((c) => c.index === activeCite) ?? null;
    }
    return null;
  }, [result, activeCite]);

  /* Fetch full document for citation */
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
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }
  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(question); }
  }
  function pickCategory(id: string) {
    setCategoryId(id);
    const next = new URLSearchParams(params);
    if (id) next.set('category', id); else next.delete('category');
    setParams(next, { replace: true });
  }
  function clearResult() {
    setResult(null);
    setActiveCite(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  }
  function logout() { signOut(); navigate('/signin'); }

  const examples = category ? category.examples : CATEGORIES.flatMap((c) => c.examples).slice(0, 5);
  const activeDoc = activeCitation ? docCache.get(activeCitation.documentId) : undefined;
  const isAnswerState = result !== null;

  return (
    <div className="h-root">
      {/* ── Top bar ─────────────────────────────────────────────── */}
      <header className="h-topbar">
        <div className="h-topbar-inner">
          <Link to="/" className="brand" aria-label="SourceCite home" onClick={clearResult}>
            <div className="logo-mark" aria-hidden="true">SC</div>
            <span className="brand-text">SourceCite</span>
          </Link>
          <div className="h-topbar-right">
            {mode && (
              <span className="h-status" title="System operational">
                <span className="h-status-dot" aria-hidden="true" />
                Live
              </span>
            )}
            {session && <span className="h-user">{session.email}</span>}
            <button className="btn ghost sm" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>

      {/* ── Main: centered home OR answer state ─────────────────── */}
      <main className={`h-main${isAnswerState ? ' answer-mode' : ' search-mode'}`}>

        {/* ═══ CENTERED SEARCH HOME ════════════════════════════════ */}
        {!isAnswerState && (
          <div className="h-center">
            {/* Wordmark + tagline */}
            <div className="h-hero">
              <div className="h-hero-mark" aria-hidden="true">SC</div>
              <h1 className="h-wordmark">SourceCite</h1>
              <p className="h-tagline">Ask your clinical records. Get answers you can cite.</p>
            </div>

            {/* Ask box */}
            <div className={`h-askbox${inputFocused ? ' focused' : ''}`}>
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
                aria-label="Ask a clinical question"
                autoFocus
              />
              <button
                className="btn primary h-ask-send"
                onClick={() => submit(question)}
                disabled={!question.trim()}
                aria-label="Ask"
              >
                Ask
              </button>
            </div>

            {/* Category pills */}
            <div className="h-cat-row" role="group" aria-label="Scope question to category">
              <button
                className={`h-cat-pill${!categoryId ? ' active' : ''}`}
                onClick={() => pickCategory('')}
              >
                All
              </button>
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  className={`h-cat-pill${categoryId === c.id ? ' active' : ''}`}
                  onClick={() => pickCategory(c.id)}
                >
                  <CatIcon id={c.id} />
                  {c.label}
                </button>
              ))}
            </div>

            {/* Example questions */}
            <div className="h-examples">
              <p className="h-examples-label">Try an example</p>
              <div className="h-example-chips">
                {examples.map((ex, i) => (
                  <button
                    key={i}
                    className={`h-example-chip${ex.abstain ? ' abstain' : ''}`}
                    onClick={() => submit(ex.text)}
                    title={ex.abstain ? 'Shows an honest abstention' : 'Working example'}
                  >
                    {ex.text}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ═══ ANSWER STATE ════════════════════════════════════════ */}
        {isAnswerState && (
          <div className="h-answer-wrap">
            {/* Ask box (compact, at top) */}
            <div className="h-answer-ask-row">
              <div className={`h-askbox compact${inputFocused ? ' focused' : ''}`}>
                <textarea
                  ref={inputRef}
                  value={question}
                  onChange={handleInput}
                  onKeyDown={handleKey}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  rows={1}
                  placeholder="Ask another question…"
                  aria-label="Ask another question"
                />
                <button
                  className="btn primary h-ask-send"
                  onClick={() => submit(question)}
                  disabled={!question.trim() || result?.loading}
                  aria-label="Ask"
                >
                  {result?.loading ? <span className="spinner" /> : 'Ask'}
                </button>
              </div>
              <button className="btn ghost sm h-clear-btn" onClick={clearResult} aria-label="New search">
                ← New search
              </button>
            </div>

            {/* Category pills (compact) */}
            <div className="h-cat-row compact" role="group" aria-label="Scope">
              <button className={`h-cat-pill${!categoryId ? ' active' : ''}`} onClick={() => pickCategory('')}>All</button>
              {CATEGORIES.map((c) => (
                <button key={c.id} className={`h-cat-pill${categoryId === c.id ? ' active' : ''}`} onClick={() => pickCategory(c.id)}>
                  <CatIcon id={c.id} />
                  {c.label}
                </button>
              ))}
            </div>

            {/* Question heading */}
            <h1 className="h-result-q">{result.question}</h1>

            {/* Loading skeleton */}
            {result.loading && (
              <div className="h-skeleton" aria-live="polite" aria-busy="true">
                <div className="h-sk-head">
                  <span className="h-sk-badge" />
                  <span className="h-sk-label">
                    <span className="spinner dark" /> Retrieving passages and grounding the answer…
                  </span>
                </div>
                <span className="h-sk-line w90" />
                <span className="h-sk-line w100" />
                <span className="h-sk-line w75" />
                <span className="h-sk-line w55" />
                <div className="h-sk-chips">
                  <span className="h-sk-chip" /><span className="h-sk-chip" />
                </div>
              </div>
            )}

            {/* Error */}
            {result.error && (
              <div className="h-error" role="alert">⚠ {result.error}</div>
            )}

            {/* Answer card */}
            {result.answer?.type === 'answer' && (
              <>
                <div className="h-ans-card">
                  <div className="h-ans-head">
                    <span className="h-ans-badge">Answer</span>
                    <span className="h-ans-meta">
                      grounded · {result.answer.citations.length} source{result.answer.citations.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <AnswerBody text={result.answer.answer} onCite={setActiveCite} active={activeCite} />
                  <div className="h-src-chips">
                    {result.answer.citations.map((c) => (
                      <button
                        key={c.index}
                        className={`h-src-chip${activeCite === c.index ? ' active' : ''}`}
                        onClick={() => setActiveCite(c.index)}
                      >
                        <span className="h-src-chip-n">{c.index}</span>
                        {c.documentTitle}
                      </button>
                    ))}
                  </div>
                  <div className="h-ans-foot">
                    Confidence {Math.round(result.answer.confidence * 100)}% ·
                    model <code>{result.answer.model}</code>
                  </div>
                </div>

                {/* Source section */}
                <div className="h-src-section">
                  <h2 className="h-src-heading">Sources</h2>
                  {activeCitation ? (
                    <div className="h-src-active">
                      <div className="h-src-active-head">
                        <span className="h-src-n">{activeCitation.index}</span>
                        {activeCitation.documentTitle}
                      </div>
                      {docLoading ? (
                        <div className="h-src-loading">Loading source document…</div>
                      ) : activeDoc ? (
                        <HighlightedDoc
                          doc={activeDoc}
                          start={activeCitation.startOffset}
                          end={activeCitation.endOffset}
                        />
                      ) : (
                        <p className="h-src-quote"><mark>{activeCitation.quote}</mark></p>
                      )}
                    </div>
                  ) : (
                    <p className="h-src-empty">Click a citation chip above to see the exact passage.</p>
                  )}

                  {result.answer.retrieved.length > 0 && (
                    <div className="h-retrieved">
                      <div className="h-retrieved-label">
                        Retrieved passages ({result.answer.retrieved.length})
                      </div>
                      {result.answer.retrieved.map((rc, i) => (
                        <div className="h-retrieved-item" key={rc.chunk.id ?? i}>
                          <div className="h-retrieved-head">
                            <span>{rc.documentTitle} · chunk #{rc.chunk.ordinal + 1}</span>
                            <span className="h-retrieved-score">{Math.round(rc.score * 100)}%</span>
                          </div>
                          <div className="h-retrieved-text">{rc.chunk.text}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Abstain card */}
            {result.answer?.type === 'abstain' && (
              <div className="h-abstain-card">
                <div className="h-abstain-head">
                  <svg viewBox="0 0 20 20" fill="none" width="18" height="18" aria-hidden="true">
                    <path d="M10 3L18 17H2L10 3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
                    <path d="M10 9v3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                    <circle cx="10" cy="15" r="0.8" fill="currentColor"/>
                  </svg>
                  Not in the records
                </div>
                <p className="h-abstain-text">{result.answer.reason}</p>
                <div className="h-ans-foot">
                  Best match {Math.round(result.answer.confidence * 100)}% ·
                  model <code>{result.answer.model}</code>
                </div>
                {result.answer.retrieved.length > 0 && (
                  <div className="h-retrieved">
                    <div className="h-retrieved-label">
                      Closest passages (below the support threshold)
                    </div>
                    {result.answer.retrieved.map((rc, i) => (
                      <div className="h-retrieved-item" key={rc.chunk.id ?? i}>
                        <div className="h-retrieved-head">
                          <span>{rc.documentTitle} · chunk #{rc.chunk.ordinal + 1}</span>
                          <span className="h-retrieved-score">{Math.round(rc.score * 100)}%</span>
                        </div>
                        <div className="h-retrieved-text">{rc.chunk.text}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Follow-up examples */}
            {result.answer && !result.loading && (
              <div className="h-followup">
                <span className="h-followup-label">Try another</span>
                <div className="h-followup-chips">
                  {examples.map((ex, i) => (
                    <button key={i} className="h-followup-chip" onClick={() => submit(ex.text)}>
                      {ex.text}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="h-footer">
        <span>SourceCite</span>
        <span className="h-footer-sep">·</span>
        <span>Demo environment · synthetic data only · no real PHI</span>
      </footer>
    </div>
  );
}

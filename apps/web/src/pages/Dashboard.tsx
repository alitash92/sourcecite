import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchCorpora, fetchDocuments, fetchHealth } from '../api';
import type { CorpusMeta, DocumentMeta } from '../api';
import { CATEGORIES, SAMPLE_QUESTIONS, countForCategory } from '../lib/categories';
import { getSession, signOut } from '../lib/session';
import CategoryIcon from '../components/CategoryIcon';

const CAT_TONE: Record<string, string> = {
  guidelines: 'tone-indigo',
  payer: 'tone-gold',
  sops: 'tone-teal',
  records: 'tone-rose',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const session = getSession();
  const [docs, setDocs] = useState<DocumentMeta[]>([]);
  const [corpus, setCorpus] = useState<CorpusMeta | null>(null);
  const [mode, setMode] = useState<string>('');

  useEffect(() => {
    fetchCorpora()
      .then((cs) => {
        if (cs.length === 0) return;
        setCorpus(cs[0]);
        return fetchDocuments(cs[0].id).then(setDocs);
      })
      .catch(() => { /* offline: cards still render with descriptors, count hidden */ });
    fetchHealth().then((h) => setMode(h.mode)).catch(() => setMode('mock'));
  }, []);

  const totalDocs = docs.length;
  const greeting = useMemo(() => session?.name?.trim() || 'there', [session]);

  function openCategory(id: string) {
    navigate(`/ask?category=${id}`);
  }

  function logout() {
    signOut();
    navigate('/');
  }

  return (
    <div className="dash">
      <div className="dash-bg" aria-hidden="true">
        <span className="aurora-blob a1" /><span className="aurora-blob a2" />
      </div>
      {/* Top app bar */}
      <header className="app-bar">
        <div className="shell app-bar-inner">
          <Link to="/dashboard" className="brand" aria-label="SourceCite home">
            <div className="logo-mark" aria-hidden="true">SC</div>
            <span className="brand-text">SourceCite</span>
          </Link>
          <div className="app-bar-right">
            {mode && <span className="mode-badge">{mode} mode</span>}
            {session && <span className="app-user">{session.email}</span>}
            <button className="btn ghost sm" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>

      <main className="shell dash-main">
        <div className="dash-head">
          <span className="eyebrow"><span className="dot" /> Categories</span>
          <h1 className="dash-title">Welcome back, {greeting}.</h1>
          <p className="dash-sub">
            Pick a category of clinical documents to scope your question.
            {corpus ? (
              <> Corpus: <strong>{corpus.name}</strong>
                {totalDocs > 0 && <> · {totalDocs} documents</>}.</>
            ) : null}
          </p>
        </div>

        {/* Category cards */}
        <div className="cat-grid">
          {CATEGORIES.map((cat, i) => {
            const count = countForCategory(cat, docs);
            return (
              <button
                key={cat.id}
                className={`cat-card ${CAT_TONE[cat.id] ?? 'tone-indigo'}`}
                onClick={() => openCategory(cat.id)}
                aria-label={`Open ${cat.label}`}
                style={{ ['--enter-delay' as string]: `${i * 90}ms` }}
              >
                <div className="cat-card-glow" aria-hidden="true" />
                <div className="cat-card-top">
                  <div className="cat-icon"><CategoryIcon id={cat.id} /></div>
                  <span className="cat-count">
                    {totalDocs > 0 ? `${count} doc${count === 1 ? '' : 's'}` : 'View'}
                  </span>
                </div>
                <h3 className="cat-label">{cat.label}</h3>
                <p className="cat-blurb">{cat.blurb}</p>
                <div className="cat-example">
                  <span className="cat-example-q">e.g. &ldquo;{cat.examples[0].text}&rdquo;</span>
                  <span className="cat-arrow" aria-hidden="true">&rarr;</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Recent / example questions */}
        <section className="dash-recent">
          <h2 className="dash-recent-title">Try a question</h2>
          <p className="dash-recent-sub">
            These work in the key-free demo. The flagged one shows an honest
            abstention when the corpus can&rsquo;t support an answer.
          </p>
          <div className="recent-list">
            {SAMPLE_QUESTIONS.map((q, i) => (
              <Link
                key={i}
                to={`/ask?q=${encodeURIComponent(q.text)}`}
                className={`recent-item${q.abstain ? ' abstain' : ''}`}
              >
                <span className="recent-icon" aria-hidden="true">{q.abstain ? '⚠' : '?'}</span>
                <span className="recent-text">{q.text}</span>
                <span className="recent-go" aria-hidden="true">&rarr;</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

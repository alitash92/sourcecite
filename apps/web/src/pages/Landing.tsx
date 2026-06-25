import { Link } from 'react-router-dom';
import Nav from '../components/Nav';
import Footer from '../components/Footer';
import LiveDemo from '../components/LiveDemo';
import KnowledgeGraph from '../components/KnowledgeGraph';
import CountUp from '../components/CountUp';
import CategoryIcon from '../components/CategoryIcon';
import { useReveal } from '../lib/useReveal';
import { CATEGORIES } from '../lib/categories';

/* ── Section data ───────────────────────────────────────────────────── */
const STEPS = [
  {
    n: '1', title: 'Ask', icon: 'ask',
    body: 'Type a plain-language question, scoped to a category of clinical documents.',
  },
  {
    n: '2', title: 'Retrieve', icon: 'retrieve',
    body: 'SourceCite finds the most relevant passages across the corpus you selected.',
  },
  {
    n: '3', title: 'Ground', icon: 'ground',
    body: 'A frontier model writes an answer using only those retrieved passages.',
  },
  {
    n: '4', title: 'Cite', icon: 'cite',
    body: 'Every claim links to its source — open the passage and see it highlighted.',
  },
];

const STATS = [
  { to: 2406, suffix: '', label: 'Indexed passages', sub: 'real vector index' },
  { to: 1536, suffix: '', label: 'Embedding dimensions', sub: 'per passage' },
  { to: 100, suffix: '%', label: 'Claims cited', sub: 'or it abstains', format: false },
  { to: 0, suffix: '', label: 'Hallucinated facts', sub: 'grounded only', format: false },
];

const FEATURES = [
  {
    title: 'Cites every claim',
    body: 'Answers carry inline numbered citations. Click one to open the source document with the exact passage highlighted in amber.',
    art: 'cite',
  },
  {
    title: 'Abstains honestly',
    body: 'If the corpus does not support an answer, SourceCite says so plainly instead of guessing. No invented facts, no fabricated confidence.',
    art: 'abstain',
  },
  {
    title: 'PHI-aware by design',
    body: 'Documents are organized into categories so teams query the right scope. This demo runs entirely on synthetic data — no real PHI.',
    art: 'shield',
  },
];

const FAQ = [
  {
    q: 'How is this different from a chatbot?',
    a: 'SourceCite only answers from the documents you point it at, and every sentence is traceable to a source passage. When the records do not cover a question, it abstains instead of improvising.',
  },
  {
    q: 'Does the demo use real patient data?',
    a: 'No. The entire corpus is synthetic — fictional payers, policies, SOPs, and a sample patient record. There is no real PHI, and no real company or payer names.',
  },
  {
    q: 'Do I need an API key to try it?',
    a: 'No. The demo runs key-free in mock mode using a lexical embedding fallback, so the example questions return real retrieved passages and real citations. In real mode the same seams swap in a frontier embedding model and LLM.',
  },
  {
    q: 'What happens when the answer is not in the records?',
    a: 'SourceCite returns an honest abstention that explains why the corpus does not cover the question — rather than producing a confident but unsupported answer.',
  },
];

/* small inline SVG per pipeline step */
function StepIcon({ icon }: { icon: string }) {
  const p = { viewBox: '0 0 32 32', fill: 'none', 'aria-hidden': true as const };
  if (icon === 'ask') return (
    <svg {...p}><path d="M7 9h18a3 3 0 013 3v8a3 3 0 01-3 3H14l-6 5v-5H7a3 3 0 01-3-3v-8a3 3 0 013-3z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M11 15h10M11 19h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
  );
  if (icon === 'retrieve') return (
    <svg {...p}><circle cx="14" cy="14" r="8" stroke="currentColor" strokeWidth="2" /><path d="M20 20l6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /><path d="M10 14h8M14 10v8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" /></svg>
  );
  if (icon === 'ground') return (
    <svg {...p}><rect x="6" y="5" width="20" height="22" rx="3" stroke="currentColor" strokeWidth="2" /><path d="M11 11h10M11 16h10M11 21h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
  );
  return (
    <svg {...p}><path d="M16 4l3.6 7.6 8.4 1-6 6 1.4 8.4L16 24l-7.4 3 1.4-8.4-6-6 8.4-1L16 4z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
  );
}

/* feature illustration */
function FeatureArt({ art }: { art: string }) {
  const p = { viewBox: '0 0 120 90', fill: 'none', 'aria-hidden': true as const, className: 'feat-art' };
  if (art === 'cite') return (
    <svg {...p}>
      <rect x="14" y="14" width="92" height="62" rx="8" fill="var(--panel)" stroke="var(--line)" strokeWidth="2" />
      <rect x="24" y="26" width="50" height="5" rx="2.5" fill="var(--accent-soft-2)" />
      <rect x="24" y="38" width="64" height="5" rx="2.5" fill="var(--ink-faint)" opacity="0.3" />
      <rect x="24" y="50" width="40" height="5" rx="2.5" fill="var(--mark)" />
      <g className="feat-cite">
        <circle cx="92" cy="40" r="9" fill="var(--gold-bright)" />
        <text x="92" y="44" textAnchor="middle" fontSize="11" fontWeight="800" fill="#2a2208" fontFamily="sans-serif">1</text>
      </g>
    </svg>
  );
  if (art === 'abstain') return (
    <svg {...p}>
      <circle cx="60" cy="45" r="28" fill="var(--amber-soft)" stroke="var(--amber-line)" strokeWidth="2" />
      <path d="M60 32v16" stroke="var(--amber)" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="60" cy="56" r="2.4" fill="var(--amber)" />
    </svg>
  );
  return (
    <svg {...p}>
      <path d="M60 16l22 7v14c0 13-9.2 24-22 28-12.8-4-22-15-22-28V23l22-7z"
        fill="var(--accent-soft)" stroke="var(--accent-line)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M50 44l7 7 13-15" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="feat-cite" />
    </svg>
  );
}

/* category preview palette */
const CAT_TONE: Record<string, string> = {
  guidelines: 'tone-indigo',
  payer: 'tone-gold',
  sops: 'tone-teal',
  records: 'tone-rose',
};

export default function Landing() {
  const how = useReveal<HTMLDivElement>();
  const stats = useReveal<HTMLDivElement>();
  const cats = useReveal<HTMLDivElement>();
  const feats = useReveal<HTMLDivElement>();

  return (
    <div className="page">
      <Nav />

      {/* ── Hero ─────────────────────────────────────────────── */}
      <header className="hero">
        {/* animated aurora background + floating papers */}
        <div className="aurora" aria-hidden="true">
          <span className="aurora-blob a1" />
          <span className="aurora-blob a2" />
          <span className="aurora-blob a3" />
        </div>
        <div className="hero-papers" aria-hidden="true">
          <span className="paper p1" /><span className="paper p2" />
          <span className="paper p3" /><span className="paper p4" />
        </div>

        <div className="shell hero-grid">
          <div className="hero-copy">
            <span className="eyebrow"><span className="dot" /> Clinical knowledge portal</span>
            <h1 className="hero-title">
              Ask your clinical records.<br />
              <span className="hero-title-accent">Get answers you can cite.</span>
            </h1>
            <p className="hero-sub">
              SourceCite lets care teams ask plain-language questions across clinical
              guidelines, payer policies, SOPs, and records — and get a confident
              answer grounded in the exact source passage. When the records do not
              support an answer, it says so.
            </p>
            <div className="hero-cta">
              <Link to="/signin" className="btn primary lg shimmer">Try the demo</Link>
              <a href="#how" className="btn secondary lg">See how it works</a>
            </div>
            <p className="hero-fineprint">
              Key-free demo &middot; synthetic data only &middot; no real PHI
            </p>
          </div>

          <div className="hero-visual">
            <KnowledgeGraph />
            <LiveDemo />
          </div>
        </div>
        <div className="hero-fade" aria-hidden="true" />
      </header>

      {/* ── How it works (animated pipeline) ─────────────────── */}
      <section id="how" className="section">
        <div className="shell">
          <div className="section-head center">
            <span className="eyebrow"><span className="dot" /> How it works</span>
            <h2 className="section-title">Ask &rarr; Retrieve &rarr; Ground &rarr; Cite</h2>
            <p className="section-lead">
              The answer is the hero. Sources are numbered, clickable, and always
              one tap away.
            </p>
          </div>
          <div className={`steps-rail reveal${how.shown ? ' in' : ''}`} ref={how.ref}>
            {STEPS.map((s, i) => (
              <div className="step-wrap" key={s.n}>
                <div className="step-card" style={{ ['--reveal-delay' as string]: `${i * 130}ms` }}>
                  <div className="step-icon"><StepIcon icon={s.icon} /></div>
                  <div className="step-n">{s.n}</div>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
                {i < STEPS.length - 1 && (
                  <svg className="step-arrow" viewBox="0 0 60 24" fill="none" aria-hidden="true">
                    <path className="step-arrow-line" d="M2 12h48" stroke="var(--accent-line)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="6 6" />
                    <path d="M48 6l8 6-8 6" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </svg>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats ────────────────────────────────────────────── */}
      <section className="section section-dark">
        <div className="aurora aurora-dark" aria-hidden="true">
          <span className="aurora-blob a1" /><span className="aurora-blob a2" />
        </div>
        <div className="shell">
          <div className="section-head center on-dark">
            <span className="eyebrow on-dark"><span className="dot" /> Built on real retrieval</span>
            <h2 className="section-title light">Grounded in a real vector index — not vibes</h2>
          </div>
          <div className={`stats-grid reveal${stats.shown ? ' in' : ''}`} ref={stats.ref}>
            {STATS.map((s, i) => (
              <div className="stat" key={s.label} style={{ ['--reveal-delay' as string]: `${i * 120}ms` }}>
                <div className="stat-num">
                  {stats.shown
                    ? <CountUp to={s.to} suffix={s.suffix} format={s.format !== false} />
                    : <span>0{s.suffix}</span>}
                </div>
                <div className="stat-label">{s.label}</div>
                <div className="stat-sub">{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Category preview ─────────────────────────────────── */}
      <section className="section section-tint">
        <div className="shell">
          <div className="section-head center">
            <span className="eyebrow"><span className="dot" /> Four scopes</span>
            <h2 className="section-title">One corpus, four lenses</h2>
            <p className="section-lead">Scope every question to the right kind of clinical document.</p>
          </div>
          <div className={`catpreview-grid reveal${cats.shown ? ' in' : ''}`} ref={cats.ref}>
            {CATEGORIES.map((c, i) => (
              <Link
                to="/signin"
                key={c.id}
                className={`catpreview ${CAT_TONE[c.id] ?? 'tone-indigo'}`}
                style={{ ['--reveal-delay' as string]: `${i * 110}ms` }}
              >
                <div className="catpreview-glow" aria-hidden="true" />
                <div className="catpreview-icon"><CategoryIcon id={c.id} /></div>
                <h3>{c.label}</h3>
                <p>{c.blurb}</p>
                <span className="catpreview-go">Explore &rarr;</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────── */}
      <section id="trust" className="section">
        <div className="shell">
          <div className="section-head center">
            <span className="eyebrow"><span className="dot" /> Trust &amp; security</span>
            <h2 className="section-title">Built to be checked, not trusted blindly</h2>
          </div>
          <div className={`feat-grid reveal${feats.shown ? ' in' : ''}`} ref={feats.ref}>
            {FEATURES.map((f, i) => (
              <div className="feat-card" key={f.title} style={{ ['--reveal-delay' as string]: `${i * 140}ms` }}>
                <div className="feat-art-wrap"><FeatureArt art={f.art} /></div>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────── */}
      <section id="faq" className="section section-tint">
        <div className="shell">
          <div className="section-head center">
            <span className="eyebrow"><span className="dot" /> FAQ</span>
            <h2 className="section-title">Questions, answered</h2>
          </div>
          <div className="faq-list">
            {FAQ.map((f) => (
              <details className="faq-item" key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────── */}
      <section className="cta">
        <div className="aurora aurora-dark" aria-hidden="true">
          <span className="aurora-blob a1" /><span className="aurora-blob a2" /><span className="aurora-blob a3" />
        </div>
        <div className="shell cta-inner">
          <h2>See it cite its sources</h2>
          <p>
            Pick a category, ask a question, and watch the answer come back with
            the exact passage highlighted. No setup, no API key.
          </p>
          <Link to="/signin" className="btn gold lg shimmer">Try the demo &rarr;</Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}

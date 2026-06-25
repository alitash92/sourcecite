import { useEffect, useRef, useState } from 'react';

/* LiveDemo — the auto-playing hero card. Replays the real cited-answer flow:
     1. a clinical question types in character-by-character
     2. the grounded answer reveals word-by-word
     3. citation chips [1] pop in with a bounce
     4. the source snippet slides up, cited text highlighted in amber
   Content is real corpus material (synthetic payer fixture) — no network call,
   matching the static SignatureCard it replaces. Honors reduced-motion by
   jumping straight to the finished state. */

const QUESTION = 'Does BlueCross Meridian require a referral for out-of-network MRI?';
const ANSWER =
  'Yes. Out-of-network MRI requires both a PCP referral and separate prior authorization. The referral must specify the clinical indication, and unauthorized out-of-network MRI is denied.';
const CITE_AFTER = [9, 23]; // word index after which a [1] chip appears

type Phase = 'typing' | 'thinking' | 'answering' | 'citing' | 'source' | 'done';

export default function LiveDemo() {
  const reduce =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [typed, setTyped] = useState(reduce ? QUESTION : '');
  const [phase, setPhase] = useState<Phase>(reduce ? 'done' : 'typing');
  const [words, setWords] = useState(reduce ? ANSWER.split(' ').length : 0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (reduce) return;
    const T = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };

    // 1 — typewriter
    let i = 0;
    const typeNext = () => {
      i += 1;
      setTyped(QUESTION.slice(0, i));
      if (i < QUESTION.length) T(typeNext, 26 + Math.random() * 34);
      else T(() => setPhase('thinking'), 420);
    };
    T(typeNext, 600);

    return () => { timers.current.forEach(clearTimeout); timers.current = []; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // phase machine after typing
  useEffect(() => {
    if (reduce) return;
    const T = (fn: () => void, ms: number) => { const id = setTimeout(fn, ms); timers.current.push(id); return id; };
    if (phase === 'thinking') {
      T(() => setPhase('answering'), 950);
    } else if (phase === 'answering') {
      const total = ANSWER.split(' ').length;
      let w = 0;
      const step = () => {
        w += 1;
        setWords(w);
        if (w < total) T(step, 70);
        else T(() => setPhase('citing'), 250);
      };
      T(step, 120);
    } else if (phase === 'citing') {
      T(() => setPhase('source'), 700);
    } else if (phase === 'source') {
      T(() => setPhase('done'), 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const answerWords = ANSWER.split(' ');
  const showAnswer = phase === 'answering' || phase === 'citing' || phase === 'source' || phase === 'done';
  const showChips = phase === 'citing' || phase === 'source' || phase === 'done';
  const showSource = phase === 'source' || phase === 'done';

  return (
    <div className="demo" aria-label="Example of a cited answer (auto-playing demo)">
      <div className="demo-card">
        {/* window chrome */}
        <div className="demo-chrome" aria-hidden="true">
          <span className="demo-dot" /><span className="demo-dot" /><span className="demo-dot" />
          <span className="demo-chrome-label">sourcecite · ask</span>
        </div>

        {/* Question (typewriter) */}
        <div className="demo-q">
          <span className="demo-q-icon" aria-hidden="true">?</span>
          <span className="demo-q-text">
            {typed}
            {phase === 'typing' && <span className="demo-caret" aria-hidden="true" />}
          </span>
        </div>

        {/* Thinking shimmer */}
        {phase === 'thinking' && (
          <div className="demo-thinking" aria-live="polite">
            <span className="demo-think-dot" /><span className="demo-think-dot" /><span className="demo-think-dot" />
            <span className="demo-think-label">Retrieving &amp; grounding…</span>
          </div>
        )}

        {/* Answer */}
        {showAnswer && (
          <>
            <div className="demo-answer-label">
              <span className="demo-badge">Grounded answer</span>
              <span className="demo-conf">Cited · verified</span>
            </div>
            <p className="demo-a">
              {answerWords.slice(0, words).map((w, idx) => (
                <span key={idx} className="demo-word" style={{ animationDelay: `${idx * 0.01}s` }}>
                  {w}{' '}
                  {showChips && CITE_AFTER.includes(idx) && (
                    <span className="demo-cite">1</span>
                  )}
                </span>
              ))}
            </p>
          </>
        )}

        {/* Citation chip row */}
        {showChips && (
          <div className="demo-chips">
            <span className="demo-chip">
              <span className="demo-chip-n">1</span> Payer Criteria — BlueCross Meridian
            </span>
          </div>
        )}

        {/* Source snippet (slides up) */}
        {showSource && (
          <div className="demo-src">
            <div className="demo-src-head">
              <span className="demo-src-n">1</span>
              Prior-Auth Rules · 1.1 Out-of-Network Imaging
            </div>
            <p className="demo-src-text">
              <mark>
                Out-of-network MRI requires BOTH a PCP referral AND separate prior
                authorization. The PCP referral must specify the clinical indication.
              </mark>{' '}
              Out-of-network MRI without authorization will be denied.
            </p>
          </div>
        )}
      </div>

      {/* soft stacked paper behind the card */}
      <div className="demo-shadow-1" aria-hidden="true" />
      <div className="demo-shadow-2" aria-hidden="true" />
    </div>
  );
}

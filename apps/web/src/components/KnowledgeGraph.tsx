/* Animated knowledge-graph / citation-network illustration.
   Pure inline SVG, animated entirely in CSS (see marketing.css → .kgraph).
   Document-node rectangles linked by pulsing citation edges, with a central
   "answer" node glowing in gold. Decorative only. */

export default function KnowledgeGraph() {
  // node positions on a 420×360 canvas
  const center = { x: 210, y: 182 };
  const docs = [
    { x: 64, y: 70, label: 'POLICY' },
    { x: 330, y: 56, label: 'PAYER' },
    { x: 360, y: 210, label: 'SOP' },
    { x: 250, y: 312, label: 'RECORD' },
    { x: 70, y: 268, label: 'PRIOR-AUTH' },
  ];

  return (
    <div className="kgraph" aria-hidden="true">
      <svg viewBox="0 0 420 360" className="kgraph-svg" role="presentation">
        <defs>
          <linearGradient id="kg-edge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--indigo-bright)" />
            <stop offset="100%" stopColor="var(--gold-bright)" />
          </linearGradient>
          <radialGradient id="kg-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--gold-bright)" />
            <stop offset="70%" stopColor="var(--gold)" />
            <stop offset="100%" stopColor="var(--gold-deep)" />
          </radialGradient>
          <filter id="kg-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* edges — animated stroke-dash flow toward the centre */}
        <g stroke="url(#kg-edge)" strokeWidth="2" fill="none" strokeLinecap="round">
          {docs.map((d, i) => (
            <line
              key={i}
              className="kg-edge"
              x1={d.x} y1={d.y} x2={center.x} y2={center.y}
              style={{ animationDelay: `${i * 0.5}s` }}
            />
          ))}
        </g>

        {/* document nodes — little paper cards */}
        {docs.map((d, i) => (
          <g key={d.label} className="kg-node" style={{ ['--i' as string]: i }}>
            <rect
              x={d.x - 26} y={d.y - 18} width="52" height="36" rx="6"
              fill="var(--panel)" stroke="var(--line-indigo)" strokeWidth="1.5"
            />
            <line x1={d.x - 16} y1={d.y - 7} x2={d.x + 16} y2={d.y - 7} stroke="var(--accent-line)" strokeWidth="2" strokeLinecap="round" />
            <line x1={d.x - 16} y1={d.y} x2={d.x + 10} y2={d.y} stroke="var(--accent-line)" strokeWidth="2" strokeLinecap="round" />
            <line x1={d.x - 16} y1={d.y + 7} x2={d.x + 14} y2={d.y + 7} stroke="var(--accent-line)" strokeWidth="2" strokeLinecap="round" />
            <circle
              className="kg-dot"
              cx={d.x + 24} cy={d.y - 16} r="4"
              fill="var(--gold-bright)"
              style={{ animationDelay: `${i * 0.4}s` }}
            />
          </g>
        ))}

        {/* central "answer" node — glowing gold core with a check */}
        <g className="kg-core" filter="url(#kg-glow)">
          <circle cx={center.x} cy={center.y} r="30" fill="url(#kg-core)" />
          <circle cx={center.x} cy={center.y} r="30" fill="none" stroke="var(--gold-bright)" strokeWidth="2" className="kg-core-ring" />
          <path
            d={`M${center.x - 12} ${center.y} l8 8 l16 -17`}
            fill="none" stroke="#2a2208" strokeWidth="3.5"
            strokeLinecap="round" strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

/* Inline SVG illustrations, one per category id. Decorative; sized by CSS.
   Use currentColor so each card can tint its own icon. */

export default function CategoryIcon({ id, className }: { id: string; className?: string }) {
  const common = {
    className,
    viewBox: '0 0 48 48',
    fill: 'none',
    'aria-hidden': true as const,
    role: 'presentation' as const,
  };
  switch (id) {
    case 'guidelines':
      // clipboard with check + pulse line
      return (
        <svg {...common}>
          <rect x="11" y="8" width="26" height="34" rx="4" stroke="currentColor" strokeWidth="2.2" />
          <rect x="18" y="5" width="12" height="7" rx="2.5" fill="currentColor" opacity="0.18" stroke="currentColor" strokeWidth="2.2" />
          <path d="M16 22l4 4 7-8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="cati-stroke" />
          <path d="M16 33h8m-8 4h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
        </svg>
      );
    case 'payer':
      // shield with currency / approval mark
      return (
        <svg {...common}>
          <path d="M24 5l15 5v10c0 9-6.4 16.6-15 19-8.6-2.4-15-10-15-19V10l15-5z"
            stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.10" />
          <path d="M17 23l5 5 9-10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="cati-stroke" />
        </svg>
      );
    case 'sops':
      // flow / pathway nodes
      return (
        <svg {...common}>
          <circle cx="11" cy="12" r="5" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="37" cy="24" r="5" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="11" cy="36" r="5" stroke="currentColor" strokeWidth="2.2" />
          <path d="M16 12h6a6 6 0 016 6v0M16 36h6a6 6 0 006-6v0" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="cati-stroke" />
          <circle cx="11" cy="12" r="2" fill="currentColor" />
          <circle cx="11" cy="36" r="2" fill="currentColor" />
        </svg>
      );
    case 'records':
      // patient record / heart pulse on a card
      return (
        <svg {...common}>
          <rect x="8" y="9" width="32" height="30" rx="4" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.08" />
          <circle cx="18" cy="19" r="3.5" stroke="currentColor" strokeWidth="2.2" />
          <path d="M12 31c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M28 22h7m-7 5h5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
          <path d="M28 16h8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="24" cy="24" r="16" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      );
  }
}

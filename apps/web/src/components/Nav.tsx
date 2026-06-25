import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function Nav() {
  const [open, setOpen] = useState(false);
  return (
    <nav className="nav" role="navigation" aria-label="Main navigation">
      <div className="shell nav-inner">
        <Link to="/" className="brand" aria-label="SourceCite home" onClick={() => setOpen(false)}>
          <div className="logo-mark" aria-hidden="true">SC</div>
          <span className="brand-text">SourceCite</span>
        </Link>

        <div className={`nav-links${open ? ' open' : ''}`}>
          <a href="/#how" onClick={() => setOpen(false)}>How it works</a>
          <a href="/#who" onClick={() => setOpen(false)}>Who it's for</a>
          <a href="/#trust" onClick={() => setOpen(false)}>Trust</a>
          <a href="/#faq" onClick={() => setOpen(false)}>FAQ</a>
          <Link to="/signin" className="nav-signin" onClick={() => setOpen(false)}>Sign in</Link>
          <Link to="/signin" className="btn primary sm" onClick={() => setOpen(false)}>
            Try the demo
          </Link>
        </div>

        <button
          className="nav-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span /><span /><span />
        </button>
      </div>
    </nav>
  );
}

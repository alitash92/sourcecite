import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signIn } from '../lib/session';
import { CATEGORIES } from '../lib/categories';

export default function Auth({ mode }: { mode: 'signin' | 'signup' }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const isSignup = mode === 'signup';

  function complete(e?: React.FormEvent) {
    e?.preventDefault();
    signIn(email || 'demo@sourcecite.health', name);
    navigate('/app');
  }

  function tryDemo() {
    signIn('care.team@sourcecite.health', 'Care Team');
    navigate('/app');
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        {/* Brand */}
        <Link to="/signin" className="brand auth-brand" aria-label="SourceCite">
          <div className="logo-mark" aria-hidden="true">SC</div>
          <span className="brand-text">SourceCite</span>
        </Link>

        {/* Demo note — subtle, honest */}
        <p className="auth-demo-hint" role="note">
          <span className="auth-demo-dot" aria-hidden="true" />
          Demo workspace · sign in with any email to explore · synthetic data, no PHI
        </p>

        <h1 className="auth-title">
          {isSignup ? 'Create your demo workspace' : 'Sign in to SourceCite'}
        </h1>
        <p className="auth-sub">
          {isSignup
            ? 'Start asking cited questions across synthetic clinical records.'
            : 'Ask plain-language questions. Get answers you can cite.'}
        </p>

        <form className="auth-fields" onSubmit={complete}>
          {isSignup && (
            <label className="auth-field">
              <span>Full name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera, RN"
                autoComplete="name"
              />
            </label>
          )}
          <label className="auth-field">
            <span>Work email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@clinic.example"
              autoComplete="email"
            />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              placeholder="Not checked in this demo"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
            />
          </label>
          <button type="submit" className="btn primary lg auth-submit">
            {isSignup ? 'Create workspace' : 'Sign in'}
          </button>
        </form>

        <div className="auth-or"><span>or</span></div>

        <button className="btn secondary lg auth-demo-btn" onClick={tryDemo}>
          Try the demo →
        </button>

        <p className="auth-switch">
          {isSignup ? (
            <>Already have a workspace? <Link to="/signin">Sign in</Link></>
          ) : (
            <>New to SourceCite? <Link to="/signup">Create a demo workspace</Link></>
          )}
        </p>

        {/* What you get */}
        <div className="auth-scope-preview">
          <p className="auth-scope-label">Ask across four clinical document categories</p>
          <div className="auth-scope-pills">
            {CATEGORIES.map((c) => (
              <span key={c.id} className="auth-scope-pill">{c.label}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

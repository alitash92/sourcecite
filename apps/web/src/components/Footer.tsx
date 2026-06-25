import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="shell footer-inner">
        <div className="footer-brand">
          <div className="brand" style={{ marginBottom: 14 }}>
            <div className="logo-mark" aria-hidden="true">SC</div>
            <span className="brand-text">SourceCite</span>
          </div>
          <p>
            A clinical knowledge portal. Ask plain-language questions across your
            clinical documents and get a confident answer cited to the exact
            source passage — or an honest &ldquo;not in the records.&rdquo;
          </p>
          <p className="footer-note">
            Portfolio demo &middot; synthetic data only &middot; no real PHI &middot; no real payers or companies
          </p>
        </div>

        <div className="footer-col">
          <h4>Product</h4>
          <Link to="/signin">Sign in</Link>
          <Link to="/dashboard">Categories</Link>
          <Link to="/ask">Ask</Link>
        </div>

        <div className="footer-col">
          <h4>Learn</h4>
          <a href="/#how">How it works</a>
          <a href="/#trust">Trust &amp; security</a>
          <a href="/#faq">FAQ</a>
        </div>
      </div>

      <div className="shell footer-base">
        <span>&copy; 2026 SourceCite — portfolio demo, not a production product</span>
        <span>Synthetic clinical data only &middot; no real PHI</span>
      </div>
    </footer>
  );
}

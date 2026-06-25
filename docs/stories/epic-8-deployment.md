# Epic 8 — Deployment & ops parity

**Goal:** ship SourceCite on the existing Hetzner + PM2 + Caddy portfolio infrastructure, in mock mode, safely.
**Depends on:** Epics 4–7 (a serveable app).

---

## Story 8.1 — Single-process serve + PM2/Caddy parity

**As the** portfolio owner, **I want** SourceCite to build + serve from one Node process on its own port/subdomain in mock mode, **so that** it deploys like the other apps.

**Acceptance criteria**
- [ ] `npm run build` builds the React SPA (Vite) to `web-dist/`.
- [ ] `npm start` serves the built SPA **and** the Express API from one Node process on `PORT` (default **4830**).
- [ ] The Express server serves `index.html` for all non-API routes (SPA deep links).
- [ ] A PM2 app entry (`sourcecite`, cwd `/opt/apps/rag-knowledge-assistant`, port 4830, `NODE_ENV=production`) is documented for `deploy/ecosystem.config.cjs`.
- [ ] A Caddy block is documented for `deploy/Caddyfile.template`:
  ```
  sourcecite.__DOMAIN__ {
      reverse_proxy localhost:4830
      encode gzip
  }
  ```
- [ ] **No `.env` and no `OPENAI_API_KEY` on the public box** — mock mode only, per portfolio policy (the box physically cannot spend a key).

**Technical notes**
- Ports in use across the portfolio: DocFlow 4810, ReasonTrace 4820 → SourceCite takes **4830**. Add the DNS A-record for `sourcecite` alongside the others.
- `npm ci` must install devDeps (vite/tsx) for the build — don't export `NODE_ENV=production` before building (same gotcha noted in the deploy README).
- This story only **documents** the deploy entries; do not push or deploy.

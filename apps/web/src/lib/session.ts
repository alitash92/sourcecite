/* Demo-only session. NOT real authentication — purely a localStorage flag so
   the gated routes (dashboard / ask) feel like a logged-in product. No password
   is ever checked or stored. */

const KEY = 'sourcecite.session';

export interface Session {
  name: string;
  email: string;
  ts: number;
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function signIn(email: string, name?: string): Session {
  const clean = email.trim() || 'demo@sourcecite.health';
  const derived =
    name?.trim() ||
    clean
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase()) ||
    'Care Team';
  const session: Session = { name: derived, email: clean, ts: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* ignore quota / privacy mode */
  }
  return session;
}

export function signOut(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

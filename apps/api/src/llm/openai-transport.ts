/**
 * Robust transport for the OpenAI SDK.
 * Copied from DocFlow AI — defeats the "Premature close" bug on cloud hosts.
 * Custom undici Agent with keep-alive effectively disabled + retry wrapper.
 */

type OpenAICtor = typeof import('openai').default;
type OpenAIInstance = import('openai').default;

let fetchPromise: Promise<typeof globalThis.fetch | undefined> | null = null;

async function buildUndiciFetch(): Promise<typeof globalThis.fetch | undefined> {
  if (!fetchPromise) {
    fetchPromise = (async () => {
      try {
        const undici = (await import('undici')) as typeof import('undici');
        const dispatcher = new undici.Agent({
          keepAliveTimeout: 10,
          keepAliveMaxTimeout: 10,
          connections: 1,
          pipelining: 0,
          headersTimeout: 120_000,
          bodyTimeout: 120_000,
        });
        const undiciFetch = undici.fetch as unknown as typeof globalThis.fetch;
        return ((input: Parameters<typeof globalThis.fetch>[0], init?: Parameters<typeof globalThis.fetch>[1]) =>
          undiciFetch(input as never, {
            ...(init as object),
            dispatcher,
          } as never)) as typeof globalThis.fetch;
      } catch {
        return undefined;
      }
    })();
  }
  return fetchPromise;
}

export async function createOpenAIClient(apiKey: string): Promise<OpenAIInstance> {
  const mod = await import('openai');
  const OpenAI = mod.default as OpenAICtor;
  const customFetch = await buildUndiciFetch();
  return new OpenAI({
    apiKey,
    maxRetries: 4,
    ...(customFetch ? { fetch: customFetch } : {}),
  });
}

function isConnectionError(err: unknown): boolean {
  const name = (err as { name?: string })?.name ?? '';
  const code = (err as { code?: string })?.code ?? '';
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  if (name === 'APIConnectionError' || name === 'APIConnectionTimeoutError') return true;
  if (['ECONNRESET', 'ECONNREFUSED', 'EPIPE', 'ETIMEDOUT', 'UND_ERR_SOCKET'].includes(code)) return true;
  return (
    msg.includes('premature close') ||
    msg.includes('socket hang up') ||
    msg.includes('other side closed') ||
    msg.includes('terminated') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

export async function withConnectionRetry<T>(
  fn: () => Promise<T>,
  { retries = 4, baseDelayMs = 500 }: { retries?: number; baseDelayMs?: number } = {},
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries && isConnectionError(err)) {
        const delay = baseDelayMs * 2 ** attempt;
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Request failed');
}

export const __testing = { isConnectionError };

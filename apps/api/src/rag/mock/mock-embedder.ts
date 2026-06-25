import type { Embedder } from '../embedder.js';
import { normalizeVector } from '../embedder.js';

/**
 * MockEmbedder — key-free lexical embedding fallback.
 *
 * Uses a deterministic hashed bag-of-words + bigram TF embedding so that
 * cosine similarity reflects genuine lexical overlap rather than pseudo-random
 * noise. This means mock-mode retrieval clears the relevance floor for
 * questions whose answers are in the corpus, while out-of-corpus questions
 * (different vocabulary) stay below the floor and correctly ABSTAIN.
 *
 * Algorithm:
 *   1. Tokenise: lowercase, split on non-alphanumerics, drop tokens <3 chars
 *      and English stopwords.
 *   2. Form unigrams + adjacent-pair bigrams (e.g. "care coordinator",
 *      "ordering provider"). Bigrams capture domain phrase overlap.
 *   3. Count term/bigram frequencies.
 *   4. Map each feature to a bucket via FNV-1a hash (mod DIMS).
 *      Value = sublinear TF (1 + log(tf)).
 *   5. L2-normalise → cosine similarity == dot product.
 *
 * Dimensionality: 1024 (unigrams) + 512 (bigrams, separate hash space).
 * This is NOT a neural / semantic model. It captures exact word and phrase
 * overlap only. Real mode uses a frontier embedding model (text-embedding-
 * 3-large) via OpenAIEmbedder.
 */
export class MockEmbedder implements Embedder {
  /** Identifies this as a lexical (non-neural) embedder. */
  readonly model = 'mock-lexical-bow-v1';
  private fixtures: Map<string, number[]>;

  constructor(fixtures: Map<string, number[]>) {
    this.fixtures = fixtures;
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const stored = this.fixtures.get(text);
      if (stored) return stored;
      return normalizeVector(lexicalVector(text));
    });
  }
}

// ── Lexical embedding implementation ────────────────────────────────────────

/** Unigram hash space size */
const UNI_DIMS = 1024;
/** Bigram hash space size — separate to avoid collision with unigrams */
const BI_DIMS = 512;
/** Total vector dimensions */
const DIMS = UNI_DIMS + BI_DIMS;

/**
 * Minimal English stopword list — very common words that contribute no
 * discriminating signal and would inflate overlap scores between unrelated docs.
 */
const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'are', 'not', 'but', 'from',
  'has', 'had', 'have', 'was', 'were', 'been', 'its', 'all', 'they', 'will',
  'can', 'may', 'must', 'shall', 'also', 'each', 'such', 'than', 'into',
  'any', 'more', 'other', 'when', 'then', 'there', 'their', 'about',
]);

/**
 * Tokenise text: lowercase → split on non-word chars → drop short tokens and
 * stopwords. Preserves token order (needed for bigrams).
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

/**
 * FNV-1a 32-bit hash. Deterministic, dependency-free, good distribution.
 * https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function
 */
function fnv1a32(s: string): number {
  let h = 0x811c9dc5; // FNV offset basis
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    // Multiply by FNV prime (32-bit), keep as unsigned 32-bit
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Build a hashed unigram + bigram TF vector of dimensionality DIMS.
 *
 * Layout: [unigram_buckets (0..UNI_DIMS-1) | bigram_buckets (UNI_DIMS..DIMS-1)]
 *
 * Unigrams: fnv1a32(token) % UNI_DIMS
 * Bigrams:  fnv1a32(token_i + '~' + token_{i+1}) % BI_DIMS  → offset by UNI_DIMS
 *
 * Value = sublinear TF weight: 1 + ln(tf) for tf >= 1.
 * Bigrams get a 0.5× weight to balance their contribution with unigrams.
 */
export function lexicalVector(text: string): number[] {
  const tokens = tokenize(text);
  if (tokens.length === 0) return new Array<number>(DIMS).fill(0);

  const vec = new Array<number>(DIMS).fill(0);

  // ── Unigrams ──────────────────────────────────────────────────
  const unigramTf = new Map<string, number>();
  for (const t of tokens) {
    unigramTf.set(t, (unigramTf.get(t) ?? 0) + 1);
  }
  for (const [term, count] of unigramTf) {
    const bucket = fnv1a32(term) % UNI_DIMS;
    vec[bucket] += 1 + Math.log(count);
  }

  // ── Bigrams ───────────────────────────────────────────────────
  const bigramTf = new Map<string, number>();
  for (let i = 0; i < tokens.length - 1; i++) {
    const bigram = tokens[i] + '~' + tokens[i + 1];
    bigramTf.set(bigram, (bigramTf.get(bigram) ?? 0) + 1);
  }
  for (const [bigram, count] of bigramTf) {
    const bucket = UNI_DIMS + (fnv1a32(bigram) % BI_DIMS);
    // Half-weight: bigrams boost phrase overlap without overwhelming unigrams
    vec[bucket] += 0.5 * (1 + Math.log(count));
  }

  return vec;
}

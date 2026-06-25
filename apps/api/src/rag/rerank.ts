import type { RetrievedChunk } from './types.js';

/**
 * Lightweight lexical re-rank over vector top-k results.
 * Combines semantic score with term-overlap (BM25-style) boost.
 * Pure function — no side effects, fully unit-testable.
 *
 * Scale path: replace with a cross-encoder re-ranker for heavier-weight reordering.
 */
export function rerank(query: string, chunks: RetrievedChunk[], n: number = 5): RetrievedChunk[] {
  const queryTerms = tokenize(query);

  const scored = chunks.map((rc) => {
    const chunkTerms = tokenize(rc.chunk.text);
    const overlap = termOverlap(queryTerms, chunkTerms);
    // Combined score: semantic (cosine) + term overlap boost (max 0.15)
    const combined = rc.score * 0.85 + overlap * 0.15;
    return { ...rc, score: combined };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, n);
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
}

function termOverlap(queryTerms: Set<string>, chunkTerms: Set<string>): number {
  if (queryTerms.size === 0) return 0;
  let hits = 0;
  for (const term of queryTerms) {
    if (chunkTerms.has(term)) hits++;
  }
  return hits / queryTerms.size;
}

import type { RetrievedChunk } from './types.js';

/**
 * Deterministic confidence score in [0, 1].
 * Derived from: max retrieval similarity + faithfulness outcome.
 * Pure function — unit-testable.
 */
export function computeConfidence(
  retrieved: RetrievedChunk[],
  faithful: boolean,
): number {
  if (retrieved.length === 0) return 0;

  // Max similarity of top retrieved chunk (already in [0,1] for cosine on unit vecs)
  const maxSim = Math.max(...retrieved.map((r) => r.score));

  // Faithfulness penalty: unfaithful answers get downgraded
  const faithfulnessFactor = faithful ? 1.0 : 0.3;

  // Scale: similarity * faithfulness, clamped to [0, 1]
  return Math.min(1, Math.max(0, maxSim * faithfulnessFactor));
}

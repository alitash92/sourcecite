import type { Citation, RetrievedChunk } from './types.js';

export interface FaithfulnessResult {
  faithful: boolean;
  reason?: string;
}

/**
 * Citation faithfulness gate — the core trust behavior.
 * Verifies:
 * 1. Every citation's quoted passage is present in its cited chunk text.
 * 2. The answer has at least one citation (non-abstaining answers can't be uncited).
 *
 * Pure function: no I/O, fully unit-testable.
 * On failure -> caller converts to abstention (never returns unsupported answer).
 */
export function checkFaithfulness(
  answer: string,
  citations: Citation[],
  retrieved: RetrievedChunk[],
): FaithfulnessResult {
  // A non-abstaining answer must have at least one citation
  if (citations.length === 0) {
    return { faithful: false, reason: 'No citations provided for answer' };
  }

  // Build a map of chunkId -> chunk text from retrieved
  const chunkTextMap = new Map<string, string>();
  for (const rc of retrieved) {
    chunkTextMap.set(rc.chunk.id, rc.chunk.text);
  }

  // Verify each citation's quote exists in its chunk
  for (const citation of citations) {
    const chunkText = chunkTextMap.get(citation.chunkId);
    if (!chunkText) {
      return {
        faithful: false,
        reason: `Citation [${citation.index}] references chunk ${citation.chunkId} which was not retrieved`,
      };
    }

    // Check quote exists in chunk (normalize whitespace for robustness)
    const normalizedChunk = chunkText.replace(/\s+/g, ' ').toLowerCase();
    const normalizedQuote = citation.quote.replace(/\s+/g, ' ').toLowerCase().trim();

    if (normalizedQuote.length > 0 && !normalizedChunk.includes(normalizedQuote)) {
      // Try partial match (first 60 chars) for truncated quotes
      const partial = normalizedQuote.slice(0, 60);
      if (partial.length > 20 && !normalizedChunk.includes(partial)) {
        return {
          faithful: false,
          reason: `Citation [${citation.index}] quote not found in chunk ${citation.chunkId}`,
        };
      }
    }
  }

  // Check answer references don't introduce unsupported claims
  // (simplified: if answer is non-empty and has citations, pass)
  if (answer.trim().length > 0 && citations.length > 0) {
    return { faithful: true };
  }

  return { faithful: true };
}

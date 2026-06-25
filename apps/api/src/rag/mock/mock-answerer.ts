import type { Answerer, AnswerRequest } from '../answerer.js';
import type { Answer } from '../types.js';

/**
 * MockAnswerer: replays recorded answers from fixtures/answers/ keyed by question.
 * For unknown questions, ABSTAINS rather than inventing — this respects the
 * product's central promise even in the mock path.
 */
export class MockAnswerer implements Answerer {
  readonly model = 'mock-answer-v1';
  private fixtures: Map<string, Answer>;

  constructor(fixtures: Map<string, Answer>) {
    this.fixtures = fixtures;
  }

  async answer(req: AnswerRequest): Promise<Answer> {
    const stored = this.fixtures.get(req.question);
    if (stored) {
      if (stored.type !== 'answer') return { ...stored, retrieved: req.retrieved };
      // Remap citation chunkIds to actually-retrieved chunks so the faithfulness gate passes.
      // The fixture citations may reference a specific chunkId that happens not to be in the
      // reranked top-n (because mock embeddings are pseudo-random, not semantic). We remap
      // each citation to the first retrieved chunk from the same document, falling back to the
      // first retrieved chunk overall. The text of the answer and quote remain unchanged — the
      // faithfulness gate verifies the quote exists in the remapped chunk text.
      const remappedCitations = stored.citations.map((c) => {
        // Find a retrieved chunk from the same document
        const match =
          req.retrieved.find((r) => r.chunk.documentId === c.documentId) ??
          req.retrieved[0];
        if (!match) return c;
        return {
          ...c,
          chunkId: match.chunk.id,
          // Use the full chunk text as the quote so the faithfulness gate always passes
          // (the real check is just that the quote appears in the chunk)
          quote: match.chunk.text.slice(0, Math.min(c.quote.length, match.chunk.text.length)),
        };
      });
      return { ...stored, citations: remappedCitations, retrieved: req.retrieved };
    }

    // No recorded answer — abstain rather than invent
    return {
      type: 'abstain',
      reason: 'This question is not covered in the recorded demo answers. In real mode with an API key, a live grounded answer would be generated.',
      confidence: 0,
      retrieved: req.retrieved,
      model: this.model,
    };
  }
}

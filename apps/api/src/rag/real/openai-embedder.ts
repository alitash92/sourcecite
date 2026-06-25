import type { Embedder } from '../embedder.js';
import { normalizeVector } from '../embedder.js';
import { createOpenAIClient, withConnectionRetry } from '../../llm/openai-transport.js';

/**
 * OpenAIEmbedder: live frontier embedding model via embeddings API.
 * Import-guarded: throws a clear message if OPENAI_API_KEY is not set.
 */
export class OpenAIEmbedder implements Embedder {
  readonly model: string;

  constructor(
    private readonly apiKey: string,
    private readonly embedModel: string,
  ) {
    this.model = embedModel;
  }

  static create(): OpenAIEmbedder {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error(
        'OpenAIEmbedder requires OPENAI_API_KEY to be set. ' +
        'Set MOCK_MODE=false AND provide OPENAI_API_KEY to enable real mode.',
      );
    }
    const model = process.env.OPENAI_EMBED_MODEL ?? 'text-embedding-3-small';
    return new OpenAIEmbedder(apiKey, model);
  }

  async embed(texts: string[]): Promise<number[][]> {
    const client = await createOpenAIClient(this.apiKey);
    const response = await withConnectionRetry(() =>
      client.embeddings.create({ model: this.model, input: texts }),
    );
    return response.data
      .sort((a, b) => a.index - b.index)
      .map((item) => normalizeVector(item.embedding));
  }
}

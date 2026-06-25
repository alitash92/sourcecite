import type { Answerer, AnswerRequest } from '../answerer.js';
import type { Answer, Citation } from '../types.js';
import { createOpenAIClient, withConnectionRetry } from '../../llm/openai-transport.js';
import { computeConfidence } from '../confidence.js';

const SYSTEM_PROMPT = `You are a grounded document question-answering assistant for healthcare operations.
Your ONLY job is to answer questions using ONLY the provided retrieved document passages.
Rules:
1. Every factual claim in your answer MUST be supported by a cited passage from the retrieved chunks.
2. Use inline citation markers [1], [2], etc. matching the citations array.
3. If the retrieved passages do not contain sufficient information to answer the question, set type to "abstain".
4. Never fabricate information not present in the passages.
5. Be concise and cite exactly — quote the relevant passage verbatim in citations.`;

interface RawAnswerSchema {
  type: 'answer' | 'abstain';
  answer?: string;
  reason?: string;
  citations?: Array<{
    index: number;
    chunkId: string;
    documentId: string;
    documentTitle: string;
    quote: string;
    startOffset: number;
    endOffset: number;
  }>;
}

export class OpenAIAnswerer implements Answerer {
  readonly model: string;

  constructor(
    private readonly apiKey: string,
    private readonly chatModel: string,
  ) {
    this.model = chatModel;
  }

  static create(): OpenAIAnswerer {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error(
        'OpenAIAnswerer requires OPENAI_API_KEY to be set. ' +
        'Set MOCK_MODE=false AND provide OPENAI_API_KEY to enable real mode.',
      );
    }
    const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
    return new OpenAIAnswerer(apiKey, model);
  }

  async answer(req: AnswerRequest): Promise<Answer> {
    const client = await createOpenAIClient(this.apiKey);

    // Build context from retrieved chunks
    const context = req.retrieved
      .map((rc, i) => `[${i + 1}] (chunkId: ${rc.chunk.id}, doc: "${rc.documentTitle}", startOffset: ${rc.chunk.startOffset}, endOffset: ${rc.chunk.endOffset})\n${rc.chunk.text}`)
      .join('\n\n---\n\n');

    const userMessage = `Question: ${req.question}\n\nRetrieved passages:\n${context}`;

    let raw: RawAnswerSchema | null = null;

    // Try schema-enforced JSON first, fall back to json_object mode
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await withConnectionRetry(() =>
          client.chat.completions.create({
            model: this.chatModel,
            temperature: 0,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: SYSTEM_PROMPT + '\n\nRespond with JSON: { "type": "answer"|"abstain", "answer": "...", "reason": "...", "citations": [{index, chunkId, documentId, documentTitle, quote, startOffset, endOffset}] }' },
              { role: 'user', content: userMessage },
            ],
          }),
        );

        const content = response.choices[0]?.message?.content ?? '{}';
        raw = JSON.parse(content) as RawAnswerSchema;
        break;
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status === 429 && attempt < 2) {
          await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
          continue;
        }
        throw err;
      }
    }

    if (!raw) {
      return {
        type: 'abstain',
        reason: 'Failed to get a response from the language model.',
        confidence: 0,
        retrieved: req.retrieved,
        model: this.model,
      };
    }

    if (raw.type === 'abstain' || !raw.answer) {
      return {
        type: 'abstain',
        reason: raw.reason ?? 'The documents do not contain sufficient information to answer this question.',
        confidence: computeConfidence(req.retrieved, false),
        retrieved: req.retrieved,
        model: this.model,
      };
    }

    const citations: Citation[] = (raw.citations ?? []).map((c) => ({
      index: c.index,
      chunkId: c.chunkId,
      documentId: c.documentId,
      documentTitle: c.documentTitle,
      quote: c.quote,
      startOffset: c.startOffset,
      endOffset: c.endOffset,
    }));

    return {
      type: 'answer',
      answer: raw.answer,
      citations,
      confidence: computeConfidence(req.retrieved, citations.length > 0),
      retrieved: req.retrieved,
      model: this.model,
    };
  }
}

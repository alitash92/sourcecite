import type { Answer, RetrievedChunk } from './types.js';

export interface AnswerRequest {
  question: string;
  retrieved: RetrievedChunk[];
  corpusId: string;
}

export interface Answerer {
  answer(req: AnswerRequest): Promise<Answer>;
  readonly model: string;
}

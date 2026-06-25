export type DocType = 'policy' | 'payer_criteria' | 'prior_auth' | 'sop' | 'patient_record';

export interface Document {
  id: string;
  corpusId: string;
  title: string;
  docType: DocType;
  source: string;
  text: string;
}

export interface Corpus {
  id: string;
  name: string;
  description: string;
}

export interface Chunk {
  id: string;           // `${documentId}#${ordinal}`
  documentId: string;
  ordinal: number;
  startOffset: number;
  endOffset: number;
  text: string;
}

export interface Embedding {
  chunkId: string;
  vector: number[];     // unit-normalized; cosine == dot product
  model: string;
}

export interface Query {
  corpusId: string;
  question: string;
  k?: number;           // default 8
  n?: number;           // default 5
  relevanceFloor?: number; // default 0.25; set to 0 to disable (e.g. mock mode with pseudo-random embeddings)
}

export interface RetrievedChunk {
  chunk: Chunk;
  documentTitle: string;
  score: number;
}

export interface Citation {
  index: number;        // matches inline marker [1], [2], ...
  chunkId: string;
  documentId: string;
  documentTitle: string;
  quote: string;
  startOffset: number;
  endOffset: number;
}

export type Answer =
  | { type: 'answer'; answer: string; citations: Citation[]; confidence: number; retrieved: RetrievedChunk[]; model: string }
  | { type: 'abstain'; reason: string; confidence: number; retrieved: RetrievedChunk[]; model: string };

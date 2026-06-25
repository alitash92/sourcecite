import type { Answer } from '../../api/src/rag/types.js';

export type { Answer };

export interface CorpusMeta {
  id: string;
  name: string;
  description: string;
}

export interface DocumentMeta {
  id: string;
  corpusId: string;
  title: string;
  docType: string;
  source: string;
}

export interface DocumentFull extends DocumentMeta {
  text: string;
  chunks: Array<{ id: string; documentId: string; ordinal: number; startOffset: number; endOffset: number; text: string }>;
}

const BASE = '/api';

export async function fetchCorpora(): Promise<CorpusMeta[]> {
  const r = await fetch(`${BASE}/corpora`);
  if (!r.ok) throw new Error('Failed to load corpora');
  return r.json() as Promise<CorpusMeta[]>;
}

export async function fetchDocuments(corpusId: string): Promise<DocumentMeta[]> {
  const r = await fetch(`${BASE}/corpora/${corpusId}/documents`);
  if (!r.ok) throw new Error('Failed to load documents');
  return r.json() as Promise<DocumentMeta[]>;
}

export async function fetchDocument(docId: string): Promise<DocumentFull> {
  const r = await fetch(`${BASE}/documents/${docId}`);
  if (!r.ok) throw new Error('Document not found');
  return r.json() as Promise<DocumentFull>;
}

export async function postAsk(corpusId: string, question: string): Promise<Answer> {
  const r = await fetch(`${BASE}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ corpusId, question }),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: 'Unknown error' })) as { error?: string };
    throw new Error(err.error ?? 'Ask failed');
  }
  return r.json() as Promise<Answer>;
}

export async function fetchHealth(): Promise<{ ok: boolean; mode: string }> {
  const r = await fetch(`${BASE}/health`);
  return r.json() as Promise<{ ok: boolean; mode: string }>;
}

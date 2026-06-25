import type { Chunk, Document } from './types.js';

export interface ChunkerConfig {
  targetTokens: number;   // default 800
  overlapTokens: number;  // default 120
}

const DEFAULT_CONFIG: ChunkerConfig = { targetTokens: 800, overlapTokens: 120 };

/** Rough token estimate: ~4 chars per token */
function approxTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** Find the best split boundary near `pos` in `text` (prefer paragraph > sentence > word). */
function findBoundary(text: string, pos: number): number {
  // Try paragraph boundary within ±200 chars
  const WINDOW = 200;
  const start = Math.max(0, pos - WINDOW);
  const end = Math.min(text.length, pos + WINDOW);
  const segment = text.slice(start, end);

  // Look for paragraph break nearest to pos
  const paraIdx = segment.lastIndexOf('\n\n', pos - start);
  if (paraIdx !== -1 && paraIdx > 0) return start + paraIdx + 2;

  // Look for sentence boundary
  const sentIdx = segment.lastIndexOf('. ', pos - start);
  if (sentIdx !== -1 && sentIdx > 0) return start + sentIdx + 2;

  // Look for newline
  const nlIdx = segment.lastIndexOf('\n', pos - start);
  if (nlIdx !== -1 && nlIdx > 0) return start + nlIdx + 1;

  // Look for word boundary
  const spIdx = segment.lastIndexOf(' ', pos - start);
  if (spIdx !== -1 && spIdx > 0) return start + spIdx + 1;

  return pos;
}

export function chunkDocument(doc: Document, config: ChunkerConfig = DEFAULT_CONFIG): Chunk[] {
  const text = doc.text;
  if (!text) return [];

  const targetChars = config.targetTokens * 4;
  const overlapChars = config.overlapTokens * 4;

  const chunks: Chunk[] = [];
  let pos = 0;
  let ordinal = 0;

  while (pos < text.length) {
    const endPos = Math.min(pos + targetChars, text.length);
    const boundary = endPos < text.length ? findBoundary(text, endPos) : text.length;
    const end = Math.max(boundary, pos + 1); // always advance

    const chunkText = text.slice(pos, end);

    // Verify offset invariant: chunk.text === document.text.slice(startOffset, endOffset)
    if (chunkText !== text.slice(pos, end)) {
      throw new Error(`Offset invariant violated at chunk ${ordinal} of doc ${doc.id}`);
    }

    chunks.push({
      id: `${doc.id}#${ordinal}`,
      documentId: doc.id,
      ordinal,
      startOffset: pos,
      endOffset: end,
      text: chunkText,
    });

    ordinal++;
    // Advance with overlap
    const advance = Math.max(end - overlapChars, pos + 1);
    pos = advance >= end ? end : advance;
  }

  return chunks;
}

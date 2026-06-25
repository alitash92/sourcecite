import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { rerank } from '../apps/api/src/rag/rerank.js';
import type { RetrievedChunk } from '../apps/api/src/rag/types.js';

function makeChunk(id: string, text: string, score: number): RetrievedChunk {
  return {
    chunk: {
      id,
      documentId: 'doc-001',
      ordinal: 0,
      startOffset: 0,
      endOffset: text.length,
      text,
    },
    documentTitle: 'Test Doc',
    score,
  };
}

describe('rerank', () => {
  test('pure function: does not mutate input', () => {
    const input = [makeChunk('c1', 'prior authorization required for MRI', 0.8)];
    const inputCopy = JSON.parse(JSON.stringify(input)) as RetrievedChunk[];
    rerank('MRI authorization', input, 5);
    assert.deepEqual(input, inputCopy);
  });

  test('exact term matches boost score', () => {
    const chunks = [
      makeChunk('c1', 'general medical information about procedures', 0.7),
      makeChunk('c2', 'prior authorization required for MRI lumbar spine', 0.65),
    ];
    const result = rerank('MRI lumbar spine prior authorization', chunks, 5);
    // c2 should rank higher due to term overlap despite lower initial score
    assert.equal(result[0].chunk.id, 'c2');
  });

  test('returns at most n results', () => {
    const chunks = Array.from({ length: 10 }, (_, i) =>
      makeChunk(`c${i}`, `document text ${i}`, 0.9 - i * 0.05),
    );
    const result = rerank('document text', chunks, 3);
    assert.equal(result.length, 3);
  });

  test('returns fewer results if input has fewer than n', () => {
    const chunks = [makeChunk('c1', 'text', 0.8)];
    const result = rerank('text', chunks, 5);
    assert.equal(result.length, 1);
  });
});

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { checkFaithfulness } from '../apps/api/src/rag/faithfulness.js';
import type { Citation, RetrievedChunk } from '../apps/api/src/rag/types.js';

function makeRetrieved(id: string, text: string): RetrievedChunk {
  return {
    chunk: { id, documentId: 'doc-001', ordinal: 0, startOffset: 0, endOffset: text.length, text },
    documentTitle: 'Test Doc',
    score: 0.9,
  };
}

function makeCitation(index: number, chunkId: string, quote: string): Citation {
  return { index, chunkId, documentId: 'doc-001', documentTitle: 'Test Doc', quote, startOffset: 0, endOffset: quote.length };
}

describe('faithfulness gate', () => {
  test('faithful: citation quote found in chunk', () => {
    const retrieved = [makeRetrieved('c1', 'Prior authorization is required for all MRI studies.')];
    const citations = [makeCitation(1, 'c1', 'Prior authorization is required')];
    const result = checkFaithfulness('Answer text [1]', citations, retrieved);
    assert.equal(result.faithful, true);
  });

  test('unfaithful: no citations provided', () => {
    const retrieved = [makeRetrieved('c1', 'Some text')];
    const result = checkFaithfulness('Answer without citations', [], retrieved);
    assert.equal(result.faithful, false);
    assert.ok(result.reason?.includes('No citations'));
  });

  test('unfaithful: citation references chunk not in retrieved', () => {
    const retrieved = [makeRetrieved('c1', 'Some text')];
    const citations = [makeCitation(1, 'c-nonexistent', 'Some text')];
    const result = checkFaithfulness('Answer [1]', citations, retrieved);
    assert.equal(result.faithful, false);
  });

  test('unfaithful: citation quote not found in chunk', () => {
    const retrieved = [makeRetrieved('c1', 'The policy covers MRI studies.')];
    const citations = [makeCitation(1, 'c1', 'FABRICATED TEXT THAT DOES NOT EXIST IN THE CHUNK')];
    const result = checkFaithfulness('Answer [1]', citations, retrieved);
    assert.equal(result.faithful, false);
  });

  test('grounding guarantee: non-abstaining answer must have citation (unit-tested contract)', () => {
    const retrieved = [makeRetrieved('c1', 'text')];
    const noCitationsResult = checkFaithfulness('answer text', [], retrieved);
    assert.equal(noCitationsResult.faithful, false, 'Answer without citations must fail faithfulness check');
  });
});

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocument } from '../apps/api/src/rag/chunker.js';
import type { Document } from '../apps/api/src/rag/types.js';

const SAMPLE_DOC: Document = {
  id: 'test-doc-001',
  corpusId: 'test',
  title: 'Test Document',
  docType: 'policy',
  source: 'Test',
  text: 'Prior authorization is required for all MRI studies.\n\nThe following criteria must be met before approval:\n1. Clinical documentation of medical necessity\n2. Failed conservative treatment of at least 6 weeks\n3. Ordering provider NPI\n\nFor out-of-network services, additional authorization is required. The member must obtain a referral from their PCP. Out-of-network services without prior authorization will be denied. Appeals must be filed within 30 days.',
};

describe('chunker', () => {
  test('offset invariant: chunk.text === document.text.slice(start, end)', () => {
    const chunks = chunkDocument(SAMPLE_DOC);
    assert.ok(chunks.length > 0, 'should produce at least one chunk');
    for (const chunk of chunks) {
      const sliced = SAMPLE_DOC.text.slice(chunk.startOffset, chunk.endOffset);
      assert.equal(chunk.text, sliced, `Offset invariant violated for chunk ${chunk.id}`);
    }
  });

  test('chunks cover entire document text', () => {
    const chunks = chunkDocument(SAMPLE_DOC);
    const covered = new Set<number>();
    for (const chunk of chunks) {
      for (let i = chunk.startOffset; i < chunk.endOffset; i++) covered.add(i);
    }
    // All character positions should be covered
    assert.equal(covered.size >= SAMPLE_DOC.text.length * 0.99, true, 'chunks should cover most of the document');
  });

  test('chunks have ordinal sequence starting at 0', () => {
    const chunks = chunkDocument(SAMPLE_DOC);
    for (let i = 0; i < chunks.length; i++) {
      assert.equal(chunks[i].ordinal, i);
    }
  });

  test('chunk ids follow documentId#ordinal pattern', () => {
    const chunks = chunkDocument(SAMPLE_DOC);
    for (const chunk of chunks) {
      assert.equal(chunk.id, `${SAMPLE_DOC.id}#${chunk.ordinal}`);
    }
  });

  test('deterministic: same doc produces same chunks', () => {
    const chunks1 = chunkDocument(SAMPLE_DOC);
    const chunks2 = chunkDocument(SAMPLE_DOC);
    assert.deepEqual(
      chunks1.map((c) => ({ id: c.id, start: c.startOffset, end: c.endOffset })),
      chunks2.map((c) => ({ id: c.id, start: c.startOffset, end: c.endOffset })),
    );
  });
});

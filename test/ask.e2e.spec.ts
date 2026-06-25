import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mockDeps } from '../apps/api/src/rag/deps.js';
import { ask } from '../apps/api/src/rag/pipeline.js';

describe('ask e2e (mock mode, offline)', () => {
  test('answerable question returns answer with citations', async () => {
    const deps = await mockDeps();
    // Uses default relevanceFloor (0.25) — lexical embedding produces genuine
    // vocabulary overlap so answerable questions clear the floor without workarounds.
    const result = await ask({
      corpusId: 'clinical-ops',
      question: 'Does BlueCross Meridian require a PCP referral for out-of-network MRI?',
    }, deps);

    assert.equal(result.type, 'answer');
    if (result.type === 'answer') {
      assert.ok(result.citations.length > 0, 'should have at least one citation');
      assert.ok(result.answer.length > 0, 'should have answer text');
      assert.ok(result.confidence > 0, 'confidence should be positive');
    }
  });

  test('unanswerable question abstains rather than fabricates', async () => {
    const deps = await mockDeps();
    const result = await ask({
      corpusId: 'clinical-ops',
      question: 'What does HIPAA say about prior authorization timelines?',
    }, deps);

    assert.equal(result.type, 'abstain', 'should abstain on out-of-corpus question');
    if (result.type === 'abstain') {
      assert.ok(result.reason.length > 0, 'should include a reason for abstention');
    }
  });

  test('abstention includes retrieved chunks for transparency', async () => {
    const deps = await mockDeps();
    const result = await ask({
      corpusId: 'clinical-ops',
      question: 'What does HIPAA say about prior authorization timelines?',
    }, deps);

    // Even abstentions show what was retrieved (glass-box)
    assert.ok(Array.isArray(result.retrieved), 'retrieved should be an array');
  });

  test('answer includes retrieved chunks (glass-box retrieval view)', async () => {
    const deps = await mockDeps();
    const result = await ask({
      corpusId: 'clinical-ops',
      question: 'What is the timely filing window for BlueCross Meridian claims?',
    }, deps);

    // All responses expose retrieved chunks
    assert.ok(Array.isArray(result.retrieved));
  });
});

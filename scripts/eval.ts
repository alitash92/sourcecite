#!/usr/bin/env tsx
/**
 * Eval harness — SourceCite
 * Computes citation coverage, abstention correctness, and recall@k
 * over the committed synthetic eval set (fixtures/eval/eval-set.json).
 *
 * Results are reproducible from the repo (no live API calls in mock mode).
 * These numbers describe the committed fixtures, not real-world clinical accuracy.
 */

import { readFileSync } from 'node:fs';
import { mockDeps } from '../apps/api/src/rag/deps.js';
import { ask } from '../apps/api/src/rag/pipeline.js';

interface EvalSet {
  answerable: Array<{
    question: string;
    goldChunkId: string;
    goldDocumentId: string;
    answerSpan: string;
  }>;
  unanswerable: Array<{
    question: string;
    reason: string;
  }>;
}

const EVAL_PATH = new URL('../fixtures/eval/eval-set.json', import.meta.url).pathname;
const CORPUS_ID = 'clinical-ops';
// Use the same relevance floor as the live API (default 0.25) so reported
// numbers reflect real behaviour. Do NOT override to 0 here — that would make
// coverage look better than it actually is in production.
const RELEVANCE_FLOOR = 0.25;

async function main() {
  console.log('SourceCite Eval Harness');
  console.log('====================');
  console.log('Corpus: synthetic clinical-ops fixtures');
  console.log('Mode: mock (key-free, deterministic)');
  console.log(`Relevance floor: ${RELEVANCE_FLOOR} (same as live API default — abstentions counted honestly)`);
  console.log('');

  const evalSet = JSON.parse(readFileSync(EVAL_PATH, 'utf8')) as EvalSet;
  const deps = await mockDeps();

  // ── Answerable questions ────────────────────────────────────────
  console.log(`Running ${evalSet.answerable.length} answerable questions...`);

  let citationCoverageHits = 0;
  let recallKHits = 0;
  const K = 8;

  for (const item of evalSet.answerable) {
    const result = await ask({ corpusId: CORPUS_ID, question: item.question, k: K, relevanceFloor: RELEVANCE_FLOOR }, deps);

    // Citation coverage: answered Q has >=1 citation
    if (result.type === 'answer' && result.citations.length > 0) {
      citationCoverageHits++;
    }

    // Recall@k: gold chunk appears in top-k retrieved chunks
    if (result.retrieved.some((r) => r.chunk.id === item.goldChunkId || r.chunk.documentId === item.goldDocumentId)) {
      recallKHits++;
    }

    const status = result.type === 'answer' ? `ANSWERED (${result.citations.length} citations)` : 'ABSTAINED';
    console.log(`  Q: "${item.question.slice(0, 60)}..."`);
    console.log(`     → ${status}`);
  }

  const citationCoverage = citationCoverageHits / evalSet.answerable.length;
  const recallAtK = recallKHits / evalSet.answerable.length;

  // ── Unanswerable questions ──────────────────────────────────────
  console.log(`\nRunning ${evalSet.unanswerable.length} unanswerable (adversarial) questions...`);

  let abstentionHits = 0;
  for (const item of evalSet.unanswerable) {
    const result = await ask({ corpusId: CORPUS_ID, question: item.question, relevanceFloor: RELEVANCE_FLOOR }, deps);
    const abstained = result.type === 'abstain';
    if (abstained) abstentionHits++;
    console.log(`  Q: "${item.question.slice(0, 60)}"`);
    console.log(`     → ${abstained ? 'ABSTAINED (correct)' : 'ANSWERED (incorrect — should have abstained)'}`);
  }

  const abstentionCorrectness = abstentionHits / evalSet.unanswerable.length;

  // ── Results ─────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════════');
  console.log('EVAL RESULTS (synthetic corpus — not a clinical benchmark)');
  console.log('══════════════════════════════════════════════');
  console.log(`Citation coverage:      ${(citationCoverage * 100).toFixed(0)}% (${citationCoverageHits}/${evalSet.answerable.length} answered Qs have >=1 citation)`);
  console.log(`Abstention correctness: ${(abstentionCorrectness * 100).toFixed(0)}% (${abstentionHits}/${evalSet.unanswerable.length} unanswerable Qs abstained)`);
  console.log(`Retrieval recall@${K}:    ${(recallAtK * 100).toFixed(0)}% (${recallKHits}/${evalSet.answerable.length} gold docs in top-${K})`);
  console.log('');
  console.log(`These results are computed at runtime from committed synthetic fixtures (relevanceFloor=${RELEVANCE_FLOOR}).`);
  console.log('They describe behavior on this demo corpus, not real-world clinical accuracy.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

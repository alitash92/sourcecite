#!/usr/bin/env tsx
/**
 * SourceCite demo script — runs the ask pipeline in mock mode on a few
 * representative questions including one designed to trigger abstention.
 */

import { mockDeps } from '../apps/api/src/rag/deps.js';
import { ask } from '../apps/api/src/rag/pipeline.js';

const DEMO_QUESTIONS = [
  {
    label: 'ANSWERABLE — BlueCross Meridian OON MRI',
    question: 'Does BlueCross Meridian require a PCP referral for out-of-network MRI?',
  },
  {
    label: 'ANSWERABLE — Lumbar spine MRI criteria',
    question: 'What are the criteria for authorizing lumbar spine MRI?',
  },
  {
    label: 'ABSTENTION — Out-of-corpus question',
    question: 'What does HIPAA say about prior authorization timelines?',
  },
];

const CORPUS_ID = 'clinical-ops';

async function main() {
  console.log('SourceCite — Demo Run');
  console.log('==================');
  console.log('Mode: mock (key-free, replaying committed fixtures)');
  console.log('Corpus: synthetic clinical-ops\n');

  const deps = await mockDeps();

  for (const demo of DEMO_QUESTIONS) {
    console.log(`━━━ ${demo.label}`);
    console.log(`Q: ${demo.question}`);

    const result = await ask({ corpusId: CORPUS_ID, question: demo.question, relevanceFloor: 0 }, deps);

    if (result.type === 'answer') {
      console.log(`\nA: ${result.answer}`);
      console.log(`\nCitations (${result.citations.length}):`);
      for (const c of result.citations) {
        console.log(`  [${c.index}] "${c.documentTitle}" — "${c.quote.slice(0, 80)}..."`);
      }
      console.log(`Confidence: ${(result.confidence * 100).toFixed(0)}% | Sources: ${result.citations.length} | Model: ${result.model}`);
    } else {
      console.log(`\n[ABSTAINED] ${result.reason}`);
      console.log(`Confidence: ${(result.confidence * 100).toFixed(0)}% | Retrieved: ${result.retrieved.length} chunks | Model: ${result.model}`);
    }
    console.log('');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

#!/usr/bin/env tsx
/**
 * Record script — SourceCite (real mode only)
 * Re-generates committed fixtures from a live run.
 * Requires: MOCK_MODE=false OPENAI_API_KEY=sk-... tsx scripts/record.ts
 */

import { realModeEnabled } from '../apps/api/src/rag/deps.js';

async function main() {
  if (!realModeEnabled()) {
    console.error('record requires real mode: MOCK_MODE=false OPENAI_API_KEY=<key> tsx scripts/record.ts');
    process.exit(1);
  }
  console.log('record script: run with real mode to regenerate fixtures.');
  console.log('(Full implementation: embed corpus chunks → write fixtures/embeddings/embeddings.json,');
  console.log(' then run ask on eval questions → write fixtures/answers/answers.json)');
}

main().catch(console.error);

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Corpus, Document } from './types.js';

export interface IngestResult {
  corpora: Corpus[];
  documents: Document[];
}

const FIXTURES_DIR = new URL('../../../../fixtures/corpus', import.meta.url).pathname;

export function loadCorpusFixtures(): IngestResult {
  if (!existsSync(FIXTURES_DIR)) {
    return { corpora: [], documents: [] };
  }

  const corpora: Corpus[] = [];
  const documents: Document[] = [];

  // Each subdirectory under fixtures/corpus/ is a corpus
  const entries = readdirSync(FIXTURES_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const corpusDir = join(FIXTURES_DIR, entry.name);
    const metaPath = join(corpusDir, 'corpus.json');

    if (!existsSync(metaPath)) continue;
    const corpus = JSON.parse(readFileSync(metaPath, 'utf8')) as Corpus;
    corpora.push(corpus);

    // Load each .txt file as a document
    const docEntries = readdirSync(corpusDir, { withFileTypes: true });
    for (const docEntry of docEntries) {
      if (!docEntry.isFile() || !docEntry.name.endsWith('.json') || docEntry.name === 'corpus.json') continue;
      const docPath = join(corpusDir, docEntry.name);
      const doc = JSON.parse(readFileSync(docPath, 'utf8')) as Document;
      documents.push(doc);
    }
  }

  return { corpora, documents };
}

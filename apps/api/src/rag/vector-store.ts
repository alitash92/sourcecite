import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { cosineSimilarity } from './embedder.js';

export interface VectorRecord {
  chunkId: string;
  vector: number[];
  metadata: Record<string, string>;
}

export interface VectorStore {
  upsert(records: VectorRecord[]): Promise<void>;
  query(vector: number[], k: number): Promise<{ chunkId: string; score: number }[]>;
  size(): number;
}

/**
 * File-based in-process vector index with cosine (dot-product on unit vecs) top-k.
 * Persists to a JSON file. Scale path: pgvector (DATABASE_URL) / managed vector store
 * behind the same VectorStore interface.
 */
export class FileVectorIndex implements VectorStore {
  private records: VectorRecord[] = [];
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.load();
  }

  private load(): void {
    if (existsSync(this.filePath)) {
      try {
        const raw = readFileSync(this.filePath, 'utf8');
        this.records = JSON.parse(raw) as VectorRecord[];
      } catch {
        this.records = [];
      }
    }
  }

  private persist(): void {
    const dir = dirname(this.filePath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(this.filePath, JSON.stringify(this.records), 'utf8');
  }

  async upsert(records: VectorRecord[]): Promise<void> {
    for (const rec of records) {
      const idx = this.records.findIndex((r) => r.chunkId === rec.chunkId);
      if (idx >= 0) {
        this.records[idx] = rec;
      } else {
        this.records.push(rec);
      }
    }
    this.persist();
  }

  async query(vector: number[], k: number): Promise<{ chunkId: string; score: number }[]> {
    const scored = this.records.map((r) => ({
      chunkId: r.chunkId,
      score: cosineSimilarity(vector, r.vector),
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, k);
  }

  size(): number {
    return this.records.length;
  }
}

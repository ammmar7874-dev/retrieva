// Optional semantic retrieval: real sentence embeddings in the browser via
// Transformers.js (Xenova/all-MiniLM-L6-v2, ~23MB, downloaded once from CDN
// and cached by the browser). Falls back to BM25 with an honest label if the
// model cannot load — never silently.

import type { Chunk, ScoredChunk } from "./rag";
import { tokenize } from "./rag";

type Extractor = (texts: string[], opts: Record<string, unknown>) => Promise<{ data: Float32Array; dims: number[] }>;

let extractorPromise: Promise<Extractor> | null = null;
const embedCache = new Map<string, Float32Array>();

export function loadExtractor(onProgress?: (msg: string) => void): Promise<Extractor> {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      onProgress?.("Downloading embedding model (all-MiniLM-L6-v2, ~23MB, once)…");
      // Dynamic CDN import — webpackIgnore so Next does not try to bundle it.
      const cdnImport = new Function("u", "return import(u)") as (u: string) => Promise<{ pipeline: (...a: unknown[]) => Promise<Extractor> }>;
      const mod = await cdnImport("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/+esm");
      const pipe = await mod.pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
        progress_callback: (p: { status?: string; file?: string; progress?: number }) => {
          if (p.status === "progress" && p.file) {
            onProgress?.(`Downloading ${p.file.split("/").pop()} — ${Math.round(p.progress || 0)}%`);
          }
        },
      });
      onProgress?.("Embedding model ready");
      return pipe as Extractor;
    })().catch((err) => {
      extractorPromise = null;
      throw err;
    });
  }
  return extractorPromise;
}

async function embed(extractor: Extractor, key: string, text: string): Promise<Float32Array> {
  const cached = embedCache.get(key);
  if (cached) return cached;
  const out = await extractor([text.slice(0, 1200)], { pooling: "mean", normalize: true });
  const vec = new Float32Array(out.data);
  embedCache.set(key, vec);
  return vec;
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) dot += a[i] * b[i];
  return dot; // vectors are L2-normalized by the pipeline
}

export async function semanticRetrieve(
  chunks: Chunk[],
  query: string,
  topK: number,
  threshold: number,
  onProgress?: (msg: string) => void
): Promise<ScoredChunk[]> {
  const extractor = await loadExtractor(onProgress);
  const qVec = await embed(extractor, `q:${query}`, query);
  const qTerms = [...new Set(tokenize(query))];
  const scored: ScoredChunk[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    if (i % 8 === 0) onProgress?.(`Embedding chunks ${i + 1}/${chunks.length}…`);
    const vec = await embed(extractor, `c:${c.id}:${c.chars}`, `${c.heading}. ${c.text}`);
    const sim = cosine(qVec, vec);
    const cTerms = new Set(tokenize(c.text));
    scored.push({ ...c, score: sim, norm: Math.max(0, Math.min(1, sim)), matched: qTerms.filter((t) => cTerms.has(t)) });
  }
  onProgress?.("");
  return scored
    .filter((c) => c.norm >= Math.max(threshold, 0.18))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

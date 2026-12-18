import { NextResponse } from "next/server";
import { SEED_DOCS, chunkAll, wordCount } from "@/lib/rag";

export function GET() {
  const chunks = chunkAll(SEED_DOCS, 700, 90);
  return NextResponse.json({
    documents: SEED_DOCS.length,
    collections: [...new Set(SEED_DOCS.map((d) => d.collection))],
    words: SEED_DOCS.reduce((a, d) => a + wordCount(d.body), 0),
    chunks: chunks.length,
    avgChunkTokens: Math.round(chunks.reduce((a, c) => a + c.tokens, 0) / chunks.length),
    chunking: { sizeChars: 700, overlapChars: 90, strategy: "paragraph-aware, section-bound" },
    retrieval: { engine: "BM25 (k1=1.5, b=0.75) with heading boost", production: "LangChain + FAISS / pgvector" },
  });
}

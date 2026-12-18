import { NextRequest, NextResponse } from "next/server";
import { SEED_DOCS, chunkAll, retrieve, extractiveAnswer } from "@/lib/rag";

export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") || "";
  const k = Math.min(10, Math.max(1, Number(req.nextUrl.searchParams.get("k") || 4)));
  if (!q.trim()) {
    return NextResponse.json({ error: "Pass ?q=your+question" }, { status: 400 });
  }
  const started = Date.now();
  const chunks = chunkAll(SEED_DOCS, 700, 90);
  const hits = retrieve(chunks, q, k, 0);
  const answer = extractiveAnswer(q, hits);
  return NextResponse.json({
    query: q,
    tookMs: Date.now() - started,
    chunksSearched: chunks.length,
    answer: answer.parts.map((p) => p.text + (p.cite > 0 ? ` [${p.cite}]` : "")).join(" "),
    groundedness: answer.groundedness,
    sources: hits.map((h, i) => ({
      cite: i + 1,
      chunkId: h.id,
      document: h.docTitle,
      section: h.heading,
      bm25: Number(h.score.toFixed(3)),
      matchedTerms: h.matched,
      text: h.text,
    })),
  });
}

import { NextResponse } from "next/server";
import { SEED_DOCS, docHeadings, wordCount } from "@/lib/rag";

export function GET() {
  return NextResponse.json({
    count: SEED_DOCS.length,
    documents: SEED_DOCS.map((d) => ({
      id: d.id,
      title: d.title,
      collection: d.collection,
      source: d.source,
      addedAt: d.addedAt,
      words: wordCount(d.body),
      sections: docHeadings(d),
    })),
  });
}

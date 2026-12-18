import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "retrieva",
    mode: "demo (BM25 in-browser, BYOK for generative answers)",
    pythonService: "services/api — FastAPI + LangChain + FAISS",
    timestamp: new Date().toISOString(),
  });
}

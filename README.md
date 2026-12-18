<p align="center"><img src="https://retrieva-gamma.vercel.app/logo.png" width="120" alt="Retrieva logo" /></p>

<p align="center"><a href="https://retrieva-gamma.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel" alt="Live demo" /></a> <img src="https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs" alt="Next.js" /> <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /> <img src="https://img.shields.io/badge/Python-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" /></p>

# Retrieva — RAG document Q&A with citations

**Live demo:** https://retrieva-gamma.vercel.app  
**Demo login:** `demo@retrieva.app` / `demo1234` (prefilled on the login page; demo data only)

Ask your documents anything. Retrieva chunks, indexes and retrieves the exact
passages, then answers with amber citation chips you can click to inspect the
evidence. Designed as a research library / reading room: parchment, deep
ink-teal, highlighter-pen citations, index-card documents, margin notes.

**Demo login:** `demo@retrieva.app` / `demo1234` (any input works)

## Honest scope

- **Demo mode (default, zero keys, zero cost):** real BM25 retrieval and
  extractive answering run entirely in the browser over seeded + user-added
  documents (localStorage). Nothing is faked — scores, matched terms,
  groundedness and recall@k are computed from the actual index.
- **BYOK generative mode:** paste a Groq / Gemini / OpenAI / Anthropic key in
  Settings (free tiers exist for Groq and Gemini). The key stays in your
  browser and calls the provider directly with retrieved context; citations
  are still required by the prompt. Provider failure falls back to extractive
  with a clear label.
- **Production service included:** `services/api/` is a FastAPI + LangChain
  pipeline (loaders → `RecursiveCharacterTextSplitter` → local
  sentence-transformers embeddings → FAISS → retriever → LCEL chain).
  Syntax-checked; run it with the requirements below. `db/schema.sql` is the
  PostgreSQL + pgvector schema (384-dim, hybrid vector + full-text).

## Features

- Document library: 4 seeded volumes (clinic handbook, SaaS security policy,
  university prospectus, housing repairs guide), add by paste or `.txt`/`.md`
  upload, search, collections, delete with undo, full-text reader.
- Chunk lab: chunk size (300–1,600 chars) and overlap sliders re-chunk the
  whole library live; chunk viewer with character/token counts.
- Real retrieval: BM25 (k1=1.5, b=0.75) with heading boost, top-k and score
  threshold sliders, matched-term highlighting, animated score bars.
- Chat Q&A: streaming typewriter answers, inline `[1][2]` citation chips that
  scroll to and pulse the source chunk, groundedness meter, follow-up
  suggestions from document headings, export transcript as Markdown.
- Evaluation panel: 8 preset questions with expected source documents;
  recall@k, MRR and hit/miss stamps computed from real retrieval.
- Cmd/Ctrl+K catalogue palette, toasts with undo, persisted settings.
- API routes: `/api/health`, `/api/documents`, `/api/search?q=`, `/api/stats`
  (server-side retrieval over the seed shelf).

## Stack

Next.js 15 · TypeScript · React 19 · minimal deps (next/react only) ·
Python FastAPI + LangChain + FAISS service · PostgreSQL/pgvector schema.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
```

Python service (optional):

```bash
cd services/api
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
# POST /ingest, GET /search?q=, POST /ask
```

## Attribution

Original code written for this portfolio. Pattern inspiration only:
[AnythingLLM](https://github.com/Mintplex-Labs/anything-llm) (MIT, ~69k stars)
and [RAGFlow](https://github.com/infiniflow/ragflow) (Apache-2.0) — the
chat-with-documents / cited-RAG product shape. No code was copied from either
project, and this is not affiliated with them.

## Redesign + free live AI (2026-12-18)
Swiss archival index identity (paper/ink/signal-red, Archivo + mono index numbers),
generated logo in `public/logo.png` (also favicon via `app/icon.png`).
Three labelled answer engines: **Live free AI** via the Pollinations keyless API
(`text.pollinations.ai`, model `openai-fast`, ~1 request/45s anonymous, 30s timeout,
honest extractive fallback with the reason shown), **Demo extractive** (verbatim
quotes, offline), and **BYOK** (Groq/Gemini/OpenAI/Anthropic). Retrieval: BM25 or
optional in-browser semantic embeddings (Transformers.js MiniLM) with labelled fallback.
Note: at verification time Pollinations' classic API was intermittently returning
model-alias errors server-side; the app detects this and falls back honestly.

## Architecture

- Next.js 15 (App Router) + TypeScript + React 19, hand-written CSS design system (no UI kit).
- Seeded demo state in the browser (`localStorage`) so the live demo runs with zero keys and zero cost; numbers on screen are computed from that data.
- Node.js API routes under the app's `api/` folder mirror the domain for health/stats/data checks.
- `db/schema.sql` (+ seed where present) is the PostgreSQL schema for a production deployment on a free tier such as Neon or Supabase.
- `services/api/` — optional Python FastAPI service (see below); the web demo does not depend on it.

## License

MIT © 2026 Muhammad Ammar Amjad. See [LICENSE](LICENSE).

Pattern inspiration: AnythingLLM (MIT) and RAGFlow (Apache-2.0). Original code; no source copied.

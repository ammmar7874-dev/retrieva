-- Retrieva — PostgreSQL + pgvector production schema.
-- Free tier friendly: works on Neon / Supabase free Postgres (pgvector included).
-- Embedding dimension 384 matches sentence-transformers/all-MiniLM-L6-v2,
-- the free local model used by services/api. Switch to 1536 for OpenAI
-- text-embedding-3-small.

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS collections (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_id UUID REFERENCES collections(id) ON DELETE SET NULL,
    title         TEXT NOT NULL,
    source        TEXT,
    body          TEXT NOT NULL,
    word_count    INTEGER NOT NULL DEFAULT 0,
    chunk_size    INTEGER NOT NULL DEFAULT 700,
    chunk_overlap INTEGER NOT NULL DEFAULT 90,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chunks (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    section     TEXT NOT NULL DEFAULT 'Opening',
    content     TEXT NOT NULL,
    char_count  INTEGER NOT NULL,
    token_count INTEGER NOT NULL,
    embedding   vector(384),
    -- lexical fallback / hybrid search, mirroring the browser BM25 demo
    content_tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (document_id, chunk_index)
);

-- Approximate nearest-neighbour index for cosine similarity.
CREATE INDEX IF NOT EXISTS chunks_embedding_idx
    ON chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS chunks_tsv_idx ON chunks USING GIN (content_tsv);
CREATE INDEX IF NOT EXISTS chunks_document_idx ON chunks (document_id);

CREATE TABLE IF NOT EXISTS queries (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question      TEXT NOT NULL,
    answer        TEXT,
    mode          TEXT NOT NULL DEFAULT 'extractive',  -- extractive | groq | gemini | openai | anthropic
    groundedness  NUMERIC(5,2),
    top_k         INTEGER NOT NULL DEFAULT 4,
    threshold     NUMERIC(4,3) NOT NULL DEFAULT 0,
    latency_ms    INTEGER,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS query_citations (
    query_id  UUID NOT NULL REFERENCES queries(id) ON DELETE CASCADE,
    chunk_id  UUID NOT NULL REFERENCES chunks(id) ON DELETE CASCADE,
    rank      INTEGER NOT NULL,
    score     DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (query_id, rank)
);

CREATE TABLE IF NOT EXISTS eval_runs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recall_at_k NUMERIC(5,4) NOT NULL,
    mrr         NUMERIC(5,4) NOT NULL,
    top_k       INTEGER NOT NULL,
    chunk_size  INTEGER NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eval_cases (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question         TEXT NOT NULL,
    expected_doc_id  UUID REFERENCES documents(id) ON DELETE CASCADE,
    expected_note    TEXT
);

-- Hybrid retrieval example (vector + full-text, reciprocal-rank style):
--   SELECT c.id, c.section, c.content,
--          1 - (c.embedding <=> $1) AS cosine,
--          ts_rank(c.content_tsv, plainto_tsquery('english', $2)) AS lexical
--   FROM chunks c
--   ORDER BY (1 - (c.embedding <=> $1)) * 0.7
--          + ts_rank(c.content_tsv, plainto_tsquery('english', $2)) * 0.3 DESC
--   LIMIT $3;

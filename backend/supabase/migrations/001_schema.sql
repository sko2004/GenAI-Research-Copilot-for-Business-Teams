-- ============================================================
-- GenAI Research Copilot – Supabase Schema Migration
-- Run this in your Supabase SQL editor
-- ============================================================

-- Enable the pgvector extension for semantic search
CREATE EXTENSION IF NOT EXISTS vector;

-- ─────────────────────────
-- documents
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS documents (
  doc_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name         TEXT NOT NULL,
  file_url          TEXT NOT NULL,
  source_type       TEXT,
  domain            TEXT DEFAULT 'General',
  upload_time       TIMESTAMPTZ DEFAULT NOW(),
  processing_status TEXT DEFAULT 'pending',
  summary_status    TEXT DEFAULT 'pending'
);

-- ─────────────────────────
-- chunks  (with vector embedding column)
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS chunks (
  chunk_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_id        UUID NOT NULL REFERENCES documents(doc_id) ON DELETE CASCADE,
  chunk_index   INT NOT NULL,
  chunk_text    TEXT NOT NULL,
  page_no       INT,
  section_title TEXT,
  embedding     VECTOR(1536),   -- dimension for text-embedding-ada-002; adjust as needed
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS chunks_embedding_idx
  ON chunks USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- ─────────────────────────
-- summaries
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS summaries (
  summary_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_id                 UUID NOT NULL REFERENCES documents(doc_id) ON DELETE CASCADE,
  executive_summary      TEXT,
  key_takeaways          TEXT[],
  risks                  TEXT[],
  business_implications  TEXT[],
  trend_signals          TEXT[],
  extracted_stats        TEXT[],
  generated_at           TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────
-- queries
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS queries (
  query_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  query_text  TEXT NOT NULL,
  query_type  TEXT NOT NULL DEFAULT 'open_qa',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────
-- answers
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS answers (
  answer_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id           UUID NOT NULL REFERENCES queries(query_id) ON DELETE CASCADE,
  generated_response TEXT NOT NULL,
  confidence_score   NUMERIC(4,3) DEFAULT 0.75,
  created_at         TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────
-- answer_sources (citations)
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS answer_sources (
  answer_source_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  answer_id        UUID NOT NULL REFERENCES answers(answer_id) ON DELETE CASCADE,
  chunk_id         UUID NOT NULL REFERENCES chunks(chunk_id) ON DELETE CASCADE,
  relevance_score  NUMERIC(6,4) DEFAULT 0
);

-- ─────────────────────────
-- comparison_reports
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS comparison_reports (
  comparison_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title             TEXT NOT NULL,
  compared_entities TEXT[] NOT NULL,
  generated_output  TEXT NOT NULL,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────
-- trend_reports
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS trend_reports (
  trend_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  domain        TEXT DEFAULT 'All Domains',
  trend_summary TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────
-- exported_reports
-- ─────────────────────────
CREATE TABLE IF NOT EXISTS exported_reports (
  report_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_type  TEXT NOT NULL,
  report_title TEXT NOT NULL,
  report_url   TEXT DEFAULT '',
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Row Level Security (RLS) – users only see their own data
-- ============================================================

ALTER TABLE documents        ENABLE ROW LEVEL SECURITY;
ALTER TABLE chunks           ENABLE ROW LEVEL SECURITY;
ALTER TABLE summaries        ENABLE ROW LEVEL SECURITY;
ALTER TABLE queries          ENABLE ROW LEVEL SECURITY;
ALTER TABLE answers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE answer_sources   ENABLE ROW LEVEL SECURITY;
ALTER TABLE comparison_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE trend_reports    ENABLE ROW LEVEL SECURITY;
ALTER TABLE exported_reports ENABLE ROW LEVEL SECURITY;

-- Documents: user must own the document
CREATE POLICY "user_owns_documents"     ON documents        FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_owns_comparisons"   ON comparison_reports FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_owns_trends"        ON trend_reports    FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_owns_queries"       ON queries          FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_owns_exports"       ON exported_reports FOR ALL USING (auth.uid() = user_id);

-- Chunks, summaries, answers inherit user ownership via document
CREATE POLICY "chunks_via_document"     ON chunks    FOR ALL USING (
  EXISTS (SELECT 1 FROM documents WHERE documents.doc_id = chunks.doc_id AND documents.user_id = auth.uid())
);
CREATE POLICY "summaries_via_document"  ON summaries FOR ALL USING (
  EXISTS (SELECT 1 FROM documents WHERE documents.doc_id = summaries.doc_id AND documents.user_id = auth.uid())
);
CREATE POLICY "answers_via_query"       ON answers   FOR ALL USING (
  EXISTS (SELECT 1 FROM queries WHERE queries.query_id = answers.query_id AND queries.user_id = auth.uid())
);
CREATE POLICY "sources_via_answer"      ON answer_sources FOR ALL USING (
  EXISTS (
    SELECT 1 FROM answers
    JOIN queries ON queries.query_id = answers.query_id
    WHERE answers.answer_id = answer_sources.answer_id
      AND queries.user_id = auth.uid()
  )
);

-- ============================================================
-- Storage bucket: 'documents'
-- Create this in Supabase dashboard → Storage → New Bucket
-- Name: documents, Public: false, File size limit: 50MB
-- ============================================================

-- Optional: match_documents RPC for pgvector similarity search
-- Replace with your actual embedding dimension (1536 for ada-002)
CREATE OR REPLACE FUNCTION match_documents(
  query_embedding VECTOR(1536),
  match_count     INT DEFAULT 5
)
RETURNS TABLE (
  chunk_id      UUID,
  doc_id        UUID,
  chunk_text    TEXT,
  page_no       INT,
  similarity    FLOAT
)
LANGUAGE sql STABLE AS $$
  SELECT
    c.chunk_id,
    c.doc_id,
    c.chunk_text,
    c.page_no,
    1 - (c.embedding <=> query_embedding) AS similarity
  FROM chunks c
  JOIN documents d ON d.doc_id = c.doc_id
  WHERE d.user_id = auth.uid()
  ORDER BY c.embedding <=> query_embedding
  LIMIT match_count;
$$;

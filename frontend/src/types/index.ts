// ─── Document Types ────────────────────────────────────────────────────────────
export interface Document {
  doc_id: string;
  user_id: string;
  file_name: string;
  file_url: string;
  source_type: string;
  domain: string;
  upload_time: string;
  processing_status: 'pending' | 'processing' | 'done' | 'error';
  summary_status: 'pending' | 'done' | 'error';
}

// ─── Summary Types ─────────────────────────────────────────────────────────────
export interface Summary {
  summary_id: string;
  doc_id: string;
  executive_summary: string;
  key_takeaways: string[];
  risks: string[];
  business_implications: string[];
  trend_signals: string[];
  extracted_stats: string[];
  generated_at: string;
}

// ─── Chunk Types ───────────────────────────────────────────────────────────────
export interface Chunk {
  chunk_id: string;
  doc_id: string;
  chunk_index: number;
  chunk_text: string;
  page_no: number | null;
  section_title: string | null;
  embedding: number[] | null;
}

// ─── QA Types ─────────────────────────────────────────────────────────────────
export interface QueryRecord {
  query_id: string;
  user_id: string;
  query_text: string;
  query_type: QueryType;
  created_at: string;
}

export type QueryType =
  | 'summary_query'
  | 'comparison_query'
  | 'trend_query'
  | 'risk_query'
  | 'open_qa';

export interface AnswerRecord {
  answer_id: string;
  query_id: string;
  generated_response: string;
  confidence_score: number;
  created_at: string;
}

export interface AnswerSource {
  answer_source_id: string;
  answer_id: string;
  chunk_id: string;
  relevance_score: number;
  chunk_text?: string;
  file_name?: string;
  page_no?: number;
}

// ─── Comparison Types ──────────────────────────────────────────────────────────
export interface ComparisonReport {
  comparison_id: string;
  user_id: string;
  title: string;
  compared_entities: string[];
  generated_output: string;
  created_at: string;
}

// ─── Trend Types ───────────────────────────────────────────────────────────────
export interface TrendReport {
  trend_id: string;
  user_id: string;
  domain: string;
  trend_summary: string;
  created_at: string;
}

// ─── Export Types ──────────────────────────────────────────────────────────────
export interface ExportedReport {
  report_id: string;
  user_id: string;
  report_type: 'market_outlook' | 'risk_assessment' | 'competitor_landscape' | 'research_memo';
  report_title: string;
  report_url: string;
  created_at: string;
}

// ─── UI State Types ────────────────────────────────────────────────────────────
export interface GroqMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface RAGResult {
  answer: string;
  sources: AnswerSource[];
  confidence: number;
  queryType: QueryType;
}

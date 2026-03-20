/**
 * api.ts
 * ────────────────────────────────────────────────────────────────────────────
 * Central HTTP client for all calls to the Python FastAPI backend.
 * All AI-heavy operations (RAG, summarization, comparison, trends, reports)
 * are delegated to the backend.
 * Auth remains handled by Supabase directly in the browser.
 * ────────────────────────────────────────────────────────────────────────────
 */

const BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(error.detail ?? `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

// ─── Documents ───────────────────────────────────────────────────────────────

export interface ProcessDocumentResponse {
  doc_id: string;
  chunks_stored: number;
  summary: Record<string, unknown> | null;
}

export const processDocument = (body: {
  user_id: string;
  doc_id: string;
  file_url: string;
  file_name: string;
  file_content_base64: string;
  file_type: string;
  domain: string;
}) =>
  request<ProcessDocumentResponse>('/api/documents/process', {
    method: 'POST',
    body: JSON.stringify(body),
  });

// ─── Q&A ─────────────────────────────────────────────────────────────────────

export interface QAResponse {
  answer: string;
  sources: Array<{
    chunk_id: string;
    file_name: string;
    page_no: number | null;
    chunk_text: string;
    relevance_score: number;
  }>;
  confidence: number;
  query_type: string;
}

export const askQuestion = (body: {
  user_id: string;
  query: string;
  query_type: string;
}) =>
  request<QAResponse>('/api/qa/ask', {
    method: 'POST',
    body: JSON.stringify(body),
  });

// ─── Comparison ──────────────────────────────────────────────────────────────

export interface ComparisonResponse {
  title: string;
  output: string;
  entities: string[];
}

export const generateComparison = (body: {
  user_id: string;
  entities: string[];
  extra_context?: string;
}) =>
  request<ComparisonResponse>('/api/comparison/generate', {
    method: 'POST',
    body: JSON.stringify(body),
  });

// ─── Trends ──────────────────────────────────────────────────────────────────

export interface TrendsResponse {
  domain: string;
  trend_summary: string;
}

export const generateTrends = (body: {
  user_id: string;
  domain: string;
}) =>
  request<TrendsResponse>('/api/trends/generate', {
    method: 'POST',
    body: JSON.stringify(body),
  });

// ─── Reports ─────────────────────────────────────────────────────────────────

export interface ReportResponse {
  report_type: string;
  title: string;
  content: string;
}

export const generateReport = (body: {
  user_id: string;
  report_type: string;
  title?: string;
}) =>
  request<ReportResponse>('/api/reports/generate', {
    method: 'POST',
    body: JSON.stringify(body),
  });

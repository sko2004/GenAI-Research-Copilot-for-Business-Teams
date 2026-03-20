"""
services/rag_pipeline.py
─────────────────────────────────────────────────────────────────────────────
Full server-side RAG pipeline:
  1. chunk_text()           – Split document text into overlapping chunks
  2. store_chunks()         – Persist chunks to Supabase
  3. retrieve_chunks()      – Keyword-based retrieval (pgvector-ready drop-in)
  4. build_prompt()         – Construct query-type-aware Groq prompt
  5. synthesise()           – Retrieve + prompt + Groq → structured answer
  6. generate_summary()     – Full Groq-powered document summary
─────────────────────────────────────────────────────────────────────────────
"""

import json
import logging
from typing import Any

from services.supabase_client import supabase
from services.groq_client import chat_complete

logger = logging.getLogger(__name__)

CHUNK_SIZE = 800       # characters
CHUNK_OVERLAP = 120    # overlap between consecutive chunks


# ─── 1. Chunking ──────────────────────────────────────────────────────────────
def chunk_text(text: str, doc_id: str) -> list[dict[str, Any]]:
    """Split cleaned text into overlapping chunks."""
    cleaned = " ".join(text.split())
    chunks: list[dict[str, Any]] = []
    start, index = 0, 0

    while start < len(cleaned):
        end = min(start + CHUNK_SIZE, len(cleaned))
        chunks.append({
            "doc_id": doc_id,
            "chunk_index": index,
            "chunk_text": cleaned[start:end],
            "page_no": None,
        })
        index += 1
        start += CHUNK_SIZE - CHUNK_OVERLAP

    return chunks


# ─── 2. Store Chunks ──────────────────────────────────────────────────────────
def store_chunks(chunks: list[dict[str, Any]]) -> int:
    """Upsert chunks into Supabase. Returns number of chunks stored."""
    if not chunks:
        return 0
    result = supabase.table("chunks").insert(chunks).execute()
    return len(chunks)


# ─── 3. Retrieve Relevant Chunks ──────────────────────────────────────────────
def retrieve_relevant_chunks(
    query: str,
    user_id: str,
    top_k: int = 6,
) -> list[dict[str, Any]]:
    """
    Retrieve semantically relevant chunks for a query.

    Current implementation: keyword overlap scoring (works without pgvector).
    To upgrade to full vector search, replace with:
        supabase.rpc("match_documents", {"query_embedding": [...], "match_count": top_k})
    """
    # Fetch user's documents
    docs_result = (
        supabase.table("documents")
        .select("doc_id, file_name")
        .eq("user_id", user_id)
        .execute()
    )
    docs = docs_result.data or []
    if not docs:
        return []

    doc_ids = [d["doc_id"] for d in docs]
    doc_map = {d["doc_id"]: d["file_name"] for d in docs}

    # Fetch all chunks for this user's documents
    chunks_result = (
        supabase.table("chunks")
        .select("chunk_id, doc_id, chunk_text, page_no")
        .in_("doc_id", doc_ids)
        .execute()
    )
    chunks = chunks_result.data or []
    if not chunks:
        return []

    # Score by keyword overlap
    query_words = {w.lower() for w in query.split() if len(w) > 3}

    def score(chunk: dict) -> int:
        text_lower = chunk["chunk_text"].lower()
        return sum(1 for word in query_words if word in text_lower)

    scored = sorted(chunks, key=score, reverse=True)[:top_k]

    return [
        {
            "chunk_id": c["chunk_id"],
            "doc_id": c["doc_id"],
            "chunk_text": c["chunk_text"],
            "page_no": c.get("page_no"),
            "file_name": doc_map.get(c["doc_id"], "Unknown"),
            "relevance_score": score(c),
        }
        for c in scored
    ]


# ─── 4. Prompt Builder ────────────────────────────────────────────────────────
def build_prompt(query: str, context: str, query_type: str) -> str:
    role = (
        "You are an expert business research analyst and McKinsey-style consultant. "
        "Answer ONLY using the provided evidence. Structure your response professionally."
    )

    prompts = {
        "risk_query": f"""{role}

Evidence:
{context}

Task: Identify and categorise all operational, market, regulatory, and strategic risks.
For each risk: Category | Description | Business Implication.

Query: {query}""",

        "comparison_query": f"""{role}

Evidence:
{context}

Task: Structured comparison covering:
- Market Position | Growth Strategy | Strengths | Weaknesses | Expansion Signals

Query: {query}""",

        "trend_query": f"""{role}

Evidence:
{context}

Task: Identify macro and micro trends, sector shifts, demand signals, and emerging themes.
Group by theme category.

Query: {query}""",
    }

    return prompts.get(
        query_type,
        f"""{role}

Evidence:
{context}

Task: Answer the query in a structured, consulting-style format.

Query: {query}""",
    )


# ─── 5. Synthesise (Retrieve + Generate + Persist) ────────────────────────────
def synthesise(
    query: str,
    user_id: str,
    query_type: str,
    top_k: int = 6,
) -> dict[str, Any]:
    """Full RAG: retrieve → prompt → generate → persist."""
    sources = retrieve_relevant_chunks(query, user_id, top_k)

    context = "\n\n---\n\n".join(
        f"[Source {i+1} – {s['file_name']}]\n{s['chunk_text']}"
        for i, s in enumerate(sources)
    ) or "(No documents found. Answer using general business knowledge and note the absence of documents.)"

    prompt = build_prompt(query, context, query_type)
    answer = chat_complete(prompt, temperature=0.3, max_tokens=2048)

    confidence = 0.85 if sources else 0.45

    # Persist query + answer + sources
    try:
        q_result = (
            supabase.table("queries")
            .insert({"user_id": user_id, "query_text": query, "query_type": query_type})
            .execute()
        )
        q_id = q_result.data[0]["query_id"] if q_result.data else None

        if q_id:
            a_result = (
                supabase.table("answers")
                .insert({
                    "query_id": q_id,
                    "generated_response": answer,
                    "confidence_score": round(confidence, 3),
                })
                .execute()
            )
            a_id = a_result.data[0]["answer_id"] if a_result.data else None

            if a_id and sources:
                supabase.table("answer_sources").insert([
                    {
                        "answer_id": a_id,
                        "chunk_id": s["chunk_id"],
                        "relevance_score": s["relevance_score"],
                    }
                    for s in sources
                ]).execute()
    except Exception as e:
        logger.warning("Failed to persist Q&A to Supabase: %s", e)

    return {
        "answer": answer,
        "sources": sources,
        "confidence": confidence,
        "query_type": query_type,
    }


# ─── 6. Document Summary ──────────────────────────────────────────────────────
def generate_document_summary(doc_id: str, text: str) -> dict[str, Any] | None:
    """Generate consulting-style structured summary for a document."""
    truncated = text[:12000]

    prompt = f"""You are a senior business analyst. Analyze this document and produce a structured summary.

Document (excerpt):
{truncated}

Return a JSON object with these exact keys:
{{
  "executive_summary": "<2-3 paragraph executive summary>",
  "key_takeaways": ["<takeaway 1>", "..."],
  "risks": ["<risk 1>", "..."],
  "business_implications": ["<implication 1>", "..."],
  "trend_signals": ["<trend 1>", "..."],
  "extracted_stats": ["<stat or figure 1>", "..."]
}}

Return ONLY valid JSON. No markdown fences. No extra text."""

    raw = chat_complete(prompt, temperature=0.2, max_tokens=2048)

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        # Try to extract JSON from dirty output
        import re
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        if match:
            try:
                parsed = json.loads(match.group())
            except Exception:
                logger.error("Could not parse summary JSON for doc %s", doc_id)
                return None
        else:
            return None

    record = {
        "doc_id": doc_id,
        "executive_summary": parsed.get("executive_summary", ""),
        "key_takeaways": parsed.get("key_takeaways", []),
        "risks": parsed.get("risks", []),
        "business_implications": parsed.get("business_implications", []),
        "trend_signals": parsed.get("trend_signals", []),
        "extracted_stats": parsed.get("extracted_stats", []),
    }

    try:
        result = supabase.table("summaries").insert(record).execute()
        return result.data[0] if result.data else record
    except Exception as e:
        logger.error("Failed to store summary: %s", e)
        return record

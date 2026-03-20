"""
routes/qa.py
─────────────────────────────────────────────────────────────────────────────
POST /api/qa/ask

Full RAG endpoint:
  1. Retrieve relevant chunks from Supabase by keyword match
  2. Build query-type-aware prompt
  3. Call Groq mixtral-8x7b-32768
  4. Persist query + answer + citations to Supabase
  5. Return structured response with sources
─────────────────────────────────────────────────────────────────────────────
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from services.rag_pipeline import synthesise

router = APIRouter(prefix="/api/qa", tags=["qa"])


class AskRequest(BaseModel):
    user_id: str
    query: str
    query_type: str = "open_qa"
    top_k: int = 6


class SourceItem(BaseModel):
    chunk_id: str
    file_name: str
    page_no: int | None = None
    chunk_text: str
    relevance_score: float


class AskResponse(BaseModel):
    answer: str
    sources: list[SourceItem]
    confidence: float
    query_type: str


@router.post("/ask", response_model=AskResponse)
async def ask_question(body: AskRequest):
    """
    RAG-based question answering over user's uploaded documents.
    """
    if not body.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    try:
        result = synthesise(
            query=body.query,
            user_id=body.user_id,
            query_type=body.query_type,
            top_k=body.top_k,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"RAG pipeline error: {e}")

    return AskResponse(
        answer=result["answer"],
        sources=[SourceItem(**s) for s in result["sources"]],
        confidence=result["confidence"],
        query_type=result["query_type"],
    )

"""
routes/documents.py
─────────────────────────────────────────────────────────────────────────────
POST /api/documents/process

Receives a base64-encoded document from the frontend, runs server-side:
  1. Text extraction (PDF / DOCX / TXT / CSV)
  2. Text chunking
  3. Supabase chunk storage
  4. Groq AI summary generation
─────────────────────────────────────────────────────────────────────────────
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from services.document_parser import extract_text_from_base64
from services.rag_pipeline import chunk_text, store_chunks, generate_document_summary

router = APIRouter(prefix="/api/documents", tags=["documents"])


class ProcessDocumentRequest(BaseModel):
    user_id: str
    doc_id: str
    file_url: str
    file_name: str
    file_content_base64: str
    file_type: str
    domain: str = "General"


class ProcessDocumentResponse(BaseModel):
    doc_id: str
    chunks_stored: int
    summary: dict | None = None


@router.post("/process", response_model=ProcessDocumentResponse)
async def process_document(body: ProcessDocumentRequest):
    """
    Extract text → chunk → store in Supabase → generate AI summary.
    Called by the frontend after it uploads the raw file to Supabase Storage.
    """
    # 1. Extract text server-side
    try:
        raw_text = extract_text_from_base64(
            body.file_content_base64,
            body.file_name,
            body.file_type,
        )
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Text extraction failed: {e}")

    if not raw_text.strip():
        raise HTTPException(status_code=422, detail="Extracted text is empty. Unsupported file format?")

    # 2. Chunk text
    chunks = chunk_text(raw_text, body.doc_id)

    # 3. Store chunks
    stored = store_chunks(chunks)

    # 4. Generate AI summary
    summary = generate_document_summary(body.doc_id, raw_text)

    return ProcessDocumentResponse(
        doc_id=body.doc_id,
        chunks_stored=stored,
        summary=summary,
    )

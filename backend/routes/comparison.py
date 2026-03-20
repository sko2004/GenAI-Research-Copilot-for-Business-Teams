"""
routes/comparison.py
─────────────────────────────────────────────────────────────────────────────
POST /api/comparison/generate

Generates a McKinsey-style competitor comparison using:
  1. Retrieved evidence chunks from user's documents
  2. Groq synthesis with a structured comparison prompt
─────────────────────────────────────────────────────────────────────────────
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from services.rag_pipeline import retrieve_relevant_chunks
from services.groq_client import chat_complete

router = APIRouter(prefix="/api/comparison", tags=["comparison"])

COMPARISON_DIMENSIONS = [
    "Market Position", "Growth Strategy", "Product / Service Focus",
    "Strengths", "Weaknesses & Risks", "Revenue Model", "Expansion Priorities",
    "Technology Adoption", "Regulatory Exposure", "Strategic Posture",
]


class ComparisonRequest(BaseModel):
    user_id: str
    entities: list[str]
    extra_context: str | None = None


class ComparisonResponse(BaseModel):
    title: str
    output: str
    entities: list[str]


@router.post("/generate", response_model=ComparisonResponse)
async def generate_comparison(body: ComparisonRequest):
    """
    Retrieve evidence from documents and generate a structured competitor comparison.
    """
    filled = [e.strip() for e in body.entities if e.strip()]
    if len(filled) < 2:
        raise HTTPException(status_code=400, detail="At least 2 entities required.")

    # Retrieve evidence
    query = f"Compare {', '.join(filled)}: strategy, market position, strengths, weaknesses."
    sources = retrieve_relevant_chunks(query, body.user_id, top_k=8)
    context = "\n---\n".join(
        f"[{s['file_name']}]\n{s['chunk_text']}" for s in sources
    ) or "(No documents found. Use general business knowledge but note the absence of documents.)"

    prompt = f"""You are a senior McKinsey strategy analyst. Compare the following entities.

Entities: {', '.join(filled)}

Additional context: {body.extra_context or 'None'}

Evidence from research documents:
{context}

Produce:
1. A 2–3 sentence executive summary of the comparison
2. A Markdown comparison table across these dimensions: {', '.join(COMPARISON_DIMENSIONS)}
3. "Key Strategic Observations": 3–4 bullet points

Be concise, evidence-grounded, and business-professional."""

    try:
        output = chat_complete(prompt, temperature=0.3, max_tokens=3000)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Groq generation failed: {e}")

    title = f"{filled[0]} vs {' vs '.join(filled[1:])}"
    return ComparisonResponse(title=title, output=output, entities=filled)

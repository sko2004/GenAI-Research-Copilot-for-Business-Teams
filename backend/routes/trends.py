"""
routes/trends.py
─────────────────────────────────────────────────────────────────────────────
POST /api/trends/generate

Extracts macro and micro trends from the user's document corpus using:
  1. Broad evidence retrieval across all documents
  2. Groq synthesis with domain-scoped trend analysis prompt
─────────────────────────────────────────────────────────────────────────────
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from services.rag_pipeline import retrieve_relevant_chunks
from services.groq_client import chat_complete

router = APIRouter(prefix="/api/trends", tags=["trends"])

TREND_CATEGORIES = [
    "Macroeconomic Shifts", "Regulatory Developments", "Technology Adoption",
    "Demand-Side Changes", "Competitive Dynamics", "Cost & Supply Chain Pressures",
    "Emerging Business Models", "ESG & Sustainability",
]


class TrendsRequest(BaseModel):
    user_id: str
    domain: str = "All Domains"


class TrendsResponse(BaseModel):
    domain: str
    trend_summary: str


@router.post("/generate", response_model=TrendsResponse)
async def generate_trends(body: TrendsRequest):
    """
    Extract trends and themes from the user's uploaded document corpus.
    """
    query = (
        f"Key trends, themes, and macro shifts in "
        f"{'all business documents' if body.domain == 'All Domains' else body.domain + ' sector documents'}"
    )

    sources = retrieve_relevant_chunks(query, body.user_id, top_k=10)
    context = "\n---\n".join(
        f"[{i+1}] {s['file_name']}\n{s['chunk_text']}" for i, s in enumerate(sources)
    ) or "(No documents found. Provide a generic trend analysis and note the lack of documents.)"

    prompt = f"""You are a senior market intelligence analyst.
Domain: {body.domain}

Evidence:
{context}

Produce a structured Trend Analysis Report with these sections:
1. **Trend Summary** – 2–3 sentence executive overview
2. **Major Trends by Category** – for each category below, list 2–4 specific trends:
   {', '.join(TREND_CATEGORIES)}
3. **Emerging Signals** – 3–5 early-stage signals worth monitoring
4. **Strategic Implications** – 3–4 business implications and recommended actions

Use Markdown headers and bullet points. Be specific and evidence-grounded."""

    try:
        trend_summary = chat_complete(prompt, temperature=0.35, max_tokens=3000)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Groq generation failed: {e}")

    return TrendsResponse(domain=body.domain, trend_summary=trend_summary)

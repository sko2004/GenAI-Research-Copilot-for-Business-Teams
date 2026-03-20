"""
routes/reports.py
─────────────────────────────────────────────────────────────────────────────
POST /api/reports/generate

Generates consulting-quality structured reports using:
  1. Broad document evidence retrieval
  2. Report-type-specific Groq prompt (4 templates)
─────────────────────────────────────────────────────────────────────────────
"""

from datetime import date
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from services.rag_pipeline import retrieve_relevant_chunks
from services.groq_client import chat_complete

router = APIRouter(prefix="/api/reports", tags=["reports"])

TODAY = date.today().strftime("%d %B %Y")

REPORT_PROMPTS: dict[str, str] = {
    "market_outlook": f"""Generate a consulting-quality Market Outlook report. Today: {TODAY}.

Evidence: {{context}}

Include these sections with Markdown headers:
1. Executive Overview
2. Market Size & Growth Trajectory
3. Key Growth Drivers (bullet list)
4. Major Headwinds & Challenges (bullet list)
5. Regulatory Environment
6. Strategic Opportunities (bullet list)
7. Outlook & Recommendations

Be structured, evidence-backed. Mark unsupported claims with "(general knowledge)".""",

    "risk_assessment": f"""Generate a consulting-quality Risk Assessment Report. Today: {TODAY}.

Evidence: {{context}}

Include:
1. Risk Summary (2–3 sentences)
2. Risk Register Table (Markdown): | Risk | Category | Severity | Likelihood | Mitigation |
   (cover Market, Operational, Regulatory/Compliance, Strategic, Financial risks)
3. Overall Risk Posture Narrative
4. Recommended Risk Mitigation Actions (numbered list)

Use RAG (Red/Amber/Green) risk ratings where appropriate.""",

    "competitor_landscape": f"""Generate a consulting-quality Competitor Landscape Report. Today: {TODAY}.

Evidence: {{context}}

Include:
1. Market Overview (2–3 sentences)
2. Key Players (from evidence)
3. Competitive Positioning Analysis
4. Strengths & Weaknesses Table
5. Market White Spaces & Opportunities
6. Strategic Implications (bullet list)

Use tables for comparisons.""",

    "research_memo": f"""Generate a professional Research Memo. Today: {TODAY}.

Evidence: {{context}}

Format:
TO: Strategy Team
FROM: GenAI Research Copilot
DATE: {TODAY}
RE: [Derive appropriate subject from evidence]

1. Purpose (1–2 sentences)
2. Key Findings (5–7 bullets)
3. Risks & Concerns (3–4 bullets)
4. Strategic Implications (3–4 bullets)
5. Recommended Next Steps (numbered list)

Keep tone professional and decision-ready.""",
}


class ReportRequest(BaseModel):
    user_id: str
    report_type: str
    title: str | None = None


class ReportResponse(BaseModel):
    report_type: str
    title: str
    content: str


@router.post("/generate", response_model=ReportResponse)
async def generate_report(body: ReportRequest):
    """
    Generate a structured consulting-quality report from user's document corpus.
    """
    if body.report_type not in REPORT_PROMPTS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid report_type. Choose from: {list(REPORT_PROMPTS.keys())}",
        )

    query = f"Generate a {body.report_type.replace('_', ' ')} from all available research documents."
    sources = retrieve_relevant_chunks(query, body.user_id, top_k=10)

    context = "\n---\n".join(
        f"[Source {i+1} – {s['file_name']}]\n{s['chunk_text']}" for i, s in enumerate(sources)
    ) or "(No documents uploaded. Generate a template-style example and note that document content is needed.)"

    prompt = REPORT_PROMPTS[body.report_type].replace("{context}", context)

    try:
        content = chat_complete(prompt, temperature=0.25, max_tokens=3500)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Groq generation failed: {e}")

    labels = {
        "market_outlook": "Market Outlook",
        "risk_assessment": "Risk Assessment",
        "competitor_landscape": "Competitor Landscape",
        "research_memo": "Research Memo",
    }
    title = body.title or f"{labels.get(body.report_type, 'Report')} – {TODAY}"

    return ReportResponse(report_type=body.report_type, title=title, content=content)

"""
services/document_parser.py
─────────────────────────────────────────────────────────────────────────────
Server-side document text extraction.

Supported formats:
  PDF   → pdfplumber (best text accuracy + table support)
  DOCX  → python-docx
  TXT   → direct decode
  CSV   → direct decode
  Other → attempt UTF-8 decode, fallback to latin-1
─────────────────────────────────────────────────────────────────────────────
"""

import base64
import io
import logging
from typing import Optional

logger = logging.getLogger(__name__)


def extract_text_from_base64(
    file_content_base64: str,
    file_name: str,
    file_type: str,
) -> str:
    """
    Decode a base64-encoded file and extract its plain text.

    Args:
        file_content_base64: Base64-encoded file contents (no data-URI prefix).
        file_name: Original filename (used to determine format by extension).
        file_type: MIME type (secondary fallback for format detection).

    Returns:
        Extracted plain text string.
    """
    raw_bytes = base64.b64decode(file_content_base64)
    ext = file_name.lower().rsplit(".", 1)[-1] if "." in file_name else ""

    if ext == "pdf" or "pdf" in file_type:
        return _extract_pdf(raw_bytes)
    elif ext in ("docx",) or "wordprocessingml" in file_type:
        return _extract_docx(raw_bytes)
    elif ext in ("txt", "csv", "md"):
        return _extract_text(raw_bytes)
    else:
        # Generic fallback
        return _extract_text(raw_bytes)


# ─── PDF ──────────────────────────────────────────────────────────────────────
def _extract_pdf(raw: bytes) -> str:
    try:
        import pdfplumber  # type: ignore

        pages = []
        with pdfplumber.open(io.BytesIO(raw)) as pdf:
            for page in pdf.pages:
                text = page.extract_text() or ""
                # Also extract tables
                for table in page.extract_tables():
                    for row in table:
                        text += "\n" + " | ".join(
                            (cell or "").strip() for cell in row if cell
                        )
                pages.append(text)
        return "\n\n".join(pages)
    except Exception as e:
        logger.error("PDF extraction failed: %s", e)
        return ""


# ─── DOCX ─────────────────────────────────────────────────────────────────────
def _extract_docx(raw: bytes) -> str:
    try:
        from docx import Document  # type: ignore

        doc = Document(io.BytesIO(raw))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        # Also extract table content
        for table in doc.tables:
            for row in table.rows:
                paragraphs.append(
                    " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                )
        return "\n".join(paragraphs)
    except Exception as e:
        logger.error("DOCX extraction failed: %s", e)
        return ""


# ─── Plain text / CSV ─────────────────────────────────────────────────────────
def _extract_text(raw: bytes) -> str:
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("latin-1", errors="replace")

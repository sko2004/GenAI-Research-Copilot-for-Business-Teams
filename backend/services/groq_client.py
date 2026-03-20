"""
services/groq_client.py
─────────────────────────────────────────────────────────────────────────────
Initialises a shared Groq client from the environment variable.
─────────────────────────────────────────────────────────────────────────────
"""

import os
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")

groq_client = Groq(api_key=GROQ_API_KEY)

DEFAULT_MODEL = "mixtral-8x7b-32768"


def chat_complete(prompt: str, temperature: float = 0.3, max_tokens: int = 2048) -> str:
    """Send a single-turn prompt to Groq and return the text response."""
    response = groq_client.chat.completions.create(
        model=DEFAULT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=temperature,
        max_tokens=max_tokens,
    )
    return response.choices[0].message.content or ""

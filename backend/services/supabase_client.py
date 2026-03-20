"""
services/supabase_client.py
─────────────────────────────────────────────────────────────────────────────
Initialises a single shared Supabase client using the service-role key so
the backend can bypass RLS when needed (e.g. inserting chunks server-side).
─────────────────────────────────────────────────────────────────────────────
"""

import os
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_KEY: str = os.getenv("SUPABASE_SERVICE_KEY", "")

if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
    raise RuntimeError(
        "SUPABASE_URL and SUPABASE_SERVICE_KEY must be set in backend/.env"
    )

supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)

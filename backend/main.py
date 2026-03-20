"""
main.py
─────────────────────────────────────────────────────────────────────────────
Main entry point for the GenAI Research Copilot Python Backend.
Built with FastAPI, standard Python dependencies, and uses Groq + Supabase.
─────────────────────────────────────────────────────────────────────────────
"""

import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

# Import routes
from routes import documents, qa, comparison, trends, reports

load_dotenv()

app = FastAPI(
    title="GenAI Research Copilot Backend",
    description="Python FastAPI backend for source-grounded business research and insight extraction.",
    version="1.0.0",
)

# CORS Configuration
# Allow frontend (default Vite port 5173) to communicate with this backend
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Health Check
@app.get("/")
async def health_check():
    return {
        "status": "online",
        "service": "GenAI Research Copilot API",
        "version": "1.0.0"
    }

# Register individual routers
app.include_router(documents.router)
app.include_router(qa.router)
app.include_router(comparison.router)
app.include_router(trends.router)
app.include_router(reports.router)

if __name__ == "__main__":
    import uvicorn
    # Start the backend server on port 8000
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

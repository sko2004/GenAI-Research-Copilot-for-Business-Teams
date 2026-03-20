# 🚀 GenAI Research Copilot for Business Teams

> A source-grounded research, insight extraction, and decision-support platform built for consulting, strategy, and analyst workflows.

---

## 🌟 Overview

The **GenAI Research Copilot** is a production-grade full-stack platform that enables business teams to process high volumes of unstructured research documents (PDFs, Word docs, CSVs, TXT) and extract intelligence that is **100% grounded in evidence**.

By combining a **React frontend** for seamless user experience with a **Python/FastAPI AI engine**, the platform orchestrates a advanced RAG (Retrieval-Augmented Generation) pipeline using **Groq (Mixtral 8x7B)** and **Supabase (PostgreSQL + pgvector)**.

---

## 🔥 Key Features

| Category | Feature | Description |
|---|---|---|
| 📤 **Ingestion** | **Multi-Format Upload** | Drag & drop PDF, DOCX, TXT, CSV. Domain-tagging (EV, Finance, ESG, etc.) |
| 🧩 **AI Analysis** | **Smart Summaries** | Automatic executive summaries, risks, and trend signal extraction per document. |
| 💬 **Research** | **Contextual Q&A** | Chat with your document library. Citations link directly back to source chunks. |
| 🆚 **Strategy** | **Competitor Comparison** | Side-by-side McKinsey-style analysis of multiple entities from research evidence. |
| 📈 **Intelligence** | **Trend Hub** | Macro-trend extraction and emerging signal monitoring across your entire library. |
| 📄 **Outputs** | **Report Export** | Generate "Market Outlook," "Risk Assessment," and "Memos" in Markdown or Text. |
| 🛡 **Privacy** | **RLS Security** | Row-Level Security ensures users only see and search their own uploaded research. |

---

## 🏗 Project Architecture

The project is strictly divided into **Frontend** and **Backend** to ensure scalability and professional deployment.

```text
GenAI Research Copilot/
├── frontend/               # React + Vite UI
│   ├── src/                # Fully modern React source code
│   │   ├── pages/          # 8 core research & analytics pages
│   │   ├── lib/api.ts      # Typed client to call the Python backend
│   │   └── store/          # Zustand global state (Auth & UI)
│   └── package.json        # Frontend scripts (Port 5173)
├── backend/                # Python FastAPI Engine
│   ├── main.py             # FastAPI Server (Port 8000)
│   ├── routes/             # API Endpoints (QA, Analysis, Reports)
│   ├── services/           # RAG Pipeline, PDF Parser, Groq Wrapper
│   └── supabase/           # SQL Migrations & Schema (Service Role Access)
└── README.md               # Main Documentation
```

---

## 🛠 Tech Stack

### **Frontend**
- **Library**: React 18 + TypeScript.
- **Styling**: Tailwind CSS (Premium glassmorphism & dark/light theme ready).
- **Icons**: Lucide React.
- **Auth**: Supabase Auth (Integrated Google OAuth & Magic Links).
- **State**: Zustand.

### **Backend**
- **Framework**: FastAPI (Asynchronous Python).
- **LLM**: Groq SDK (Mixtral 8x7B-32768) – Ultra-low latency inference.
- **Library**: `pdfplumber` (High-accuracy PDF/Table extraction).
- **Database**: Supabase PostgreSQL (Structured data + Vectors).
- **RAG**: Custom chunking (800 char window, 120 char overlap) with keyword/semantic retrieval.

---

## 🚀 Setup & Installation

### **1. Prerequisites**
- Node.js (v18+) & NPM.
- Python 3.9+.
- A Supabase Project ([supabase.com](https://supabase.com)).
- A Groq API Key ([console.groq.com](https://console.groq.com)).

### **2. Database & Storage Setup**
1.  Go to the **Supabase SQL Editor**.
2.  Copy the content from `backend/supabase/migrations/001_schema.sql` and **Run** it.
3.  Go to **Storage → New Bucket**. Name it `documents`, set it to **Private**, and set max file size to `50MB`.
4.  *(Optional)* Enable Google OAuth in **Authentication → Providers**.

### **3. Backend Config**
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Or `venv\Scripts\activate` on Windows
pip install -r requirements.txt
```
Create `backend/.env`:
```env
SUPABASE_URL=https://your-id.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
GROQ_API_KEY=your-groq-key
ALLOWED_ORIGINS=http://localhost:5173
```

### **4. Frontend Config**
```bash
cd frontend
npm install
```
Create `frontend/.env`:
```env
VITE_SUPABASE_URL=https://your-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_API_BASE_URL=http://localhost:8000
```

---

## 🏃 Running the Application

Open **two terminals** (one for each layer):

### **Terminal 1: Backend**
```bash
cd backend
# With venv active
uvicorn main:app --reload --port 8000
```

### **Terminal 2: Frontend**
```bash
cd frontend
npm run dev
```

---

## 🧩 RAG Workflow (How it Works)

1.  **Ingestion**: Frontend uploads raw file to **Supabase Storage** and sends base64 content to the **Python API**.
2.  **Extraction**: Python uses `pdfplumber`/`docx` to extract text and tables.
3.  **Chunking**: Text is split into indexed segments and stored in the `chunks` table (linked to user ID).
4.  **Retrieval**: When a query hits `/api/qa/ask`, Python performs a keyword/hybrid search to find the most relevant chunks.
5.  **Synthesis**: Relevant chunks are formatted into a McKinsey-style prompt and sent to **Groq**.
6.  **Traceability**: The final answer includes unique `chunk_id`s, allowing the UI to link directly back to the original source page/document.

---

## 🛡 Security & RLS

The platform uses **Supabase Row-Level Security (RLS)**. Even though the Python backend uses a service role for processing, every database entry (documents, chunks, queries) is tagged with a `user_id`. The frontend only ever retrieves data belonging to the logged-in session.

---

## 🗺 Roadmap

- [ ] **pgvector Search**: Upgrade keyword search to full vector similarity search.
- [ ] **Citation Preview**: Side-by-side PDF preview for exact source highlighting.
- [ ] **Saved Workspaces**: Group documents into research projects/folders.
- [ ] **Collaborative Sharing**: Shared document groups for consulting teams.

---

### **License**
MIT. (c) 2026 GenAI Research Copilot Team.

# SupportIQ — AI Customer Support Agent That Learns From Every Interaction

SupportIQ combines **Groq LLM reasoning** with **Hindsight persistent memory** so support teams never forget customer history, proven fixes, or previously failed troubleshooting attempts.

## Project Structure

```text
ai-chatbot/
├── frontend/                  # React + TypeScript + Vite + Tailwind CSS + Lucide icons
│   └── src/
│       ├── components/        # Sidebar, TicketList, TicketWorkspace, MemoryCopilotPanel, MemoryInsightsView, NewTicketModal
│       ├── services/api.ts    # Typed REST client for FastAPI
│       └── types/support.ts   # Shared TypeScript interfaces
└── backend/                   # FastAPI + SQLite + Groq + Hindsight
    ├── requirements.txt
    ├── .env.example
    └── app/
        ├── config.py          # Environment & API key settings
        ├── database.py        # SQLite SQLAlchemy setup
        ├── models.py          # Customer, Ticket, Message, MemoryRecord tables
        ├── schemas.py         # Pydantic request/response schemas
        ├── seed.py            # Starter support cases & learned memories
        ├── services/
        │   ├── memory_service.py  # Hindsight retain/recall/reflect + SQLite local store
        │   └── llm_service.py     # Groq AI draft & root-cause synthesis
        └── main.py            # FastAPI application & REST endpoints
```

## Running Locally

### 1. Backend (FastAPI)

```powershell
cd backend
uv venv .venv
.venv\Scripts\activate
uv pip install -r requirements.txt
copy .env.example .env   # Optional: add GROQ_API_KEY and HINDSIGHT_API_KEY
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://127.0.0.1:8000`.

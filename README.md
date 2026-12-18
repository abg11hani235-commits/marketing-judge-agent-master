# MarginJudge AI (`marketing-judge-agent-master`)

MarginJudge AI helps direct-to-consumer (DTC) brands choose a launch price, primary bundle cart, and safe discount ceiling. It pairs structured LLM market analysis, offer architecture, and pricing adjudication with deterministic Python `Decimal` unit-economics and 3-scenario stress-test engines.

## Architecture: 6-Stage Hybrid Pipeline

Every pricing recommendation combines LLM reasoning with deterministic Python math and a bounded revision loop:

```mermaid
flowchart LR
    A["1. Unit Economics<br/>(Code Engine #1)"] --> B["2. Market Analyst<br/>(LLM Agent #1)"]
    B --> C["3. Offer Architect<br/>(LLM Agent #2)"]
    C --> D["4. Stress-Test Engine<br/>(Code Engine #2)"]
    D --> E["5. Chief Pricing Judge<br/>(LLM Agent #3)"]
    E -- "Rejected + Feedback<br/>(Max 2 Retries)" --> C
    E -- "Approved" --> F["6. Executive Report Synthesizer<br/>(LLM Agent #4 + Template Fallback)"]
    A -- "Unviable COGS/Return Rate" --> R["Recovery Plan"]
    E -- "Retries Exhausted" --> R
```

## Monorepo Layout

```text
marketing-judge-agent-master/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app factory, CORS, lifespan, router registration
│   │   ├── core/                    # Centralized Pydantic Settings, schemas, benchmarks, checkout policy
│   │   ├── engines/                 # Pure deterministic Decimal math (unit_economics, stress_test)
│   │   ├── agents/                  # Structured LLM adapters + automatic provider fallback
│   │   ├── services/                # Streaming SSE orchestrator, EN/AR response mapper, Tavily discovery
│   │   ├── api/                     # Thin HTTP/SSE DTOs and route handlers (/api/*)
│   │   └── prompts/                 # Agent system prompts
│   ├── ui/                          # Legacy Streamlit UI (kept for compatibility & tests)
│   ├── tests/                       # Unit, integration, masking, stability, and FastAPI SSE tests
│   ├── evals/                       # Local opt-in model evaluation runner & recorded findings
│   ├── Dockerfile                   # Production container for Render / Railway
│   ├── requirements.txt             # Backend Python dependencies
│   ├── pyproject.toml               # Pytest & Ruff config for backend/
│   └── .env.example                 # LLM primary/fallback, Tavily, and CORS configuration template
├── frontend/                        # Next.js 16 + React 19 bilingual (EN/AR) dashboard
│   └── .env.example                 # NEXT_PUBLIC_MARGINJUDGE_API_URL template
├── docs/                            # Architecture notes and contracts
├── render.yaml                      # One-click Render Blueprint for backend/
├── LICENSE                          # MIT License
└── README.md
```

## Quickstart (Local Development)

### 1. Backend (FastAPI + Python 3.12)

From the repository root:

```powershell
# Create Python 3.12 venv (if not already created)
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt

# Copy and configure environment variables (never commit backend/.env)
Copy-Item backend\.env.example backend\.env

# Start FastAPI backend on http://localhost:8000
Push-Location backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
Pop-Location
```

### 2. Frontend (Next.js)

Copy `frontend/.env.example` to `frontend/.env.local` (never commit `.env.local`):

```env
NEXT_PUBLIC_MARGINJUDGE_API_URL=http://localhost:8000
```

Start the Next.js dev server on `http://localhost:3000`:

```powershell
Push-Location frontend
npm install
npm run dev
Pop-Location
```

## One-Click Deployment

### Backend (`backend/`) on Render or Railway
- **Render:** Connect this repository as a **Blueprint** using [render.yaml](render.yaml). It builds [backend/Dockerfile](backend/Dockerfile), exposes `/api/health`, and prompts you to supply `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, optional `LLM_FALLBACK_*`, `TAVILY_API_KEY`, and `CORS_ALLOW_ORIGINS`.
- **Railway:** Create a service pointing to root directory `backend/`, which automatically detects `backend/Dockerfile` and runs `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}`.

### Frontend (`frontend/`) on Vercel
1. Import this repository in Vercel and set **Root Directory** to `frontend`.
2. Add the environment variable:
   ```env
   NEXT_PUBLIC_MARGINJUDGE_API_URL=https://your-marginjudge-api.onrender.com
   ```
3. Deploy with the default Next.js build settings (`npm ci` / `npm run build`).
4. **Important (CORS):** Set `CORS_ALLOW_ORIGINS` on your backend host to the **exact Vercel deployment URL** (e.g., `https://marginjudge.vercel.app`) — never use `*` when credentials are enabled.

## API Endpoints

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Service health check (`{"status": "ok", "service": "marginjudge-ai"}`) |
| `/api/simulate` | `POST` | Instant deterministic what-if order P&L (`< 5ms`, zero LLM calls) |
| `/api/discover-competitors` | `POST` | Live Tavily competitor price discovery (with curated category fallback) |
| `/api/analyze/stream` | `POST` | Real-time 6-stage SSE stream (`en` / `ar`) ending with `AnalysisResult` |

## Model & Environment Configuration

See [backend/.env.example](backend/.env.example) for all options:

| Variable | Purpose | Default |
| --- | --- | --- |
| `LLM_BASE_URL` | Primary OpenAI-compatible API base URL | `http://localhost:11434/v1` |
| `LLM_MODEL` | Primary model name | `qwen2.5:7b` |
| `LLM_API_KEY` | Primary API key | `ollama` |
| `LLM_MODEL_FAST` | Optional fast model override (Market Analyst & Report Writer) | *(falls back to `LLM_MODEL`)* |
| `LLM_MODEL_JUDGE` | Optional reasoning model override (Offer Architect & Judge) | *(falls back to `LLM_MODEL`)* |
| `LLM_FALLBACK_BASE_URL` | Optional secondary provider URL (used on 429/timeout/5xx) | *(unset)* |
| `LLM_FALLBACK_API_KEY` | Optional secondary provider API key | *(unset)* |
| `LLM_FALLBACK_MODEL` | Optional secondary model name | *(unset)* |
| `TAVILY_API_KEY` | Optional Tavily Search key for live competitor discovery | *(unset -> curated pool)* |
| `CORS_ALLOW_ORIGINS` | Comma-separated extra allowed origins | `http://localhost:3000,http://127.0.0.1:3000` |
| `SERVICE_NAME` | Service identifier returned by `/api/health` | `marginjudge-ai` |

## Tests, Lint, and Typecheck

```powershell
# Offline backend test suite (mocked LLM inference)
Push-Location backend
$env:RUN_LIVE_LLM = "0"
..\.venv\Scripts\python.exe -m pytest
..\.venv\Scripts\python.exe -m ruff check .
Pop-Location

# Frontend TypeScript check
Push-Location frontend
npx tsc --noEmit
Pop-Location
```

## Legacy Streamlit UI

The original Streamlit prototype remains available under `backend/ui/`:

```powershell
.\.venv\Scripts\python.exe -m streamlit run backend/ui/app.py
```

## License

MIT — see [LICENSE](LICENSE).

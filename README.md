<div align="center">

# MarginJudge AI

**Deterministic Unit-Economics Engine + 4-Agent AI Pricing Strategist for B2C/DTC Brands (EN / AR RTL).**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-0F172A?style=for-the-badge&logo=vercel&logoColor=white)](https://marginjudge-ai.vercel.app)
[![API Status](https://img.shields.io/badge/API_Health-Live-059669?style=for-the-badge&logo=fastapi&logoColor=white)](https://marginjudge-ai-2920ddcc.reverhost.com/api/health)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Tests](https://img.shields.io/badge/Tests-145_passed-059669?style=for-the-badge&logo=pytest&logoColor=white)](backend/tests)
[![License: MIT](https://img.shields.io/badge/License-MIT-4F46E5?style=for-the-badge)](LICENSE)

### Live Links

[**Live App**](https://marginjudge-ai.vercel.app) &nbsp;·&nbsp; [**Interactive Dashboard**](https://marginjudge-ai.vercel.app/dashboard) &nbsp;·&nbsp; [**Pricing Plans**](https://marginjudge-ai.vercel.app/pricing) &nbsp;·&nbsp; [**Live API Health**](https://marginjudge-ai-2920ddcc.reverhost.com/api/health)

</div>

---

## The Problem & Why Hybrid AI?

Early-stage DTC founders routinely burn cash on paid ads by discounting single-unit hero SKUs without modeling shipping, payment fees, returns, and CAC spikes. On the other hand, pure LLM wrappers hallucinate margins, break-even thresholds, and unit economics.

**MarginJudge AI solves both with a strict Hybrid Architecture:** pure Python `Decimal` engines own every financial calculation with zero hallucination, while 4 structured LLM agents handle market positioning, bundle architecture, pricing adjudication, and executive reporting — enforced by a bounded **Chief Pricing Judge Revision Loop**.

## Key Features

| Capability | What It Delivers |
| --- | --- |
| **6-Stage Real-Time SSE Pipeline** | Streams live stage progress, reasoning traces, and revisions over `text/event-stream` with a bounded Judge Revision Loop (`MAX_RETRIES = 2`). |
| **Zero-Hallucination `Decimal` Math** | Deterministic unit economics and 3-scenario stress testing (**Base**, **Promo -15%**, **Ad-Spike +30% CAC**) with exact recovery plans when margins fail. |
| **Instant What-If Simulator** | Sub-5ms deterministic order P&L simulation (`POST /api/simulate`, zero LLM calls) for real-time pricing exploration. |
| **Live AI Competitor Discovery** | Fetches real competitor names and prices via Tavily Web Search when configured, with a curated category fallback so demos never break offline. |
| **Bilingual EN / AR RTL & Multi-Currency** | Full English (LTR) and Arabic (RTL) localization across **4 currencies** (`USD`, `EGP`, `SAR`, `EUR`, defaulting to `EGP` on pricing) and **4 demo presets** including MENA DTC brands. |
| **Complete SaaS Experience** | Institutional Landing Page (`/`), Pricing Plans with Comparison Matrix & FAQ (`/pricing`), Auth flows (`/login`, `/signup` with 1-click Demo Guest), and Boardroom PDF Export. |
| **Resilient LLM Routing** | Per-stage model tiers (`LLM_MODEL_FAST` / `LLM_MODEL_JUDGE`) with automatic failover on HTTP 429, timeouts, or 5xx (**Groq → OpenRouter / Google Gemini**). |

## Architecture: 6-Stage Hybrid Pipeline

Every pricing recommendation combines deterministic Python math with structured LLM reasoning and a bounded self-correction loop:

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

## Tech Stack & Monorepo Structure

- **Backend:** Python 3.12 · FastAPI · Pydantic v2 · `Decimal` math engines · OpenAI-compatible SDK (Groq / OpenRouter / Gemini / Ollama) · Tavily Search
- **Frontend:** Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · Recharts · Bilingual `Plus Jakarta Sans` & `Tajawal` typography
- **Deployment & CI:** Docker (root `Dockerfile` + `backend/Dockerfile`) · Vercel · Reverhost · Render Blueprint · GitHub Actions

```text
marketing-judge-agent-master/
├── Dockerfile                       # Root Docker image (PORT=3000) for Reverhost / root builds
├── .dockerignore                    # Slim build context (excludes frontend, tests, .env, .venv)
├── render.yaml                      # One-click Render Blueprint for backend/
├── LICENSE                          # MIT License
├── README.md
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app factory, CORS, lifespan, router registration
│   │   ├── core/                    # Pydantic Settings, shared schemas, benchmarks, checkout policy
│   │   ├── engines/                 # Pure deterministic Decimal math (unit_economics, stress_test)
│   │   ├── agents/                  # Structured LLM adapters + automatic provider fallback
│   │   ├── services/                # Streaming SSE orchestrator, EN/AR response mapper, Tavily discovery
│   │   ├── api/                     # Thin HTTP/SSE DTOs and route handlers (/api/*)
│   │   └── prompts/                 # Agent system prompts
│   ├── ui/                          # Legacy Streamlit UI (kept for compatibility & tests)
│   ├── tests/                       # Unit, integration, masking, stability, and FastAPI SSE tests
│   ├── evals/                       # Local opt-in model evaluation runner & recorded findings
│   ├── Dockerfile                   # Production container for Render / Railway (rootDir: backend)
│   ├── requirements.txt             # Full dev, test, lint, and runtime dependencies
│   ├── requirements.prod.txt        # Slim runtime-only API dependencies for Docker builds
│   ├── pyproject.toml               # Pytest & Ruff config for backend/
│   └── .env.example                 # LLM primary/fallback, Tavily, and CORS configuration template
├── frontend/                        # Next.js 16 + React 19 bilingual (EN/AR) SaaS app
│   ├── app/
│   │   ├── page.tsx                 # Institutional Landing Page (/)
│   │   ├── dashboard/               # Live 6-stage SSE Pricing Dashboard (/dashboard)
│   │   ├── pricing/                 # Bilingual Pricing Plans, Matrix & FAQ (/pricing)
│   │   ├── login/                   # Sign-in route with 1-click Demo Guest (/login)
│   │   ├── signup/                  # Sign-up route with selected-plan context (/signup)
│   │   ├── layout.tsx               # Fonts, metadata, Language/Currency/Auth providers
│   │   ├── globals.css              # Design tokens & RTL/tabular utilities
│   │   └── icon.svg                 # Prism-Equilibrium brand favicon
│   ├── components/
│   │   ├── brand/                   # MarginJudgeLogo, ContourLines
│   │   ├── auth/                    # AuthShell split-screen container
│   │   ├── pricing/                 # Reusable PricingSection with currency & billing toggles
│   │   ├── dashboard/               # Input panel, stepper, decision cards, stress-test & corridor charts
│   │   ├── landing/                 # Landing page sections & live preview
│   │   └── ui/                      # Shared accessible UI primitives
│   ├── lib/                         # API client, i18n (EN/AR), currency, auth context, presets, plans
│   └── .env.example                 # NEXT_PUBLIC_MARGINJUDGE_API_URL template
└── docs/                            # Architecture notes and contracts
```

## API Reference

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Service health check (`{"status": "ok", "service": "marginjudge-ai"}`) |
| `/api/simulate` | `POST` | Instant deterministic what-if order P&L (`< 5ms`, zero LLM calls) |
| `/api/discover-competitors` | `POST` | Live Tavily competitor price discovery (with curated category fallback) |
| `/api/analyze/stream` | `POST` | Real-time 6-stage SSE stream (`en` / `ar`) ending with `AnalysisResult` |

## Quickstart (Local Development)

### 1. Backend (FastAPI + Python 3.12)

**Windows (PowerShell):**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
Copy-Item backend\.env.example backend\.env

Push-Location backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
Pop-Location
```

**macOS / Linux (Bash):**

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
cp backend/.env.example backend/.env

cd backend && ../.venv/bin/python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Frontend (Next.js 16)

Copy `frontend/.env.example` to `frontend/.env.local` (never commit `.env.local`):

```env
NEXT_PUBLIC_MARGINJUDGE_API_URL=http://localhost:8000
```

**Windows (PowerShell):**

```powershell
Push-Location frontend
npm install
npm run dev
Pop-Location
```

**macOS / Linux (Bash):**

```bash
cd frontend && npm install && npm run dev
```

Open **http://localhost:3000** (Dashboard: `/dashboard`, Pricing: `/pricing`).

## Environment Variables & Deployment

### Backend Environment Variables ([`backend/.env.example`](backend/.env.example))

| Variable | Purpose | Example / Default |
| --- | --- | --- |
| `LLM_BASE_URL` | Primary OpenAI-compatible API base URL | `https://api.groq.com/openai/v1` |
| `LLM_API_KEY` | Primary API key | `your-groq-api-key` |
| `LLM_MODEL` | Primary model name | `openai/gpt-oss-120b` |
| `LLM_MODEL_FAST` | Optional fast model override (Market Analyst & Report Writer) | `openai/gpt-oss-20b` |
| `LLM_MODEL_JUDGE` | Optional reasoning model override (Offer Architect & Judge) | `openai/gpt-oss-120b` |
| `LLM_FALLBACK_BASE_URL` | Optional secondary provider URL (on 429/timeout/5xx) | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| `LLM_FALLBACK_API_KEY` | Optional secondary provider API key | `your-gemini-api-key` |
| `LLM_FALLBACK_MODEL` | Optional secondary model name | `gemini-3.5-flash-lite` |
| `LLM_TIMEOUT` | Request timeout in seconds (`180s` loopback / `60s` remote) | `60` |
| `LLM_MAX_RETRIES` | Per-provider retry attempts | `1` |
| `LLM_BACKOFF_SECONDS` | Retry backoff delay in seconds | `1.0` |
| `LLM_MAX_TOKENS` | Max completion tokens per agent call | `2048` |
| `TAVILY_API_KEY` | Optional Tavily Search key for live competitor discovery | *(unset -> curated pool)* |
| `CORS_ALLOW_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:3000,http://127.0.0.1:3000` |
| `SERVICE_NAME` | Service identifier returned by `/api/health` | `marginjudge-ai` |

### Production Deployment

- **Backend on Reverhost (Root Dockerfile):** Deploy straight from the repository root — [Dockerfile](Dockerfile) installs only [backend/requirements.prod.txt](backend/requirements.prod.txt), sets `PYTHONPATH=/app`, runs as non-root `appuser`, and serves `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-3000}`.
- **Backend on Render (Blueprint):** Connect this repository using [render.yaml](render.yaml). It builds [backend/Dockerfile](backend/Dockerfile) (`rootDir: backend`), monitors `/api/health`, and prompts for all LLM, Tavily, and CORS secrets.
- **Frontend on Vercel:** Import this repository with **Root Directory** set to `frontend`, set `NEXT_PUBLIC_MARGINJUDGE_API_URL` to your deployed backend URL (e.g., `https://marginjudge-ai-2920ddcc.reverhost.com`), and deploy with Next.js defaults.
- **CORS Note:** On your backend host, set `CORS_ALLOW_ORIGINS` to the **exact Vercel origin** (e.g., `https://marginjudge-ai.vercel.app`) — never use `*` when credentials are enabled.

## Verification & Quality Gates

All checks run automatically in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) on every push and pull request:

```powershell
# Backend tests (145 passed, 1 skipped) & lint
Push-Location backend
$env:RUN_LIVE_LLM = "0"
..\.venv\Scripts\python.exe -m pytest -q
..\.venv\Scripts\python.exe -m ruff check .
Pop-Location

# Frontend typecheck & production build
Push-Location frontend
npx tsc --noEmit
npm run build
Pop-Location
```

## License

MIT — see [LICENSE](LICENSE).

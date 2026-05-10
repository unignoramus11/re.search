# re.search

An AI-powered research platform that transforms dense academic papers into swipeable slide-stories, conversational podcasts, and short-form video reels. Built for IIIT-H, deployable anywhere.

[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)

---

## Stack

| Layer    | Tech                                                                    |
| -------- | ----------------------------------------------------------------------- |
| Backend  | FastAPI, SQLModel, SQLite                                               |
| Frontend | Next.js (App Router), TypeScript, TailwindCSS                           |
| AI       | Google Gemini (summaries, podcasts), Ollama/Mistral (reels & carousels) |
| Infra    | Docker Compose, Nginx reverse proxy                                     |

---

## Prerequisites

- Docker & Docker Compose
- Gemini API key — get one free at [Google AI Studio](https://aistudio.google.com/app/apikey)
- Ollama — `brew install ollama` on macOS; handled automatically in Docker on Linux

---

## Setup

### 1. Create your environment file

```bash
cp .env.example .env
```

Open `.env` and set your `GEMINI_API_KEY`. Everything else has working defaults.

### 2. Pull the Ollama model the backend uses

```bash
# macOS — Ollama runs natively
ollama pull mistral

# Linux — Ollama runs in Docker, pull after starting containers
make ollama-pull MODEL=mistral
```

---

## Running the App

### Development

```bash
make dev          # start with existing images
make dev-build    # rebuild images first, then start
```

### Production

```bash
make prod         # start with existing images
make prod-build   # rebuild images first, then start
```

Both commands auto-detect your OS and GPU. On macOS, Ollama runs natively. On Linux with NVIDIA GPU + container toolkit, it runs with GPU passthrough; otherwise CPU.

Access the app at:

- **Frontend**: `http://localhost:3000/re.search`
- **API**: `http://localhost:3000/re.search/api`
- **API Docs**: `http://localhost:3000/re.search/api/docs`

The local IP variant (e.g. `http://192.168.x.x:3000/re.search`) also works for LAN access.

---

## Seed the Database

After the containers are running:

```bash
make seed
```

This populates the database with IIIT-H lab data, ArXiv categories, and a default user.

To add more papers:

```bash
make add-papers
```

---

## Ollama

The Makefile manages Ollama automatically when you run `make dev` or `make prod`. To control it manually:

```bash
make ollama-start                  # start
make ollama-stop                   # stop
make ollama-status                 # status + installed models
make ollama-pull MODEL=mistral     # pull a model
```

To force a specific mode instead of auto-detect, prefix any make command:

```bash
OLLAMA_MODE_OVERRIDE=docker-cpu make prod-build   # force CPU Docker mode
OLLAMA_MODE_OVERRIDE=native make prod-build       # force native Ollama
```

---

## Other Useful Commands

```bash
make logs                   # tail all container logs
make logs-backend           # tail backend only
make logs-frontend          # tail frontend only
make status                 # container + backup status
make down                   # stop all containers
make restart                # down + up
make reset-db               # wipe and restart the database (destructive)
make clean                  # remove containers, volumes, and images
```

### Shells

```bash
make backend-shell          # exec into backend container
make frontend-shell         # exec into frontend container
make db-shell               # sqlite3 shell on the database
```

---

## Backups

```bash
make backup                 # create a timestamped backup (DB + reels + podcasts)
make backup-list            # list all backups
make restore                # restore from the latest backup
make restore V=20250510_020000   # restore a specific backup by timestamp
make cron-install           # install a daily 2am backup cron job
make cron-remove            # remove the cron job
```

Backups are stored in `db_backups/` and capped at the last 3 versions.

---

## Environment Variables

See `.env.example` for the full reference with descriptions. Quick summary:

| Variable                | Required | Default                             |
| ----------------------- | -------- | ----------------------------------- |
| `GEMINI_API_KEY`        | **Yes**  | —                                   |
| `BACKEND_HOST`          | No       | `auto` (detects local IP)           |
| `NEXT_PUBLIC_BASE_PATH` | No       | `/re.search`                        |
| `API_ROOT_PATH`         | No       | `/re.search/api`                    |
| `NEXT_PUBLIC_APP_URL`   | No       | `https://irel.iiit.ac.in/re.search` |
| `SQLITE_DB_PATH`        | No       | `/data/database.db`                 |

Multiple Gemini keys are supported for round-robin rotation: `GEMINI_API_KEY_1`, `GEMINI_API_KEY_2`, etc.

---

## Project Structure

```text
.
├── backend/
│   ├── main.py                      # FastAPI entry point
│   ├── database.py                  # SQLite + SQLModel setup
│   ├── models.py                    # Database models
│   ├── api_key_manager.py           # Gemini key rotation
│   ├── arxiv_utils.py               # ArXiv API + Gemini summaries
│   ├── arxiv_carousel_service.py    # Story/carousel generation (Ollama)
│   ├── reel_generator_service.py    # Video reel script generation (Ollama)
│   ├── audio_processing.py          # Podcast TTS processing
│   └── routers/
│       ├── auth.py                  # JWT authentication
│       ├── feed.py                  # Posts and personalized feed
│       ├── reels.py                 # Video reels
│       ├── podcast.py               # Podcast episodes
│       ├── community.py             # Community discussions
│       ├── labs.py                  # Research lab pages
│       ├── search.py                # Universal search
│       ├── recommendation.py        # Feed personalization
│       ├── users.py                 # User profiles
│       └── admin.py                 # Admin operations
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── (auth)/auth/         # Login / register
│       │   └── (tabs)/              # Main tab pages
│       │       ├── page.tsx         # Feed
│       │       ├── explore/         # Search
│       │       ├── community/       # Communities
│       │       ├── reels/           # Video reels
│       │       ├── podcasts/        # Audio episodes
│       │       ├── labs/            # Research labs
│       │       ├── profile/         # User profile
│       │       └── admin/           # Admin panel
│       ├── components/
│       └── lib/
│           ├── api.ts               # API client
│           └── utils.ts
├── nginx/                           # Nginx config and templates
├── scripts/                         # Shell scripts for seed, IP detection, etc.
├── seed_databank/                   # Seed JSON files (labs, categories, users)
├── docker-compose.yml               # Dev environment
├── docker-compose.prod.yml          # Production environment
├── docker-compose.gpu.yml           # GPU overlay (auto-applied on Linux+NVIDIA)
├── docker-compose.ollama-gpu.yml    # Ollama Docker (GPU)
├── docker-compose.ollama-cpu.yml    # Ollama Docker (CPU)
├── .env.example                     # Environment variable reference
└── Makefile                         # All build/run/ops commands
```

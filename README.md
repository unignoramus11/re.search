# ⚛️ re.search - Where Ideas Collide

An AI-powered social hub for researchers that transforms dense academic papers into snackable slide-stories, conversational podcasts, and crisp reels. Built for IIIT-H but universally adaptable—making research discoverable, social, and actually fun.

[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)

## ✨ Features

### 🧠 AI-Powered Content Generation
- **Multi-Slide Stories**: Papers transformed into visual, swipeable stories with Gemini-powered summaries
- **Podcast Generation**: Convert research into natural multi-person audio discussions with TTS
- **Video Reels**: Short-form, brainrot-friendly video summaries for the fast-paced crowd
- **Smart Summaries**: AI-generated abstracts, key findings, and methodology breakdowns

### 🌐 Social & Discovery
- **Reddit-Style Communities**: Upvote/downvote discussions, nested replies, and community threads
- **Lab Spaces**: Dedicated forums for CVIT, LTRC, SERC, RRC, and other research centers
- **Stories Feed**: Instagram-style research highlights you can consume in seconds
- **Universal Search**: Find papers, users, posts, reels, podcasts, and discussions in one place
- **Personalized Feed**: AI-driven recommendations based on your interactions and interests

### 🤝 Collaboration Hub
- **Co-Author Requests**: Find teammates with specific skills across campus
- **User Profiles**: Showcase research interests, contributions, and lab affiliations
- **Community Voting**: Upvote valuable insights, downvote noise—Reddit-style democracy

### 🎯 Smart Interactions
- **Like/Dislike Tracking**: Your preferences shape your feed
- **Category Interests**: Dynamic scoring based on what you engage with
- **Interaction History**: Track your liked posts, saved papers, and contributions

### 🏢 Research Labs Integration
- **Lab Discovery**: Explore ongoing work at IIIT-H research centers
- **Cross-Lab Synergy**: Break down silos between different research domains
- **External Papers**: Track papers from researchers beyond campus

### 🎨 Modern Interface
- **Mobile-First Design**: Swipe through research on your commute
- **Dark Mode**: Easy on the eyes during late-night paper sessions
- **Bottom Navigation**: Instagram-like tab bar for seamless browsing
- **Responsive**: Works flawlessly across devices

---

## 🚀 Quick Start (Docker) - Recommended

### Prerequisites

- Docker & Docker Compose
- Gemini API Key (get free from [Google AI Studio](https://aistudio.google.com/app/apikey))

### 1. Setup Environment

```bash
cp .env.example .env
```

Edit `.env` and add your `GEMINI_API_KEY`.

### 2. Run in Development Mode

```bash
docker compose up --build
```

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

### 3. Seed the Database

```bash
# From project root
docker compose exec backend python -m backend.seed
```

## 📁 Project Structure

```
hackiiit-2026-anotheruselessgroup/
├── backend/                              # FastAPI Application
│   ├── main.py                           # Entry point
│   ├── database.py                       # SQLite + SQLModel config
│   ├── models.py                         # Database schemas
│   ├── seed.py                           # Database seeding
│   ├── arxiv_utils.py                    # ArXiv API integration
│   ├── papers_service.py                 # Paper scanning & import
│   ├── ai_content_service.py             # Gemini integration
│   ├── content_generation_service.py     # Multi-slide post generation
│   ├── reel_generator_service.py         # Video reel creation
│   ├── audio_processing.py               # Podcast TTS generation
│   ├── arxiv_carousel_service.py         # Story generation
│   └── routers/                          # API endpoints
│       ├── auth.py                       # Authentication & JWT
│       ├── arxiv.py                      # ArXiv scanning
│       ├── feed.py                       # Posts & personalized feed
│       ├── reels.py                      # Video reels
│       ├── podcast.py                    # Podcast episodes
│       ├── community.py                  # Community discussions
│       ├── labs.py                       # Research lab pages
│       ├── search.py                     # Universal search
│       ├── recommendation.py             # Personalization engine
│       ├── users.py                      # User profiles
│       └── admin.py                      # Admin operations
├── frontend/                             # Next.js 16 Application
│   └── src/
│       ├── app/                          # App router pages
│       │   ├── (auth)/auth/              # Login/Register
│       │   └── (tabs)/                   # Main tabs
│       │       ├── page.tsx              # Feed
│       │       ├── explore/              # Search
│       │       ├── community/            # Communities
│       │       ├── reels/                # Video reels
│       │       ├── podcasts/             # Audio episodes
│       │       ├── labs/                 # Research labs
│       │       ├── profile/              # User profile
│       │       └── admin/                # Admin panel
│       ├── components/                   # React components
│       │   ├── feed/                     # Stories, posts
│       │   ├── community/                # Voting, threads
│       │   ├── reels/                    # Swipeable reels
│       │   ├── podcasts/                 # Audio player
│       │   └── explore/                  # Search results
│       └── lib/
│           ├── api.ts                    # API client
│           └── utils.ts                  # Helpers
├── seed_databank/                        # Seed data
│   ├── categories.json                   # ArXiv categories
│   ├── labs_data.json                    # IIIT-H labs
│   └── default_user.json                 # Test users
├── docker-compose.yml                    # Dev environment
└── docker-compose.prod.yml               # Production setup
```

---

## 🎯 Tech Stack

**Backend**
- FastAPI (Python 3.11+) - Modern async web framework
- SQLModel - Type-safe ORM with Pydantic validation
- SQLite - Lightweight database (production-ready with proper config)
- Google Gemini API - AI content generation & summarization
- gTTS - Text-to-speech for podcast generation
- arXiv API - Research paper discovery

**Frontend**
- Next.js 16 - React framework with App Router
- TypeScript - Type safety throughout
- TailwindCSS - Utility-first styling
- Radix UI - Accessible component primitives
- React Query - Data fetching & caching

**DevOps**
- Docker & Docker Compose - Containerization
- GitHub Actions - CI/CD (optional)
- Nginx - Production reverse proxy (in prod compose)

---

## 🔧 Environment Variables

| Variable              | Description              |
| --------------------- | ------------------------ |
| `GEMINI_API_KEY`      | Required for AI features |
| `SQLITE_DB_PATH`      | Path to SQLite DB        |
| `SECRET_KEY`          | JWT authentication key   |
| `NEXT_PUBLIC_API_URL` | Frontend API target      |

---

## 🤝 Contributing

We're an open-source project built for HackIIIT 2026! Thus, the work is not a refined piece, and the team welcomes contributions from the community to enhance and expand re.search's capabilities.

### How to Contribute

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Make your changes** and test thoroughly
4. **Commit with clear messages**: `git commit -m 'Add amazing feature'`
5. **Push to your fork**: `git push origin feature/amazing-feature`
6. **Open a Pull Request**

### Development Guidelines

- Follow existing code style (we use Copilot, so it's pretty consistent)
- Add docstrings to new functions
- Test your changes locally with Docker
- Update relevant documentation
- Keep commits atomic and well-described

### Areas We'd Love Help With

- [ ] Unit tests for backend services
- [ ] Mobile app (React Native?)
- [ ] Performance optimizations
- [ ] Accessibility improvements
- [ ] Integration with IIIT-H CAS authentication

---

## 👥 Team AnotherUselessGroup

Built with caffeine, Copilot, and pure determination during HackIIIT 2026.

**Track**: Open Track (Campus Improvement)

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

- **OSDG - IIIT Hyderabad** for organizing HackIIIT
- **arXiv** for open access to research papers
- **Copilot** for AI-assisted coding

---

<div align="center">

**⚛️ Where Ideas Collide ⚛️**

Made with ❤️ for researchers who deserve better tools

</div>

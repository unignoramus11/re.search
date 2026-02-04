# Contributing to re.search

Thank you for your interest in contributing to re.search! This project originated as part of HackIIIT 2026.

---

## Getting Started

### 1. Fork and Clone

```bash
git clone <repo_url>
cd HackIIIT
```

### 2. Set Up Development Environment

**Using Docker (Recommended):**

```bash
cp .env.example .env
# Add your GEMINI_API_KEY to .env
docker compose up --build
```

**Manual Setup:**

```bash
# Backend
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Frontend
cd ../frontend
npm install
```

### 3. Create a Branch

```bash
git checkout -b feature/your-feature-name
```

---

## Project Structure

| Directory                  | Purpose                              | Language   |
| -------------------------- | ------------------------------------ | ---------- |
| `backend/`                 | FastAPI server, API routes, database | Python     |
| `backend/routers/`         | API endpoint handlers                | Python     |
| `backend/models.py`        | Database schemas (SQLModel)          | Python     |
| `frontend/src/app/`        | Next.js pages and layouts            | TypeScript |
| `frontend/src/components/` | React components                     | TypeScript |
| `frontend/src/lib/api.ts`  | API client functions                 | TypeScript |
| `seed_databank/`           | Seed data JSON files                 | JSON       |

---

## Development Workflow

### Backend Development

```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload --port 8000
```

API docs available at ([http://localhost:8000/docs](http://localhost:8000/docs))

**Adding a new endpoint:**

1. Create or modify a router in `backend/routers/`
2. Define Pydantic models for request/response
3. Add the router to `backend/main.py` if new
4. Update `frontend/src/lib/api.ts` with the new endpoint

### Frontend Development

```bash
cd frontend
npm run dev
```

**Adding a new component:**

1. Create component in `frontend/src/components/`
2. Use existing UI components from `components/ui/`
3. Follow the existing styling patterns (Tailwind CSS)

---

## Code Style Guidelines

### Python (Backend)

- Follow PEP 8 style guide
- Use type hints for function parameters and returns
- Use async/await for database operations
- Keep functions focused and under 50 lines

### TypeScript (Frontend)

- Use TypeScript interfaces for props and API responses
- Prefer functional components with hooks
- Use React Query for data fetching
- Follow component naming: PascalCase.tsx

### Commit Messages

| Prefix      | Use For               |
| ----------- | --------------------- |
| `feat:`     | New features          |
| `fix:`      | Bug fixes             |
| `docs:`     | Documentation changes |
| `refactor:` | Code restructuring    |
| `test:`     | Adding tests          |
| `chore:`    | Build, config changes |

---

## Testing

Before submitting a PR, verify:

- All existing features still work
- New features work on mobile and desktop
- API endpoints return correct responses
- No console errors in browser
- Docker build succeeds

---

## Submitting Changes

### Pull Request Process

1. Update your branch with latest main: `git rebase origin/main`
2. Push your changes: `git push origin feature/your-feature-name`
3. Create a Pull Request on GitHub with clear description
4. Include screenshots for UI changes

### PR Checklist

- Code follows project style guidelines
- All tests pass
- Documentation updated if needed
- No merge conflicts with main

---

## Reporting Issues

When opening an issue, include:

1. **Description**: What happened vs. what you expected
2. **Steps to Reproduce**: Numbered list of steps
3. **Environment**: OS, browser, Docker version
4. **Logs**: Relevant error messages or screenshots

---

## Areas for Contribution

### High Priority

- Unit tests for backend routers
- E2E tests for critical flows
- Performance optimization
- Accessibility improvements

### Features

- Paper bookmarking system
- Email notifications
- Citation export (BibTeX)
- Advanced search filters

### Documentation

- API usage examples
- Video tutorials
- Deployment guides

---

## Code of Conduct

- Be respectful and inclusive
- Welcome newcomers and help them learn
- Focus on constructive feedback

Thank you for contributing to re.search!

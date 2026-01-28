# ⚛️ How to Run Hadron

Complete setup guide for running Hadron locally or in production. Docker is recommended for the smoothest experience.

---

## 🐳 Method 1: Docker (Recommended)

### Docker Prerequisites

- Docker Desktop
- Gemini API Key (get free from [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey))

### Steps

```bash
# 1. Clone the repository
git clone https://github.com/OSDG-IIITH/hackiiit-2026-anotheruselessgroup
cd hackiiit-2026-anotheruselessgroup

# 2. Create environment file
cp .env.example .env
# Edit .env and add your Gemini API key

# 3. Start the application
docker compose up --build

# 4. Seed the database (in a new terminal)
sudo ./seed.sh
# Or manually: docker compose exec backend python -m backend.seed
```

### 🌐 Access Points

| Service           | URL                                                      | Description                 |
| ----------------- | -------------------------------------------------------- | --------------------------- |
| Frontend          | [http://localhost:3000](http://localhost:3000)           | Main application UI         |
| Backend API       | [http://localhost:8000](http://localhost:8000)           | REST API endpoints          |
| API Docs (Swagger)| [http://localhost:8000/docs](http://localhost:8000/docs) | Interactive API docs        |
| API Docs (ReDoc)  | [http://localhost:8000/redoc](http://localhost:8000/redoc)| Alternative API docs        |

### 🛠️ Useful Docker Commands

```bash
# Start in background (detached mode)
docker compose up -d

# View logs in real-time
docker compose logs -f
docker compose logs -f backend  # Backend only
docker compose logs -f frontend # Frontend only

# Stop the application
docker compose down

# Full reset (removes volumes and data)
docker compose down -v

# Rebuild after code changes
docker compose up --build

# Execute commands in running containers
docker compose exec backend python -m backend.seed
docker compose exec backend bash
```

---

## 💻 Method 2: Local Development

### Prerequisites

- Python 3.11+ (3.10 works but 3.11+ recommended)
- Node.js 18+ (LTS recommended)
- npm or yarn
- Gemini API Key

### 🐍 Backend Setup

```bash
# Navigate to backend directory
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
source venv/bin/activate  # macOS/Linux
# venv\Scripts\activate   # Windows

# Install dependencies
pip install -r requirements.txt

# Create .env file
echo "GEMINI_API_KEY=your_key_here" > .env
echo "SECRET_KEY=your-secret-key-change-in-production" >> .env
echo "SQLITE_DB_PATH=../data/database.db" >> .env

# Run the server
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

### ⚛️ Frontend Setup

```bash
# Navigate to frontend directory (from project root)
cd frontend

# Install dependencies
npm install
# or with yarn:
# yarn install

# Create .env.local file
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

# Start development server
npm run dev
# or with yarn:
# yarn dev
```

**Frontend will be available at:** [http://localhost:3000](http://localhost:3000)

### 🌱 Database Seeding (Local)

```bash
# From project root
cd backend
source venv/bin/activate

# Run the seed script
python -m backend.seed

# Or use the shell script (Unix/Linux/macOS)
cd ..
./seed.sh
```

**What gets seeded:**
- Default users (admin, student, faculty)
- ArXiv categories
- IIIT-H research labs (CVIT, LTRC, SERC, RRC, etc.)
- Sample papers and posts (if available)

---

## 🔐 Default Login Credentials

| Role    | Username  | Password     | Capabilities                      |
| ------- | --------- | ------------ | --------------------------------- |
| Admin   | `admin`   | `iiitsux123` | Full platform access, admin panel |
| Student | `student` | `student123` | Standard user access              |
| Faculty | `faculty` | `faculty123` | Standard user access              |

---

## 🔧 Troubleshooting

### Docker Issues

**Container fails to start:**

```bash
# Check logs for errors
docker compose logs backend
docker compose logs frontend

# Full reset and rebuild
docker compose down -v
docker compose up --build

# If still failing, check Docker daemon
docker ps
docker system prune -a  # WARNING: Removes all unused images
```

**Port already in use:**

```bash
# Find process using port (macOS/Linux)
lsof -i :8000  # Backend
lsof -i :3000  # Frontend

# Windows:
# netstat -ano | findstr :8000

# Kill the process or change port in docker-compose.yml
```

**Gemini API errors:**

```bash
# Verify your API key
echo $GEMINI_API_KEY

# Check if key is set in container
docker compose exec backend env | grep GEMINI

# If missing, add to .env and restart
docker compose down
docker compose up -d
```

### Backend Issues

**ModuleNotFoundError:**

```bash
# Ensure virtual environment is activated
source venv/bin/activate

# Reinstall dependencies
pip install --upgrade pip
pip install -r requirements.txt
```

**Database errors:**

```bash
# Reset database
rm -f data/database.db

# Re-seed
python -m backend.seed
```

**Import errors with 'backend' module:**

```bash
# Run from project root, not backend directory
cd ..
python -m backend.main
```

### Frontend Issues

**npm install fails:**

```bash
# Clean install
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

**"Cannot find module" errors:**

```bash
# Ensure .env.local exists
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

# Restart dev server
npm run dev
```

**Build fails:**

```bash
# Check Node version
node --version  # Should be 18+

# Try with legacy peer deps
npm install --legacy-peer-deps
```

---

## 🚀 Production Deployment

For production, use the production compose file:

```bash
# Build and start production containers
docker compose -f docker-compose.prod.yml up -d --build

# View logs
docker compose -f docker-compose.prod.yml logs -f

# Stop production containers
docker compose -f docker-compose.prod.yml down
```

### 🔒 Production Checklist

- [ ] Set strong `SECRET_KEY` in production `.env`
- [ ] Use PostgreSQL instead of SQLite for better scalability
- [ ] Configure proper CORS origins (not `*`)
- [ ] Set up SSL/TLS certificates (Let's Encrypt)
- [ ] Enable rate limiting on API endpoints
- [ ] Configure database backups
- [ ] Set up monitoring (Sentry, DataDog, Prometheus)
- [ ] Use environment-specific `.env.production` files
- [ ] Configure CDN for static assets
- [ ] Set up logging aggregation
- [ ] Enable security headers in Nginx
- [ ] Review and update default passwords

### 🌍 Environment Variables for Production

```bash
# Backend (.env)
GEMINI_API_KEY=your_production_key
SECRET_KEY=strong-random-secret-key-min-32-chars
DATABASE_URL=postgresql://user:pass@host:5432/hadron
CORS_ORIGINS=https://hadron.yourdomain.com
ENVIRONMENT=production

# Frontend (.env.production)
NEXT_PUBLIC_API_URL=https://api.hadron.yourdomain.com
```

---

## 📚 Additional Resources

- **Main README**: [README.md](README.md) - Complete feature documentation
- **API Documentation**: http://localhost:8000/docs (when running)
- **Feed Quickstart**: [QUICKSTART_FEED.md](QUICKSTART_FEED.md)
- **Contributing Guide**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **Project Proposal**: [proposal.md](proposal.md)

---

## 💡 Tips for Development

1. **Hot Reload**: Both frontend and backend support hot reload. Changes will reflect automatically.
2. **Database Reset**: Run `docker compose down -v` to completely reset the database.
3. **API Testing**: Use the Swagger UI at `/docs` for interactive API testing.
4. **Seeding**: Re-run `./seed.sh` anytime to reset data to defaults.
5. **Logs**: Use `docker compose logs -f <service>` to debug specific services.

---

<div align="center">

**⚛️ Happy Coding! Where Ideas Collide ⚛️**

Need help? Check the [README](README.md) or open an issue on GitHub.

</div>

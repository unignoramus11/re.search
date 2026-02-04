from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from .database import create_db_and_tables
from contextlib import asynccontextmanager
from .routers import (
    labs,
    feed,
    podcast,
    community,
    recommendation,
    auth,
    arxiv,
    users,
    reels,
    admin,
    search,
    analytics,
)
from .api_key_manager import gemini_key_manager
import os


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    # Log API key status at startup
    print("=" * 60)
    print("🚀 Application Starting...")
    print(f"Gemini API Keys configured: {gemini_key_manager.key_count()}")
    if gemini_key_manager.has_keys():
        api_key = gemini_key_manager.get_key()
        print(f"✓ Gemini API Key loaded: {api_key[:20]}...{api_key[-4:]}")
    else:
        print("✗ WARNING: No Gemini API Key found!")
    print("=" * 60)
    yield


# Root path for reverse proxy (e.g., '/re.search' for Apache)
root_path = os.environ.get("API_ROOT_PATH", "")
app = FastAPI(lifespan=lifespan, root_path=root_path)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
assets_dir = os.path.join(parent_dir, "seed_databank", "assets")
if os.path.exists(assets_dir):
    print(f"✓ Mounting assets from: {assets_dir}")
    app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")
else:
    print(f"✗ Warning: Assets directory not found at {assets_dir}")

app.include_router(labs.router)
app.include_router(feed.router)
app.include_router(podcast.router)
app.include_router(community.router)
app.include_router(recommendation.router)
app.include_router(auth.router)
app.include_router(arxiv.router)
app.include_router(users.router)
app.include_router(reels.router)
app.include_router(admin.router)
app.include_router(search.router)
app.include_router(analytics.router)


@app.get("/")
def read_root():
    return {"message": "Welcome to re.search - Where Ideas Collide"}


@app.get("/health")
def health_check():
    """Health check endpoint with API key status"""
    return {
        "status": "healthy",
        "gemini_api_configured": gemini_key_manager.has_keys(),
        "gemini_key_count": gemini_key_manager.key_count(),
    }

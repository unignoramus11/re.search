# =============================================================================
# Backend Dockerfile - Cross-Platform with Optimized Caching
# =============================================================================
# Works on: macOS (ARM/Intel), Linux (with/without GPU), Windows (WSL2)
# Layer order: system deps → pip deps → app code (for maximum cache reuse)
# =============================================================================

FROM python:3.10-slim AS base

WORKDIR /app

# -----------------------------------------------------------------------------
# Layer 1: System dependencies (rarely changes - long-term cache)
# -----------------------------------------------------------------------------
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    g++ \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

# -----------------------------------------------------------------------------
# Layer 2: Python dependencies (cached unless requirements.txt changes)
# This is the KEY caching optimization - install deps BEFORE copying code
# -----------------------------------------------------------------------------
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# -----------------------------------------------------------------------------
# Layer 3: Application code (changes frequently - always last)
# Code changes will NOT invalidate the pip install cache above
# -----------------------------------------------------------------------------
COPY . backend/

# Set Python path for imports
ENV PYTHONPATH=/app

# Expose the API port
EXPOSE 8000

# Default command
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]

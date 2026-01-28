FROM python:3.10-slim

WORKDIR /app

# Install system dependencies (gcc for building python packages, ffmpeg for audio processing)
RUN apt-get update && apt-get install -y gcc ffmpeg ffmpeg && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application into a 'backend' package structure
COPY . backend/

# Add /app to PYTHONPATH so we can import 'backend.main'
ENV PYTHONPATH=/app

# Expose the port
EXPOSE 8000

# Command to run the application
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]

# Production Dockerfile for CivicConnect AI Microservice (CLIP ViT-B/32 + FastAPI)
# Compatible with Hugging Face Spaces (Docker, 16GB RAM Free), Render Docker, Railway, and Fly.io.
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/app/.cache/huggingface \
    TORCH_NUM_THREADS=2 \
    PORT=8000

WORKDIR /app

# Install minimal runtime libraries for Pillow image decoding
RUN apt-get update && apt-get install -y --no-install-recommends \
    libjpeg62-turbo \
    zlib1g \
    libwebp7 \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

# Install CPU-only PyTorch wheels first to avoid multi-GB CUDA downloads and reduce container size
RUN pip install --upgrade pip && \
    pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu \
    torch torchvision && \
    pip install --no-cache-dir -r requirements.txt

# Pre-download and cache OpenAI CLIP ViT-B/32 and image authenticity detector during build
RUN python -c "from transformers import CLIPProcessor, CLIPModel, AutoImageProcessor, AutoModelForImageClassification; CLIPModel.from_pretrained('openai/clip-vit-base-patch32'); CLIPProcessor.from_pretrained('openai/clip-vit-base-patch32'); AutoImageProcessor.from_pretrained('Ateeqq/ai-vs-human-image-detector'); AutoModelForImageClassification.from_pretrained('Ateeqq/ai-vs-human-image-detector')"

COPY app/ ./app/

# Expose dynamic cloud port (8000 default; HF Spaces can set PORT=7860 or Render sets $PORT)
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD sh -c 'curl -fsS http://127.0.0.1:${PORT:-8000}/health || exit 1'

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]

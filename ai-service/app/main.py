"""
CivicConnect 2.0 AI Microservice - FastAPI
Provides:
1. Pretrained OpenAI CLIP ViT-B/32 Zero-Shot Civic Issue Classification (9 Categories)
2. Separate AI-Generated Image Authenticity & Forensics Estimation
3. Image Feature Embedding Extraction (512-dim)
4. Multimodal Duplicate Complaint Detection Engine
5. Bilingual Civic Governance Conversational AI Assistant (English / Kannada)
"""

from collections import defaultdict, deque
from contextlib import asynccontextmanager
import logging
import math
import os
import time
from typing import Any, Deque, Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

from app.authenticity import authenticity_analyzer
from app.assistant import generate_chat_response
from app.classifier import (
    CATEGORY_DISPLAY_LABELS,
    CIVIC_CATEGORIES,
    CONFIDENCE_THRESHOLD,
    classifier,
)

# Structured logging (never logs raw image bytes or sensitive citizen PII)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
)
logger = logging.getLogger("civicconnect.ai.api")

SERVICE_VERSION = "2.1.0"
MAX_IMAGE_BYTES = int(os.getenv("MAX_IMAGE_BYTES", str(8 * 1024 * 1024)))
RATE_LIMIT_PER_MIN = int(os.getenv("AI_RATE_LIMIT_PER_MINUTE", "60"))

# Sliding-window rate limiter store (IP -> timestamps)
_rate_buckets: Dict[str, Deque[float]] = defaultdict(deque)


def _check_rate_limit(client_ip: str):
    if RATE_LIMIT_PER_MIN <= 0:
        return
    now = time.monotonic()
    bucket = _rate_buckets[client_ip]
    cutoff = now - 60.0
    while bucket and bucket[0] < cutoff:
        bucket.popleft()
    if len(bucket) >= RATE_LIMIT_PER_MIN:
        logger.warning("Rate limit exceeded for client=%s", client_ip)
        raise HTTPException(
            status_code=429,
            detail="Too many AI requests. Please wait a moment before trying again.",
        )
    bucket.append(now)


def _validate_image_signature(contents: bytes) -> Optional[str]:
    """
    Validates magic-byte file signature for JPEG, PNG, or WebP.
    Returns detected image format string or None if unrecognized.
    """
    if len(contents) < 12:
        return None
    if contents[:3] == b"\xff\xd8\xff":
        return "jpeg"
    if contents[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if contents[:4] == b"RIFF" and contents[8:12] == b"WEBP":
        return "webp"
    return None


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    """FastAPI startup and shutdown lifecycle verifying both vision models."""
    logger.info("Starting CivicConnect AI Microservice v%s...", SERVICE_VERSION)

    if not classifier.model_loaded:
        logger.warning("Retrying CLIP ViT-B/32 model load...")
        classifier._load_model()

    if classifier.model_loaded:
        logger.info(
            "CLIP ViT-B/32 ready on device=%s (%d categories).",
            classifier.device,
            len(CIVIC_CATEGORIES),
        )
    else:
        logger.error("CLIP ViT-B/32 unavailable: %s", classifier.load_error)

    if authenticity_analyzer.model_loaded:
        logger.info(
            "Image authenticity detector '%s' ready on device=%s.",
            authenticity_analyzer.model_id,
            authenticity_analyzer.device,
        )
    else:
        logger.warning(
            "Image authenticity detector unavailable (%s); authenticity checks will degrade to inconclusive.",
            authenticity_analyzer.load_error,
        )

    yield

    logger.info("Shutting down CivicConnect AI Microservice v%s cleanly.", SERVICE_VERSION)


app = FastAPI(
    title="CivicConnect 2.0 Karnataka Smart Governance AI Service",
    description="Zero-Shot CLIP ViT-B/32 Classifier, Image Authenticity Analyzer & Bilingual Civic Assistant",
    version=SERVICE_VERSION,
    lifespan=lifespan,
)

# Spec-compliant CORS for Vercel production/preview domains and localhost development
_raw_origins = os.getenv("ALLOWED_ORIGINS", "").strip()
_strict_cors = os.getenv("STRICT_CORS", "false").lower() == "true"
_default_origin_regex = r"^https://([a-zA-Z0-9-]+\.)*vercel\.app$|^http://(localhost|127\.0\.0\.1)(:\d+)?$"

if _raw_origins == "*":
    _cors_origins = ["*"]
    _cors_origin_regex = None
elif _raw_origins:
    _cors_origins = [o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip()]
    _cors_origin_regex = None if _strict_cors else _default_origin_regex
else:
    _cors_origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://civicconnect.vercel.app",
    ]
    _cors_origin_regex = _default_origin_regex

logger.info("Configured CORS origins=%s regex=%s", _cors_origins, _cors_origin_regex)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_origin_regex=_cors_origin_regex,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str
    language: Optional[str] = "en"
    user_context: Optional[Dict[str, Any]] = None
    chat_history: Optional[List[Dict[str, str]]] = None
    history: Optional[List[Dict[str, str]]] = None


class DuplicateCheckRequest(BaseModel):
    title: str
    description: str
    category: str
    latitude: float
    longitude: float
    existing_complaints: Optional[List[Dict[str, Any]]] = None


@app.get("/")
def root():
    return {
        "service": "CivicConnect 2.0 Karnataka Smart Civic Governance AI Engine",
        "version": SERVICE_VERSION,
        "jurisdiction": "Shivamogga, Karnataka, India",
        "vision_model": classifier.model_id,
        "authenticity_model": (
            authenticity_analyzer.model_id if authenticity_analyzer.model_loaded else None
        ),
        "status": "online" if classifier.model_loaded else "degraded",
        "model_loaded": classifier.model_loaded,
        "supported_categories": CIVIC_CATEGORIES,
        "category_labels": CATEGORY_DISPLAY_LABELS,
    }


@app.get("/health")
def health_check():
    """
    Reports genuine readiness of both CLIP civic classifier and image authenticity detector.
    Never reports 'healthy' when the primary CLIP classification model is unavailable.
    """
    clip_ready = classifier.model_loaded
    auth_ready = authenticity_analyzer.model_loaded

    return {
        "status": "healthy" if clip_ready else "degraded",
        "version": SERVICE_VERSION,
        "service_version": SERVICE_VERSION,
        "model_loaded": clip_ready,
        "model_available": clip_ready,
        "model_name": classifier.model_id,
        "engine": "CLIP-ViT-B/32-ZeroShot",
        "device": classifier.device,
        "max_image_bytes": MAX_IMAGE_BYTES,
        "confidence_threshold": CONFIDENCE_THRESHOLD,
        "supported_categories": CIVIC_CATEGORIES,
        "category_labels": CATEGORY_DISPLAY_LABELS,
        "clip_model": {
            "loaded": clip_ready,
            "model_name": classifier.model_id,
            "status": "ready" if clip_ready else "unavailable",
            "error": classifier.load_error,
        },
        "authenticity_detector": {
            "loaded": auth_ready,
            "model_name": authenticity_analyzer.model_id,
            "status": "ready" if auth_ready else "unavailable",
            "error": authenticity_analyzer.load_error,
        },
        "error": classifier.load_error,
        "features": [
            "zero_shot_classification",
            "image_authenticity_estimation",
            "feature_embedding",
            "duplicate_detection",
            "bilingual_chat",
        ],
    }


@app.post("/classify")
@app.post("/predict")
async def classify_complaint_image(request: Request, file: UploadFile = File(...)):
    """
    Unified Image Analysis Endpoint:
    1. Validates upload size, MIME header, magic-byte signature, and image decode.
    2. Runs OpenAI CLIP ViT-B/32 civic issue classification (9 categories).
    3. Runs separate AI-generated image authenticity & metadata estimation.
    4. Returns both the structured unified payload and backward-compatible top-level keys.
    """
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(client_ip)

    started_at = time.perf_counter()
    raw_content_type = (file.content_type or "").lower().split(";")[0].strip()

    allowed_image_types = {
        "image/jpeg",
        "image/jpg",
        "image/pjpeg",
        "image/png",
        "image/webp",
        "application/octet-stream",  # Some browsers/camera blobs omit image MIME header
        "",
    }

    if raw_content_type and raw_content_type not in allowed_image_types:
        logger.warning("Rejected unsupported content_type=%s", raw_content_type)
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{file.content_type}'. Please upload a JPEG, PNG, or WebP photograph.",
        )

    if not classifier.model_loaded:
        logger.error("Classification requested while CLIP model is unavailable.")
        raise HTTPException(
            status_code=503,
            detail="AI Vision Model (CLIP ViT-B/32) is currently unavailable.",
        )

    try:
        contents = await file.read()
        byte_len = len(contents)

        if byte_len == 0:
            raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

        if byte_len > MAX_IMAGE_BYTES:
            raise HTTPException(
                status_code=400,
                detail=f"Image size exceeds maximum limit of {MAX_IMAGE_BYTES // (1024 * 1024)}MB.",
            )

        sig_format = _validate_image_signature(contents)
        if sig_format is None:
            logger.warning("Rejected invalid image signature (size_bytes=%d)", byte_len)
            raise HTTPException(
                status_code=400,
                detail="Invalid image file signature. Only authentic JPEG, PNG, or WebP image files are accepted.",
            )

        logger.info(
            "Processing /classify: format=%s content_type=%s size_bytes=%d",
            sig_format,
            raw_content_type or "none",
            byte_len,
        )

        # 1. CLIP ViT-B/32 Civic Issue Classification
        civic_result = classifier.classify_image(contents)

        # 2. Separate AI Image Authenticity & Forensics Estimation
        auth_result = authenticity_analyzer.analyze_image(contents)

        total_ms = round((time.perf_counter() - started_at) * 1000, 1)
        logger.info(
            "Analysis completed in %.1fms: category=%s (%.3f, %s) | authenticity=%s (score=%s)",
            total_ms,
            civic_result["predicted_category"],
            civic_result["confidence"],
            civic_result["classification_status"],
            auth_result["status"],
            auth_result["detector_score"],
        )

        return {
            "success": True,
            "filename": file.filename,
            # Structured unified analysis contract (Feature Three)
            "image_analysis": {
                "civic_classification": {
                    "predicted_category": civic_result["category_slug"],
                    "canonical_category": civic_result["predicted_category"],
                    "category_label": civic_result["category_label"],
                    "confidence": civic_result["confidence"],
                    "confidence_percent": civic_result["confidence_percent"],
                    "classification_status": civic_result["classification_status"],
                    "uncertain": civic_result["uncertain"],
                    "uncertainty_message": civic_result["uncertainty_message"],
                    "alternative_categories": civic_result["alternative_categories"],
                    "all_scores": civic_result["all_scores"],
                },
                "image_authenticity": {
                    "status": auth_result["status"],
                    "authenticity_status": auth_result["authenticity_status"],
                    "detector_score": auth_result["detector_score"],
                    "real_score": auth_result.get("real_score"),
                    "metadata_available": auth_result["metadata_available"],
                    "camera_metadata_present": auth_result["camera_metadata_present"],
                    "provenance_verified": auth_result["provenance_verified"],
                    "provenance_status": auth_result["provenance_status"],
                    "editing_hint": auth_result.get("editing_hint"),
                    "ai_metadata_hint": auth_result.get("ai_metadata_hint"),
                    "disclaimer": auth_result["disclaimer"],
                    "explanation": auth_result["explanation"],
                },
            },
            "model_information": {
                "classification_model": "CLIP ViT-B/32",
                "authenticity_model": auth_result["model_name"],
                "total_inference_ms": total_ms,
            },
            # Backward-compatible top-level keys used by existing CivicConnect clients
            "predicted_category": civic_result["predicted_category"],
            "category_slug": civic_result["category_slug"],
            "category_label": civic_result["category_label"],
            "confidence": civic_result["confidence"],
            "confidence_percent": civic_result["confidence_percent"],
            "classification_status": civic_result["classification_status"],
            "uncertain": civic_result["uncertain"],
            "uncertainty_message": civic_result["uncertainty_message"],
            "margin": civic_result["margin"],
            "inference_ms": total_ms,
            "model": civic_result["model"],
            "all_scores": civic_result["all_scores"],
            "alternative_categories": civic_result["alternative_categories"],
            "authenticity": auth_result,
        }
    except HTTPException:
        raise
    except ValueError:
        logger.warning("Corrupted or unreadable image file submitted.")
        raise HTTPException(
            status_code=400,
            detail="Invalid or unreadable image file. Please upload a valid JPEG, PNG, or WebP photograph.",
        )
    except Exception:
        # Log full traceback server-side only; never expose internal stack traces to client
        logger.exception("Unexpected error during image analysis.")
        raise HTTPException(
            status_code=500,
            detail="Internal error while analysing image. Please retry or select the category manually.",
        )


@app.post("/embed")
async def extract_image_embedding(request: Request, file: UploadFile = File(...)):
    """
    Extracts 512-dim visual feature vector from CLIP Vision Transformer
    for multimodal duplicate clustering.
    """
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(client_ip)

    if not classifier.model_loaded:
        raise HTTPException(status_code=503, detail="AI Vision Model is currently unavailable.")
    try:
        contents = await file.read()
        if not contents or len(contents) > MAX_IMAGE_BYTES or _validate_image_signature(contents) is None:
            raise HTTPException(status_code=400, detail="Invalid or oversized image file.")
        embedding = classifier.get_image_embedding(contents)
        if embedding is None:
            raise HTTPException(status_code=400, detail="Failed to compute image embedding.")
        return {
            "success": True,
            "dimensions": len(embedding),
            "embedding": embedding,
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Embedding extraction error.")
        raise HTTPException(status_code=500, detail="Failed to compute visual feature embedding.")


@app.post("/duplicates/check")
async def check_duplicates(request: DuplicateCheckRequest):
    """
    Multi-signal duplicate detection: Geographic distance, text semantic overlap, and category matching.
    """
    matches = []
    c_lat, c_lon = request.latitude, request.longitude
    c_text = f"{request.title} {request.description}".lower()

    if request.existing_complaints:
        for item in request.existing_complaints:
            e_lat = item.get("latitude")
            e_lon = item.get("longitude")
            if e_lat is None or e_lon is None:
                continue

            R = 6371000
            dLat = (e_lat - c_lat) * math.pi / 180
            dLon = (e_lon - c_lon) * math.pi / 180
            a = (
                math.sin(dLat / 2) ** 2
                + math.cos(c_lat * math.pi / 180)
                * math.cos(e_lat * math.pi / 180)
                * math.sin(dLon / 2) ** 2
            )
            c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
            dist = round(R * c)

            same_cat = item.get("category") == request.category
            cat_score = 1.0 if same_cat else 0.2
            geo_score = 1.0 if dist <= 150 else 0.85 if dist <= 400 else 0.5 if dist <= 800 else 0.2

            e_text = f"{item.get('title', '')} {item.get('description', '')}".lower()
            tokens_c = set([w for w in c_text.split() if len(w) > 3])
            tokens_e = set([w for w in e_text.split() if len(w) > 3])
            text_score = 0
            if tokens_c and tokens_e:
                text_score = len(tokens_c.intersection(tokens_e)) / len(tokens_c.union(tokens_e))

            composite = int((geo_score * 0.40 + cat_score * 0.35 + text_score * 0.25) * 100)

            if composite >= 55 or (same_cat and dist <= 300):
                reasons = []
                if same_cat:
                    reasons.append(f"Same Category: {request.category}")
                if dist <= 250:
                    reasons.append(f"Immediate Proximity ({dist}m)")
                elif dist <= 800:
                    reasons.append(f"Nearby Location ({dist}m)")
                if text_score >= 0.25:
                    reasons.append(f"Description Match ({int(text_score * 100)}%)")

                matches.append({
                    "complaint_id": item.get("id"),
                    "complaint_number": item.get("complaint_number"),
                    "title": item.get("title"),
                    "status": item.get("status"),
                    "distance_meters": dist,
                    "match_score": min(max(composite, 60), 98),
                    "reasons": reasons,
                })

    matches.sort(key=lambda x: x["match_score"], reverse=True)
    return {
        "success": True,
        "suspected_duplicates_count": len(matches),
        "matches": matches,
    }


@app.post("/chat")
async def chat_assistant(http_req: Request, request: ChatRequest):
    """
    Conversational AI Assistant endpoint supporting English & Kannada.
    """
    client_ip = http_req.client.host if http_req.client else "unknown"
    _check_rate_limit(client_ip)

    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="Empty message received.")

    effective_history = request.chat_history or request.history or []

    response = generate_chat_response(
        message=request.message,
        language=request.language or "en",
        user_context=request.user_context or {},
        chat_history=effective_history,
    )

    return {
        "success": True,
        "reply": response["reply"],
        "intent": response["intent"],
        "suggested_actions": response.get("suggested_actions", []),
        "navigation_link": response.get("navigation_link"),
        "emergency_contacts": response.get("emergency_contacts"),
        "department": response.get("department"),
        "ticket_reference": response.get("ticket_reference"),
    }


if __name__ == "__main__":
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(
        "app.main:app",
        host=host,
        port=port,
        reload=os.getenv("UVICORN_RELOAD", "false").lower() == "true",
    )

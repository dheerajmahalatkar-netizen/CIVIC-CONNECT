"""
CivicConnect 2.0 - Separate Image Authenticity & Forensics Analysis Module

Important Engineering Principles:
1. CLIP ViT-B/32 is NOT an AI-generated image detector. This module runs a dedicated
   pretrained detector (Ateeqq/ai-vs-human-image-detector, SigLIP2-based, Apache 2.0)
   combined with lightweight EXIF/container metadata & C2PA JUMBF marker inspection.
2. Missing EXIF metadata is NEVER treated as proof of AI generation (messaging apps,
   browsers, and live canvas captures routinely strip EXIF headers).
3. Detector probability scores are NOT treated as absolute proof; ambiguous scores fall
   into `inconclusive` alongside an explicit estimate disclaimer.
4. Citizens are NEVER automatically blocked from submitting grievances based on this estimate.
"""

import gc
import io
import logging
import os
import time
from typing import Any, Dict, Optional

from PIL import ExifTags, Image, ImageOps

logger = logging.getLogger("civicconnect.ai.authenticity")

AUTHENTICITY_MODEL_ID = os.getenv(
    "AUTHENTICITY_MODEL_ID", "Ateeqq/ai-vs-human-image-detector"
)
ENABLE_AUTHENTICITY_DETECTOR = (
    os.getenv("ENABLE_AUTHENTICITY_DETECTOR", "true").lower() == "true"
)
AI_LIKELY_THRESHOLD = float(os.getenv("AI_DETECTOR_LIKELY_AI_THRESHOLD", "0.78"))
CAMERA_LIKELY_THRESHOLD = float(os.getenv("AI_DETECTOR_LIKELY_REAL_THRESHOLD", "0.22"))

AUTHENTICITY_DISCLAIMER = (
    "Image authenticity analysis is an automated estimate, not proof of image origin."
)

# Known explicit AI generator strings sometimes written into PNG text chunks or EXIF Software tags
KNOWN_AI_SOFTWARE_MARKERS = (
    "stable diffusion",
    "automatic1111",
    "comfyui",
    "invokeai",
    "midjourney",
    "dall-e",
    "dall·e",
    "bing image creator",
    "adobe firefly",
    "ideogram",
    "leonardo.ai",
    "flux",
    "novelai",
)

EDITING_SOFTWARE_MARKERS = (
    "photoshop",
    "lightroom",
    "gimp",
    "snapseed",
    "canva",
    "picsart",
)


class ImageAuthenticityAnalyzer:
    def __init__(self):
        self.model = None
        self.processor = None
        self.torch = None
        self.device = "cpu"
        self.model_loaded = False
        self.load_error: Optional[str] = None
        self.model_id = AUTHENTICITY_MODEL_ID
        self.ai_label_index = 0
        self.real_label_index = 1

        if ENABLE_AUTHENTICITY_DETECTOR:
            self._load_model()
        else:
            self.load_error = "Disabled via ENABLE_AUTHENTICITY_DETECTOR=false"
            logger.info("Image authenticity detector disabled by configuration.")

    def _load_model(self):
        try:
            import torch
            from transformers import AutoImageProcessor, AutoModelForImageClassification

            self.torch = torch
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
            logger.info(
                "Loading AI image authenticity detector '%s' on %s...",
                self.model_id,
                self.device,
            )

            try:
                self.processor = AutoImageProcessor.from_pretrained(
                    self.model_id, local_files_only=True
                )
                self.model = AutoModelForImageClassification.from_pretrained(
                    self.model_id, local_files_only=True
                ).to(self.device)
            except Exception as cache_err:
                logger.warning(
                    "Local authenticity model cache miss (%s); attempting download...",
                    cache_err,
                )
                self.processor = AutoImageProcessor.from_pretrained(self.model_id)
                self.model = AutoModelForImageClassification.from_pretrained(
                    self.model_id
                ).to(self.device)

            self.model.eval()

            # Resolve AI vs human/real label indices dynamically from config.id2label
            id2label = getattr(self.model.config, "id2label", {}) or {}
            for idx, lbl in id2label.items():
                lower_lbl = str(lbl).lower()
                if any(k in lower_lbl for k in ("ai", "artificial", "fake", "synthetic")):
                    self.ai_label_index = int(idx)
                elif any(k in lower_lbl for k in ("hum", "real", "camera", "authentic")):
                    self.real_label_index = int(idx)

            gc.collect()
            self.model_loaded = True
            self.load_error = None
            logger.info(
                "Authenticity detector '%s' loaded on %s (labels=%s).",
                self.model_id,
                self.device,
                id2label,
            )
        except Exception as exc:
            self.model_loaded = False
            self.load_error = str(exc)
            logger.exception("Failed to load image authenticity detector: %s", exc)

    def _inspect_metadata_and_provenance(self, image_bytes: bytes, image: Image.Image) -> Dict[str, Any]:
        """
        Inspects container metadata, EXIF presence, generator hints, and C2PA JUMBF markers
        without retaining or returning sensitive PII (no GPS or owner strings logged).
        """
        metadata_available = False
        camera_make_model_present = False
        ai_software_hint: Optional[str] = None
        editing_software_hint: Optional[str] = None
        c2pa_marker_present = False

        # 1. Check raw bytes for C2PA / JUMBF provenance box markers (only header/box tags)
        lower_bytes = image_bytes[: min(len(image_bytes), 512 * 1024)].lower()
        if b"c2pa" in lower_bytes or b"jumb" in lower_bytes or b"c2pa.claim" in lower_bytes:
            c2pa_marker_present = True

        # 2. Check PNG text chunks / meaningful metadata keys (ignore low-level JPEG JFIF codec headers)
        ignored_codec_keys = {
            "icc_profile",
            "jfif",
            "jfif_version",
            "jfif_unit",
            "jfif_density",
            "dpi",
            "compression",
            "progressive",
            "adobe",
            "adobe_transform",
            "loop",
            "duration",
        }
        info_dict = getattr(image, "info", {}) or {}
        if info_dict:
            meaningful_keys = [k for k in info_dict.keys() if str(k).lower() not in ignored_codec_keys]
            if meaningful_keys:
                metadata_available = True

            for k, v in info_dict.items():
                key_l = str(k).lower()
                if key_l in ("parameters", "prompt", "workflow") and isinstance(v, str):
                    metadata_available = True
                    val_l = v.lower()
                    if "steps:" in val_l or "sampler:" in val_l or "comfyui" in val_l:
                        ai_software_hint = "Diffusion generation parameters found in PNG metadata"
                if isinstance(v, str):
                    val_l = v.lower()
                    for marker in KNOWN_AI_SOFTWARE_MARKERS:
                        if marker in val_l:
                            ai_software_hint = f"Metadata references '{marker}'"
                            break
                    if not ai_software_hint:
                        for ed in EDITING_SOFTWARE_MARKERS:
                            if ed in val_l:
                                editing_software_hint = ed.title()
                                break

        # 3. Check EXIF tags safely (presence only; do not treat absence as AI proof)
        try:
            exif = image.getexif()
            if exif and len(exif) > 0:
                metadata_available = True
                tag_names = {
                    ExifTags.TAGS.get(tag_id, str(tag_id)): val
                    for tag_id, val in exif.items()
                }
                if tag_names.get("Make") or tag_names.get("Model"):
                    camera_make_model_present = True
                sw = str(tag_names.get("Software", "")).strip()
                if sw:
                    sw_l = sw.lower()
                    for marker in KNOWN_AI_SOFTWARE_MARKERS:
                        if marker in sw_l:
                            ai_software_hint = f"EXIF Software tag references '{marker}'"
                            break
                    if not ai_software_hint:
                        for ed in EDITING_SOFTWARE_MARKERS:
                            if ed in sw_l:
                                editing_software_hint = sw[:40]
                                break
        except Exception:
            pass

        return {
            "metadata_available": metadata_available,
            "camera_metadata_present": camera_make_model_present,
            "ai_software_hint": ai_software_hint,
            "editing_software_hint": editing_software_hint,
            "c2pa_marker_present": c2pa_marker_present,
            # True cryptographic C2PA verification requires c2pa-python trust-list validation
            "provenance_verified": False,
            "provenance_status": (
                "c2pa_marker_detected_unverified" if c2pa_marker_present else "not_present"
            ),
        }

    def analyze_image(self, image_bytes: bytes) -> Dict[str, Any]:
        """
        Evaluates whether an image appears camera-captured, AI-generated/synthetic, or inconclusive.
        Returns calibrated status, detector score (or null), metadata flags, and honest limitations.
        """
        started = time.perf_counter()

        try:
            image = Image.open(io.BytesIO(image_bytes))
            image.load()
            image = ImageOps.exif_transpose(image)
            rgb_image = image.convert("RGB")
        except Exception as exc:
            raise ValueError(f"Could not decode image for authenticity analysis: {exc}")

        meta = self._inspect_metadata_and_provenance(image_bytes, image)

        if not self.model_loaded or self.model is None or self.processor is None:
            return {
                "authenticity_status": "inconclusive",
                "status": "inconclusive",
                "detector_score": None,
                "metadata_available": meta["metadata_available"],
                "camera_metadata_present": meta["camera_metadata_present"],
                "provenance_verified": False,
                "provenance_status": meta["provenance_status"],
                "editing_hint": meta["editing_software_hint"],
                "ai_metadata_hint": meta["ai_software_hint"],
                "model_name": None,
                "inference_ms": round((time.perf_counter() - started) * 1000, 1),
                "disclaimer": AUTHENTICITY_DISCLAIMER,
                "explanation": (
                    "The automated AI-image detector model is currently unavailable. "
                    + (
                        f"Metadata indicator found: {meta['ai_software_hint']}. "
                        if meta["ai_software_hint"]
                        else "The available evidence is insufficient to determine image origin."
                    )
                ),
            }

        with self.torch.inference_mode():
            inputs = self.processor(images=rgb_image, return_tensors="pt").to(self.device)
            logits = self.model(**inputs).logits
            probs = logits.softmax(dim=-1)[0].cpu().tolist()

        ai_prob = round(float(probs[self.ai_label_index]), 4)
        real_prob = round(float(probs[self.real_label_index]), 4)
        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)

        # Conservative calibration with an explicit inconclusive band
        if meta["ai_software_hint"] and ai_prob >= 0.40:
            status = "likely_ai_generated"
            explanation = (
                f"Detector estimated elevated synthetic likelihood (score {ai_prob:.2f}) and "
                f"image metadata indicates AI generation ({meta['ai_software_hint']}). "
                "Please review manually; citizens can still proceed with valid complaints."
            )
        elif ai_prob >= AI_LIKELY_THRESHOLD:
            status = "likely_ai_generated"
            explanation = (
                f"Forensic detector flagged visual patterns consistent with AI-generated or heavily manipulated imagery "
                f"(detector score {ai_prob:.2f}). This is an automated estimate, not definitive proof."
            )
        elif ai_prob <= CAMERA_LIKELY_THRESHOLD:
            status = "likely_camera_captured"
            meta_note = (
                "Camera EXIF headers present."
                if meta["camera_metadata_present"]
                else "No camera EXIF headers present (common on web uploads, live canvas captures, or compressed photos)."
            )
            explanation = (
                f"Visual forensic patterns align with a natural camera-captured photograph "
                f"(synthetic score {ai_prob:.2f}). {meta_note}"
            )
        else:
            status = "inconclusive"
            explanation = (
                f"Detector score ({ai_prob:.2f}) falls within the uncertain band ({CAMERA_LIKELY_THRESHOLD:.2f}–{AI_LIKELY_THRESHOLD:.2f}), "
                "which can occur with compression, cropping, low lighting, or filters. Origin cannot be determined reliably."
            )

        return {
            "authenticity_status": status,
            "status": status,
            "detector_score": ai_prob,
            "real_score": real_prob,
            "metadata_available": meta["metadata_available"],
            "camera_metadata_present": meta["camera_metadata_present"],
            "provenance_verified": False,
            "provenance_status": meta["provenance_status"],
            "editing_hint": meta["editing_software_hint"],
            "ai_metadata_hint": meta["ai_software_hint"],
            "model_name": self.model_id,
            "inference_ms": elapsed_ms,
            "disclaimer": AUTHENTICITY_DISCLAIMER,
            "explanation": explanation,
        }


authenticity_analyzer = ImageAuthenticityAnalyzer()

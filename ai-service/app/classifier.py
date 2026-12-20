"""
CivicConnect 2.0 AI Service - Genuine Zero-Shot Image Classification
Model: OpenAI CLIP ViT-B/32 (openai/clip-vit-base-patch32)
Supports 9 municipal grievance categories with multi-prompt ensembling,
inference_mode execution, alternative category ranking, and uncertainty detection.
"""

import gc
import io
import logging
import os
import time
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageOps

logger = logging.getLogger("civicconnect.ai.classifier")

CIVIC_CATEGORIES = [
    "Road Damage",
    "Garbage Overflow",
    "Water Leakage",
    "Drainage and Sewage",
    "Broken Streetlights",
    "Broken Public Infrastructure",
    "Fallen Trees",
    "Traffic Signal Problems",
    "Other / Uncertain",
]

CATEGORY_SLUGS = {
    "Road Damage": "road_damage",
    "Garbage Overflow": "garbage_waste",
    "Water Leakage": "water_leakage",
    "Drainage and Sewage": "drainage_problems",
    "Broken Streetlights": "damaged_streetlights",
    "Broken Public Infrastructure": "broken_infrastructure",
    "Fallen Trees": "fallen_trees",
    "Traffic Signal Problems": "traffic_signals",
    "Other / Uncertain": "other_civic_issues",
}

CATEGORY_DISPLAY_LABELS = {
    "Road Damage": "Road Damage / Pothole",
    "Garbage Overflow": "Garbage / Waste Management",
    "Water Leakage": "Water Leakage",
    "Drainage and Sewage": "Drainage Problems",
    "Broken Streetlights": "Damaged Streetlights",
    "Broken Public Infrastructure": "Broken Public Infrastructure",
    "Fallen Trees": "Fallen Trees",
    "Traffic Signal Problems": "Traffic Signal Problems",
    "Other / Uncertain": "Other Civic Issues",
}

CATEGORY_PROMPT_ENSEMBLES: Dict[str, List[str]] = {
    "Road Damage": [
        "a photo of a pothole, asphalt damage, crack or crater on a paved road surface",
        "a photo of a broken damaged street road with potholes, cracks, and rough tarmac",
        "a photo of a deep hole, sunken crater, or water-filled pothole in a roadway",
        "a photo of a cracked, crumbling, or uneven concrete road surface and damaged street",
        "a photo of a muddy, eroded, or washed-out unpaved road with ruts and broken edges",
    ],
    "Garbage Overflow": [
        "a photo of an overflowing garbage dumpster, trash pile, or plastic waste litter",
        "a photo of piles of trash bags and roadside municipal garbage waste",
        "a photo of scattered rubbish and littered waste overflowing from a bin",
    ],
    "Water Leakage": [
        "a photo of a burst water pipeline, leaking water pipe, or water spraying from a pipe",
        "a photo of clean potable water gushing or leaking from a damaged municipal water pipe or valve",
        "a photo of a broken street water supply pipe or leaking water main connection",
    ],
    "Drainage and Sewage": [
        "a photo of an open sewage drain, clogged stormwater drainage ditch, or overflowing gutter",
        "a photo of a blocked sewer manhole or overflowing dirty sewage channel",
        "a photo of a clogged roadside storm drain grate with stagnant wastewater",
    ],
    "Broken Streetlights": [
        "a photo of an outdoor street light pole, lamppost, or street lighting fixture",
        "a photo of a tilted or broken roadside lamppost light fixture on a pole",
        "a photo of a municipal electric streetlight lamp post and overhead pole",
    ],
    "Broken Public Infrastructure": [
        "a photo of a broken public bench, damaged bus stop shelter, or collapsed railing",
        "a photo of a broken park fence, damaged public toilet, or crumbling boundary wall",
        "a photo of damaged public municipal infrastructure, broken handrail, or collapsed shelter",
    ],
    "Fallen Trees": [
        "a photo of a fallen tree trunk or large broken tree branches blocking a road",
        "a photo of an uprooted tree fallen across a street or sidewalk",
        "a photo of storm-damaged fallen tree obstructing a public pathway or street",
    ],
    "Traffic Signal Problems": [
        "a photo of a road traffic light signal pole at a street intersection",
        "a photo of a damaged, tilted, or broken traffic signal light on a street",
        "a photo of pedestrian or vehicle traffic signal lights mounted on a pole",
    ],
    "Other / Uncertain": [
        "a photo of an ordinary poster, printed paper document, flyer, or text screenshot",
        "a photo of a person, human face, portrait, or selfie",
        "a photo of an indoor room, desk, laptop, furniture, food, animal, or non-civic object",
    ],
}

# Across 9 classes (uniform prior 11.1%), 0.28 gives clean separation while gating ambiguous scenes
CONFIDENCE_THRESHOLD = float(os.getenv("CIVIC_AI_CONFIDENCE_THRESHOLD", "0.28"))
LOW_CONFIDENCE_MESSAGE = "AI could not confidently identify this issue. Please select the category manually."


class CivicZeroShotClassifier:
    def __init__(self):
        self.model = None
        self.processor = None
        self.torch = None
        self.device = "cpu"
        self.model_loaded = False
        self.load_error: Optional[str] = None
        self.model_id = "openai/clip-vit-base-patch32"
        self.all_text_embeds = None
        self.category_slices: List[Tuple[int, int]] = []
        self._load_model()

    def _load_model(self):
        try:
            import torch
            from transformers import CLIPModel, CLIPProcessor

            self.torch = torch
            try:
                torch.set_num_threads(int(os.getenv("TORCH_NUM_THREADS", "2")))
            except Exception:
                pass
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
            logger.info("Loading OpenAI CLIP ViT-B/32 Vision Transformer on %s...", self.device)

            try:
                self.model = CLIPModel.from_pretrained(
                    self.model_id, local_files_only=True
                ).to(self.device)
                self.processor = CLIPProcessor.from_pretrained(
                    self.model_id, local_files_only=True
                )
            except Exception as cache_err:
                logger.warning("Local CLIP cache miss (%s); attempting download...", cache_err)
                self.model = CLIPModel.from_pretrained(self.model_id).to(self.device)
                self.processor = CLIPProcessor.from_pretrained(self.model_id)

            self.model.eval()
            self._precompute_category_embeddings()
            gc.collect()
            self.model_loaded = True
            self.load_error = None
            logger.info(
                "Pretrained CLIP ViT-B/32 loaded (%d categories cached) on %s.",
                len(CIVIC_CATEGORIES),
                self.device,
            )
        except Exception as exc:
            self.model_loaded = False
            self.load_error = str(exc)
            logger.exception("Failed to load CLIP ViT-B/32 model: %s", exc)

    def _precompute_category_embeddings(self):
        """
        Precomputes L2-normalized CLIP text embeddings for all 9 category prompt ensembles.
        """
        all_prompts: List[str] = []
        slices: List[Tuple[int, int]] = []
        offset = 0
        for cat in CIVIC_CATEGORIES:
            prompts = CATEGORY_PROMPT_ENSEMBLES[cat]
            all_prompts.extend(prompts)
            slices.append((offset, offset + len(prompts)))
            offset += len(prompts)

        dummy_image = Image.new("RGB", (224, 224), color=(128, 128, 128))
        with self.torch.inference_mode():
            inputs = self.processor(
                text=all_prompts,
                images=dummy_image,
                return_tensors="pt",
                padding=True,
            ).to(self.device)
            outputs = self.model(**inputs)
            self.all_text_embeds = outputs.text_embeds
            self.category_slices = slices

    def _decode_image(self, image_bytes: bytes) -> Image.Image:
        if not image_bytes:
            raise ValueError("Empty image payload received.")
        try:
            image = Image.open(io.BytesIO(image_bytes))
            image.load()
            image = ImageOps.exif_transpose(image)
            return image.convert("RGB")
        except Exception as exc:
            raise ValueError(f"Could not decode uploaded image: {exc}")

    def classify_image(self, image_bytes: bytes) -> Dict:
        """
        Runs genuine CLIP ViT-B/32 zero-shot inference on uploaded or captured image bytes.
        Never fabricates scores or returns random categories.
        """
        started = time.perf_counter()

        if not self.model_loaded or self.all_text_embeds is None:
            raise RuntimeError(
                f"CLIP ViT-B/32 model is not loaded: {self.load_error or 'initialization failed'}"
            )

        image = self._decode_image(image_bytes)

        with self.torch.inference_mode():
            inputs = self.processor(
                text=["civic infrastructure"],
                images=image,
                return_tensors="pt",
                padding=True,
            ).to(self.device)

            outputs = self.model(**inputs)
            image_embed = outputs.image_embeds
            logit_scale = self.model.logit_scale.exp()
            prompt_logits = (logit_scale * (image_embed @ self.all_text_embeds.T))[0]

            category_logits = []
            for start, end in self.category_slices:
                group = prompt_logits[start:end]
                top_k = min(2, int(group.shape[0]))
                cat_logit = 0.70 * group.max() + 0.30 * group.topk(top_k).values.mean()
                category_logits.append(cat_logit)

            cat_tensor = self.torch.stack(category_logits, dim=0)
            probs = cat_tensor.softmax(dim=0).cpu().numpy()

        all_scores = {
            CIVIC_CATEGORIES[i]: round(float(probs[i]), 4)
            for i in range(len(CIVIC_CATEGORIES))
        }

        ranked_indices = np.argsort(probs)[::-1]
        top_idx = int(ranked_indices[0])
        top_prob = float(probs[top_idx])
        non_civic_idx = CIVIC_CATEGORIES.index("Other / Uncertain")
        non_civic_prob = float(probs[non_civic_idx])

        margin = float(probs[ranked_indices[0]] - probs[ranked_indices[1]]) if len(ranked_indices) > 1 else 1.0

        is_low_confidence = (
            top_idx == non_civic_idx
            or top_prob < CONFIDENCE_THRESHOLD
            or (non_civic_prob > 0.24 and (top_prob - non_civic_prob) < 0.10)
        )

        if is_low_confidence:
            predicted = "Other / Uncertain"
            confidence = round(max(top_prob, non_civic_prob) if top_idx == non_civic_idx else top_prob, 4)
            classification_status = "uncertain" if top_idx == non_civic_idx else "low_confidence"
            uncertainty_msg = LOW_CONFIDENCE_MESSAGE
        else:
            predicted = CIVIC_CATEGORIES[top_idx]
            confidence = round(top_prob, 4)
            classification_status = "confident"
            uncertainty_msg = None

        alternative_categories = []
        for idx in ranked_indices:
            cat_name = CIVIC_CATEGORIES[int(idx)]
            if cat_name == predicted:
                continue
            alternative_categories.append({
                "category": cat_name,
                "category_slug": CATEGORY_SLUGS[cat_name],
                "category_label": CATEGORY_DISPLAY_LABELS[cat_name],
                "confidence": round(float(probs[int(idx)]), 4),
                "confidence_percent": round(float(probs[int(idx)]) * 100),
            })

        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)

        return {
            "predicted_category": predicted,
            "category_slug": CATEGORY_SLUGS.get(predicted, "other_civic_issues"),
            "category_label": CATEGORY_DISPLAY_LABELS.get(predicted, predicted),
            "confidence": confidence,
            "confidence_percent": round(confidence * 100),
            "classification_status": classification_status,
            "uncertain": is_low_confidence,
            "uncertainty_message": uncertainty_msg,
            "margin": round(margin, 4),
            "inference_ms": elapsed_ms,
            "model": "CLIP ViT-B/32",
            "all_scores": all_scores,
            "alternative_categories": alternative_categories[:3],
        }

    def get_image_embedding(self, image_bytes: bytes) -> Optional[List[float]]:
        """
        Extracts 512-dim L2-normalized CLIP vision embedding for multimodal duplicate comparison.
        """
        if not self.model_loaded:
            return None
        try:
            image = self._decode_image(image_bytes)
            with self.torch.inference_mode():
                inputs = self.processor(
                    text=["civic defect"],
                    images=image,
                    return_tensors="pt",
                    padding=True,
                ).to(self.device)
                outputs = self.model(**inputs)
                return outputs.image_embeds[0].cpu().numpy().tolist()
        except Exception as exc:
            logger.exception("Error generating image embedding: %s", exc)
            return None


classifier = CivicZeroShotClassifier()

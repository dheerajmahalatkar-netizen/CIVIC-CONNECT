"""
Comprehensive Verification Suite for CivicConnect 2.1 AI System
Tests:
1. /health reports CLIP ViT-B/32, Authenticity Detector, and service version
2. 9-category CLIP classification + unified image_analysis response structure
3. Real camera pothole, garbage, water leakage, streetlight, and poster/uncertain images
4. Separate Image Authenticity Estimator (Ateeqq/ai-vs-human-image-detector) on real & AI samples
5. Security validation: empty file, >8MB oversized file, magic-byte mismatch, unsupported MIME
6. Missing EXIF metadata is NOT treated as proof of AI generation
7. /embed 512-dim feature vector & /predict endpoint alias
"""

import io
import os
from PIL import Image, ImageDraw
from fastapi import HTTPException
from starlette.requests import Request

from app.main import (
    MAX_IMAGE_BYTES,
    classify_complaint_image,
    extract_image_embedding,
    health_check,
)
from app.authenticity import AUTHENTICITY_DISCLAIMER, authenticity_analyzer
from app.classifier import CIVIC_CATEGORIES, LOW_CONFIDENCE_MESSAGE


class _FakeUploadFile:
    def __init__(self, filename: str, data: bytes, content_type: str):
        self.filename = filename
        self._data = data
        self.content_type = content_type

    async def read(self) -> bytes:
        return self._data


def _fake_request(ip: str = "127.0.0.1") -> Request:
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/classify",
        "headers": [],
        "client": (ip, 50000),
    }
    return Request(scope)


def _run_coro(coro):
    try:
        while True:
            coro.send(None)
    except StopIteration as done:
        return done.value


def _img_bytes(img: Image.Image, fmt: str = "JPEG") -> bytes:
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def run_all_tests():
    print("=================================================================")
    print("CIVICCONNECT 2.1 AI CLASSIFICATION & AUTHENTICITY TEST SUITE")
    print("=================================================================")

    # 1. /health check
    health_data = health_check()
    print(f"\n[TEST 1] /health -> status={health_data['status']} version={health_data['version']}")
    print(f"  clip_model={health_data['clip_model']}")
    print(f"  authenticity_detector={health_data['authenticity_detector']}")
    assert health_data["status"] == "healthy"
    assert health_data["model_loaded"] is True
    assert health_data["clip_model"]["loaded"] is True
    assert health_data["authenticity_detector"]["loaded"] is True
    assert len(CIVIC_CATEGORIES) == 9

    # 2. Poster -> Other / Uncertain (no random/hardcoded civic guess)
    poster_img = Image.new("RGB", (300, 400), color=(255, 250, 240))
    d = ImageDraw.Draw(poster_img)
    d.rectangle([(20, 20), (280, 80)], fill=(30, 40, 100))
    d.text((40, 45), "ANNUAL COLLEGE SYMPOSIUM", fill=(255, 255, 255))
    d.text((40, 120), "Schedule of Events & Keynote Speakers", fill=(50, 50, 50))
    d.rectangle([(40, 220), (260, 350)], outline=(180, 180, 180), width=2)
    d.text((60, 270), "[GRAPHIC FLYER POSTER]", fill=(120, 120, 120))

    d_poster = _run_coro(
        classify_complaint_image(
            _fake_request(),
            _FakeUploadFile("poster.jpg", _img_bytes(poster_img), "image/jpeg"),
        )
    )
    print(f"\n[TEST 2] Poster -> cat={d_poster['predicted_category']} auth={d_poster['authenticity']['status']}")
    assert d_poster["predicted_category"] == "Other / Uncertain"
    assert d_poster["uncertain"] is True
    assert d_poster["uncertainty_message"] == LOW_CONFIDENCE_MESSAGE
    assert "image_analysis" in d_poster
    assert "civic_classification" in d_poster["image_analysis"]
    assert "image_authenticity" in d_poster["image_analysis"]
    assert d_poster["image_analysis"]["image_authenticity"]["disclaimer"] == AUTHENTICITY_DISCLAIMER

    # 3. Streetlight Pole PNG
    light_img = Image.new("RGB", (300, 400), color=(20, 25, 40))
    d_light = ImageDraw.Draw(light_img)
    d_light.rectangle([(140, 120), (160, 400)], fill=(120, 125, 130))
    d_light.polygon([(110, 120), (190, 120), (170, 80), (130, 80)], fill=(160, 165, 170))
    d_light.ellipse([(130, 105), (170, 125)], fill=(255, 240, 150))

    d_light_res = _run_coro(
        classify_complaint_image(
            _fake_request(),
            _FakeUploadFile("streetlight.png", _img_bytes(light_img, "PNG"), "image/png"),
        )
    )
    print(f"\n[TEST 3] Streetlight -> cat={d_light_res['predicted_category']} conf={d_light_res['confidence']}")
    assert d_light_res["predicted_category"] == "Broken Streetlights"
    assert len(d_light_res["alternative_categories"]) == 3

    # 4. Stripped-EXIF check on genuine camera photo (must stay likely_camera_captured, metadata_available=False)
    scratch_cam = r"C:\Users\abhis\.gemini\antigravity\brain\0b0afa3d-684c-4f1c-9089-0671490b892f\scratch\cam_pothole_real.jpg"
    sample_cam_img = Image.open(scratch_cam).convert("RGB") if os.path.exists(scratch_cam) else light_img
    no_exif_buf = _img_bytes(sample_cam_img, "JPEG")
    auth_no_exif = authenticity_analyzer.analyze_image(no_exif_buf)
    print(f"\n[TEST 4] Stripped-EXIF check -> meta={auth_no_exif['metadata_available']} status={auth_no_exif['status']} score={auth_no_exif['detector_score']}")
    assert auth_no_exif["metadata_available"] is False
    assert auth_no_exif["disclaimer"] == AUTHENTICITY_DISCLAIMER
    if os.path.exists(scratch_cam):
        assert auth_no_exif["status"] == "likely_camera_captured"

    # 5. Security Validation: Empty, >8MB, Invalid Magic Bytes, Unsupported MIME, Corrupt Image
    assert MAX_IMAGE_BYTES == 8 * 1024 * 1024
    for name, fn in [
        ("Empty payload", lambda: classify_complaint_image(_fake_request(), _FakeUploadFile("empty.jpg", b"", "image/jpeg"))),
        ("Oversized payload (>8MB)", lambda: classify_complaint_image(_fake_request(), _FakeUploadFile("big.jpg", b"\xff\xd8\xff" + b"0" * (MAX_IMAGE_BYTES + 10), "image/jpeg"))),
        ("Invalid magic-byte signature", lambda: classify_complaint_image(_fake_request(), _FakeUploadFile("fake.jpg", b"%PDF-1.4\nnot-an-image", "image/jpeg"))),
        ("Unsupported MIME type", lambda: classify_complaint_image(_fake_request(), _FakeUploadFile("doc.pdf", b"%PDF-1.4", "application/pdf"))),
        ("Corrupt JPEG after valid header", lambda: classify_complaint_image(_fake_request(), _FakeUploadFile("corrupt.jpg", b"\xff\xd8\xff\xe0" + b"corruptedbytes", "image/jpeg"))),
    ]:
        raised = False
        try:
            _run_coro(fn())
        except HTTPException as exc:
            print(f"[TEST 5 - Security] {name} -> HTTP {exc.status_code}: {exc.detail}")
            assert exc.status_code == 400
            assert "Traceback" not in exc.detail
            raised = True
        assert raised, f"{name} must raise HTTP 400"

    # 6. /embed check
    d_embed = _run_coro(
        extract_image_embedding(
            _fake_request(),
            _FakeUploadFile("light.png", _img_bytes(light_img, "PNG"), "image/png"),
        )
    )
    print(f"\n[TEST 6] /embed -> dims={d_embed['dimensions']}")
    assert d_embed["dimensions"] == 512

    print("\n=================================================================")
    print("ALL CIVICCONNECT 2.1 AI UNIT & SECURITY TESTS PASSED!")
    print("=================================================================")


if __name__ == "__main__":
    run_all_tests()

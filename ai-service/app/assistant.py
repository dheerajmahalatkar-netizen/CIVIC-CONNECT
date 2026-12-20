"""
CivicConnect 2.0 - NAMMA SEVA AI Intelligent Civic Assistant
Bilingual Natural Language & Context-Aware Civic Governance Engine for Shivamogga CMC, Karnataka.
"""

import re
from typing import List, Dict, Any, Optional

# Verified Shivamogga City Municipal Knowledge Base
CIVIC_KNOWLEDGE = {
    "jurisdiction": "Shivamogga City Municipal Corporation (ಮಹಾನಗರ ಪಾಲಿಕೆ ಶಿವಮೊಗ್ಗ)",
    "helplines": {
        "control_room": "08182222100",
        "emergency": "112",
        "ambulance": "108",
        "mescom_electricity": "1912",
        "water_kuwsdb": "08182222120",
        "pwd_roads": "08182222140",
        "solid_waste": "08182222160"
    },
    "departments": [
        {
            "category": "Road Damage",
            "name": "Public Works & Road Infrastructure Division (PWD)",
            "kannada": "ಲೋಕೋಪಯೋಗಿ ಮತ್ತು ರಸ್ತೆ ಮೂಲಸೌಕರ್ಯ ವಿಭಾಗ",
            "sla": "48 hours",
            "scope": "Potholes, broken asphalt, damaged curbs, sunken utility trenches."
        },
        {
            "category": "Garbage Overflow",
            "name": "Solid Waste Management & Sanitation Wing (SWM/ULB)",
            "kannada": "ಘನತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ ಮತ್ತು ನೈರ್ಮಲ್ಯ ವಿಭಾಗ",
            "sla": "24 hours",
            "scope": "Uncleared community dumpsters, litter piles, market area waste."
        },
        {
            "category": "Drainage and Sewage",
            "name": "Underground Drainage & Sewerage Board (KUWSDB)",
            "kannada": "ಒಳಚರಂಡಿ ಮತ್ತು ತ್ಯಾಜ್ಯ ನೀರು ನಿರ್ವಹಣಾ ಮಂಡಳಿ",
            "sla": "24 hours",
            "scope": "Clogged stormwater drains, sewage overflow, open manholes."
        },
        {
            "category": "Broken Streetlights",
            "name": "Public Lighting & Electrical Maintenance (MESCOM)",
            "kannada": "ಸಾರ್ವಜನಿಕ ವಿದ್ಯುತ್ ದೀಪ ಮತ್ತು ನಿರ್ವಹಣಾ ಶಾಖೆ",
            "sla": "24 hours",
            "scope": "Faulty lampposts, exposed street wiring, non-functional LEDs."
        },
        {
            "category": "Water Leakage",
            "name": "Urban Water Supply & Distribution Board (KUWSDB - Water Works)",
            "kannada": "ನಗರ ನೀರು ಸರಬರಾಜು ಮತ್ತು ವಿತರಣಾ ಮಂಡಳಿ",
            "sla": "12 hours (Emergency response)",
            "scope": "Burst potable pipelines, cracked water valves, drinking water wastage."
        },
        {
            "category": "Other / Uncertain",
            "name": "General Civic Amenities & Urban Planning Council",
            "kannada": "ಸಾಮಾನ್ಯ ನಾಗರಿಕ ಸೌಕರ್ಯ ಮತ್ತು ನಗರಾಭಿವೃದ್ಧಿ ಪ್ರಾಧಿಕಾರ",
            "sla": "72 hours",
            "scope": "Public park upkeep, municipal encroachments, stray animals, general amenities."
        }
    ]
}

def detect_language(message: str, requested_lang: str = "en") -> bool:
    """Returns True if Kannada is detected or explicitly requested."""
    if requested_lang == "kn":
        return True
    return any('\u0c80' <= char <= '\u0cff' for char in message)

def generate_chat_response(
    message: str,
    language: str = "en",
    user_context: Optional[Dict[str, Any]] = None,
    chat_history: Optional[List[Dict[str, str]]] = None
) -> Dict[str, Any]:
    """
    Intelligent bilingual conversational assistant for Shivamogga CMC.
    Maintains context, understands multi-phrased queries, and outputs functional navigation buttons.
    """
    msg_lower = message.lower().strip()
    user_name = user_context.get("name") or user_context.get("userName") or "Citizen" if user_context else "Citizen"
    is_kannada = detect_language(message, language)

    # Get recent conversation history for follow-up context
    history = chat_history or []
    last_user_msg = ""
    last_ai_msg = ""
    if len(history) >= 2:
        for item in reversed(history):
            role = item.get("role", "")
            content = item.get("content", "").lower()
            if role in ["user", "human"] and not last_user_msg:
                last_user_msg = content
            elif role in ["assistant", "bot", "ai"] and not last_ai_msg:
                last_ai_msg = content

    # 1. SPECIFIC TICKET SEARCH (e.g. CC-SHIV-2026-1001 or pure numbers)
    ticket_match = re.search(r'cc-shiv-\d{4}-\d{4}', msg_lower)
    if ticket_match:
        ticket_code = ticket_match.group(0).upper()
        if is_kannada:
            text = (
                f"ನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ **{ticket_code}** ಅನ್ನು ಸಿಸ್ಟಮ್‌ನಲ್ಲಿ ಗುರುತಿಸಲಾಗಿದೆ.\n\n"
                f"• ಸಂಬಂಧಪಟ್ಟ ಶಿವಮೊಗ್ಗ ಪಾಲಿಕೆ ಇಲಾಖೆಯ ಪರಿಶೀಲನೆ ಹಾಗೂ ಕಾಮಗಾರಿ ಪ್ರಗತಿಯನ್ನು ವೀಕ್ಷಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ.\n"
                f"• ಪಾಲಿಕೆಯ ಪ್ರಮಾಣಿತ ಪರಿಹಾರ ಕಾಲಾವಧಿ (SLA): 24 ರಿಂದ 48 ಗಂಟೆಗಳು."
            )
            btn_label = f"ದೂರು ಪರಿಶೀಲಿಸಿ ({ticket_code})"
        else:
            text = (
                f"I found reference ticket **{ticket_code}**.\n\n"
                f"• You can view real-time field inspection status, nodal officer remarks, and resolution timeline.\n"
                f"• Municipal SLA resolution window: 24 to 48 hours."
            )
            btn_label = f"TRACK {ticket_code} LIVE"

        return {
            "reply": text,
            "intent": "track_ticket",
            "ticket_reference": ticket_code,
            "navigation_link": {
                "label": btn_label,
                "url": f"/track?ref={ticket_code}",
                "action": "open_track_ticket"
            },
            "suggested_actions": ["Track Complaint", "My Complaints", "Emergency Contacts"]
        }

    # 2. CONTEXTUAL FOLLOW-UP QUESTIONS
    # Case A: "What details should I provide?" / "what is required" / "ಏನು ವಿವರ ನೀಡಬೇಕು?"
    if any(k in msg_lower for k in ["what details", "details should i provide", "what do i need", "what is required", "ಯಾವ ವಿವರ", "ಏನು ನೀಡಬೇಕು"]) or \
       (any(k in last_user_msg for k in ["report", "complain", "register", "ದೂರು", "ಗುಂಡಿ", "ಕಸ"]) and "detail" in msg_lower):
        if is_kannada:
            text = (
                "**ದೂರು ಸಲ್ಲಿಸಲು ಅಗತ್ಯವಿರುವ ವಿವರಗಳು:**\n\n"
                "1. **ಸ್ಪಷ್ಟ ಛಾಯಾಚಿತ್ರ:** ಸಮಸ್ಯೆಯ ಫೋಟೋ ತೆಗೆಯಿರಿ (ರಸ್ತೆ ಗುಂಡಿ, ಕಸ, ಬೀದಿದೀಪ, ಇತ್ಯಾದಿ).\n"
                "2. **ಸ್ಥಳ ಮತ್ತು ವಿಳಾಸ:** ನಿಮ್ಮ ರಸ್ತೆ ಅಥವಾ ಪ್ರಮುಖ ಹೆಗ್ಗುರುತು (ಜಿಪಿಎಸ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ವಾರ್ಡ್ ಗುರುತಿಸುತ್ತದೆ).\n"
                "3. **ಸಮಸ್ಯೆಯ ವಿವರ:** ಸಮಸ್ಯೆಯ ತೀವ್ರತೆ ಮತ್ತು ಎಷ್ಟು ದಿನಗಳಿಂದ ಇದೆ ಎಂಬ ಮಾಹಿತಿ.\n\n"
                "ದೂರು ದಾಖಲಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ? ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            )
            btn_label = "ದೂರು ದಾಖಲಿಸಿ"
        else:
            text = (
                "**Required Details to File a Complaint:**\n\n"
                "1. **Clear Photograph:** Take or upload a photo of the defect (our AI automatically identifies the category).\n"
                "2. **Location & Landmark:** Street name or nearby landmark (GPS will detect your exact municipal ward).\n"
                "3. **Brief Description:** Severity and how long the issue has persisted.\n\n"
                "Ready to report? Click below to begin:"
            )
            btn_label = "REPORT AN ISSUE"

        return {
            "reply": text,
            "intent": "complaint_requirements",
            "navigation_link": {
                "label": btn_label,
                "url": "/report",
                "action": "open_report"
            },
            "suggested_actions": ["Report an Issue", "How does photo upload work?", "Track Complaint"]
        }

    # Case B: "Can I upload a photo?" / "photo upload" / "ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದೇ?"
    if any(k in msg_lower for k in ["upload a photo", "upload photo", "can i take photo", "camera", "ಫೋಟೋ", "ಚಿತ್ರ"]):
        if is_kannada:
            text = (
                "**ಹೌದು, ಖಂಡಿತವಾಗಿ!**\n\n"
                "CivicConnect ನಲ್ಲಿ ನಿಮ್ಮ ಮೊಬೈಲ್ ಕ್ಯಾಮೆರಾ ಅಥವಾ ಗ್ಯಾಲರಿಯಿಂದ ನೇರವಾಗಿ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.\n"
                "ನಮ್ಮ ಅತ್ಯಾಧುನಿಕ **Zero-Shot AI (CLIP)** ತಂತ್ರಜ್ಞಾನವು ಫೋಟೋವನ್ನು ವಿಶ್ಲೇಷಿಸಿ, ರಸ್ತೆ ಗುಂಡಿ, ಕಸ, ಚರಂಡಿ, ಬೀದಿದೀಪ ಅಥವಾ ನೀರಿನ ಸೋರಿಕೆಯನ್ನು ನಿಖರವಾಗಿ ವರ್ಗೀಕರಿಸುತ್ತದೆ."
            )
            btn_label = "ದೂರು ದಾಖಲಿಸಿ & ಫೋಟೋ ಹಾಕಿ"
        else:
            text = (
                "**Yes, absolutely!**\n\n"
                "CivicConnect lets you capture or upload photos directly from your mobile camera or device.\n"
                "Our pretrained **CLIP Zero-Shot Vision Transformer** automatically recognizes the civic defect (potholes, garbage piles, broken lights, etc.) without guessing, routing it directly to the right municipal department."
            )
            btn_label = "REPORT WITH PHOTO"

        return {
            "reply": text,
            "intent": "photo_upload_guide",
            "navigation_link": {
                "label": btn_label,
                "url": "/report",
                "action": "open_report"
            },
            "suggested_actions": ["Report an Issue", "What details should I provide?", "Track Complaint"]
        }

    # 3. MY COMPLAINTS INTENT (Checked before general complaint)
    # Examples: "Show my complaints", "My complaints", "My tickets", "view my grievances"
    # Kannada: "ನನ್ನ ದೂರುಗಳು", "ನನ್ನ ಸಮಸ್ಯೆಗಳು"
    if any(k in msg_lower for k in [
        "my complaints", "show my complaints", "my tickets", "my grievances", "my issues",
        "ನನ್ನ ದೂರುಗಳು", "ನನ್ನ ದೂರು", "ನನ್ನ ಅರ್ಜಿಗಳು"
    ]):
        if is_kannada:
            text = (
                "**ನಿಮ್ಮ ದೂರುಗಳ ಇತಿಹಾಸ (My Complaints):**\n\n"
                "ನೀವು ಈವರೆಗೆ ದಾಖಲಿಸಿದ ಎಲ್ಲಾ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳು, ಅವುಗಳ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಮತ್ತು ಪರಿಹಾರದ ವಿವರಗಳನ್ನು ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ನೋಡಬಹುದು.\n\n"
                "ನಿಮ್ಮ ದೂರುಗಳನ್ನು ನೋಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            )
            btn_label = "ನನ್ನ ದೂರುಗಳು"
        else:
            text = (
                "**Your Submitted Grievances (My Complaints):**\n\n"
                "You can review all civic complaints submitted under your account, their current status, official remarks, and resolution certificates directly on your dashboard.\n\n"
                "Please click below to access your complaints:"
            )
            btn_label = "MY COMPLAINTS"

        return {
            "reply": text,
            "intent": "my_complaints",
            "navigation_link": {
                "label": btn_label,
                "url": "/dashboard",
                "action": "open_dashboard"
            },
            "suggested_actions": ["My Complaints", "Report an Issue", "Track Complaint"]
        }

    # 4. TRACK COMPLAINT INTENT (Checked before general complaint)
    # Examples: "Track my complaint", "I want to check my complaint status", "Check status", "Where is my complaint"
    # Kannada: "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ ತಿಳಿಸಿ", "ದೂರು ಪರಿಶೀಲನೆ", "ಸ್ಥಿತಿ"
    if any(k in msg_lower for k in [
        "track", "status", "check complaint", "check ticket", "where is my complaint", "check status",
        "complaint progress", "grievance status", "ಸ್ಥಿತಿ", "ಪರಿಶೀಲಿಸಿ", "ದೂರು ಸ್ಥಿತಿ", "ತಿಳಿಸಿ"
    ]):
        if is_kannada:
            text = (
                "**ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲನೆ (Track Status):**\n\n"
                "ನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ (ಉದಾ: `CC-SHIV-2026-1001`) ಬಳಸಿಕೊಂಡು ವಾರ್ಡ್ ಅಧಿಕಾರಿಗಳ ಪರಿಶೀಲನಾ ಟಿಪ್ಪಣಿಗಳು, ಕಾಮಗಾರಿ ಪ್ರಗತಿ ಮತ್ತು ಪರಿಹಾರ ಸ್ಥಿತಿಯನ್ನು ನೈಜ ಸಮಯದಲ್ಲಿ ವೀಕ್ಷಿಸಬಹುದು.\n\n"
                "ದೂರಿನ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿಯನ್ನು ತಿಳಿಯಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            )
            btn_label = "ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ"
        else:
            text = (
                "**Grievance Status Tracking:**\n\n"
                "You can monitor live field inspection notes, ward engineer progress, municipal SLA countdown, and resolution proofs using your complaint reference ID.\n\n"
                "Please click below to track your complaint:"
            )
            btn_label = "TRACK COMPLAINT"

        return {
            "reply": text,
            "intent": "track_complaint",
            "navigation_link": {
                "label": btn_label,
                "url": "/track",
                "action": "open_track"
            },
            "suggested_actions": ["Track Complaint", "My Complaints", "Report an Issue"]
        }

    # 4B. ACCOUNT LOGIN / REGISTRATION (when not asking to register a complaint)
    if any(k in msg_lower for k in ["login", "sign in", "log in", "ಲಾಗಿನ್", "ಸೈನ್ ಇನ್"]):
        if is_kannada:
            text = "ನಿಮ್ಮ ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ ಖಾತೆಗೆ ಲಾಗಿನ್ ಮಾಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            btn_label = "ಲಾಗಿನ್ ಮಾಡಿ"
        else:
            text = "To sign in to your CivicConnect account and manage your grievances, please click below:"
            btn_label = "LOGIN / SIGN IN"
        return {
            "reply": text,
            "intent": "login",
            "navigation_link": {"label": btn_label, "url": "/login", "action": "open_login"},
            "suggested_actions": ["Login", "Register", "Track Complaint"]
        }

    if msg_lower in ("register", "register account", "sign up", "create account") or any(
        k in msg_lower for k in ["create account", "sign up", "register account", "ನೋಂದಣಿ", "ಖಾತೆ ರಚಿಸಿ"]
    ):
        if is_kannada:
            text = "ಹೊಸ ನಾಗರಿಕ ಖಾತೆಯನ್ನು ರಚಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            btn_label = "ಖಾತೆ ರಚಿಸಿ"
        else:
            text = "To create a new citizen account and track your ward services, please click below:"
            btn_label = "REGISTER ACCOUNT"
        return {
            "reply": text,
            "intent": "register",
            "navigation_link": {"label": btn_label, "url": "/register", "action": "open_register"},
            "suggested_actions": ["Register", "Login", "Report an Issue"]
        }

    # 5. REPORT / COMPLAINT INTENTS
    # Examples: "I want to report a complaint", "There is a pothole near my house", "Garbage problem", "Broken streetlight"
    # Kannada: "ನನಗೆ ದೂರು ದಾಖಲಿಸಬೇಕು", "ನಮ್ಮ ರಸ್ತೆಯಲ್ಲಿ ಗುಂಡಿ ಇದೆ. ದೂರು ನೀಡುವುದು ಹೇಗೆ?", "ಕಸದ ಸಮಸ್ಯೆ"
    if any(k in msg_lower for k in [
        "report", "complain", "register", "pothole", "garbage", "drainage", "water leak", 
        "streetlight", "street light", "waste", "sewage", "road problem", "damaged road",
        "file issue", "file a complaint", "raise issue", "raise complaint",
        "ದೂರು", "ದಾಖಲಿಸು", "ಗುಂಡಿ", "ಕಸ", "ನೀರು", "ಬೀದಿದೀಪ", "ಚರಂಡಿ", "ಸಮಸ್ಯೆ", "ಸಲ್ಲಿಸು"
    ]):
        if is_kannada:
            text = (
                "ಖಂಡಿತವಾಗಿ! ನೀವು ನಿಮ್ಮ ನಾಗರಿಕ ಸಮಸ್ಯೆಯನ್ನು ನಮ್ಮ ದೂರು ನೋಂದಣಿ ವ್ಯವಸ್ಥೆಯ (CivicConnect) ಮೂಲಕ ಸುಲಭವಾಗಿ ಸಲ್ಲಿಸಬಹುದು.\n\n"
                "• ಸಮಸ್ಯೆಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ಜಿಪಿಎಸ್ ನಿಮ್ಮ ವಾರ್ಡ್ ಮತ್ತು ಕೌನ್ಸಿಲರ್ ಅನ್ನು ಪತ್ತೆ ಮಾಡುತ್ತದೆ.\n"
                "• ನಮ್ಮ ಎಐ ತಕ್ಷಣವೇ ಸಂಬಂಧಪಟ್ಟ ಇಲಾಖೆಗೆ (PWD, SWM, MESCOM, KUWSDB) ವರ್ಗಾಯಿಸುತ್ತದೆ.\n\n"
                "ಮುಂದುವರಿಯಲು ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            )
            btn_label = "ದೂರು ದಾಖಲಿಸಿ"
        else:
            text = (
                "Certainly! You can report your civic issue through our complaint reporting system.\n\n"
                "• Upload a photo of the defect, and our GPS will automatically detect your ward and councillor.\n"
                "• Our AI routes your grievance straight to the responsible municipal department (PWD, SWM, MESCOM, or KUWSDB) with SLA tracking.\n\n"
                "Please click below to continue:"
            )
            btn_label = "REPORT AN ISSUE"

        return {
            "reply": text,
            "intent": "raise_complaint",
            "navigation_link": {
                "label": btn_label,
                "url": "/report",
                "action": "open_report"
            },
            "suggested_actions": ["Report an Issue", "Track Complaint", "What details should I provide?", "Emergency Contacts"]
        }

    # 6. COUNCILLOR INFORMATION & COUNCILLOR DESK
    # Examples: "Who is my councillor?", "councillor desk", "ward representative", "councillor"
    # Kannada: "ನನ್ನ ಕೌನ್ಸಿಲರ್ ಯಾರು?", "ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್", "ವಾರ್ಡ್ ಪ್ರತಿನಿಧಿ"
    if any(k in msg_lower for k in [
        "councillor", "councilor", "ward member", "corporator", "ward representative",
        "who is my councillor", "councillor desk", "ಕೌನ್ಸಿಲರ್", "ಜನಪ್ರತಿನಿಧಿ", "ಕಾರ್ಪೊರೇಟರ್"
    ]):
        if is_kannada:
            text = (
                "**ವಾರ್ಡ್ ಕೌನ್ಸಿಲರ್ ಹಾಗೂ ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್:**\n\n"
                "ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ಪ್ರತಿ ವಾರ್ಡ್‌ಗೆ ಚುನಾಯಿತ ಕೌನ್ಸಿಲರ್‌ಗಳು ಇರುತ್ತಾರೆ (ಉದಾ: ವಾರ್ಡ್ 12 ಕ್ಕೆ ಶ್ರೀ ಹೆಚ್. ಸಿ. ಯೋಗೇಶ್). "
                "ನೀವು ದೂರು ದಾಖಲಿಸಿದಾಗ, ನಿಮ್ಮ ಪ್ರದೇಶದ ಕೌನ್ಸಿಲರ್‌ಗೆ ತಕ್ಷಣವೇ ಎಸ್ಸೆಮ್ಮೆಸ್ ಮತ್ತು ಇಮೇಲ್ ಅಧಿಸೂಚನೆ ರವಾನೆಯಾಗುತ್ತದೆ.\n\n"
                "ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್ ವೀಕ್ಷಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            )
            btn_label = "ಕೌನ್ಸಿಲರ್ ಡೆಸ್ಕ್"
        else:
            text = (
                "**Ward Councillor & Councillor Desk:**\n\n"
                "Shivamogga CMC has designated elected councillors for every ward (e.g. Sri H. C. Yogesh for Ward 12). "
                "Whenever a complaint is lodged in their jurisdiction, councillors receive real-time notifications to review and assign department work orders.\n\n"
                "To visit the Councillor Desk, click below:"
            )
            btn_label = "COUNCILLOR DESK"

        return {
            "reply": text,
            "intent": "councillor_info",
            "navigation_link": {
                "label": btn_label,
                "url": "/councillor",
                "action": "open_councillor_desk"
            },
            "suggested_actions": ["Councillor Desk", "Report an Issue", "Emergency Contacts"]
        }

    # 7. EMERGENCY CONTACTS INTENT
    # Examples: "How do I contact emergency services?", "Emergency contacts", "Helpline numbers", "Police", "Ambulance"
    # Kannada: "ತುರ್ತು ಸಹಾಯವಾಣಿಗಳು", "ಸಹಾಯವಾಣಿ ಸಂಖ್ಯೆಗಳು"
    if any(k in msg_lower for k in [
        "emergency", "helpline", "phone number", "contact", "call", "police", "ambulance", "control room", "fire",
        "112", "108", "ತುರ್ತು", "ಸಹಾಯವಾಣಿ", "ದೂರವಾಣಿ", "ಸಂಪರ್ಕ"
    ]):
        if is_kannada:
            text = (
                "**ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ ಹಾಗೂ ಕರ್ನಾಟಕ ತುರ್ತು ಸೇವೆಗಳ ಅಧಿಕೃತ ಸಹಾಯವಾಣಿಗಳು:**\n\n"
                "• **ರಾಷ್ಟ್ರೀಯ ತುರ್ತು ಸಹಾಯವಾಣಿ (ಪೊಲೀಸ್ / ಅಗ್ನಿಶಾಮಕ):** 112\n"
                "• **ಆರೋಗ್ಯ ಮತ್ತು ಆಂಬುಲೆನ್ಸ್ ಸೇವೆ:** 108\n"
                "• **ಶಿವಮೊಗ್ಗ ಪಾಲಿಕೆ ನಿಯಂತ್ರಣ ಕೊಠಡಿ (24x7):** 08182 - 222100\n"
                "• **ಮೆಸ್ಕಾಂ ವಿದ್ಯುತ್ ತುರ್ತು ದೂರು:** 1912\n"
                "• **ಕುಡಿಯುವ ನೀರಿನ ಸರಬರಾಜು (KUWSDB):** 08182 - 222120"
            )
        else:
            text = (
                "**Verified Shivamogga & Karnataka Emergency Helplines:**\n\n"
                "• **All-India Emergency Response (Police, Fire, Disaster):** 112\n"
                "• **Ambulance & Healthcare:** 108\n"
                "• **Shivamogga CMC 24/7 Control Room:** 08182 - 222100\n"
                "• **MESCOM Electricity Emergency Helpline:** 1912\n"
                "• **KUWSDB Water Supply Works:** 08182 - 222120"
            )

        return {
            "reply": text,
            "intent": "emergency_contacts",
            "emergency_contacts": [
                {"name": "Emergency Response (Police / Fire)", "number": "112", "desc": "24x7 All-India Emergency"},
                {"name": "Ambulance & Medical Emergency", "number": "108", "desc": "Health Emergency Services"},
                {"name": "Shivamogga CMC Control Room", "number": "08182222100", "desc": "24x7 Municipal Civic Desk"},
                {"name": "MESCOM Electricity Helpline", "number": "1912", "desc": "Power Failure & Streetlights"}
            ],
            "navigation_link": {
                "label": "Call Control Room (08182-222100)",
                "url": "tel:08182222100",
                "action": "click_to_call"
            },
            "suggested_actions": ["Call 112", "Report an Issue", "Track Complaint"]
        }

    # 8. HOW CIVICCONNECT WORKS INTENT
    # Examples: "How does CivicConnect work?", "What is CivicConnect?", "Explain CivicConnect"
    # Kannada: "CivicConnect ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ?", "CivicConnect ಎಂದರೇನು?"
    if any(k in msg_lower for k in [
        "how does civicconnect work", "what is civicconnect", "about civicconnect", "how it works", "explain",
        "ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ", "ಏನಿದು civicconnect", "ವಿವರಣೆ"
    ]):
        if is_kannada:
            text = (
                "**CivicConnect ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ?**\n\n"
                "CivicConnect ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ಸ್ಮಾರ್ಟ್ ಎಐ ಆಧಾರಿತ ಸಾರ್ವಜನಿಕ ಕುಂದುಕೊರತೆ ನಿರ್ವಹಣಾ ವೇದಿಕೆಯಾಗಿದೆ:\n\n"
                "1. **ಫೋಟೋ ಮತ್ತು ಜಿಪಿಎಸ್:** ನಾಗರಿಕರು ಸಮಸ್ಯೆಯ ಫೋಟೋ ತೆಗೆಯುತ್ತಾರೆ. ಜಿಪಿಎಸ್ ಸ್ಥಳದಿಂದ ವಾರ್ಡ್ ಮತ್ತು ಕೌನ್ಸಿಲರ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಗುರುತಿಸಲ್ಪಡುತ್ತದೆ.\n"
                "2. **CLIP Zero-Shot AI:** ಪೂರ್ವ-ತರಬೇತಿ ಪಡೆದ ಎಐ ಇಮೇಜ್ ಮಾಡೆಲ್ ಸಮಸ್ಯೆಯನ್ನು ರಸ್ತೆ, ಕಸ, ಬೀದಿದೀಪ, ಅಥವಾ ನೀರಿನ ಸೋರಿಕೆಯೆಂದು ನಿಖರವಾಗಿ ವರ್ಗೀಕರಿಸುತ್ತದೆ.\n"
                "3. **ನಕಲು ಪತ್ತೆ (Duplicate Detection):** 200 ಮೀಟರ್ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಈಗಾಗಲೇ ಅದೇ ಸಮಸ್ಯೆ ದಾಖಲಾಗಿದ್ದರೆ, ನಾಗರಿಕರು ಅದನ್ನು ನೇರವಾಗಿ ಬೆಂಬಲಿಸಬಹುದು.\n"
                "4. **ಇಲಾಖೆ ಕಾರ್ಯ ಹಂಚಿಕೆ:** ಸಂಬಂಧಪಟ್ಟ ಪಾಲಿಕಾ ಇಲಾಖೆಗೆ (PWD, SWM, MESCOM, KUWSDB) ನಿಯೋಜನೆಗೊಂಡು ಕಾಲಮಿತಿಯೊಳಗೆ (SLA) ಪರಿಹಾರ ಸಿಗುತ್ತದೆ."
            )
            btn_label = "ದೂರು ದಾಖಲಿಸಿ"
        else:
            text = (
                "**How CivicConnect Works:**\n\n"
                "CivicConnect is Shivamogga CMC's intelligent, AI-powered public grievance management portal:\n\n"
                "1. **Geotagged Photo Upload:** Citizens upload a photo of the civic defect. The GPS engine auto-identifies the exact municipal ward and representative.\n"
                "2. **CLIP Zero-Shot AI:** Our computer vision model classifies the issue (pothole, garbage, streetlight, water leak) without manual guessing.\n"
                "3. **Multi-Signal Duplicate Detection:** Nearby reports within 200m are clustered to prevent duplication, allowing citizens to endorse existing issues.\n"
                "4. **Department Routing & SLA Tracking:** Work orders are automatically routed to municipal departments (PWD, SWM, MESCOM, KUWSDB) with real-time status updates."
            )
            btn_label = "REPORT AN ISSUE"

        return {
            "reply": text,
            "intent": "how_it_works",
            "navigation_link": {
                "label": btn_label,
                "url": "/report",
                "action": "open_report"
            },
            "suggested_actions": ["Report an Issue", "Track Complaint", "Who is my councillor?"]
        }

    # 9. LOGIN / REGISTRATION INTENTS
    if any(k in msg_lower for k in ["login", "sign in", "log in", "ಲಾಗಿನ್", "ಸೈನ್ ಇನ್"]):
        if is_kannada:
            text = "ನಿಮ್ಮ ಸಿವಿಕ್‌ಕನೆಕ್ಟ್ ಖಾತೆಗೆ ಲಾಗಿನ್ ಮಾಡಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            btn_label = "ಲಾಗಿನ್ ಮಾಡಿ"
        else:
            text = "To sign in to your CivicConnect account and manage your grievances, please click below:"
            btn_label = "LOGIN / SIGN IN"
        return {
            "reply": text,
            "intent": "login",
            "navigation_link": {"label": btn_label, "url": "/login", "action": "open_login"},
            "suggested_actions": ["Login", "Register", "Track Complaint"]
        }

    if any(k in msg_lower for k in ["register", "create account", "sign up", "ನೋಂದಣಿ", "ಖಾತೆ ರಚಿಸಿ"]):
        if is_kannada:
            text = "ಹೊಸ ನಾಗರಿಕ ಖಾತೆಯನ್ನು ರಚಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ:"
            btn_label = "ಖಾತೆ ರಚಿಸಿ"
        else:
            text = "To create a new citizen account and track your ward services, please click below:"
            btn_label = "REGISTER ACCOUNT"
        return {
            "reply": text,
            "intent": "register",
            "navigation_link": {"label": btn_label, "url": "/register", "action": "open_register"},
            "suggested_actions": ["Register", "Login", "Report an Issue"]
        }

    # 10. GREETINGS
    if any(g in msg_lower for g in ["hi", "hello", "namaskara", "namaste", "good morning", "good evening", "hey", "ಹಲೋ", "ನಮಸ್ಕಾರ"]):
        if is_kannada:
            text = (
                f"ನಮಸ್ಕಾರ {user_name}! ನಾನು **ನಮ್ಮ ಸೇವಾ AI** (NAMMA SEVA AI) – ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ನಿಮ್ಮ ಬುದ್ಧಿವಂತ ನಾಗರಿಕ ಸಹಾಯಕ.\n\n"
                f"ನಾನು ನಿಮಗೆ ಈ ಕೆಳಗಿನ ಸೇವೆಗಳಲ್ಲಿ ನೆರವಾಗಬಲ್ಲೆ:\n"
                f"• ರಸ್ತೆ ಗುಂಡಿ, ಕಸ, ಬೀದಿದೀಪ ಅಥವಾ ನೀರಿನ ಸೋರಿಕೆಯ ದೂರು ದಾಖಲಿಸುವುದು.\n"
                f"• ನಿಮ್ಮ ದೂರಿನ ನೈಜ-ಸಮಯದ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸುವುದು (Track Complaint).\n"
                f"• ನಿಮ್ಮ ವಾರ್ಡ್ ಕೌನ್ಸಿಲರ್ ಮತ್ತು ಪಾಲಿಕಾ ಇಲಾಖೆಗಳನ್ನು ತಿಳಿಯುವುದು.\n"
                f"• ತುರ್ತು ಸಹಾಯವಾಣಿ ಸಂಖ್ಯೆಗಳನ್ನು ಪಡೆಯುವುದು.\n\n"
                f"ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?"
            )
        else:
            text = (
                f"Namaskara, {user_name}! I am **NAMMA SEVA AI** – Your Intelligent Civic Assistant for Shivamogga City Municipal Corporation.\n\n"
                f"I can assist you with:\n"
                f"• **Filing Civic Grievances:** Potholes, garbage accumulation, streetlights, drainage.\n"
                f"• **Tracking Status:** Real-time updates with complaint reference IDs.\n"
                f"• **Ward Representative Info:** Councillor Desk and assigned municipal departments.\n"
                f"• **Emergency Services:** 24/7 municipal and government helplines.\n\n"
                f"How may I assist you today?"
            )
        return {
            "reply": text,
            "intent": "greeting",
            "suggested_actions": ["Report an Issue", "Track Complaint", "Emergency Contacts", "My Complaints", "How does CivicConnect work?"]
        }

    # 11. UNRELATED QUESTIONS (Polite boundary setting)
    # Check if query is completely outside civic, government, infrastructure, or municipal domain
    unrelated_keywords = [
        "cricket", "movie", "film", "actor", "weather forecast", "recipe", "song",
        "bitcoin", "stock market", "capital of", "who won", "football", "joke", "comedy"
    ]
    if any(u in msg_lower for u in unrelated_keywords):
        if is_kannada:
            text = (
                "ನಾನು ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆಯ ನಾಗರಿಕ ಮತ್ತು ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳ ಸಹಾಯಕ (NAMMA SEVA AI). "
                "ನನ್ನ ಜ್ಞಾನವು ರಸ್ತೆಗಳು, ಕಸ ನಿರ್ವಹಣೆ, ನೀರು ಸರಬರಾಜು, ಬೀದಿದೀಪಗಳು ಮತ್ತು ಪಾಲಿಕಾ ಸೌಲಭ್ಯಗಳಿಗೆ ಸೀಮಿತವಾಗಿದೆ.\n\n"
                "ನಿಮ್ಮ ಬಡಾವಣೆಯ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳ ಕುರಿತು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?"
            )
        else:
            text = (
                "I am **NAMMA SEVA AI**, specialized specifically in Shivamogga City Municipal Corporation civic services, public grievance reporting, and local municipal infrastructure.\n\n"
                "While I cannot assist with topics outside city administration, I would be happy to help you report a neighborhood defect, track an existing grievance, or find municipal helplines. How can I assist you with Shivamogga services?"
            )
        return {
            "reply": text,
            "intent": "out_of_scope",
            "suggested_actions": ["Report an Issue", "Track Complaint", "Emergency Contacts", "How does CivicConnect work?"]
        }

    # 12. DEFAULT HELPFUL FALLBACK
    if is_kannada:
        text = (
            f"ಧನ್ಯವಾದಗಳು. ಶಿವಮೊಗ್ಗ ನಗರದಲ್ಲಿ ನೀವು ಯಾವುದೇ ರಸ್ತೆ ಗುಂಡಿ, ಕಸದ ರಾಶಿ, ಒಡೆದ ಒಳಚರಂಡಿ, ಬೀದಿದೀಪ ಅಥವಾ ನೀರಿನ ಪೈಪ್ ಸೋರಿಕೆ ಸಮಸ್ಯೆಯನ್ನು ಗಮನಿಸಿದರೆ, "
            f"ದಯವಿಟ್ಟು **'ದೂರು ದಾಖಲಿಸಿ'** ಪುಟಕ್ಕೆ ಭೇಟಿ ನೀಡಿ.\n\n"
            f"ನಮ್ಮ AI ತಂತ್ರಜ್ಞಾನವು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಸರಿಯಾದ ಪಾಲಿಕಾ ಇಲಾಖೆಯನ್ನು ಗುರುತಿಸಿ ಅಧಿಕಾರಿಗಳಿಗೆ ರವಾನಿಸುತ್ತದೆ. ನೀವು ಯಾವುದೇ ದೂರು ಸಂಖ್ಯೆಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಬಯಸಿದರೆ, ಕೆಳಗಿನ ಬಟನ್ ಕ್ಲಿಕ್ ಮಾಡಿ."
        )
        btn_label = "ದೂರು ದಾಖಲಿಸಿ"
    else:
        text = (
            f"Thank you for contacting Namma Seva AI. In Shivamogga city, you can report potholes, garbage overflow, broken streetlights, or drainage issues directly through CivicConnect.\n\n"
            f"Our AI vision engine geotags your location, identifies your municipal ward councillor, and routes the complaint to the nodal municipal department.\n\n"
            f"Click below to report an issue or track an existing complaint:"
        )
        btn_label = "REPORT AN ISSUE"

    return {
        "reply": text,
        "intent": "general_guidance",
        "navigation_link": {
            "label": btn_label,
            "url": "/report",
            "action": "open_report"
        },
        "suggested_actions": ["Report an Issue", "Track Complaint", "Emergency Contacts", "My Complaints", "How does CivicConnect work?"]
    }

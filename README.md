# CivicConnect
### AI-Powered Public Grievance and Civic Issue Management System
**Target Jurisdiction:** Shivamogga City Municipal Corporation, Karnataka, India  
**College Capstone / Community Project:** 100-Mark Standard

---

## ⚡ 1-Click Cloud Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fdheerajmahalatkar-netizen%2FCIVIC-CONNECT&env=VITE_SUPABASE_URL,VITE_SUPABASE_ANON_KEY,VITE_AI_API_URL&envDescription=Optional%20Supabase%20credentials%20and%20deployed%20AI%20Microservice%20URL)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/dheerajmahalatkar-netizen/CIVIC-CONNECT)

- **Vercel (Frontend + `/api/chat` & `/api/send-push`):** Uses root [`vercel.json`](vercel.json). The **NAMMA SEVA AI** chatbot works out-of-the-box via `/api/chat` even without a separate Python server.
- **Render (Python CLIP ViT-B/32 Vision Microservice):** Uses [`render.yaml`](render.yaml) + [`ai-service/Dockerfile`](ai-service/Dockerfile). Once deployed, copy the Render service URL into Vercel's `VITE_AI_API_URL` environment variable for live image classification.

---

## 🏛️ 1. Project Overview

**CivicConnect** is a modern, responsive, full-stack digital governance platform engineered to empower citizens of Shivamogga to report, track, and resolve local civic infrastructure grievances. 

Equipped with an authentic **Computer Vision AI Classification Engine**, CivicConnect automatically evaluates uploaded grievance photographs to predict issue categories, reducing municipal intake time and eliminating manual triage bottlenecks.

### Supported Civic Categories:
1. **Road Damage** (Potholes, broken asphalt, sunken trenches)
2. **Garbage Overflow** (Uncleared community dumpsters, litter accumulation)
3. **Drainage and Sewage** (Blocked stormwater drains, sewage overflow)
4. **Broken Streetlights** (Faulty lampposts, exposed wiring, dark corridors)
5. **Water Leakage** (Burst municipal distribution pipelines, potable water wastage)
6. **Other / Uncertain** (Unrelated photos, posters, indoor scenes, or low-confidence captures)

---

## 🌟 2. Implemented Core Modules

### 🔐 Module 1: Authentication & Role-Based Access Control (RBAC)
- **Citizen Registration & Login:** Email/password authentication, persistent profile records, ward selection.
- **Strict Citizen Data Isolation:** Complete isolation between citizen accounts (e.g., Ramesh Gowda sees only his 4 complaints; newly registered citizens like Abhishek Patil see only their own submissions).
- **Admin Authentication:** Authorized municipal officer portal with secure admin privileges.
- **1-Click Evaluation Access:** Fast-demo switches for testing both Citizen (`Ramesh Gowda`) and Municipal Admin (`Shivamogga City Admin`) roles instantly.
- **Supabase Auth Integration:** Works seamlessly with real Supabase Auth or offline-resilient local storage.

### 📝 Module 2: Citizen Complaint Reporting
- **Smart Form Interface:** Title, category, rich description, and municipal ward selection (12 major Shivamogga wards).
- **Photo Upload & Instant Preview:** Drag-and-drop or file selector for JPEG, PNG, and WebP (up to 8MB).
- **AI-Assisted Categorization:** Automatically triggers vision analysis on upload, displaying the predicted category and confidence score. The citizen can accept or manually override the suggestion.
- **GPS Satellite Geotagging:** HTML5 Geolocation API integration with permission prompt; attaches exact latitude and longitude with direct Google Maps preview.
- **Unique Ticket Generation:** Automatically formats tickets as `CC-SHIV-2026-XXXX`.

### 📊 Module 3: CDO (Concerned Department Officer) Console & Councillor Governance
- **Executive Governance KPI Cards:** Real-time city-wide counters for Total Complaints, Pending Action, In Progress, and Resolved.
- **CDO Department Assignment:** Municipal complaints are routed directly to Concerned Department Officers (PWD, SWM, MESCOM, KUWSDB).
- **Ward Councillor Desk:** Ward Councillors review, verify, and forward local grievances to the designated CDO.
- **Review Drawer / Modal:** High-resolution image inspection, GPS coordinates map link, citizen profile details.
- **Status Dispatch & Remarks:** Update complaint lifecycle (`Pending` → `In Progress` → `Resolved`) and attach official municipal orders (e.g., *"Dispatched PWD Ward 12 road repair crew"*).

### 🔔 Module 4: Real-Time Mobile & Web Push Notifications (FCM)
- **Citizen → Councillor Push:** Instant FCM push notification dispatched to the ward councillor's Android and Web devices upon issue submission.
- **Councillor → CDO Escalation:** Priority push notification dispatched to the Concerned Department Officer upon complaint forwarding.
- **Native Android Studio App:** Kotlin Android app in `android/` with Android 13+ runtime permissions, background/heads-up notification channels, and complaint deep linking.
- **Web Push Service Worker:** Background push notifications powered by Firebase Messaging Service Worker (`firebase-messaging-sw.js`).
- **PostgreSQL Token Management:** Device tokens and delivery audit logs securely tracked in Supabase with Row Level Security.

### 🔍 Module 4: Complaint Tracking & Transparency
- **Universal Reference Tracker:** Public or authenticated search using ticket numbers (`CC-SHIV-2026-1001`).
- **Interactive Lifecycle Bar:** 3-stage visual progress tracker (Submitted &rarr; Under Review &rarr; Resolved).
- **Auditable History Log:** Timestamps and official remarks recorded for every status change.
- **Citizen "My Complaints" Workspace:** Personalized dashboard strictly showing only issues submitted by the logged-in citizen.

### 🧠 Module 5: AI Image Classification Microservice
- **FastAPI Microservice:** Python service in `ai-service/` exposing `/classify` and `/health` endpoints.
- **Pretrained Vision Model:** OpenAI CLIP ViT-B/32 Zero-Shot Vision Transformer with multimodal embedding comparison.
- **Out-of-Domain & Uncertainty Rejection:** Automatically detects non-civic photos (e.g. event flyers, indoor posters, selfies) and flags them as **Other / Uncertain** with an uncertainty alert, preventing false civic classifications.
- **Graceful Fallback:** If the Python microservice is offline, the React client cleanly displays a notice and lets citizens select the category manually without crashing.

---

## 🏗️ 3. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 6, Tailwind CSS v3, React Router v6, Lucide React |
| **Backend & Database** | Supabase PostgreSQL, Supabase Auth, Supabase Storage |
| **AI Classification** | Python 3.11, OpenAI CLIP ViT-B/32, PyTorch 2.15 (CPU), Transformers 5.24, FastAPI, Uvicorn |
| **Design Language** | Deep Navy (`#142B4A`), Vibrant Teal (`#0D9488`), Crisp Cards & Shadows |

---

## 📁 4. Project Directory Structure

```
civicconnect/
├── client/                      # React + Vite Frontend
│   ├── public/
│   │   └── logo.svg             # CivicConnect emblem
│   ├── src/
│   │   ├── components/          # Navbar, Footer, ProtectedRoute
│   │   ├── context/             # AuthContext, ToastContext
│   │   ├── pages/               # LandingPage, ReportIssuePage, TrackComplaintPage,
│   │   │                        # CitizenDashboardPage, AdminDashboardPage, LoginPage, RegisterPage
│   │   ├── services/            # supabase.js, aiService.js
│   │   ├── App.jsx              # Application router
│   │   ├── main.jsx             # React entry point
│   │   └── index.css            # Tailwind directives & styles
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── package.json
│   └── .env.example
│
├── ai-service/                  # Python FastAPI Vision Microservice
│   ├── app/
│   │   ├── main.py              # FastAPI endpoints (/classify, /health)
│   │   └── classifier.py        # Vision classification engine
│   └── requirements.txt         # Dependencies
│
├── database/
│   └── schema.sql               # PostgreSQL schema, RLS, triggers & indexes
│
├── docs/
│   └── SETUP_GUIDE.md           # Step-by-step setup and Supabase guide
│
└── README.md
```

---

## 🚀 5. How to Run Locally

### Prerequisites:
- **Node.js:** v18+ (Tested with v24.15)
- **Python / uv:** v3.10+ (Installed via `uv`)

### Quick 1-Command Windows Launch
Double-click `start-civicconnect.bat` (or run it from the repository root) to launch both the AI Microservice (port `8000`) and the React + Vite frontend (port `5173`).

### Step 1: Start the Frontend Application
```powershell
cd client
npm install
npm run dev
```
Open your browser to `http://localhost:5173`.

### Step 2: Start the AI Classification Microservice
```powershell
cd ai-service
start-ai.bat
```
The AI service will be live at `http://localhost:8000` (`/health`, `/classify`, `/predict`, `/chat`).

---

## 🗄️ 6. Connecting to Supabase Cloud

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor** &rarr; Paste and run the contents of [`database/schema.sql`](file:///c:/Users/abhis/civicconnect/database/schema.sql).
3. Create a public Storage bucket named `complaint-images`.
4. Copy your **Project URL** and **Anon Public Key** from *Project Settings &rarr; API*.
5. In `client/`, copy `.env.example` to `.env` and paste your keys:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-actual-anon-key
   VITE_AI_SERVICE_URL=http://localhost:8000
   ```
6. Rebuild or restart `npm run dev`.

---

## 🎯 7. College Evaluation Demo Flow

1. **Visit Landing Page (`/`):** Explore Shivamogga metrics, "How it Works", and the Quick Ticket Tracker.
2. **Submit a Complaint (`/report`):**
   - Click "Report an Issue".
   - Upload any photo of a road, garbage pile, or streetlight.
   - Watch the **AI Classification Badge** automatically predict the category with confidence metrics.
   - Click "Detect GPS" to attach real satellite coordinates.
   - Submit and receive your unique reference ticket (e.g., `CC-SHIV-2026-XXXX`).
3. **Track Complaint Live (`/track`):**
   - Enter your reference ticket.
   - View the 3-stage lifecycle bar and inspection history.
4. **Switch to Admin Console (`/admin`):**
   - Click the top bar **"Switch: Admin"** button or log in as Admin.
   - View city-wide statistics.
   - Open the complaint, update status to `In Progress` or `Resolved`, and type municipal remarks.
5. **Verify Citizen Dashboard (`/dashboard`):**
   - Switch back to Citizen.
   - See the updated status and official remarks reflected in real time!

---

## 🏆 Academic Compliance
Designed and developed for the Shivamogga civic governance capstone presentation. All five core modules, database triggers, RLS security policies, and authentic AI classification algorithms are fully operational.

# CivicConnect - Setup and Configuration Guide

This guide walks you through setting up, running, and configuring CivicConnect for development, evaluation, and production deployment.

---

## 1. Local Environment Setup

### 1.1 Client Setup
```powershell
# Navigate to client directory
cd c:\Users\abhis\civicconnect\client

# Install dependencies (already completed)
npm install

# Build verification
npm run build

# Start development server
npm run dev
```
The React frontend starts at: `http://localhost:5173`

### 1.2 AI Classification Microservice Setup
```powershell
# Navigate to AI service directory
cd c:\Users\abhis\civicconnect\ai-service

# Activate and start server with the zero-shot CLIP transformer environment
.\.venv311\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
The FastAPI AI service starts at: `http://localhost:8000`  
Interactive Swagger API docs available at: `http://localhost:8000/docs`

---

## 2. Supabase Cloud Configuration

CivicConnect includes an offline-resilient local store that runs out of the box. To connect it to your live Supabase cloud instance:

### Step 1: Create Supabase Project
1. Log in to [Supabase](https://supabase.com).
2. Click **New Project** and name it `civicconnect-shivamogga`.
3. Choose South Asia (Mumbai) region for lowest latency to Karnataka.

### Step 2: Apply Database Schema
1. Open the **SQL Editor** in the left sidebar of the Supabase dashboard.
2. Click **New Query**.
3. Open `database/schema.sql` from this repository, copy all contents, and click **Run**.
4. This creates:
   - `public.profiles`
   - `public.complaints`
   - `public.complaint_status_history`
   - Automated reference number generator (`CC-SHIV-YYYY-XXXX`)
   - Auth signup trigger (`on_auth_user_created`)
   - Audit trail trigger (`on_complaint_status_change`)
   - Row Level Security (RLS) policies

### Step 3: Configure Storage
1. In the Supabase dashboard, click **Storage**.
2. Click **New Bucket** &rarr; Name it `complaint-images`.
3. Toggle **Public Bucket** to ON so citizens can view uploaded photos.
4. Save.

### Step 4: Configure Environment Variables
1. Go to **Project Settings** &rarr; **API**.
2. Copy:
   - **Project URL**
   - **anon / public key**
3. Create a `.env` file in `client/`:
```env
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJh......
VITE_AI_API_URL=http://127.0.0.1:8000
```
4. Restart your Vite dev server:
```powershell
npm run dev
```

### Step 5: Safe Admin Account Creation
To designate an administrator safely:
1. Register normally through the CivicConnect UI or Supabase Auth dashboard with your admin email (e.g. `admin@civicconnect.in`).
2. Run this single query in the Supabase SQL Editor:
```sql
UPDATE public.profiles 
SET role = 'admin' 
WHERE email = 'admin@civicconnect.in';
```
This avoids hardcoding or exposing service-role keys in client applications.

---

## 3. Production Deployment

### 3.1 Frontend (Vercel)
1. Push repository to GitHub.
2. Import project into [Vercel](https://vercel.com).
3. Set **Root Directory** to `client`.
4. Add environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_AI_API_URL` (Set to your publicly deployed FastAPI URL, e.g. `https://civicconnect-ai.onrender.com` — **never** `localhost:8000`)
5. Deploy.

### 3.2 AI Service Deployment (Hugging Face Spaces / Render / Railway)

> [!IMPORTANT]
> CLIP ViT-B/32 + PyTorch CPU requires **at least 1.5–2 GB RAM** (`~560 MB` active working set, `~1.36 GB` committed memory). **Do not use a 512 MB tier** (such as Render Free), as PyTorch model loading will OOM. Use **Hugging Face Spaces (Docker, 16 GB RAM Free)**, **Render Standard (2 GB+)**, or **Railway (2 GB+)**.

#### Option A: Hugging Face Spaces (Free, 16 GB RAM, Docker)
1. Create a new **Space** on [Hugging Face Spaces](https://huggingface.co/spaces) &rarr; Select **Docker** SDK (`Blank`).
2. Upload/sync the contents of `ai-service/` (including `Dockerfile`, `requirements.txt`, and `app/`) to the Space repository.
3. In Space **Settings &rarr; Variables and secrets**:
   - Set `PORT=7860` (Hugging Face Docker default port)
   - Set `ALLOWED_ORIGINS=https://<your-vercel-domain>.vercel.app` *(optional; defaults to allowing `*.vercel.app`)*
4. Wait for the Docker build (pre-installs CPU-only PyTorch and caches `openai/clip-vit-base-patch32` weights).
5. Verify `https://<your-hf-space>.hf.space/health` returns `"status": "healthy"` and `"model_loaded": true`.

#### Option B: Render / Railway (Docker via `render.yaml` / `ai-service/Dockerfile`)
1. Connect your GitHub repository to Render or Railway and point Root Directory to `ai-service` (or deploy with `render.yaml`).
2. Select **Docker** runtime (uses `ai-service/Dockerfile` with Python 3.11 + CPU-only PyTorch + cached CLIP weights) and an instance with **>= 2 GB RAM**.
3. Verify `https://<your-ai-url>/health` returns HTTP 200 with `"model_loaded": true`.

### 3.3 Connect Vercel Frontend to Production AI Service
1. Open your **Vercel Project &rarr; Settings &rarr; Environment Variables**.
2. Add or update:
   - `VITE_AI_API_URL=https://<your-public-ai-service-url>` *(e.g. `https://abhipatil-civicconnect-ai.hf.space` — must be HTTPS and **never** `localhost:8000`)*
3. Trigger a **Redeploy** in Vercel (Vite embeds `VITE_*` environment variables at build time).

---

## 4. Real-Time Push Notifications Setup (Firebase + FCM + Android Studio)

CivicConnect includes an enterprise-grade push notification subsystem connecting Citizens, Ward Councillors, and CDO (Concerned Department Officers) using Firebase Cloud Messaging (FCM) and Supabase PostgreSQL.

### 4.1 Firebase Project Configuration
1. Open the [Firebase Console](https://console.firebase.google.com/) and create a new project (e.g. `civicconnect-karnataka`).
2. **Web App Configuration (Browser Push)**:
   - Click the Web icon (`</>`) to add a Web App.
   - Go to **Project Settings** &rarr; **Cloud Messaging** &rarr; **Web configuration**.
   - Under **Web Push certificates**, click **Generate key pair**. Copy your **VAPID key**.
   - Under **General** &rarr; **Your apps**, copy the Firebase SDK config (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
3. **Server-Side Service Account (Firebase Admin SDK)**:
   - Go to **Project Settings** &rarr; **Service accounts**.
   - Click **Generate new private key** and download the JSON file.
   - For Vercel or local serverless dispatch, set:
     - `FIREBASE_SERVICE_ACCOUNT_KEY`: stringified JSON content of the service account key.
     *(Or set individual vars: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`)*.

### 4.2 Web Client Environment Variables
In `client/.env` and in your Vercel Project Settings:
```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=civicconnect-xxxx.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=civicconnect-xxxx
VITE_FIREBASE_STORAGE_BUCKET=civicconnect-xxxx.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:xxxxxx
VITE_FIREBASE_VAPID_KEY=BNxxxxxx...
```

### 4.3 Native Android Studio Project Setup
The native Android project is located at `c:\Users\abhis\civicconnect\android`.
1. In the Firebase Console, click **Add App** &rarr; **Android**.
   - Android package name: `in.civicconnect.app`
   - App nickname: `CivicConnect`
2. Download `google-services.json` and place it in `android/app/google-services.json`.
3. Open **Android Studio** &rarr; **Open** &rarr; Select `c:\Users\abhis\civicconnect\android`.
4. Allow Gradle to sync.
5. Build and run on an Android 13+ Emulator or physical device (`Run 'app'`).
6. Upon first launch, the app prompts for the Android 13 `POST_NOTIFICATIONS` runtime permission and automatically syncs the device FCM token to Supabase `public.device_tokens`.

### 4.4 End-to-End Notification Verification (7 Test Scenarios)

| # | Test Scenario | Steps | Expected Outcome |
|---|---|---|---|
| 1 | **Citizen &rarr; Councillor Delivery** | Citizen reports an issue in Ward 12 via `/report` | Ward 12 Councillor receives FCM push notification with title "🏛️ New Citizen Complaint — Ward 12" and sound/vibration alert. |
| 2 | **Deep Linking** | Tap the notification in the Android system tray or Web notification banner | App directly opens `/councillor` and highlights the specific complaint record. |
| 3 | **Background & Screen Locked** | Send complaint when Councillor device is locked or app is in background | Android high-priority channel triggers heads-up alert with preview text and timestamp. |
| 4 | **Targeted Ward Delivery** | Submit complaint in Ward 12 | Only Ward 12 Councillor devices receive the alert; Ward 7 Councillor receives 0 alerts. |
| 5 | **Councillor &rarr; CDO Escalation** | Councillor reviews complaint and clicks "Forward to CDO & Send FCM Push" | CDO (Concerned Department Officer) for that category (e.g., PWD / KUWSDB) receives priority push notification. |
| 6 | **Token Rotation & Logout** | User clicks "Sign Out" | Current device token status is updated to `revoked` in `public.device_tokens`. No further push alerts are delivered to that device until re-authenticated. |
| 7 | **Audit History & Offline Resilience** | Dispatch push when recipient is offline or dispatch fails | Entry is saved in `public.notification_history` with error status or message ID for full auditability. |

# CivicConnect Android Studio Push Notification Integration

This directory contains the production-ready Android Studio project for CivicConnect 2.0 with native Firebase Cloud Messaging (FCM) integration.

---

## 1. Project Overview
- **Package Name:** `in.civicconnect.app`
- **Minimum SDK:** 24 (Android 7.0)
- **Target SDK:** 34 (Android 14)
- **Firebase BOM:** `32.8.0` with `firebase-messaging-ktx`

---

## 2. Opening in Android Studio
1. Launch **Android Studio**.
2. Select **Open** &rarr; Navigate to `c:\Users\abhis\civicconnect\android`.
3. Allow Gradle to sync dependencies.

---

## 3. Firebase Setup
1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Select your project (e.g. `civicconnect-shivamogga`).
3. Under **Project Settings** &rarr; **Your Apps**, click **Add App** &rarr; **Android**.
4. Set Android package name to:
   ```
   in.civicconnect.app
   ```
5. Download `google-services.json` and replace the template at:
   ```
   android/app/google-services.json
   ```

---

## 4. Key Components
- **`MyFirebaseMessagingService.kt`**:
  - Automatically captures refreshed FCM registration tokens (`onNewToken`).
  - Receives push notifications in foreground, background, and closed states (`onMessageReceived`).
  - Posts system status-bar notifications under channel `civicconnect_complaints_channel`.
  - Sets deep-linking `PendingIntent` to direct councillors and CDO officers to the exact complaint.
- **`MainActivity.kt`**:
  - Handles runtime notification permission requests (`POST_NOTIFICATIONS` on Android 13+).
  - Handles intent extras from notification clicks and routes the user.
- **`FcmTokenManager.kt`**:
  - Synchronizes device tokens to the Supabase `public.device_tokens` table.
  - Links user role (`councillor`, `admin`, `citizen`) and ward number for targeted routing.
  - Deactivates device tokens upon user logout.

---

## 5. Testing Push Notifications via ADB
To test push notification clicks and deep linking on an emulator or connected device:

```bash
# Test deep linking to Councillor Desk
adb shell am start -a android.intent.action.VIEW -d "civicconnect://complaint/CC-SHIV-2026-1001"

# Test direct action intent with extras
adb shell am start -a OPEN_COMPLAINT_ACTION -n in.civicconnect.app/.MainActivity --es complaint_number "CC-SHIV-2026-1001" --es route_url "/councillor"
```

/**
 * CivicConnect 2.0 - Secure Firebase Cloud Messaging (FCM) Dispatch API
 * Deployed as a Vercel Serverless Function or Node.js Backend Endpoint.
 * 
 * Flow:
 * 1. Citizen -> Councillor (upon complaint submission for specific ward)
 * 2. Councillor -> CDO Officer (upon complaint forwarding/assignment to department)
 * 
 * Security:
 * - Credentials loaded via server-side environment variables only.
 * - Private keys NEVER exposed to client browsers.
 * - Auto-prunes expired/invalid FCM device tokens.
 * - Persists audit logs in Supabase notification_history.
 */

import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase admin client using server-side keys
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

let supabase = null;
if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
  supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
}

// Initialize Firebase Admin SDK singleton safely
function getFirebaseAdminApp() {
  const existingApps = getApps();
  if (existingApps.length > 0) {
    return existingApps[0];
  }

  // 1. Try parsing full JSON service account string
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    try {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      return initializeApp({
        credential: cert(serviceAccount)
      });
    } catch (e) {
      console.warn("[FCM Backend] Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY JSON:", e.message);
    }
  }

  // 2. Try discrete credentials
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  let privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    if (privateKey.includes('\\n')) {
      privateKey = privateKey.replace(/\\n/g, '\n');
    }
    return initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey
      })
    });
  }

  return null;
}

export default async function handler(req, res) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const {
    recipient_role, // 'councillor' | 'admin' | 'department'
    ward_number,    // e.g. 12
    department_code,// e.g. 'PWD', 'SWM', 'MESCOM', 'KUWSDB'
    title,          // e.g. 'New Complaint Received – CivicConnect'
    message,        // e.g. 'A new civic complaint has been submitted in your assigned ward. Category: Road Damage.'
    complaint_id,
    complaint_number,
    category,
    route_url,      // e.g. '/councillor' or '/admin'
    explicit_tokens // Optional list of tokens for direct targeted test delivery
  } = req.body || {};

  if (!recipient_role || !title || !message) {
    return res.status(400).json({
      error: 'Missing required fields: recipient_role, title, and message are required.'
    });
  }

  const fbApp = getFirebaseAdminApp();
  const cleanRoute = route_url || (recipient_role === 'councillor' ? '/councillor' : '/admin');

  // 1. Discover Registered Target FCM Tokens from Supabase
  let activeTokens = Array.isArray(explicit_tokens) ? [...explicit_tokens] : [];

  if (supabase && activeTokens.length === 0) {
    try {
      let query = supabase
        .from('device_tokens')
        .select('fcm_token, device_type, user_id')
        .eq('token_status', 'active');

      if (recipient_role === 'councillor') {
        query = query.eq('user_role', 'councillor');
        if (ward_number) {
          query = query.eq('ward_number', ward_number);
        }
      } else if (recipient_role === 'admin' || recipient_role === 'department') {
        // CDO / Department Officer routing
        query = query.in('user_role', ['admin', 'department']);
        if (department_code) {
          query = query.or(`department_code.eq.${department_code},department_code.is.null`);
        }
      }

      const { data: tokenRecords, error: tokenError } = await query;
      if (!tokenError && tokenRecords) {
        activeTokens = tokenRecords.map(t => t.fcm_token).filter(Boolean);
      }
    } catch (err) {
      console.warn("Could not query device_tokens from Supabase:", err.message);
    }
  }

  // 2. Handle Case: Firebase Admin Not Configured (Pre-production / Local Sandbox)
  if (!fbApp) {
    console.info("[FCM Dispatcher] Firebase Admin SDK credentials not yet configured. Simulated delivery logged.");
    
    // Log to notification_history in Supabase if available
    if (supabase && complaint_id) {
      try {
        await supabase.from('notification_history').insert([{
          complaint_id,
          complaint_number: complaint_number || 'CC-SHIV-2026-DEMO',
          sender_role: 'system',
          receiver_role: recipient_role,
          target_ward: ward_number || 12,
          target_department: department_code || 'PWD',
          title,
          message,
          route_url: cleanRoute,
          delivery_status: 'offline_queued',
          error_details: 'Firebase Admin credentials pending in server environment.'
        }]);
      } catch (_) {}
    }

    return res.status(200).json({
      success: true,
      delivered: false,
      simulated: true,
      message: 'Notification recorded. Configure FIREBASE_SERVICE_ACCOUNT_KEY or FIREBASE_PRIVATE_KEY on Vercel to dispatch live FCM push.',
      recipients_matched: activeTokens.length,
      payload: {
        title,
        message,
        recipient_role,
        ward_number,
        department_code,
        complaint_number,
        route_url: cleanRoute
      }
    });
  }

  // 3. If no active registered devices for this ward/role
  if (activeTokens.length === 0) {
    return res.status(200).json({
      success: true,
      delivered: false,
      message: `No active FCM device tokens registered for ${recipient_role} (Ward: ${ward_number || 'All'}, Dept: ${department_code || 'All'}). Waiting for device token registration.`,
      recipients_matched: 0
    });
  }

  // 4. Construct Authentic FCM Multicast Payload
  const fcmPayload = {
    tokens: activeTokens,
    notification: {
      title,
      body: message
    },
    data: {
      complaint_id: String(complaint_id || ''),
      complaint_number: String(complaint_number || ''),
      ward_number: String(ward_number || ''),
      department_code: String(department_code || ''),
      category: String(category || ''),
      route_url: cleanRoute,
      click_action: 'FLUTTER_NOTIFICATION_CLICK'
    },
    android: {
      priority: 'high',
      notification: {
        channelId: 'civicconnect_complaints_channel',
        priority: 'high',
        defaultSound: true,
        defaultVibrateTimings: true,
        icon: 'ic_notification',
        color: '#0F2137',
        clickAction: 'OPEN_COMPLAINT_ACTION'
      }
    },
    webpush: {
      headers: {
        Urgency: 'high'
      },
      notification: {
        icon: '/karnataka-emblem.png',
        badge: '/karnataka-emblem.png',
        requireInteraction: true,
        data: {
          url: cleanRoute,
          complaint_id: String(complaint_id || ''),
          complaint_number: String(complaint_number || '')
        }
      }
    }
  };

  try {
    const messaging = getMessaging(fbApp);
    const response = await messaging.sendEachForMulticast(fcmPayload);

    // 5. Automatic Pruning of Invalid / Unregistered Tokens
    const failedTokens = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const errCode = resp.error?.code;
        if (
          errCode === 'messaging/registration-token-not-registered' ||
          errCode === 'messaging/invalid-registration-token'
        ) {
          failedTokens.push(activeTokens[idx]);
        }
      }
    });

    if (supabase && failedTokens.length > 0) {
      try {
        await supabase
          .from('device_tokens')
          .update({ token_status: 'expired', last_updated: new Date().toISOString() })
          .in('fcm_token', failedTokens);
      } catch (pruneErr) {
        console.warn("Failed to prune invalid FCM tokens:", pruneErr.message);
      }
    }

    // 6. Record in Notification History Audit Log
    if (supabase && complaint_id) {
      try {
        await supabase.from('notification_history').insert([{
          complaint_id,
          complaint_number: complaint_number || 'CC-SHIV-2026',
          sender_role: 'system',
          receiver_role: recipient_role,
          target_ward: ward_number || 12,
          target_department: department_code || 'PWD',
          title,
          message,
          route_url: cleanRoute,
          delivery_status: response.successCount > 0 ? 'delivered' : 'failed',
          fcm_message_id: response.responses[0]?.messageId || null,
          error_details: response.failureCount > 0 ? `${response.failureCount} tokens failed delivery` : null
        }]);
      } catch (logErr) {
        console.warn("Failed to write to notification_history:", logErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      delivered: response.successCount > 0,
      success_count: response.successCount,
      failure_count: response.failureCount,
      total_tokens: activeTokens.length,
      pruned_tokens: failedTokens.length
    });

  } catch (fcmError) {
    console.error("FCM Multicast error:", fcmError);
    return res.status(500).json({
      success: false,
      error: fcmError.message || 'Failed to dispatch FCM push notification.'
    });
  }
}

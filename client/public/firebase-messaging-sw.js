/**
 * Firebase Cloud Messaging Service Worker for CivicConnect 2.0 Web Push
 * Location: /firebase-messaging-sw.js
 * Handles background push notifications, system notification displays,
 * and deep linking on notification click.
 */

// Import Firebase scripts inside service worker
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

// Initialize Firebase app in service worker
// Note: Client keys are safe for public web push subscription (as per Firebase architecture)
const firebaseConfig = {
  apiKey: "AIzaSyCivicConnectPlaceholderApiKey123",
  authDomain: "civicconnect-shivamogga.firebaseapp.com",
  projectId: "civicconnect-shivamogga",
  storageBucket: "civicconnect-shivamogga.appspot.com",
  messagingSenderId: "1082222100",
  appId: "1:1082222100:web:civicconnectwebclient"
};

try {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  // Background message handler
  messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message:', payload);

    const title = payload.notification?.title || payload.data?.title || 'CivicConnect Alert';
    const body = payload.notification?.body || payload.data?.message || 'New civic grievance notification received.';
    const routeUrl = payload.data?.route_url || '/';

    const notificationOptions = {
      body: body,
      icon: '/karnataka-emblem.png',
      badge: '/karnataka-emblem.png',
      tag: payload.data?.complaint_id || 'civic-alert',
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 100, 200],
      data: {
        url: routeUrl,
        complaint_id: payload.data?.complaint_id,
        complaint_number: payload.data?.complaint_number,
        click_action: payload.data?.click_action || routeUrl
      },
      actions: [
        { action: 'open', title: 'Open Grievance' },
        { action: 'dismiss', title: 'Dismiss' }
      ]
    };

    return self.registration.showNotification(title, notificationOptions);
  });
} catch (e) {
  console.warn('[firebase-messaging-sw.js] Background messaging init warning:', e.message);
}

// Handle notification clicks (deep link to Councillor or CDO dashboard)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus existing open tab if available
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      // Otherwise open a new window
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

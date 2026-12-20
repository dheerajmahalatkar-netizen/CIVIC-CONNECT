/**
 * CivicConnect 2.0 - Real-Time Push Notification Dispatcher
 * Securely triggers server-side FCM push notifications for:
 * 1. Citizen -> Assigned Ward Councillor (on complaint submission)
 * 2. Councillor -> Assigned Department CDO (on complaint forwarding/approval)
 */

import { saveNotification, NOTIFICATION_TYPES } from './notificationService';

const API_PUSH_URL = '/api/send-push';

/**
 * Triggers a real-time mobile push notification to the assigned Ward Councillor.
 * Called when a citizen submits a new complaint.
 */
export async function dispatchCitizenToCouncillorPush(complaint, wardInfo, departmentInfo) {
  const wardNumber = wardInfo?.ward_number || complaint.ward_number || 12;
  const category = complaint.category || 'Road Damage';

  const notificationPayload = {
    recipient_role: 'councillor',
    ward_number: Number(wardNumber),
    department_code: departmentInfo?.code || 'PWD',
    title: 'New Complaint Received – CivicConnect',
    message: `A new civic complaint has been submitted in your assigned ward (Ward ${wardNumber}). Category: ${category}. Please review it.`,
    complaint_id: complaint.id,
    complaint_number: complaint.complaint_number,
    category: category,
    route_url: '/councillor'
  };

  // 1. In-app bell notification record
  saveNotification({
    type: NOTIFICATION_TYPES.COUNCILLOR_DISPATCH,
    target_role: 'councillor',
    target_identifier: wardNumber,
    ward_number: wardNumber,
    title: notificationPayload.title,
    message: notificationPayload.message,
    complaint_id: complaint.id,
    complaint_number: complaint.complaint_number,
    channel: 'FCM Push & In-App'
  });

  // 2. Dispatch FCM Push Notification via Serverless API
  try {
    const response = await fetch(API_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(notificationPayload)
    });

    if (response.ok) {
      const data = await response.json();
      console.info("[FCM Dispatcher] Councillor push result:", data);
      return data;
    } else {
      console.warn("[FCM Dispatcher] Server responded with HTTP", response.status);
      return { success: false, status: response.status };
    }
  } catch (err) {
    console.info("[FCM Dispatcher] Push API fetch notice (offline/local fallback):", err.message);
    return { success: true, offline: true, simulated: true };
  }
}

/**
 * Triggers a real-time mobile push notification to the assigned CDO Officer.
 * Called when the Councillor approves and forwards a complaint to the department.
 */
export async function dispatchCouncillorToCdoPush(complaint, departmentInfo, remarks = '') {
  const departmentCode = departmentInfo?.code || complaint.department_code || 'PWD';
  const category = complaint.category || 'Road Damage';
  const wardNumber = complaint.ward_number || 12;

  const notificationPayload = {
    recipient_role: 'admin', // CDO Officer
    department_code: departmentCode,
    ward_number: Number(wardNumber),
    title: 'New Complaint Assigned – CivicConnect',
    message: `The Councillor has forwarded a new complaint to your department. Category: ${category}. Please review and take action.`,
    complaint_id: complaint.id,
    complaint_number: complaint.complaint_number,
    category: category,
    route_url: '/admin'
  };

  // 1. In-app bell notification record
  saveNotification({
    type: NOTIFICATION_TYPES.DEPARTMENT_ASSIGNED,
    target_role: 'admin',
    target_identifier: departmentCode,
    department_name: departmentInfo?.name || 'Department Office',
    title: notificationPayload.title,
    message: notificationPayload.message,
    complaint_id: complaint.id,
    complaint_number: complaint.complaint_number,
    channel: 'FCM Push & CDO Desk'
  });

  // 2. Dispatch FCM Push Notification via Serverless API
  try {
    const response = await fetch(API_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(notificationPayload)
    });

    if (response.ok) {
      const data = await response.json();
      console.info("[FCM Dispatcher] CDO Officer push result:", data);
      return data;
    } else {
      console.warn("[FCM Dispatcher] Server responded with HTTP", response.status);
      return { success: false, status: response.status };
    }
  } catch (err) {
    console.info("[FCM Dispatcher] Push API fetch notice (offline/local fallback):", err.message);
    return { success: true, offline: true, simulated: true };
  }
}

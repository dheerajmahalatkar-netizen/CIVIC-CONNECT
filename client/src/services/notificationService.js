/**
 * Notification Service for CivicConnect 2.0
 * Manages real-time in-app alerts, councillor notifications, and department dispatches.
 */

const STORAGE_KEY_NOTIFICATIONS = 'civicconnect_system_notifications_v1';

export const NOTIFICATION_TYPES = {
  COMPLAINT_FILED: 'COMPLAINT_FILED',
  COUNCILLOR_DISPATCH: 'COUNCILLOR_DISPATCH',
  DEPARTMENT_ASSIGNED: 'DEPARTMENT_ASSIGNED',
  STATUS_UPDATED: 'STATUS_UPDATED',
  RESOLVED: 'RESOLVED',
  REOPENED: 'REOPENED'
};

export function getStoredNotifications() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.error("Failed to read notifications:", err);
    return [];
  }
}

export function saveNotification(notif) {
  try {
    const list = getStoredNotifications();
    const newNotif = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      read: false,
      ...notif
    };
    list.unshift(newNotif);
    localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(list));
    return newNotif;
  } catch (err) {
    console.error("Failed to save notification:", err);
    return null;
  }
}

export function getNotificationsForRecipient(recipientRole, recipientIdentifier = null) {
  const all = getStoredNotifications();
  return all.filter(n => {
    if (n.target_role === recipientRole) {
      if (!recipientIdentifier) return true;
      return n.target_identifier === recipientIdentifier || n.ward_number === recipientIdentifier;
    }
    return false;
  });
}

/**
 * Dispatches an automatic notification to the Ward Councillor and Department
 * whenever a citizen files a complaint.
 */
export function dispatchCouncillorNotification(complaint, wardInfo, departmentInfo) {
  // 1. Notification to Ward Councillor
  const councillorNotif = saveNotification({
    type: NOTIFICATION_TYPES.COUNCILLOR_DISPATCH,
    target_role: 'councillor',
    target_identifier: wardInfo?.ward_number || 12,
    ward_number: wardInfo?.ward_number || 12,
    ward_name: wardInfo?.ward_name || "Ward 12 - Ashoka Circle",
    recipient_name: wardInfo?.councillor?.name || "Ward Councillor",
    title: `NEW CITIZEN GRIEVANCE IN YOUR WARD: ${complaint.complaint_number}`,
    message: `Citizen ${complaint.citizen_name || 'Citizen'} reported '${complaint.title}' (${complaint.category}) at ${complaint.location_name}. Assigned to ${departmentInfo?.name || 'Concerned Dept'}.`,
    complaint_id: complaint.id,
    complaint_number: complaint.complaint_number,
    channel: "In-App Councillor Portal & Municipal SMS Gateway (Simulated Mode)"
  });

  // 2. Notification to Nodal Department Officer
  const deptNotif = saveNotification({
    type: NOTIFICATION_TYPES.DEPARTMENT_ASSIGNED,
    target_role: 'department',
    target_identifier: departmentInfo?.code || "PWD",
    department_name: departmentInfo?.name || "Public Works Department",
    title: `SLA DISPATCH ORDER: ${complaint.complaint_number} (${complaint.category})`,
    message: `New issue assigned with ${departmentInfo?.slaHours || 48}h SLA at ${complaint.location_name}. Nodal Officer: ${wardInfo?.nodal_officer?.name || 'Department Engineer'}.`,
    complaint_id: complaint.id,
    complaint_number: complaint.complaint_number,
    channel: "Automated Work Order Dispatch"
  });

  // 3. Notification to Admin Console
  const adminNotif = saveNotification({
    type: NOTIFICATION_TYPES.COMPLAINT_FILED,
    target_role: 'admin',
    title: `Grievance Logged: ${complaint.complaint_number}`,
    message: `New ticket registered in ${wardInfo?.ward_name || 'Ward 12'} under ${departmentInfo?.name || 'Municipal Works'}.`,
    complaint_id: complaint.id,
    complaint_number: complaint.complaint_number
  });

  return { councillorNotif, deptNotif, adminNotif };
}

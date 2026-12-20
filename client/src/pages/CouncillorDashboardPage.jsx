import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import {
  isSupabaseConfigured,
  parseWardNumber,
  dedupeComplaints,
  fetchComplaintsFromSupabase,
  updateComplaintInSupabase,
  fetchNotificationsFromSupabase,
  subscribeToComplaintChanges,
  getAllComplaintsForAdmin,
  updateComplaintStatusAdmin,
  DEPARTMENTS
} from '../services/supabase';
import { getWardByNameOrNumber, SHIVAMOGGA_WARDS_DATA } from '../services/wardData';
import { getNotificationsForRecipient } from '../services/notificationService';
import { generateComplaintPDF } from '../services/pdfGenerator';
import { dispatchCouncillorToCdoPush } from '../services/fcmDispatchService';
import {
  requestNotificationPermissionAndGetToken,
  setupForegroundNotificationListener
} from '../services/firebaseClient';
import {
  Building,
  Search,
  Filter,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  Eye,
  X,
  Save,
  Calendar,
  ExternalLink,
  Phone,
  UserCheck,
  ShieldCheck,
  Bell,
  Download,
  Upload,
  Check,
  Send,
  Smartphone
} from 'lucide-react';

export const CouncillorDashboardPage = () => {
  const { user } = useAuth();
  const { success, error, info } = useToast();
  const { language } = useLanguage();

  // Representative's authorized ward assignment (normalized numeric ward ID from user profile)
  const councillorWardNum = parseWardNumber(user?.ward_num ?? user?.ward_number) || 12;
  const wardDetails = getWardByNameOrNumber(councillorWardNum) || SHIVAMOGGA_WARDS_DATA[4];

  const [allComplaints, setAllComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Selected complaint detail modal
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [officialRemarks, setOfficialRemarks] = useState('');
  const [newStatus, setNewStatus] = useState('In Progress');
  const [completionEvidenceUrl, setCompletionEvidenceUrl] = useState('');
  const [updating, setUpdating] = useState(false);

  // In-app & Push notifications state
  const [notifications, setNotifications] = useState([]);
  const [pushSubscribed, setPushSubscribed] = useState(() => {
    return typeof window !== 'undefined' && Notification.permission === 'granted';
  });
  const [enablingPush, setEnablingPush] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    fetchWardComplaints();

    // Real-time cross-device complaint synchronization via Supabase Realtime
    const unsubRealtime = isSupabaseConfigured
      ? subscribeToComplaintChanges({
        channelName: `councillor-ward-${councillorWardNum}`,
        onChange: () => {
          fetchWardComplaints({ silent: true });
        }
      })
      : () => { };

    // Listen for incoming foreground push notifications while dashboard is open
    const unsubPush = setupForegroundNotificationListener((payload) => {
      const notifTitle = payload.notification?.title || payload.data?.title || 'Civic Alert';
      const notifBody = payload.notification?.body || payload.data?.message || 'New complaint registered in your ward';
      info(`🔔 ${notifTitle}: ${notifBody}`);
      fetchWardComplaints({ silent: true });
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchWardComplaints({ silent: true });
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (typeof unsubRealtime === 'function') unsubRealtime();
      if (typeof unsubPush === 'function') unsubPush();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [user?.id, councillorWardNum]);

  const handleEnablePush = async () => {
    setEnablingPush(true);
    try {
      const res = await requestNotificationPermissionAndGetToken(user, councillorWardNum);
      if (res.success) {
        setPushSubscribed(true);
        success("Real-Time Mobile & Browser Push Notifications Active for Ward " + councillorWardNum + "!");
      } else {
        info(res.message || "Push permission was not granted.");
      }
    } catch (e) {
      error("Failed to enable push notifications: " + e.message);
    } finally {
      setEnablingPush(false);
    }
  };

  const matchesCouncillorWard = (complaint) => {
    const parsedItemWard = parseWardNumber(complaint?.ward_number);
    if (parsedItemWard !== null) {
      return parsedItemWard === councillorWardNum;
    }
    const wardTag = `ward ${councillorWardNum}`;
    return Boolean(
      complaint?.location_name?.toLowerCase().includes(wardTag) ||
      complaint?.ward_name?.toLowerCase().includes(wardTag)
    );
  };

  const fetchWardComplaints = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      if (isSupabaseConfigured) {
        const records = await fetchComplaintsFromSupabase({
          role: user?.role || 'councillor',
          userId: user?.id,
          wardNumber: councillorWardNum
        });
        const wardComplaints = dedupeComplaints(
          records.filter((c) => matchesCouncillorWard(c) || c.ward_number === null)
        );
        setAllComplaints(wardComplaints);

        const cloudNotifs = await fetchNotificationsFromSupabase({
          userId: user?.id,
          role: user?.role || 'councillor',
          wardNumber: councillorWardNum
        });
        setNotifications(cloudNotifs);
      } else {
        const records = getAllComplaintsForAdmin();
        const wardComplaints = dedupeComplaints(records.filter(matchesCouncillorWard));
        setAllComplaints(wardComplaints);

        const notifs = getNotificationsForRecipient('councillor', councillorWardNum);
        setNotifications(notifs);
      }
    } catch (err) {
      console.error("Failed fetching councillor complaints:", err);
      if (!silent) {
        error("Unable to synchronize ward complaints: " + (err.message || "Database error"));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleOpenDetail = (cmp) => {
    setSelectedComplaint(cmp);
    setNewStatus(cmp.status || 'In Progress');
    setOfficialRemarks(cmp.admin_remarks || '');
    setCompletionEvidenceUrl(cmp.completion_evidence || '');
  };

  const handleUpdateComplaint = async (e, forwardToCdo = false) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!selectedComplaint) return;

    setUpdating(true);
    try {
      const finalStatus = forwardToCdo ? 'In Progress' : newStatus;
      const remarksText = `[Ward ${councillorWardNum} Councillor ${user?.full_name || wardDetails?.councillor?.name || 'Representative'}]: ${officialRemarks.trim() || (forwardToCdo ? 'Approved and forwarded to CDO department for urgent execution.' : 'Reviewed and status updated.')}`;

      if (isSupabaseConfigured) {
        await updateComplaintInSupabase({
          complaintId: selectedComplaint.id,
          status: finalStatus,
          adminRemarks: remarksText,
          completionEvidence: completionEvidenceUrl.trim() || undefined
        });
      } else {
        updateComplaintStatusAdmin(selectedComplaint.id, finalStatus, remarksText);
      }

      // Identify corresponding department
      const dept = DEPARTMENTS.find(d => d.category === selectedComplaint.category) || DEPARTMENTS[0];

      // Send real-time FCM push notification to assigned CDO Officer
      if (forwardToCdo || finalStatus === 'In Progress') {
        await dispatchCouncillorToCdoPush(selectedComplaint, dept, remarksText);
        success(`Complaint forwarded to ${dept.name} CDO! Push notification sent.`);
      } else {
        success(`Complaint ${selectedComplaint.complaint_number} updated to ${finalStatus}!`);
      }

      setSelectedComplaint(prev => ({
        ...prev,
        status: finalStatus,
        admin_remarks: remarksText,
        completion_evidence: completionEvidenceUrl.trim() || prev?.completion_evidence
      }));

      await fetchWardComplaints({ silent: true });
    } catch (err) {
      error("Failed to update status: " + err.message);
    } finally {
      setUpdating(false);
    }
  };

  // KPIs strictly for this councillor's ward
  const total = allComplaints.length;
  const pending = allComplaints.filter(c => c.status === 'Pending').length;
  const inProgress = allComplaints.filter(c => c.status === 'In Progress').length;
  const resolved = allComplaints.filter(c => c.status === 'Resolved').length;

  const filtered = allComplaints.filter(c => {
    const matchesSearch =
      c.complaint_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.location_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
    const matchesCategory = categoryFilter === 'All' || c.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header with Councillor Profile & Ward Info */}
      <div className="bg-gov-navy text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row justify-between md:items-center gap-6 border-2 border-karnataka-gold relative overflow-hidden">
        <div className="flex items-center gap-4 relative z-10">
          <img
            src={wardDetails?.councillor?.photo_url}
            alt={wardDetails?.councillor?.name}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-karnataka-gold shadow-md shrink-0"
          />
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/10 text-karnataka-gold text-xs font-bold mb-1 border border-karnataka-gold/40">
              <UserCheck className="w-3.5 h-3.5 text-gov-red" />
              <span>Ward Representative Dashboard &bull; {wardDetails?.zone}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {wardDetails?.councillor?.name}
            </h1>
            <p className="text-xs sm:text-sm text-gray-300 mt-0.5">
              Authorized Jurisdiction: <span className="text-karnataka-gold font-bold">{wardDetails?.ward_name}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10">
          <button
            onClick={handleEnablePush}
            disabled={enablingPush}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold shadow transition flex items-center gap-2 border ${pushSubscribed
              ? 'bg-emerald-600/90 text-white border-emerald-400'
              : 'bg-karnataka-red hover:bg-red-700 text-white border-karnataka-gold/60 animate-pulse'
              }`}
            title="Enable Real-Time Mobile & Browser Push Notifications"
          >
            <Smartphone className="w-4 h-4 text-karnataka-gold" />
            <span>
              {enablingPush
                ? 'Enabling Push...'
                : pushSubscribed
                  ? 'FCM Push Active'
                  : 'Enable Push Alerts'}
            </span>
          </button>

          <button
            onClick={fetchWardComplaints}
            className="px-4 py-2.5 rounded-xl bg-karnataka-gold text-gov-navy font-black text-xs shadow transition flex items-center gap-2 hover:brightness-110"
          >
            <RefreshCw className="w-4 h-4 text-gov-navy" />
            <span>Sync Ward Register</span>
          </button>
        </div>
      </div>

      {/* KPI Stats for this Councillor's Ward */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Ward Complaints</span>
          <div className="text-2xl sm:text-3xl font-black text-gov-navy mt-1 font-mono">{total}</div>
          <span className="text-[11px] text-gray-400">Total citizen tickets</span>
        </div>

        <div className="bg-amber-50/70 p-5 rounded-2xl border border-amber-300 shadow-xs">
          <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">Pending Action</span>
          <div className="text-2xl sm:text-3xl font-black text-amber-900 mt-1 font-mono">{pending}</div>
          <span className="text-[11px] text-amber-700">Requires councillor review</span>
        </div>

        <div className="bg-blue-50/70 p-5 rounded-2xl border border-blue-300 shadow-xs">
          <span className="text-xs font-bold text-gov-navy uppercase tracking-wider">Field Work Active</span>
          <div className="text-2xl sm:text-3xl font-black text-gov-navy mt-1 font-mono">{inProgress}</div>
          <span className="text-[11px] text-blue-700">Department assigned</span>
        </div>

        <div className="bg-emerald-50/70 p-5 rounded-2xl border border-emerald-300 shadow-xs">
          <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Resolved</span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-900 mt-1 font-mono">{resolved}</div>
          <span className="text-[11px] text-emerald-700">Verified & closed</span>
        </div>
      </div>

      {/* Real-Time Ward Alerts & Notifications Banner */}
      {notifications.length > 0 && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-gov-red" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gov-navy">
                Recent Ward Notifications ({notifications.length})
              </h3>
            </div>
            <span className="text-[10px] text-gray-500">Live In-App Dispatch</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {notifications.slice(0, 4).map(notif => (
              <div key={notif.id} className="bg-white p-3 rounded-xl border border-blue-100 text-xs space-y-1 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-gov-red">{notif.complaint_number || 'ALERT'}</span>
                  <span className="text-[10px] text-gray-400">
                    {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="font-bold text-gray-800">{notif.title}</p>
                <p className="text-[11px] text-gray-600 line-clamp-2">{notif.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search within your ward by ticket number, title, citizen name..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-gov-navy"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
          >
            <option value="All">All Categories</option>
            <option value="Road Damage">Road Damage / Pothole</option>
            <option value="Garbage Overflow">Garbage / Waste Management</option>
            <option value="Water Leakage">Water Leakage</option>
            <option value="Drainage and Sewage">Drainage Problems</option>
            <option value="Broken Streetlights">Damaged Streetlights</option>
            <option value="Broken Public Infrastructure">Broken Public Infrastructure</option>
            <option value="Fallen Trees">Fallen Trees</option>
            <option value="Traffic Signal Problems">Traffic Signal Problems</option>
            <option value="Other / Uncertain">Other Civic Issues</option>
          </select>
        </div>
      </div>

      {/* Ward Complaints Table */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase tracking-wider font-bold">
                <th className="py-3.5 px-4">Ref Ticket</th>
                <th className="py-3.5 px-4">Citizen & Issue</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-500">
                    <div className="w-6 h-6 border-2 border-gov-navy border-t-karnataka-gold rounded-full animate-spin mx-auto mb-2"></div>
                    Loading ward complaints...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-500">
                    No complaints registered in your ward matching this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((cmp) => (
                  <tr key={cmp.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-gov-navy whitespace-nowrap">
                      {cmp.complaint_number}
                    </td>

                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="flex items-center gap-2.5">
                        {cmp.image_url && (
                          <img
                            src={cmp.image_url}
                            alt=""
                            className="w-10 h-10 rounded-lg object-cover border border-gray-200 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900 truncate">{cmp.title}</p>
                          <p className="text-[11px] text-gray-500 truncate">
                            By: {cmp.citizen_name || 'Citizen'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-semibold text-gray-800 bg-gray-100 px-2.5 py-0.5 rounded-full border border-gray-200 text-[11px]">
                        {cmp.category}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-gray-600 max-w-xs truncate">
                      {cmp.location_name}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${cmp.status === 'Resolved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : cmp.status === 'In Progress'
                          ? 'bg-blue-100 text-gov-navy'
                          : 'bg-amber-100 text-amber-800'
                        }`}>
                        {cmp.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap text-[11px]">
                      {new Date(cmp.created_at).toLocaleDateString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => generateComplaintPDF(cmp)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-gov-navy hover:bg-gray-100 transition"
                          title="Download Acknowledgement PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenDetail(cmp)}
                          className="px-3 py-1.5 rounded-lg bg-gov-navy hover:bg-gov-navy-light text-white font-bold text-xs shadow-xs transition inline-flex items-center gap-1 border border-karnataka-gold/30"
                        >
                          <Eye className="w-3.5 h-3.5 text-karnataka-gold" />
                          <span>Action</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail & Action Modal */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto border border-gray-200 shadow-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-gray-100">
              <div>
                <span className="font-mono text-xs font-bold text-gov-navy bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                  {selectedComplaint.complaint_number}
                </span>
                <h2 className="text-xl font-extrabold text-gov-navy mt-2">
                  {selectedComplaint.title}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Citizen: {selectedComplaint.citizen_name || 'Citizen'} &bull; Contact: {selectedComplaint.citizen_mobile || '+91 98450 12345'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => generateComplaintPDF(selectedComplaint)}
                  className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF Receipt</span>
                </button>
                <button
                  onClick={() => setSelectedComplaint(null)}
                  className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Evidence & Location */}
              <div className="space-y-4">
                {selectedComplaint.image_url ? (
                  <img
                    src={selectedComplaint.image_url}
                    alt="Proof"
                    className="w-full h-56 object-cover rounded-2xl border border-gray-200 shadow-sm"
                  />
                ) : (
                  <div className="h-44 bg-gray-50 rounded-2xl border border-dashed flex items-center justify-center text-xs text-gray-400">
                    No image uploaded
                  </div>
                )}

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-gov-red shrink-0 mt-0.5" />
                    <span className="font-bold text-gray-800">{selectedComplaint.location_name}</span>
                  </div>
                  {selectedComplaint.latitude && (
                    <div className="flex items-center justify-between text-gray-500 pl-6">
                      <span>Coordinates: {selectedComplaint.latitude}, {selectedComplaint.longitude}</span>
                      <a
                        href={`https://www.google.com/maps?q=${selectedComplaint.latitude},${selectedComplaint.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-gov-red font-bold hover:underline inline-flex items-center gap-1"
                      >
                        <span>Map View</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Form Action */}
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Citizen Description
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-line bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                    {selectedComplaint.description}
                  </p>
                </div>

                <form onSubmit={handleUpdateComplaint} className="space-y-4 pt-2 border-t border-gray-100">
                  <h4 className="text-xs font-bold text-gov-navy uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-gov-red" />
                    <span>Councillor Verification & Resolution</span>
                  </h4>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Update Status
                    </label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-800 bg-white"
                    >
                      <option value="Pending">Pending Review</option>
                      <option value="In Progress">In Progress (Department Team Deployed)</option>
                      <option value="Work Completed">Work Completed (Pending Citizen Verification)</option>
                      <option value="Resolved">Resolved (Audited & Closed)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Official Ward Representative Remarks
                    </label>
                    <textarea
                      rows={3}
                      value={officialRemarks}
                      onChange={(e) => setOfficialRemarks(e.target.value)}
                      placeholder="e.g. Inspected site with Junior Engineer; asphalt patchwork completed on 24th Nov."
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs text-gray-800"
                      required
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => handleUpdateComplaint(null, true)}
                      className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-gov-red to-red-700 hover:brightness-110 text-white font-black text-xs shadow-md transition flex items-center justify-center gap-2 border border-karnataka-gold/50"
                    >
                      <Send className="w-4 h-4 text-karnataka-gold" />
                      <span>{updating ? 'Forwarding...' : 'Forward to CDO & Send FCM Push'}</span>
                    </button>
                    <button
                      type="submit"
                      disabled={updating}
                      className="py-2.5 px-4 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-white font-bold text-xs shadow transition flex items-center justify-center gap-1.5 border border-karnataka-gold/30"
                    >
                      <Save className="w-4 h-4 text-karnataka-gold" />
                      <span>Update Remarks</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedComplaint(null)}
                      className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-xs transition"
                    >
                      Close
                    </button>
                  </div>
                </form>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
export default CouncillorDashboardPage;

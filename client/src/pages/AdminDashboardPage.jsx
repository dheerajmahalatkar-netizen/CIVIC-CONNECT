import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import {
  getAllComplaintsForAdmin,
  updateComplaintStatusAdmin,
  getParentIssues,
  linkComplaintToParentIssue,
  unlinkComplaintFromParentIssue,
  DEPARTMENTS,
  supabase,
  isSupabaseConfigured,
  dedupeComplaints,
  fetchComplaintsFromSupabase,
  updateComplaintInSupabase,
  subscribeToComplaintChanges
} from '../services/supabase';
import { generateComplaintPDF } from '../services/pdfGenerator';
import {
  requestNotificationPermissionAndGetToken,
  setupForegroundNotificationListener
} from '../services/firebaseClient';
import {
  ShieldCheck,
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
  ChevronDown,
  Building,
  Calendar,
  ExternalLink,
  MessageSquare,
  Layers,
  Link2,
  Unlink,
  Check,
  AlertTriangle,
  Building2,
  Flame,
  ThumbsUp,
  Map,
  BarChart3,
  Download,
  Smartphone
} from 'lucide-react';

export const AdminDashboardPage = () => {
  const { user } = useAuth();
  const { success, error, info } = useToast();
  const { language } = useLanguage();

  const [complaints, setComplaints] = useState([]);
  const [parentIssues, setParentIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [activeTab, setActiveTab] = useState('complaints'); // 'complaints' | 'parent_issues' | 'heatmap'

  // Detail Drawer / Modal state
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [updating, setUpdating] = useState(false);
  const [selectedParentToLink, setSelectedParentToLink] = useState('');

  // Web Push Notifications state
  const [pushSubscribed, setPushSubscribed] = useState(() => {
    return typeof window !== 'undefined' && Notification.permission === 'granted';
  });
  const [enablingPush, setEnablingPush] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    fetchAllData();

    const unsubRealtime = isSupabaseConfigured
      ? subscribeToComplaintChanges({
        channelName: 'cdo-admin-desk',
        onChange: () => {
          fetchAllData({ silent: true });
        }
      })
      : () => { };

    // Foreground Push Notification Listener for CDO
    const unsubPush = setupForegroundNotificationListener((payload) => {
      const notifTitle = payload.notification?.title || payload.data?.title || 'CDO Alert';
      const notifBody = payload.notification?.body || payload.data?.message || 'New complaint assigned to your department';
      info(`🔔 ${notifTitle}: ${notifBody}`);
      fetchAllData({ silent: true });
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchAllData({ silent: true });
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
  }, [user?.id]);

  const handleEnablePush = async () => {
    setEnablingPush(true);
    try {
      const res = await requestNotificationPermissionAndGetToken(user, null, 'PWD');
      if (res.success) {
        setPushSubscribed(true);
        success("Real-Time Mobile & Browser Push Notifications Active for CDO Desk!");
      } else {
        info(res.message || "Push permission was not granted.");
      }
    } catch (e) {
      error("Failed to enable push notifications: " + e.message);
    } finally {
      setEnablingPush(false);
    }
  };

  const fetchAllData = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const records = await fetchComplaintsFromSupabase({
          role: user?.role || 'admin',
          userId: user?.id
        });
        setComplaints(dedupeComplaints(records));
      } else {
        setComplaints(dedupeComplaints(getAllComplaintsForAdmin()));
      }
      setParentIssues(getParentIssues());
    } catch (err) {
      console.error("Admin fetch error:", err);
      if (isSupabaseConfigured) {
        if (!silent) {
          error(`Unable to synchronize complaints from Supabase: ${err.message || 'Database error'}`);
        }
      } else {
        setComplaints(dedupeComplaints(getAllComplaintsForAdmin()));
      }
      setParentIssues(getParentIssues());
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleOpenDetail = (cmp) => {
    setSelectedComplaint(cmp);
    setNewStatus(cmp.status);
    setAdminRemarks(cmp.admin_remarks || '');
    setSelectedParentToLink(cmp.parent_issue_id || '');
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!selectedComplaint) return;

    setUpdating(true);
    try {
      if (isSupabaseConfigured && supabase) {
        await updateComplaintInSupabase({
          complaintId: selectedComplaint.id,
          status: newStatus,
          adminRemarks: adminRemarks.trim()
        });
        success(`Complaint ${selectedComplaint.complaint_number} updated to ${newStatus}`);
      } else {
        // Local update directly in the complaint owner's bucket
        updateComplaintStatusAdmin(selectedComplaint.id, newStatus, adminRemarks.trim());
        setComplaints(dedupeComplaints(getAllComplaintsForAdmin()));
        success(`Ticket ${selectedComplaint.complaint_number} updated to ${newStatus}!`);
      }

      // Refresh current selection
      setSelectedComplaint(prev => ({
        ...prev,
        status: newStatus,
        admin_remarks: adminRemarks.trim()
      }));
      await fetchAllData({ silent: true });
    } catch (err) {
      console.error("Failed to update status:", err);
      error(`Update error: ${err.message || 'Operation failed'}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleLinkToParent = () => {
    if (!selectedParentToLink) {
      error("Please select a parent issue to link.");
      return;
    }
    linkComplaintToParentIssue(selectedComplaint.id, selectedParentToLink);
    success(`Complaint linked to parent issue #${selectedParentToLink}`);
    setSelectedComplaint(prev => ({ ...prev, parent_issue_id: selectedParentToLink }));
    fetchAllData();
  };

  const handleUnlinkFromParent = () => {
    unlinkComplaintFromParentIssue(selectedComplaint.id);
    success(`Complaint unlinked from parent issue`);
    setSelectedComplaint(prev => ({ ...prev, parent_issue_id: null }));
    setSelectedParentToLink('');
    fetchAllData();
  };

  // KPIs
  const total = complaints.length;
  const pending = complaints.filter(c => c.status === 'Pending').length;
  const inProgress = complaints.filter(c => c.status === 'In Progress').length;
  const resolved = complaints.filter(c => c.status === 'Resolved').length;

  // Filtered & Sorted complaints
  const filtered = complaints.filter(c => {
    const matchesSearch =
      c.complaint_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.location_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.citizen_name && c.citizen_name.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
    const matchesCategory = categoryFilter === 'All' || c.category === categoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  }).sort((a, b) => {
    if (sortBy === 'newest') {
      return new Date(b.created_at) - new Date(a.created_at);
    } else if (sortBy === 'oldest') {
      return new Date(a.created_at) - new Date(b.created_at);
    }
    return 0;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header with State Emblem & Karnataka branding */}
      <div className="bg-gov-navy text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row justify-between md:items-center gap-4 border-2 border-karnataka-gold relative overflow-hidden">
        {/* Subtle Ashoka Emblem background accent */}
        <div className="absolute right-0 top-0 bottom-0 opacity-10 pointer-events-none flex items-center pr-6">
          <img src="/emblem-ashoka.svg" alt="Emblem watermark" className="w-48 h-48 object-contain" />
        </div>

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-karnataka-gold text-xs font-bold mb-2 border border-karnataka-gold/40">
            <ShieldCheck className="w-3.5 h-3.5 text-gov-red" />
            <span>Shivamogga Municipal Command Center &bull; CDO Desk</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <span>CDO – Concerned Department Officer Dashboard</span>
            <span className="bg-karnataka-gold text-gov-navy text-xs font-black px-2 py-0.5 rounded">
              2.0
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-300 mt-1">
            Logged in as CDO (Concerned Department Officer) &bull; Real-time AI classification triage, duplicate resolution & SLA monitoring
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative z-10">
          <button
            onClick={handleEnablePush}
            disabled={enablingPush}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold shadow transition flex items-center gap-2 border ${pushSubscribed
                ? 'bg-emerald-600/90 text-white border-emerald-400'
                : 'bg-karnataka-gold text-gov-navy hover:brightness-110 border-amber-300 font-black animate-pulse'
              }`}
            title="Enable Real-Time Mobile & Browser Push Notifications"
          >
            <Smartphone className="w-4 h-4 text-gov-navy" />
            <span>
              {enablingPush
                ? 'Enabling...'
                : pushSubscribed
                  ? 'FCM Push Active'
                  : 'Enable Push Alerts'}
            </span>
          </button>

          <button
            onClick={fetchAllData}
            className="px-4 py-2.5 rounded-xl bg-gov-red hover:bg-red-700 text-white font-bold text-xs shadow transition flex items-center gap-2 border border-karnataka-gold/30"
          >
            <RefreshCw className="w-4 h-4 text-karnataka-gold" />
            <span>Sync All Registers</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">City-Wide Grievances</p>
          <p className="text-3xl font-black text-gov-navy mt-1 font-mono">{total}</p>
          <p className="text-[11px] text-gray-400 mt-1">All 35 Shivamogga wards</p>
        </div>

        <div className="bg-amber-50/60 p-5 rounded-2xl border border-amber-300 shadow-xs">
          <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">Pending Review</p>
          <p className="text-3xl font-black text-amber-900 mt-1 font-mono">{pending}</p>
          <p className="text-[11px] text-amber-700 mt-1">Requires immediate ward triage</p>
        </div>

        <div className="bg-blue-50/60 p-5 rounded-2xl border border-blue-300 shadow-xs">
          <p className="text-xs font-bold text-gov-navy uppercase tracking-wider">Active In Progress</p>
          <p className="text-3xl font-black text-gov-navy mt-1 font-mono">{inProgress}</p>
          <p className="text-[11px] text-blue-700 mt-1">Field repair crews deployed</p>
        </div>

        <div className="bg-emerald-50/60 p-5 rounded-2xl border border-emerald-300 shadow-xs">
          <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Resolved & Verified</p>
          <p className="text-3xl font-black text-emerald-900 mt-1 font-mono">{resolved}</p>
          <p className="text-[11px] text-emerald-700 mt-1">Quality audited & closed</p>
        </div>
      </div>

      {/* Navigation Tabs for Command Center */}
      <div className="flex border-b border-gray-200 gap-4">
        <button
          onClick={() => setActiveTab('complaints')}
          className={`pb-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${activeTab === 'complaints'
              ? 'border-gov-navy text-gov-navy font-extrabold'
              : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Complaints Register ({complaints.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('parent_issues')}
          className={`pb-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${activeTab === 'parent_issues'
              ? 'border-gov-navy text-gov-navy font-extrabold'
              : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
        >
          <Layers className="w-4 h-4 text-gov-red" />
          <span>AI Duplicate & Parent Issues Hub ({parentIssues.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('heatmap')}
          className={`pb-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${activeTab === 'heatmap'
              ? 'border-gov-navy text-gov-navy font-extrabold'
              : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
        >
          <Map className="w-4 h-4 text-karnataka-gold" />
          <span>Shivamogga Ward Cluster Map</span>
        </button>
      </div>

      {/* TAB 1: ALL COMPLAINTS REGISTER */}
      {activeTab === 'complaints' && (
        <div className="space-y-6">
          {/* Filters and Search Bar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by ticket ID, title, citizen name, or landmark..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-gov-navy"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Status Filter */}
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

                {/* Category Filter */}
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

                {/* Sort */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
            </div>
          </div>

          {/* Complaints Table */}
          <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase tracking-wider font-bold">
                    <th className="py-3.5 px-4">Ref Ticket</th>
                    <th className="py-3.5 px-4">Issue Details</th>
                    <th className="py-3.5 px-4">Department / Category</th>
                    <th className="py-3.5 px-4">Parent Issue</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-gray-500">
                        <div className="w-6 h-6 border-2 border-gov-navy border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                        Loading municipal grievance register...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-gray-500">
                        No complaints match the filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((cmp) => (
                      <tr key={cmp.id} className="hover:bg-gray-50/80 transition-colors">
                        {/* Ticket */}
                        <td className="py-3.5 px-4 font-mono font-bold text-gov-navy whitespace-nowrap">
                          {cmp.complaint_number}
                        </td>

                        {/* Title & Preview */}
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
                                Reported by: {cmp.citizen_name || cmp.profiles?.full_name || 'Citizen'}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Department / Category */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-semibold text-gray-800 bg-gray-100 px-2.5 py-0.5 rounded-full border border-gray-200 text-[11px] block w-fit">
                            {cmp.category}
                          </span>
                          <span className="text-[10px] text-gray-500 mt-0.5 block truncate max-w-[140px]">
                            {cmp.department || 'Shivamogga CMC'}
                          </span>
                        </td>

                        {/* Parent Issue Link */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {cmp.parent_issue_id ? (
                            <span className="font-mono text-[10px] font-bold text-gov-red bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                              #{cmp.parent_issue_id}
                            </span>
                          ) : (
                            <span className="text-gray-400 text-[11px]">Independent</span>
                          )}
                        </td>

                        {/* Status Badge */}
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

                        {/* Date */}
                        <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap text-[11px]">
                          {new Date(cmp.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </td>

                        {/* Action */}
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
                              className="px-3 py-1.5 rounded-lg bg-gov-navy hover:bg-gov-navy-light text-white font-bold text-xs shadow-xs transition inline-flex items-center gap-1.5 border border-karnataka-gold/30"
                            >
                              <Eye className="w-3.5 h-3.5 text-karnataka-gold" />
                              <span>Manage</span>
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
        </div>
      )}

      {/* TAB 2: AI DUPLICATE DETECTION & PARENT ISSUES HUB (Phase 4 Requirement) */}
      {activeTab === 'parent_issues' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 p-6 rounded-3xl border border-amber-300 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm uppercase tracking-wide">
              <Layers className="w-4 h-4 text-gov-red" />
              <span>Multi-Signal Civic Issue Clustering Engine</span>
            </div>
            <h3 className="text-xl font-black text-gov-navy">
              Consolidated Parent Grievances across Shivamogga Wards
            </h3>
            <p className="text-xs text-gray-700 leading-relaxed max-w-3xl">
              When multiple citizens report the same potholes, sewage blocks, or dark corridors, our multi-signal engine links them to a unified Parent Issue. Administrators can manage status changes once, immediately notifying all reporting citizens.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {parentIssues.map((p) => {
              const childComplaints = complaints.filter(c => c.parent_issue_id === p.issue_number);
              return (
                <div key={p.issue_number} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-gov-red bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                        {p.issue_number}
                      </span>
                      <span className="text-[11px] font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
                        {p.category}
                      </span>
                    </div>

                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${p.status === 'In Progress' ? 'bg-blue-100 text-gov-navy' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                      {p.status}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-gov-navy">{p.title}</h4>
                    <p className="text-xs text-gray-600 mt-1">{p.description}</p>
                  </div>

                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs space-y-1">
                    <div className="flex items-center justify-between text-gray-600">
                      <span>Location:</span>
                      <span className="font-semibold text-gray-800">{p.location_name}</span>
                    </div>
                    <div className="flex items-center justify-between text-gray-600">
                      <span>Citizen Endorsements:</span>
                      <span className="font-bold text-gov-red">{p.supports_count || 1} citizens</span>
                    </div>
                    <div className="flex items-center justify-between text-gray-600">
                      <span>Linked Child Grievances:</span>
                      <span className="font-mono font-bold text-gov-navy">{childComplaints.length} tickets</span>
                    </div>
                  </div>

                  {childComplaints.length > 0 && (
                    <div className="pt-2 border-t border-gray-100">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                        Linked Citizen Tickets:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {childComplaints.map(cc => (
                          <span key={cc.id} className="text-[10px] font-mono bg-blue-50 text-gov-navy px-2 py-0.5 rounded border border-blue-200">
                            {cc.complaint_number}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: SHIVAMOGGA WARD CLUSTER MAP & HEATMAP */}
      {activeTab === 'heatmap' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-gov-navy flex items-center gap-2">
                <Map className="w-5 h-5 text-gov-red" />
                <span>Shivamogga Municipal Jurisdiction Hotspot Visualizer</span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Spatial distribution of registered civic issues across City Municipal Corporation wards.
              </p>
            </div>
            <span className="text-xs font-mono bg-blue-50 text-gov-navy px-3 py-1 rounded-full border border-blue-200 font-bold">
              35 Municipal Wards
            </span>
          </div>

          {/* Interactive Cluster Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { ward: "Ward 12 - Ashoka Circle & B.H. Road", count: 2, severity: "High (Roads/Traffic)", status: "Critical" },
              { ward: "Ward 5 - Park Road & Durgigudi", count: 1, severity: "Moderate (Garbage)", status: "Active" },
              { ward: "Ward 18 - Vinobha Nagar Main & 8th Cross", count: 1, severity: "Moderate (Lighting)", status: "Active" },
              { ward: "Ward 15 - Jayanagar & Kuvempu Road", count: 1, severity: "High (Water Main)", status: "Under Repair" },
              { ward: "Ward 8 - Tilak Nagar & Basavanagudi", count: 0, severity: "Low", status: "Clear" },
              { ward: "Ward 1 - Gandhi Park Area", count: 0, severity: "Low", status: "Clear" },
            ].map((w, idx) => (
              <div key={idx} className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-2 hover:border-gov-navy/40 transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gov-navy">{w.ward.split(' - ')[0]}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${w.count >= 2 ? 'bg-red-100 text-red-800' : w.count === 1 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                    {w.status}
                  </span>
                </div>
                <p className="text-xs font-semibold text-gray-700">{w.ward.split(' - ')[1]}</p>
                <div className="flex items-center justify-between text-[11px] text-gray-500 pt-2 border-t border-gray-200">
                  <span>Grievances: <strong>{w.count}</strong></span>
                  <span className="text-gray-400">{w.severity}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-200 text-xs text-gov-navy flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-gov-red" />
              <span>Priority ward allocation algorithm optimizes maintenance vehicle routing based on GPS coordinates.</span>
            </div>
            <a
              href="https://www.google.com/maps?q=13.9299,75.5681"
              target="_blank"
              rel="noreferrer"
              className="font-bold text-gov-red hover:underline flex items-center gap-1 shrink-0"
            >
              <span>Shivamogga GIS Map</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Admin Complaint Detail Modal / Drawer */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto border border-gray-200 shadow-2xl p-6 sm:p-8 space-y-6">

            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-gray-100">
              <div>
                <span className="font-mono text-xs font-bold text-gov-navy bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                  {selectedComplaint.complaint_number}
                </span>
                <h2 className="text-xl font-extrabold text-gov-navy mt-2">
                  {selectedComplaint.title}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Citizen: {selectedComplaint.citizen_name || 'Ramesh Gowda'} &bull; Registered: {new Date(selectedComplaint.created_at).toLocaleString('en-IN')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => generateComplaintPDF(selectedComplaint)}
                  className="px-3.5 py-1.5 rounded-xl bg-karnataka-gold text-gov-navy text-xs font-bold transition flex items-center gap-1.5 shadow-sm hover:brightness-110"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF Report</span>
                </button>
                <button
                  onClick={() => setSelectedComplaint(null)}
                  className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content Body */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: Image, Location & AI Telemetry */}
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
                        <span>Satellite Map</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                {selectedComplaint.ai_predicted_category && (
                  <div className="bg-blue-50/70 p-3.5 rounded-xl border border-blue-200 text-xs flex justify-between items-center">
                    <div>
                      <p className="font-bold text-gov-navy">AI Neural Prediction</p>
                      <p className="text-[11px] text-gray-600">Category: {selectedComplaint.ai_predicted_category}</p>
                    </div>
                    {typeof selectedComplaint.ai_confidence === 'number' && (
                      <span className="font-bold text-gov-navy bg-white px-2 py-1 rounded shadow-xs border border-blue-200">
                        {Math.round(selectedComplaint.ai_confidence * 100)}% Match
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Update Status & Parent Linking */}
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Citizen Complaint Statement
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-line bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                    {selectedComplaint.description}
                  </p>
                </div>

                {/* Parent Issue Linking Section (Phase 4 requirement) */}
                <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-300 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-950 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-gov-red" />
                      <span>Parent Issue Cluster Management</span>
                    </span>
                    {selectedComplaint.parent_issue_id && (
                      <span className="font-mono text-[10px] font-bold text-gov-red">
                        #{selectedComplaint.parent_issue_id}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={selectedParentToLink}
                      onChange={(e) => setSelectedParentToLink(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs bg-white"
                    >
                      <option value="">-- Select Parent Issue to Link --</option>
                      {parentIssues.map(p => (
                        <option key={p.issue_number} value={p.issue_number}>
                          {p.issue_number} - {p.title.slice(0, 30)}...
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleLinkToParent}
                      className="px-2.5 py-1.5 bg-gov-navy text-white text-[11px] font-bold rounded-lg hover:bg-gov-navy-light"
                    >
                      Link
                    </button>

                    {selectedComplaint.parent_issue_id && (
                      <button
                        type="button"
                        onClick={handleUnlinkFromParent}
                        className="px-2 py-1.5 bg-gray-200 text-gray-700 text-[11px] font-bold rounded-lg hover:bg-gray-300"
                        title="Unlink"
                      >
                        <Unlink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <form onSubmit={handleUpdateStatus} className="space-y-4 pt-2 border-t border-gray-100">
                  <h4 className="text-xs font-bold text-gov-navy uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-gov-red" />
                    <span>CDO Action & Ward Dispatch</span>
                  </h4>

                  {/* Status Dropdown */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Resolution Status
                    </label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-gov-navy"
                    >
                      <option value="Pending">Pending Review</option>
                      <option value="In Progress">In Progress (Field Team Dispatched)</option>
                      <option value="Resolved">Resolved (Work Completed)</option>
                    </select>
                  </div>

                  {/* Administrative Remarks */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      CDO Remarks & Ward Order
                    </label>
                    <textarea
                      rows={3}
                      value={adminRemarks}
                      onChange={(e) => setAdminRemarks(e.target.value)}
                      placeholder="e.g. Dispatched Ward 12 PWD repair crew; work estimated for completion within 24h."
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-gov-navy"
                      required
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={updating}
                      className="flex-1 py-2.5 rounded-xl bg-gov-navy hover:bg-gov-navy-light text-white font-bold text-xs shadow transition flex items-center justify-center gap-1.5 border border-karnataka-gold/30"
                    >
                      <Save className="w-4 h-4 text-karnataka-gold" />
                      <span>{updating ? 'Saving Changes...' : 'Save & Notify Citizen'}</span>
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
export default AdminDashboardPage;

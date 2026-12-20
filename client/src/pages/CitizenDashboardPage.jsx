import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import {
  getComplaintsForCitizen,
  getParentIssues,
  supabase,
  isSupabaseConfigured,
  dedupeComplaints,
  fetchComplaintsFromSupabase,
  subscribeToComplaintChanges
} from '../services/supabase';
import {
  PlusCircle,
  Search,
  Filter,
  Clock,
  CheckCircle2,
  AlertCircle,
  MapPin,
  ArrowRight,
  FileText,
  Calendar,
  Eye,
  RefreshCw,
  Layers,
  ThumbsUp,
  Building2,
  ShieldCheck
} from 'lucide-react';

export const CitizenDashboardPage = () => {
  const { user } = useAuth();
  const { error: toastError } = useToast();
  const { language } = useLanguage();
  const [complaints, setComplaints] = useState([]);
  const [parentIssues, setParentIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    if (!user?.id) {
      setComplaints([]);
      setLoading(false);
      return;
    }
    fetchMyComplaints();
    setParentIssues(getParentIssues());

    const unsubRealtime = isSupabaseConfigured
      ? subscribeToComplaintChanges({
        channelName: `citizen-${user.id}`,
        onChange: () => {
          fetchMyComplaints({ silent: true });
        }
      })
      : () => { };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchMyComplaints({ silent: true });
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (typeof unsubRealtime === 'function') unsubRealtime();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [user?.id]);

  const fetchMyComplaints = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      if (isSupabaseConfigured && supabase && user?.id) {
        const records = await fetchComplaintsFromSupabase({
          role: 'citizen',
          userId: user.id
        });
        setComplaints(dedupeComplaints(records));
      } else {
        loadLocalComplaints();
      }
    } catch (err) {
      console.error("Error loading citizen complaints:", err);
      if (isSupabaseConfigured) {
        if (!silent) {
          toastError(`Failed to sync your complaints from Supabase: ${err.message || 'Database error'}`);
        }
      } else {
        loadLocalComplaints();
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadLocalComplaints = () => {
    if (!user) {
      setComplaints([]);
      return;
    }
    // Strict isolation: Citizen only accesses their own dedicated bucket
    const mine = getComplaintsForCitizen(user.id, user.email);
    setComplaints(mine);
  };

  // Metrics
  const total = complaints.length;
  const pending = complaints.filter(c => c.status === 'Pending').length;
  const inProgress = complaints.filter(c => c.status === 'In Progress').length;
  const resolved = complaints.filter(c => c.status === 'Resolved').length;

  // Filtered complaints
  const filtered = complaints.filter(c => {
    const matchesSearch =
      c.complaint_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.location_name.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = selectedStatus === 'All' || c.status === selectedStatus;
    const matchesCategory = selectedCategory === 'All' || c.category === selectedCategory;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Welcome & Action Header with Karnataka styling */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-md">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-gov-navy text-xs font-bold uppercase tracking-wider mb-2 border border-blue-200">
            <ShieldCheck className="w-3.5 h-3.5 text-gov-red" />
            <span>{language === 'kn' ? 'ನಾಗರಿಕ ವೈಯಕ್ತಿಕ ಪೋರ್ಟಲ್' : 'Citizen Grievance Workspace'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gov-navy mt-1">
            {language === 'kn' ? `ಸ್ವಾಗತ, ${user?.full_name || 'ನಾಗರಿಕರು'}` : `Welcome back, ${user?.full_name || 'Citizen'}`}
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            {language === 'kn'
              ? 'ಶಿವಮೊಗ್ಗ ನಗರದಲ್ಲಿ ನೀವು ಸಲ್ಲಿಸಿದ ಕುಂದುಕೊರತೆಗಳ ಪ್ರಗತಿ ಮತ್ತು ಪರಿಹಾರ ಸ್ಥಿತಿ.'
              : 'Secure, isolated tracking of your filed grievances across Shivamogga city municipal wards.'}
          </p>
        </div>

        <Link
          to="/report"
          className="px-5 py-3 rounded-xl bg-gov-red hover:bg-red-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 border border-karnataka-gold/30 shrink-0"
        >
          <PlusCircle className="w-4 h-4 text-karnataka-gold" />
          <span>{language === 'kn' ? 'ಹೊಸ ದೂರು ದಾಖಲಿಸಿ' : 'Report New Grievance'}</span>
        </Link>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            {language === 'kn' ? 'ಒಟ್ಟು ದೂರುಗಳು' : 'Total Grievances'}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gov-navy mt-2 font-mono">{total}</div>
          <span className="text-[11px] text-gray-400">Filed by this account</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
          <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">
            {language === 'kn' ? 'ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ' : 'Pending Review'}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 mt-2 font-mono">{pending}</div>
          <span className="text-[11px] text-gray-400">Awaiting ward assignment</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
          <span className="text-xs font-bold text-gov-navy uppercase tracking-wider">
            {language === 'kn' ? 'ಪ್ರಗತಿಯಲ್ಲಿದೆ' : 'In Progress'}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gov-navy mt-2 font-mono">{inProgress}</div>
          <span className="text-[11px] text-gray-400">Field work active</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
          <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
            {language === 'kn' ? 'ಪರಿಹರಿಸಲಾಗಿದೆ' : 'Resolved'}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 mt-2 font-mono">{resolved}</div>
          <span className="text-[11px] text-gray-400">Successfully closed</span>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by ticket number, title, or ward..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-300 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-gov-navy"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <button
            onClick={fetchMyComplaints}
            className="p-2 rounded-xl border border-gray-300 text-gray-600 hover:bg-gray-100 transition"
            title="Refresh list"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Complaints List Table / Cards */}
      {loading ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-200">
          <div className="w-8 h-8 border-3 border-gov-navy border-t-karnataka-gold rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-xs text-gray-500 font-semibold">Loading your grievance records...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-200 space-y-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-gov-navy mx-auto flex items-center justify-center font-bold">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-gray-800">
            {searchTerm || selectedStatus !== 'All' ? 'No matching complaints found' : 'No Grievances Registered Yet'}
          </h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            {searchTerm || selectedStatus !== 'All'
              ? 'Try adjusting your search filters.'
              : 'You have not reported any civic issues yet. Click below to submit your first report.'}
          </p>
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gov-navy text-white text-xs font-bold hover:bg-gov-navy-light transition mt-2"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Report Issue Now</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((cmp) => (
            <div
              key={cmp.id || cmp.complaint_number}
              className="bg-white rounded-2xl p-5 border border-gray-200 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4 flex-1">
                {cmp.image_url ? (
                  <img
                    src={cmp.image_url}
                    alt="Proof"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-gray-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-gray-100 border border-dashed border-gray-300 flex items-center justify-center text-gray-400 shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                )}

                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-gov-navy">
                      {cmp.complaint_number}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                      {cmp.category}
                    </span>
                    {cmp.parent_issue_id && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                        <Layers className="w-3 h-3 text-gov-red" />
                        <span>Parent: {cmp.parent_issue_id}</span>
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-sm text-gray-900 leading-snug">
                    {cmp.title}
                  </h3>

                  <p className="text-xs text-gray-500 line-clamp-1">
                    {cmp.description}
                  </p>

                  <div className="flex items-center gap-4 text-[11px] text-gray-400 pt-1">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-gov-red" />
                      <span className="truncate max-w-[200px]">{cmp.location_name}</span>
                    </span>
                    <span>&bull;</span>
                    <span>{new Date(cmp.created_at).toLocaleDateString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Status and Action */}
              <div className="flex md:flex-col items-center md:items-end justify-between md:justify-center gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-gray-100 shrink-0">
                <span className={`text-xs font-bold px-3 py-1 rounded-full ${cmp.status === 'Resolved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : cmp.status === 'In Progress'
                      ? 'bg-blue-100 text-gov-navy'
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                  {cmp.status}
                </span>

                <Link
                  to={`/track?ref=${encodeURIComponent(cmp.complaint_number)}`}
                  className="text-xs font-bold text-gov-red hover:underline flex items-center gap-1 mt-1"
                >
                  <span>Track Live</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Neighborhood Civic Issues Awareness Card */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gov-navy text-karnataka-gold flex items-center justify-center font-bold">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-gov-navy">
              {language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ನಗರ ಸಮುದಾಯ ಸಮಸ್ಯೆಗಳ ಜಾಲ' : 'Shivamogga Neighborhood Issue Awareness'}
            </h3>
            <p className="text-xs text-gray-600">
              Check active community issues in your ward before reporting to avoid duplicate grievance tickets.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {parentIssues.slice(0, 2).map((p) => (
            <div key={p.issue_number} className="bg-white p-3.5 rounded-xl border border-blue-100 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-gov-red">{p.issue_number}</span>
                <span className="text-[10px] font-semibold text-gray-500">{p.status}</span>
              </div>
              <p className="font-bold text-gray-900 truncate">{p.title}</p>
              <div className="flex items-center justify-between text-gray-500 text-[11px] pt-1">
                <span>{p.location_name}</span>
                <Link to={`/track?ref=${p.issue_number}`} className="text-gov-red font-bold hover:underline">
                  Support &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
export default CitizenDashboardPage;

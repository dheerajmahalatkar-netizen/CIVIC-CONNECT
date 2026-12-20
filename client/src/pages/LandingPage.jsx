import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { 
  Sparkles, 
  ArrowRight, 
  ShieldCheck, 
  Clock, 
  MapPin, 
  CheckCircle, 
  Camera, 
  BrainCircuit, 
  TrendingUp, 
  Users, 
  AlertTriangle,
  Lightbulb,
  Droplets,
  Trash2,
  Construction,
  Search,
  Building2,
  PhoneCall,
  Flame,
  CheckCircle2,
  Layers,
  ThumbsUp,
  LogIn,
  UserCheck,
  LogOut
} from 'lucide-react';
import { getStoredComplaints, getParentIssues } from '../services/supabase';

export const LandingPage = () => {
  const { language, t } = useLanguage();
  const { user, isCouncillor, isAdmin, logout } = useAuth();
  const [quickRef, setQuickRef] = useState('');
  const navigate = useNavigate();

  const complaints = getStoredComplaints();
  const parentIssues = getParentIssues();
  const totalReported = complaints.length;
  const resolvedCount = complaints.filter(c => c.status === 'Resolved').length;
  const inProgressCount = complaints.filter(c => c.status === 'In Progress').length;
  const pendingCount = complaints.filter(c => c.status === 'Pending').length;

  const handleQuickTrack = (e) => {
    e.preventDefault();
    if (quickRef.trim()) {
      navigate(`/track?ref=${encodeURIComponent(quickRef.trim())}`);
    }
  };

  const departmentsList = [
    {
      code: "PWD",
      name: "Public Works Department (PWD)",
      kannada: "ಲೋಕೋಪಯೋಗಿ ಇಲಾಖೆ (ರಸ್ತೆಗಳು)",
      domain: "Road damage, potholes, footpath defects",
      sla: "24-48 Hours",
      color: "border-l-4 border-amber-500",
      icon: <Construction className="w-5 h-5 text-amber-600" />
    },
    {
      code: "SWM",
      name: "Solid Waste Management (SWM)",
      kannada: "ಘನತ್ಯಾಜ್ಯ ನಿರ್ವಹಣಾ ಕೋಶ",
      domain: "Garbage overflow, illegal dumps, street sweeping",
      sla: "12-24 Hours",
      color: "border-l-4 border-emerald-500",
      icon: <Trash2 className="w-5 h-5 text-emerald-600" />
    },
    {
      code: "KUWSDB-UGD",
      name: "Underground Drainage (KUWSDB)",
      kannada: "ಒಳಚರಂಡಿ ಮತ್ತು ನೈರ್ಮಲ್ಯ ಮಂಡಳಿ",
      domain: "Sewage overflow, manhole blockages, backflow",
      sla: "24 Hours",
      color: "border-l-4 border-rose-500",
      icon: <AlertTriangle className="w-5 h-5 text-rose-600" />
    },
    {
      code: "MESCOM",
      name: "MESCOM Electrical Operations",
      kannada: "ಮೆಸ್ಕಾಂ ವಿದ್ಯುತ್ & ಬೀದಿದೀಪ ವಿಭಾಗ",
      domain: "Non-functional streetlights, exposed cables",
      sla: "12-24 Hours",
      color: "border-l-4 border-blue-500",
      icon: <Lightbulb className="w-5 h-5 text-blue-600" />
    },
    {
      code: "KUWSDB-WATER",
      name: "Water Supply Works Cell",
      kannada: "ಕುಡಿಯುವ ನೀರು ಸರಬರಾಜು ಕೋಶ",
      domain: "Main pipeline burst, low pressure, valve leakage",
      sla: "12-36 Hours",
      color: "border-l-4 border-cyan-500",
      icon: <Droplets className="w-5 h-5 text-cyan-600" />
    },
    {
      code: "HEALTH",
      name: "Public Health & Sanitation",
      kannada: "ಸಾರ್ವಜನಿಕ ಆರೋಗ್ಯ & ನಗರ ನೈರ್ಮಲ್ಯ",
      domain: "Mosquito fogging, public toilets, stray hazard",
      sla: "48 Hours",
      color: "border-l-4 border-purple-500",
      icon: <ShieldCheck className="w-5 h-5 text-purple-600" />
    }
  ];

  const steps = [
    {
      step: "01",
      title: language === 'kn' ? "ಛಾಯಾಚಿತ್ರ ಅಪ್‌ಲೋಡ್" : "Snap & Upload Photo",
      desc: language === 'kn' ? "ಸಮಸ್ಯೆಯ ಸ್ಪಷ್ಟ ಫೋಟೋ ತೆಗೆದುಕೊಳ್ಳಿ. ಜಿಪಿಎಸ್ ಆಟೋಮ್ಯಾಟಿಕ್ ಆಗಿ ಸ್ಥಳ ಟ್ಯಾಗ್ ಮಾಡುತ್ತದೆ." : "Capture a clear photo of the civic issue. High-accuracy GPS coordinates are geotagged automatically.",
      icon: <Camera className="w-6 h-6 text-gov-red" />
    },
    {
      step: "02",
      title: language === 'kn' ? "ಕ್ಲಿಪ್ (CLIP) ಎಐ ವಿಶ್ಲೇಷಣೆ" : "Neural CLIP AI Classification",
      desc: language === 'kn' ? "ಪೂರ್ವ-ತರಬೇತಿ ಪಡೆದ ಎಐ ಇಮೇಜ್ ಮಾಡೆಲ್ ಸಮಸ್ಯೆಯ ವರ್ಗವನ್ನು ನಿಖರವಾಗಿ ಗುರುತಿಸುತ್ತದೆ." : "Pretrained CLIP Vision Transformer recognizes visual telemetry without random guessing.",
      icon: <BrainCircuit className="w-6 h-6 text-gov-navy" />
    },
    {
      step: "03",
      title: language === 'kn' ? "ನಕಲು ಪತ್ತೆ & ಇಲಾಖೆ ಹಂಚಿಕೆ" : "Multi-Signal Duplicate Check",
      desc: language === 'kn' ? "ಇದೇ ಸಮಸ್ಯೆ ಮೊದಲೇ ವರದಿಯಾಗಿದ್ದರೆ ನೇರವಾಗಿ ಬೆಂಬಲಿಸಲು (Endorse) ನಾಗರಿಕರಿಗೆ ಅವಕಾಶ." : "Detects nearby reports within 200m; merge or endorse existing parent tickets seamlessly.",
      icon: <Layers className="w-6 h-6 text-karnataka-gold" />
    },
    {
      step: "04",
      title: language === 'kn' ? "ನೈಜ ಸಮಯದ ಪರಿಹಾರ ಟ್ರ್ಯಾಕಿಂಗ್" : "Live SLA-Tracked Resolution",
      desc: language === 'kn' ? "ವಾರ್ಡ್ ಇಂಜಿನಿಯರ್ ಪರಿಶೀಲನೆ ಮತ್ತು ಕಾಮಗಾರಿ ಮುಕ್ತಾಯದವರೆಗೆ ನೇರ ಟೈಮ್‌ಲೈನ್ ನೋಡಿ." : "Track progress, field officer remarks, and verified resolution proofs with municipal SLA guarantees.",
      icon: <CheckCircle className="w-6 h-6 text-emerald-600" />
    }
  ];

  return (
    <div className="space-y-16 pb-16">
      
      {/* Full-Screen Karnataka Palace Hero Section with Grand State Emblem */}
      <section className="relative min-h-[92vh] flex items-center justify-center text-white overflow-hidden border-b-4 border-karnataka-gold">
        {/* Full-Screen High-Resolution Mysore Palace Background - Enhanced Brightness & Visibility */}
        <div className="absolute inset-0 z-0">
          <img 
            src="/karnataka-palace.png" 
            alt="Mysore Palace, Karnataka" 
            className="w-full h-full object-cover object-center filter saturate-150 brightness-95 scale-100 transition-transform duration-1000"
          />
          {/* Elegant Scrim Overlay: Allows Palace Architecture, Golden Domes, and Garden to be clearly visible while keeping text crisp */}
          <div className="absolute inset-0 bg-gradient-to-r from-gov-navy/90 via-gov-navy/70 to-gov-navy/40"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-gov-navy/95 via-transparent to-gov-navy/40"></div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 relative z-10 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            {/* Left Column: Heading, Search & Call-to-Action */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Official Karnataka Government Header Crest Pill */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-gov-navy/85 backdrop-blur-md border border-karnataka-gold/60 shadow-xl">
                  <img 
                    src="/karnataka-emblem.png" 
                    alt="Official Emblem of Government of Karnataka" 
                    className="w-9 h-9 object-contain filter brightness-110 drop-shadow"
                  />
                  <div>
                    <span className="text-xs font-black tracking-wider uppercase text-karnataka-gold block leading-tight">
                      {language === 'kn' ? 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ' : 'Government of Karnataka'}
                    </span>
                    <span className="text-[11px] text-gray-200 font-medium block">
                      {language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ' : 'Shivamogga City Municipal Corporation'}
                    </span>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-karnataka-red/40 backdrop-blur-md border border-karnataka-red text-white text-xs font-bold shadow-lg">
                  <span className="w-2.5 h-2.5 rounded-full bg-karnataka-gold animate-pulse"></span>
                  <span>Smart Civic Governance 2.0</span>
                </div>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight drop-shadow-xl">
                {language === 'kn' ? (
                  <>
                    ಶಿವಮೊಗ್ಗ ನಗರದ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳಿಗೆ{' '}
                    <span className="text-karnataka-gold underline decoration-karnataka-red decoration-4">
                      ಬುದ್ಧಿವಂತ ಎಐ ಪರಿಹಾರ
                    </span>
                  </>
                ) : (
                  <>
                    Empowering Shivamogga with{' '}
                    <span className="text-karnataka-gold underline decoration-karnataka-red decoration-4">
                      Intelligent Civic Governance
                    </span>
                  </>
                )}
              </h1>

              <p className="text-sm sm:text-base text-gray-100 leading-relaxed max-w-2xl drop-shadow-md">
                {language === 'kn'
                  ? 'ರಸ್ತೆ ಗುಂಡಿ, ತ್ಯಾಜ್ಯ ಸಂಗ್ರಹಣೆ, ಬೀದಿದೀಪ ಹಾಗೂ ಕುಡಿಯುವ ನೀರಿನ ಸೋರಿಕೆಗಳ ಛಾಯಾಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. ನಮ್ಮ ನೈಜ ಕಂಪ್ಯೂಟರ್ ವಿಷನ್ ಎಐ ತಕ್ಷಣವೇ ಸಂಬಂಧಪಟ್ಟ ಇಲಾಖೆಗೆ ವರ್ಗಾಯಿಸುತ್ತದೆ.'
                  : 'Report civic infrastructure defects with genuine CLIP Zero-Shot AI visual classification, real-time spatial duplicate detection, and automated departmental routing across Shivamogga wards.'}
              </p>

              {/* Primary Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  to="/report"
                  className="px-7 py-4 rounded-2xl bg-karnataka-red hover:bg-red-700 text-white font-black text-sm shadow-2xl hover:shadow-red-500/40 transition-all flex items-center justify-center gap-2.5 border-2 border-karnataka-gold/60 hover:scale-[1.03]"
                >
                  <span>{language === 'kn' ? 'ಹೊಸ ದೂರು ದಾಖಲಿಸಿ' : 'Report an Issue Now'}</span>
                  <ArrowRight className="w-4 h-4 text-karnataka-gold" />
                </Link>

                <Link
                  to="/track"
                  className="px-7 py-4 rounded-2xl bg-gov-navy/85 hover:bg-gov-navy text-white font-bold text-sm backdrop-blur-md border border-white/30 transition-all flex items-center justify-center gap-2 shadow-xl hover:scale-[1.02]"
                >
                  <Search className="w-4 h-4 text-karnataka-gold" />
                  <span>{language === 'kn' ? 'ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ' : 'Track Existing Ticket'}</span>
                </Link>
              </div>

              {/* Quick Tracker input form */}
              <div className="pt-2 max-w-lg">
                <form onSubmit={handleQuickTrack} className="flex items-center gap-2 bg-gov-navy/85 backdrop-blur-md p-2 rounded-2xl border border-white/25 shadow-xl">
                  <input
                    type="text"
                    value={quickRef}
                    onChange={(e) => setQuickRef(e.target.value)}
                    placeholder="Quick search ticket: CC-SHIV-2026-1001"
                    className="flex-1 bg-transparent px-3 py-2 text-xs text-white placeholder-gray-300 focus:outline-none font-mono"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-karnataka-gold text-gov-navy font-black text-xs rounded-xl hover:brightness-110 transition shrink-0 shadow-md"
                  >
                    Track
                  </button>
                </form>
              </div>

            </div>

            {/* Right Column: Premium Login Panel & Live Telemetry */}
            <div className="lg:col-span-5 space-y-5">
              
              {/* Premium CivicConnect Login Panel */}
              <div className="bg-gov-navy/85 backdrop-blur-md rounded-3xl p-6 border-2 border-karnataka-gold/70 shadow-2xl space-y-4 text-left">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <img 
                      src="/karnataka-emblem.png" 
                      alt="Karnataka Emblem" 
                      className="w-7 h-7 object-contain filter drop-shadow"
                    />
                    <span className="text-[10px] font-mono font-bold bg-karnataka-red text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {language === 'kn' ? 'ನಾಗರಿಕ ಸೇವಾ ಪ್ರವೇಶ' : 'Civic Access Portal'}
                    </span>
                  </div>
                  <span className="text-[10px] text-karnataka-gold font-bold uppercase tracking-wider flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>CMC Auth</span>
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-black text-white tracking-tight uppercase">
                    {language === 'kn' ? 'ಸಿವಿಕ್‌ಕನೆಕ್ಟ್‌ಗೆ ಸುಸ್ವಾಗತ' : 'WELCOME TO CIVICCONNECT'}
                  </h3>
                  <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                    {language === 'kn'
                      ? 'ನಿಮ್ಮ ಖಾತೆಯ ಮೂಲಕ ಪಾಲಿಕಾ ಸೇವೆಗಳನ್ನು ಪ್ರವೇಶಿಸಿ ಮತ್ತು ದೂರುಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.'
                      : 'Access your civic services through your account.'}
                  </p>
                </div>

                {user ? (
                  /* Authenticated User Session View */
                  <div className="space-y-3 pt-1">
                    <div className="bg-black/40 p-3 rounded-2xl border border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-karnataka-gold text-gov-navy flex items-center justify-center font-bold text-sm shadow">
                          {user.full_name ? user.full_name[0] : 'U'}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white leading-tight">
                            {user.full_name || 'Citizen'}
                          </div>
                          <div className="text-[10px] text-gray-300">
                            {user.email}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-karnataka-gold/20 text-karnataka-gold uppercase border border-karnataka-gold/40">
                        {user.role === 'admin' ? 'CDO' : user.role || 'citizen'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Link
                        to={isAdmin ? '/admin' : isCouncillor ? '/councillor' : '/dashboard'}
                        className="py-2.5 px-3 rounded-xl bg-karnataka-gold text-gov-navy font-bold text-xs flex items-center justify-center gap-1.5 hover:brightness-110 transition shadow-md"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{language === 'kn' ? 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'My Portal'}</span>
                      </Link>
                      <button
                        onClick={logout}
                        className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition border border-white/20"
                      >
                        <LogOut className="w-3.5 h-3.5 text-gov-red" />
                        <span>{language === 'kn' ? 'ಸೈನ್ ಔಟ್' : 'Sign Out'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Guest / Login & Registration View */
                  <div className="space-y-3 pt-1">
                    <Link
                      to="/login"
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-karnataka-gold via-amber-400 to-karnataka-gold text-gov-navy font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 hover:scale-[1.02] transition border border-amber-300"
                    >
                      <LogIn className="w-4 h-4 text-gov-navy" />
                      <span>{language === 'kn' ? 'ಲಾಗಿನ್ / ಸೈನ್ ಇನ್' : 'Login / Sign In'}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-gov-navy" />
                    </Link>

                    <div className="flex items-center justify-between text-xs text-gray-300 pt-1">
                      <span>{language === 'kn' ? 'ಹೊಸ ನಾಗರಿಕರೇ?' : 'New Citizen?'}</span>
                      <Link
                        to="/register"
                        className="text-karnataka-gold font-bold hover:underline flex items-center gap-1"
                      >
                        <span>{language === 'kn' ? 'ಖಾತೆ ರಚಿಸಿ / ನೋಂದಣಿ' : 'Create Account / Register'}</span>
                        <ArrowRight className="w-3 h-3 text-karnataka-gold" />
                      </Link>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-gray-300">
                  <span className="flex items-center gap-1.5 text-karnataka-gold font-semibold text-[10px]">
                    <ShieldCheck className="w-3.5 h-3.5 text-karnataka-gold" />
                    <span>Citizen • Councillor • CDO</span>
                  </span>
                  <span className="font-mono text-[10px] text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                    SSL Verified
                  </span>
                </div>
              </div>

              {/* Telemetry Card */}
              <div className="bg-gov-navy/85 backdrop-blur-md rounded-3xl p-5 sm:p-6 border border-white/20 shadow-2xl space-y-4">
                
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-karnataka-gold text-gov-navy flex items-center justify-center font-bold shadow-md">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm text-white">Shivamogga CMC Telemetry</h3>
                      <p className="text-[11px] text-gray-300">Live Ward Resolution Metrics</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-emerald-500/30 text-emerald-300 border border-emerald-400/50 font-mono px-2 py-0.5 rounded-full font-bold">
                    ● Real-Time
                  </span>
                </div>

                {/* 4 Quick KPI Tiles */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-black/40 p-3 rounded-2xl border border-white/10 shadow-inner">
                    <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider">Total Filed</span>
                    <div className="text-2xl font-black text-white mt-0.5 font-mono">{totalReported}</div>
                    <span className="text-[10px] text-gray-400">All 35 wards</span>
                  </div>

                  <div className="bg-black/40 p-3 rounded-2xl border border-white/10 shadow-inner">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Resolved</span>
                    <div className="text-2xl font-black text-emerald-400 mt-0.5 font-mono">{resolvedCount}</div>
                    <span className="text-[10px] text-gray-400">Inspected & closed</span>
                  </div>

                  <div className="bg-black/40 p-3 rounded-2xl border border-white/10 shadow-inner">
                    <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">In Progress</span>
                    <div className="text-2xl font-black text-cyan-400 mt-0.5 font-mono">{inProgressCount}</div>
                    <span className="text-[10px] text-gray-400">Field work active</span>
                  </div>

                  <div className="bg-black/40 p-3 rounded-2xl border border-white/10 shadow-inner">
                    <span className="text-[10px] font-bold text-karnataka-gold uppercase tracking-wider">Parent Issues</span>
                    <div className="text-2xl font-black text-karnataka-gold mt-0.5 font-mono">{parentIssues.length}</div>
                    <span className="text-[10px] text-gray-400">Multi-citizen clusters</span>
                  </div>
                </div>

                <div className="p-2.5 bg-white/5 rounded-xl border border-white/10 text-[11px] text-gray-200 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-karnataka-gold shrink-0" />
                  <span>Integrated with Karnataka Public Grievance SLA Guarantee.</span>
                </div>

              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Official Municipal Departments Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-gov-navy text-xs font-bold uppercase tracking-wider mb-2">
              <Building2 className="w-3.5 h-3.5 text-gov-red" />
              <span>{language === 'kn' ? 'ನಗರ ಆಡಳಿತ ಇಲಾಖೆಗಳು' : 'Institutional Routing & SLAs'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gov-navy tracking-tight">
              {language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ನಗರ ಪಾಲಿಕೆ ವಿಭಾಗಗಳು' : 'Dedicated Municipal Action Cells'}
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Every complaint is automatically tagged to the corresponding statutory department with enforceable SLAs.
            </p>
          </div>

          <Link
            to="/report"
            className="text-xs font-bold text-gov-red hover:underline flex items-center gap-1 self-start md:self-auto"
          >
            <span>{language === 'kn' ? 'ದೂರು ಸಲ್ಲಿಸಿ' : 'Lodge a Complaint'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* 6 Department Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {departmentsList.map((dept) => (
            <div 
              key={dept.code}
              className={`bg-white rounded-2xl p-5 shadow-sm border border-gray-200 ${dept.color} hover:shadow-md transition-all group`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center border border-gray-200 group-hover:scale-105 transition-transform">
                  {dept.icon}
                </div>
                <span className="text-[10px] font-mono font-bold bg-gray-100 text-gov-navy px-2 py-0.5 rounded border border-gray-200">
                  SLA: {dept.sla}
                </span>
              </div>

              <h3 className="font-extrabold text-sm text-gov-navy group-hover:text-gov-red transition-colors">
                {language === 'kn' ? dept.kannada : dept.name}
              </h3>
              <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                {dept.code} &bull; Shivamogga Jurisdiction
              </p>
              <p className="text-xs text-gray-600 mt-2.5 leading-relaxed">
                {dept.domain}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it Works / 4-Step Process */}
      <section className="bg-gray-100/70 py-14 border-y border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-extrabold text-gov-red uppercase tracking-widest">
              {language === 'kn' ? 'ಕಾರ್ಯವಿಧಾನ' : 'Automated Workflow'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gov-navy tracking-tight mt-1">
              {language === 'kn' ? 'ದೂರು ದಾಖಲಿಸುವ ೪ ಹಂತಗಳು' : 'How CivicConnect 2.0 Operates'}
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-2">
              Combining genuine neural image recognition, spatial duplicate filtering, and official municipal coordination.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((st) => (
              <div 
                key={st.step}
                className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4 hover:shadow-md transition-all relative overflow-hidden"
              >
                <div className="text-3xl font-black text-gray-100 absolute top-3 right-4 font-mono select-none">
                  {st.step}
                </div>

                <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center border border-blue-100">
                  {st.icon}
                </div>

                <div>
                  <h3 className="font-bold text-sm text-gov-navy">{st.title}</h3>
                  <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">{st.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Active Parent Issues Awareness / Community Endorsement Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold uppercase tracking-wider mb-2 border border-amber-200">
              <Flame className="w-3.5 h-3.5 text-gov-red" />
              <span>{language === 'kn' ? 'ಪ್ರಮುಖ ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳು' : 'High-Priority Parent Issues'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gov-navy tracking-tight">
              {language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ವಾರ್ಡ್‌ಗಳಲ್ಲಿ ಚಾಲ್ತಿಯಲ್ಲಿರುವ ಸಮಸ್ಯೆಗಳು' : 'Active Community Issue Clusters'}
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Citizens can endorse existing issues to prevent duplicate ticket fatigue and expedite municipal budget allocation.
            </p>
          </div>

          <Link
            to="/report"
            className="px-4 py-2 rounded-xl bg-gov-navy text-white text-xs font-bold hover:bg-gov-navy-light transition flex items-center gap-1.5 self-start md:self-auto shadow-xs border border-karnataka-gold/30"
          >
            <span>{language === 'kn' ? 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ' : 'Report in Your Ward'}</span>
            <ArrowRight className="w-3.5 h-3.5 text-karnataka-gold" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {parentIssues.map((p) => (
            <div 
              key={p.issue_number}
              className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4 hover:border-gov-navy/40 transition"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-black text-gov-red bg-red-50 px-2 py-0.5 rounded border border-red-200">
                    {p.issue_number}
                  </span>
                  <span className="text-[11px] font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
                    {p.category}
                  </span>
                </div>

                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  p.status === 'In Progress' 
                    ? 'bg-blue-100 text-blue-800' 
                    : p.status === 'Resolved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {p.status}
                </span>
              </div>

              <div>
                <h4 className="font-bold text-sm text-gov-navy">{p.title}</h4>
                <p className="text-xs text-gray-600 mt-1 line-clamp-2">{p.description}</p>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-gov-red" />
                  <span className="truncate max-w-[200px]">{p.location_name}</span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-semibold text-gov-navy flex items-center gap-1">
                    <ThumbsUp className="w-3 h-3 text-gov-red" />
                    <span>{p.supports_count || 1} Citizens</span>
                  </span>
                  <Link
                    to={`/track?ref=${p.issue_number}`}
                    className="font-bold text-gov-red hover:underline"
                  >
                    View &rarr;
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Emergency Contact & Control Room strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-gov-navy to-gov-navy-light rounded-3xl p-6 sm:p-8 text-white border-2 border-karnataka-gold/60 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center md:text-left">
            <span className="text-xs font-bold text-karnataka-gold uppercase tracking-wider">
              24x7 Control Room & Urgent Grievance Desk
            </span>
            <h3 className="text-xl sm:text-2xl font-black">
              Experiencing a Hazardous Civic Emergency in Shivamogga?
            </h3>
            <p className="text-xs text-gray-300 max-w-xl">
              For live power line snapping, severe sewer backflow, or water main bursts, contact the municipal helpline immediately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="tel:08182222100"
              className="px-5 py-3 rounded-xl bg-karnataka-gold text-gov-navy font-black text-xs hover:brightness-110 transition flex items-center gap-2 shadow"
            >
              <PhoneCall className="w-4 h-4 text-gov-navy" />
              <span>08182 - 222100</span>
            </a>
            <a
              href="tel:1912"
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition border border-white/20 flex items-center gap-2"
            >
              <span>MESCOM 1912</span>
            </a>
          </div>
        </div>
      </section>

    </div>
  );
};
export default LandingPage;

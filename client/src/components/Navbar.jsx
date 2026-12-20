import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  Building2,
  Building,
  PlusCircle,
  Search,
  LayoutDashboard,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  User,
  MapPin,
  Sparkles,
  Languages,
  Check
} from 'lucide-react';

export const Navbar = () => {
  const { user, logout, isAdmin, switchRole, isSupabaseConnected } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdown, setProfileDropdown] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/');
    setMobileMenuOpen(false);
    setProfileDropdown(false);
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200 transition-all shadow-sm">
      {/* Karnataka Dual Flag Ribbon */}
      <div className="h-1 bg-gradient-to-r from-karnataka-red via-karnataka-gold to-karnataka-red"></div>

      {/* Top Institutional Header Bar */}
      <div className="bg-gov-navy text-gray-200 text-xs px-4 py-1.5 flex justify-between items-center tracking-wide">
        <div className="flex items-center gap-2 font-medium">
          <div className="w-5 h-5 shrink-0 flex items-center justify-center">
            <img
              src="/karnataka-emblem.png"
              alt="Official Government of Karnataka Emblem"
              className="w-full h-full object-contain filter brightness-125"
            />
          </div>
          <span className="hidden sm:inline font-semibold text-white">
            {language === 'kn' ? 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ' : 'Government of Karnataka'}
          </span>
          <span className="hidden sm:inline text-gray-400">&bull;</span>
          <span className="text-karnataka-gold font-medium">
            {language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ' : 'Shivamogga City Municipal Corporation'}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          {/* Bilingual Language Switcher (EN / ಕನ್ನಡ) */}
          <div className="flex items-center bg-white/10 rounded-full p-0.5 border border-white/20">
            <button
              onClick={() => setLanguage('en')}
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition-all ${language === 'en'
                  ? 'bg-karnataka-gold text-gov-navy shadow-xs'
                  : 'text-gray-300 hover:text-white'
                }`}
            >
              English
            </button>
            <button
              onClick={() => setLanguage('kn')}
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition-all ${language === 'kn'
                  ? 'bg-karnataka-gold text-gov-navy shadow-xs'
                  : 'text-gray-300 hover:text-white'
                }`}
            >
              ಕನ್ನಡ
            </button>
          </div>

          {/* Quick Role Switcher for Local Evaluators (Hidden in Cloud Sync mode) */}
          {!isSupabaseConnected ? (
            <div className="hidden md:flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded-md text-[11px] border border-white/15">
              <span className="text-gray-300">Role:</span>
              <button
                onClick={() => switchRole('citizen')}
                className={`px-1.5 rounded transition ${user?.role === 'citizen' ? 'bg-karnataka-red text-white font-bold' : 'text-gray-300 hover:text-white'
                  }`}
              >
                Citizen
              </button>
              <button
                onClick={() => switchRole('councillor')}
                className={`px-1.5 rounded transition ${user?.role === 'councillor' ? 'bg-karnataka-gold text-gov-navy font-bold' : 'text-gray-300 hover:text-white'
                  }`}
              >
                Councillor
              </button>
              <button
                onClick={() => switchRole('admin')}
                title="CDO – Concerned Department Officer"
                className={`px-1.5 rounded transition ${user?.role === 'admin' ? 'bg-karnataka-red text-white font-bold' : 'text-gray-300 hover:text-white'
                  }`}
              >
                CDO
              </button>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-1.5 bg-emerald-500/20 px-2.5 py-0.5 rounded-md text-[11px] border border-emerald-400/30 text-emerald-200 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Cloud Sync Active</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Brand Logo with Official Karnataka Government Emblem */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-xl bg-white border-2 border-karnataka-gold/80 flex items-center justify-center p-1.5 shadow-md group-hover:scale-105 transition-transform">
              <img
                src="/karnataka-emblem.png"
                alt="Official Government of Karnataka Emblem"
                className="w-full h-full object-contain filter drop-shadow-sm"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xl text-gov-navy tracking-tight">
                  Civic<span className="text-gov-red">Connect</span>
                </span>
                <span className="bg-karnataka-gold text-gov-navy text-[10px] font-black px-1.5 py-0.2 rounded font-mono">
                  2.0
                </span>
                <span className="bg-blue-100 text-gov-navy text-[9px] font-bold px-1.5 py-0.2 rounded-full border border-blue-200 uppercase">
                  AI
                </span>
              </div>
              <p className="text-[10px] font-semibold text-gray-500 -mt-0.5">
                {language === 'kn' ? 'ಶಿವಮೊಗ್ಗ ನಾಗರಿಕ ಕುಂದುಕೊರತೆ ನಿರ್ವಹಣಾ ವ್ಯವಸ್ಥೆ' : 'Shivamogga Grievance & Civic Portal'}
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            <Link
              to="/"
              className={`px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${isActive('/') ? 'text-gov-navy bg-gray-100 font-bold' : 'text-gray-600 hover:text-gov-navy hover:bg-gray-50'
                }`}
            >
              {language === 'kn' ? 'ಮುಖಪುಟ' : 'Home'}
            </Link>

            <Link
              to="/report"
              className={`px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-colors ${isActive('/report') ? 'text-white bg-gov-red font-bold shadow-xs' : 'text-gray-600 hover:text-gov-navy hover:bg-gray-50'
                }`}
            >
              <PlusCircle className={`w-4 h-4 ${isActive('/report') ? 'text-white' : 'text-gov-red'}`} />
              <span>{language === 'kn' ? 'ದೂರು ಸಲ್ಲಿಸಿ' : 'Report Issue'}</span>
            </Link>

            <Link
              to="/track"
              className={`px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-colors ${isActive('/track') ? 'text-gov-navy bg-gray-100 font-bold' : 'text-gray-600 hover:text-gov-navy hover:bg-gray-50'
                }`}
            >
              <Search className="w-4 h-4 text-gray-500" />
              <span>{language === 'kn' ? 'ದೂರು ಪರಿಶೀಲಿಸಿ' : 'Track Status'}</span>
            </Link>

            {user && (
              <Link
                to="/dashboard"
                className={`px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-colors ${isActive('/dashboard') ? 'text-gov-navy bg-gray-100 font-bold' : 'text-gray-600 hover:text-gov-navy hover:bg-gray-50'
                  }`}
              >
                <LayoutDashboard className="w-4 h-4 text-gray-500" />
                <span>{language === 'kn' ? 'ನನ್ನ ದೂರುಗಳು' : 'My Complaints'}</span>
              </Link>
            )}

            {user && (user.role === 'councillor' || user.role === 'representative') && (
              <Link
                to="/councillor"
                className={`px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-colors ${isActive('/councillor') ? 'text-gov-navy bg-karnataka-gold font-bold shadow-xs' : 'text-gov-navy hover:bg-amber-50'
                  }`}
              >
                <Building className="w-4 h-4 text-gov-red" />
                <span>{language === 'kn' ? 'ವಾರ್ಡ್ ಕೌನ್ಸಿಲರ್' : 'Councillor Desk'}</span>
              </Link>
            )}

            {user && isAdmin && (
              <Link
                to="/admin"
                className={`px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-colors ${isActive('/admin') ? 'text-white bg-gov-navy font-bold shadow-xs' : 'text-gov-navy hover:bg-blue-50'
                  }`}
              >
                <ShieldCheck className="w-4 h-4 text-karnataka-gold" />
                <span>{language === 'kn' ? 'ಸಿಡಿಒ – ಇಲಾಖಾಧಿಕಾರಿ' : 'CDO – Concerned Department Officer'}</span>
              </Link>
            )}
          </nav>

          {/* User Auth actions */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setProfileDropdown(!profileDropdown)}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-full border border-gray-200 hover:border-gray-300 bg-gray-50 text-xs font-semibold text-gov-navy transition"
                >
                  <div className="w-7 h-7 rounded-full bg-gov-navy text-white flex items-center justify-center font-bold text-xs">
                    {user.full_name ? user.full_name[0].toUpperCase() : 'U'}
                  </div>
                  <div className="text-left leading-tight hidden lg:block">
                    <span className="block font-bold truncate max-w-[120px]">{user.full_name || user.email}</span>
                    <span className="text-[10px] text-gray-500 capitalize">
                      {user.role === 'admin' ? 'CDO' : user.role}
                    </span>
                  </div>
                </button>

                {profileDropdown && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-200 py-2 z-50 animate-in fade-in">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-xs font-bold text-gov-navy">{user.full_name || 'Citizen'}</p>
                      <p className="text-[11px] text-gray-500 truncate">{user.email}</p>
                      <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gov-navy uppercase">
                        {user.role === 'admin' ? 'CDO (Concerned Dept Officer)' : `${user.role} Account`}
                      </span>
                    </div>

                    <Link
                      to="/dashboard"
                      onClick={() => setProfileDropdown(false)}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <LayoutDashboard className="w-4 h-4 text-gray-500" />
                      <span>{language === 'kn' ? 'ನನ್ನ ದೂರುಗಳು' : 'My Complaints'}</span>
                    </Link>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setProfileDropdown(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-gov-navy hover:bg-gray-50"
                      >
                        <ShieldCheck className="w-4 h-4 text-gov-red" />
                        <span>{language === 'kn' ? 'ಸಿಡಿಒ – ಕಂಟ್ರೋಲ್ ಸೆಂಟರ್' : 'CDO – Concerned Department Officer'}</span>
                      </Link>
                    )}

                    <div className="border-t border-gray-100 mt-1 pt-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{language === 'kn' ? 'ನಿರ್ಗಮಿಸಿ (Logout)' : 'Sign Out'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-gov-navy hover:bg-gray-100 transition"
                >
                  {language === 'kn' ? 'ಪ್ರವೇಶ (Sign In)' : 'Sign In'}
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-gov-navy text-white hover:bg-gov-navy-light transition shadow-sm border border-karnataka-gold/30"
                >
                  {language === 'kn' ? 'ನೋಂದಣಿ (Register)' : 'Register'}
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-gray-700 hover:bg-gray-100"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-3">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            {language === 'kn' ? 'ಮುಖಪುಟ' : 'Home'}
          </Link>
          <Link
            to="/report"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-xl text-sm font-semibold text-gov-red bg-red-50"
          >
            {language === 'kn' ? 'ದೂರು ಸಲ್ಲಿಸಿ (Report Issue)' : 'Report Issue'}
          </Link>
          <Link
            to="/track"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            {language === 'kn' ? 'ದೂರು ಪರಿಶೀಲಿಸಿ (Track Status)' : 'Track Status'}
          </Link>
          {user && (
            <Link
              to="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              {language === 'kn' ? 'ನನ್ನ ದೂರುಗಳು' : 'My Complaints'}
            </Link>
          )}
          {user && isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-xl text-sm font-semibold text-gov-navy bg-blue-50"
            >
              {language === 'kn' ? 'ಸಿಡಿಒ – ಇಲಾಖಾಧಿಕಾರಿ' : 'CDO – Concerned Department Officer'}
            </Link>
          )}

          <div className="pt-3 border-t border-gray-100">
            {user ? (
              <div className="space-y-2">
                <div className="text-xs text-gray-600 px-3">
                  Signed in as <span className="font-bold text-gov-navy">{user.full_name || user.email}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50 rounded-xl"
                >
                  {language === 'kn' ? 'ನಿರ್ಗಮಿಸಿ (Sign Out)' : 'Sign Out'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2 rounded-xl text-xs font-bold border border-gray-300 text-gov-navy"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2 rounded-xl text-xs font-bold bg-gov-navy text-white"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
export default Navbar;

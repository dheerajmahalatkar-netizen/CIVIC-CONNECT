import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Building2,
  Mail,
  Lock,
  ArrowRight,
  ShieldCheck,
  User,
  Sparkles,
  CheckCircle2
} from 'lucide-react';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleMode, setRoleMode] = useState('citizen'); // 'citizen' | 'councillor' | 'admin'
  const [loading, setLoading] = useState(false);

  const { login, switchRole, isSupabaseConnected } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const resolveDestination = (resolvedRole) => {
    const requestedPath = location.state?.from?.pathname;
    if (requestedPath && requestedPath !== '/login') return requestedPath;
    if (resolvedRole === 'admin') return '/admin';
    if (resolvedRole === 'councillor' || resolvedRole === 'representative') return '/councillor';
    return '/dashboard';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      error("Please fill in both email and password.");
      return;
    }

    setLoading(true);
    try {
      const authResult = await login(email, password, roleMode);
      const actualRole = authResult?.profile?.role || authResult?.user?.role || roleMode;
      success(`Welcome to CivicConnect!`);
      navigate(resolveDestination(actualRole), { replace: true });
    } catch (err) {
      console.error("Login failed:", err);
      error(err.message || "Invalid credentials. Please verify your details.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = (role) => {
    if (isSupabaseConnected) return;
    switchRole(role);
    success(`Logged in as Demo ${role === 'admin' ? 'CDO (Concerned Department Officer)' : role === 'councillor' ? 'Ward Councillor' : 'Citizen (Ramesh Gowda)'}`);
    navigate(resolveDestination(role));
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
      <div className="max-w-md w-full space-y-6">

        {/* Brand header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#142B4A] text-teal-400 mx-auto flex items-center justify-center shadow-md">
            <Building2 className="w-6 h-6" />
          </div>
          <h2 className="text-3xl font-extrabold text-[#142B4A] tracking-tight">
            Sign In to CivicConnect
          </h2>
          <p className="text-xs text-slate-500">
            Public Grievance Portal &bull; Shivamogga, Karnataka
          </p>
        </div>

        {/* Quick Demo Switcher for Local Offline Evaluators Only */}
        {!isSupabaseConnected && (
          <div className="bg-gradient-to-r from-teal-50 to-blue-50 p-4 rounded-2xl border border-teal-200 text-xs space-y-2.5 shadow-subtle">
            <div className="flex items-center gap-1.5 text-teal-800 font-bold">
              <Sparkles className="w-4 h-4 text-teal-600" />
              <span>Fast Evaluation Access (1-Click Demo)</span>
            </div>
            <p className="text-[11px] text-slate-600">
              Test citizen reporting, councillor review, or CDO departmental resolution in one click:
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleQuickDemoLogin('citizen')}
                className="py-2 px-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-[11px] shadow-sm flex items-center justify-center gap-1 transition"
              >
                <User className="w-3.5 h-3.5 text-teal-600" />
                <span>Citizen</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemoLogin('councillor')}
                className="py-2 px-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold text-[11px] shadow-sm flex items-center justify-center gap-1 transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                <span>Councillor</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemoLogin('admin')}
                className="py-2 px-2 rounded-xl bg-[#142B4A] hover:bg-navy-900 text-white font-bold text-[11px] shadow-sm flex items-center justify-center gap-1 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                <span>CDO</span>
              </button>
            </div>
          </div>
        )}

        {/* Form Card */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-premium space-y-5">
          {/* Role selector tabs */}
          <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-xl text-xs font-bold text-slate-600">
            <button
              type="button"
              onClick={() => setRoleMode('citizen')}
              className={`py-2 rounded-lg transition ${roleMode === 'citizen' ? 'bg-white text-[#142B4A] shadow-sm' : 'hover:text-slate-900'
                }`}
            >
              Citizen
            </button>
            <button
              type="button"
              onClick={() => setRoleMode('councillor')}
              className={`py-2 rounded-lg transition ${roleMode === 'councillor' ? 'bg-amber-500 text-white shadow-sm' : 'hover:text-slate-900'
                }`}
            >
              Councillor
            </button>
            <button
              type="button"
              onClick={() => setRoleMode('admin')}
              className={`py-2 rounded-lg transition ${roleMode === 'admin' ? 'bg-[#142B4A] text-white shadow-sm' : 'hover:text-slate-900'
                }`}
            >
              CDO Officer
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    roleMode === 'admin'
                      ? 'cdo@shivamoggacity.gov.in'
                      : roleMode === 'councillor'
                        ? 'councillor.ward12@shivamogga.gov.in'
                        : 'citizen@example.com'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow transition flex items-center justify-center gap-2"
            >
              <span>
                {loading
                  ? 'Authenticating...'
                  : `Sign In as ${roleMode === 'admin'
                    ? 'CDO Officer'
                    : roleMode === 'councillor'
                      ? 'Ward Councillor'
                      : 'Citizen'
                  }`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-2 text-center text-xs text-slate-500 border-t border-slate-100">
            Don't have an account yet?{' '}
            <Link to="/register" className="font-bold text-teal-600 hover:underline">
              Register as Citizen
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
};

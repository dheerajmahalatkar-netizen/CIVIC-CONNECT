import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';
import CivicAssistant from './components/CivicAssistant';

// Pages
import { LandingPage } from './pages/LandingPage';
import { ReportIssuePage } from './pages/ReportIssuePage';
import { TrackComplaintPage } from './pages/TrackComplaintPage';
import { CitizenDashboardPage } from './pages/CitizenDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CouncillorDashboardPage } from './pages/CouncillorDashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

export function App() {
  return (
    <Router>
      <LanguageProvider>
        <AuthProvider>
          <ToastProvider>
            <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#1E293B] relative">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/track" element={<TrackComplaintPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

                  {/* Protected Citizen Routes */}
                  <Route
                    path="/report"
                    element={
                      <ProtectedRoute>
                        <ReportIssuePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <CitizenDashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Protected Councillor / Ward Representative Console */}
                  <Route
                    path="/councillor"
                    element={
                      <ProtectedRoute allowedRoles={['councillor', 'representative', 'admin']}>
                        <CouncillorDashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Protected Admin Console */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute requireAdmin={true}>
                        <AdminDashboardPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>

              {/* Floating Karnataka AI Civic Assistant */}
              <CivicAssistant />

              <Footer />
            </div>
          </ToastProvider>
        </AuthProvider>
      </LanguageProvider>
    </Router>
  );
}

export default App;

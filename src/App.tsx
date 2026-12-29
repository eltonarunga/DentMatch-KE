import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ScrollToTop from './components/ScrollToTop';
import { AuthProvider, useAuth } from './lib/authContext';
import type { UserRole } from './lib/types';
import Landing from './pages/Landing';
import Login from './pages/Login';
import DentistOnboarding from './pages/DentistOnboarding';
import DentistDashboard from './pages/DentistDashboard';
import TalentBrowser from './pages/TalentBrowser';
import SendOffer from './pages/SendOffer';
import DentistProfile from './pages/DentistProfile';
import ClinicProfile from './pages/ClinicProfile';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';
import ReviewOffer from './pages/ReviewOffer';

function ProtectedRoute({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactElement;
}) {
  const { firebaseUser, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-ink">
        <div className="text-center space-y-2">
          <span className="material-symbols-outlined animate-spin text-4xl text-primary-ink">
            progress_activity
          </span>
          <p className="text-sm text-ink-muted">Checking your session...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !user || user.needsRoleSelection || !user.role) {
    return <Navigate to={`/login?role=${allowedRole}`} replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to={user.role === 'clinic' ? '/browse' : '/dashboard'} replace />;
  }

  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute allowedRole="dentist">
                <DentistOnboarding />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRole="dentist">
                <DentistDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="/dentist/dashboard" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/review-offer"
            element={
              <ProtectedRoute allowedRole="dentist">
                <ReviewOffer />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile/dentist"
            element={
              <ProtectedRoute allowedRole="dentist">
                <DentistProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/browse"
            element={
              <ProtectedRoute allowedRole="clinic">
                <TalentBrowser />
              </ProtectedRoute>
            }
          />
          <Route
            path="/send-offer"
            element={
              <ProtectedRoute allowedRole="clinic">
                <SendOffer />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile/clinic"
            element={
              <ProtectedRoute allowedRole="clinic">
                <ClinicProfile />
              </ProtectedRoute>
            }
          />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

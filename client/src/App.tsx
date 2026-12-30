import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './LanguageContext';
import { GoogleReCaptchaProvider } from 'react-google-recaptcha-v3';

// Pages
import ServicePage from './pages/ServicePage';
import { services } from './data/services';
import HomePage from './pages/HomePage';
import SubiektPage from './pages/SubiektPage';

// Lazy loaded Lab routes
const LabLayout = React.lazy(() => import('./pages/LabLayout'));
const Lab = React.lazy(() => import('./pages/Lab'));

// Lazy loaded Admin
const AdminPageLazy = React.lazy(() => import('./pages/Admin').then(m => ({ default: m.AdminPage })));

// Auth provider for admin route
const AuthProvider = React.lazy(() => import('./core/auth/AuthContext').then(m => ({ default: m.AuthProvider })));

const AppContent: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        {services.map(service => <Route key={service.path} path={service.path} element={<ServicePage service={service} />} />)}
        <Route path="/en" element={<HomePage />} />
        <Route path="/nakladka-subiekt-gt" element={<SubiektPage />} />

        {/* Lab Route with AuthProvider isolation */}
        <Route path="/lab" element={
          <Suspense fallback={<div className="min-h-screen bg-darker flex items-center justify-center text-primary">Loading...</div>}>
            <LabLayout />
          </Suspense>
        }>
          <Route index element={<Lab />} />
        </Route>

        {/* Admin Route */}
        <Route path="/admin" element={
          <Suspense fallback={<div className="min-h-screen bg-gray-950 flex items-center justify-center text-blue-500">Loading...</div>}>
            <AuthProvider>
              <AdminPageLazy />
            </AuthProvider>
          </Suspense>
        } />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

function App() {
  // Service pages link to the form on the home page and have no captcha consumers.
  if (window.location.pathname.startsWith('/uslugi/')) {
    return <LanguageProvider><AppContent /></LanguageProvider>;
  }
  return (
    <GoogleReCaptchaProvider
      reCaptchaKey={import.meta.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "PLACEHOLDER_SITE_KEY"}
      scriptProps={{
        async: true,
        defer: true,
        appendTo: "head",
        nonce: undefined,
      }}
    >
      <LanguageProvider>
        <AppContent />
      </LanguageProvider>
    </GoogleReCaptchaProvider>
  );
}

export default App;

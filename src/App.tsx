import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { CustomCursor } from './components/CustomCursor';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppearanceProvider } from './lib/appearance';
import { AuthProvider } from './lib/auth';
import { ToastProvider } from './lib/toast';
import { Briefs } from './pages/Briefs';
import { ClientConnect } from './pages/ClientConnect';
import { Dashboard } from './pages/Dashboard';
import { Drafts } from './pages/Drafts';
import { ErrorPage } from './pages/ErrorPage';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { ForgotPassword, ResetPassword } from './pages/PasswordRecovery';
import { Profile } from './pages/Profile';
import { Proposals } from './pages/Proposals';
import { Register } from './pages/Register';
import { ScopeChanges } from './pages/ScopeChanges';
import { Settings } from './pages/Settings';
import { VersionHistory } from './pages/VersionHistory';
import { Workspace } from './pages/Workspace';

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      /* jsdom and older browsers */
    }
  }, [pathname, hash]);

  return null;
}

const SHELL_PATHS = new Set([
  '/workspace',
  '/dashboard',
  '/briefs',
  '/scope-changes',
  '/version-history',
  '/proposals',
  '/drafts',
  '/client-connect',
  '/profile',
  '/settings',
]);

function AnimatedRoutes() {
  const location = useLocation();
  const [displayLocation, setDisplayLocation] = useState(location);
  const [stage, setStage] = useState<'in' | 'out'>('in');

  useEffect(() => {
    if (location.pathname === displayLocation.pathname) {
      setDisplayLocation(location);
      return;
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reducedMotion) {
      setDisplayLocation(location);
      setStage('in');
      return;
    }

    setStage('out');
    const timer = window.setTimeout(() => {
      setDisplayLocation(location);
      setStage('in');
      try {
        window.scrollTo({ top: 0, behavior: 'auto' });
      } catch {
        /* jsdom */
      }
    }, 160);
    return () => window.clearTimeout(timer);
  }, [location, displayLocation.pathname]);

  const inShell = SHELL_PATHS.has(displayLocation.pathname);
  const routes = (
    <div className={stage === 'out' ? 'page-fade-out' : 'page-fade-in'}>
      <Routes location={displayLocation}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/workspace" element={<Workspace />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/briefs" element={<ProtectedRoute><Briefs /></ProtectedRoute>} />
        <Route path="/scope-changes" element={<ScopeChanges />} />
        <Route path="/version-history" element={<VersionHistory />} />
        <Route path="/proposals" element={<Proposals />} />
        <Route path="/drafts" element={<ProtectedRoute><Drafts /></ProtectedRoute>} />
        <Route path="/client-connect" element={<ProtectedRoute><ClientConnect /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/error" element={<ErrorPage kind="error" />} />
        <Route path="*" element={<ErrorPage kind="not-found" />} />
      </Routes>
    </div>
  );

  if (inShell) {
    return <AppShell>{routes}</AppShell>;
  }

  return routes;
}

export function App() {
  return (
    <BrowserRouter>
      <AppearanceProvider>
        <AuthProvider>
          <ToastProvider>
            <CustomCursor />
            <ErrorBoundary>
              <ScrollManager />
              <AnimatedRoutes />
            </ErrorBoundary>
          </ToastProvider>
        </AuthProvider>
      </AppearanceProvider>
    </BrowserRouter>
  );
}

export default App;

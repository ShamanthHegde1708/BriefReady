import { useEffect, useRef } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { CommandPalette } from './components/CommandPalette';
import { CustomCursor } from './components/CustomCursor';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HelpGuideModal } from './components/HelpGuideModal';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppearanceProvider } from './lib/appearance';
import { AuthProvider } from './lib/auth';
import { ToastProvider } from './lib/toast';
import { consumeRadialFallback, getRouteDirection } from './lib/motion';
import { Approvals } from './pages/Approvals';
import { Briefs } from './pages/Briefs';
import { ClientConnect } from './pages/ClientConnect';
import { ClientSignOff } from './pages/ClientSignOff';
import { Courtroom } from './pages/Courtroom';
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
import { Timeline } from './pages/Timeline';
import { VersionHistory } from './pages/VersionHistory';
import { WhatsNew } from './pages/WhatsNew';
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
  '/timeline',
  '/approvals',
  '/courtroom',
  '/profile',
  '/settings',
  '/whats-new',
]);

function AnimatedRoutes() {
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);
  const radialFallback = consumeRadialFallback();
  const direction = getRouteDirection(prevPathRef.current, location.pathname);

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      try {
        window.scrollTo({ top: 0, behavior: 'auto' });
      } catch {
        /* jsdom */
      }
    }
  }, [location.pathname]);

  const inShell = SHELL_PATHS.has(location.pathname);
  const transitionClass = radialFallback
    ? 'page-radial-reveal'
    : direction === 'forward'
      ? 'page-dir-forward'
      : direction === 'back'
        ? 'page-dir-back'
        : 'page-fade-in';
  const routes = (
    <div key={location.pathname} className={transitionClass}>
      <Routes location={location}>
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
        <Route path="/timeline" element={<Timeline />} />
        <Route path="/approvals" element={<Approvals />} />
        <Route path="/approve/:token" element={<ClientSignOff />} />
        <Route path="/courtroom" element={<Courtroom />} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/whats-new" element={<WhatsNew />} />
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
            <CommandPalette />
            <HelpGuideModal />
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

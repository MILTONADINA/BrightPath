import { lazy, Suspense } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import { CacheProvider } from '@emotion/react';
import { cspEmotionCache } from '@/lib/csp-emotion-cache';
import { LauncherErrorBoundary } from '@/components/LauncherErrorBoundary';
import { StepUpProvider } from '@/components/auth/StepUpProvider';
import Index from '@/pages/Index';

const AuthenticatedApplication = lazy(() => import('@/AuthenticatedApplication'));

function hasPersistedAuthSession(): boolean {
  try {
    return Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).some(
      (key) =>
        key !== null &&
        (key.startsWith('sb-') || key.includes('supabase') || key.includes('auth-token')) &&
        Boolean(localStorage.getItem(key))
    );
  } catch {
    return false;
  }
}

function RoutedApplication() {
  const location = useLocation();

  if (location.pathname === '/' && !hasPersistedAuthSession()) {
    return (
      <main id="main-content" tabIndex={-1}>
        <Index />
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <Box
          role="status"
          sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}
        >
          Loading BrightPath…
        </Box>
      }
    >
      <AuthenticatedApplication />
    </Suspense>
  );
}

// Feature 79 FR-009: every Emotion style in the app goes through a speedy,
// CSP-compatible cache, so the portal CSP needs no style-src 'unsafe-inline'.
const App = () => (
  <CacheProvider value={cspEmotionCache}>
    <BrowserRouter>
      <LauncherErrorBoundary>
        <StepUpProvider><RoutedApplication /></StepUpProvider>
      </LauncherErrorBoundary>
    </BrowserRouter>
  </CacheProvider>
);

export default App;

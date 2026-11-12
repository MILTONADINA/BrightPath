import { lazy, Suspense } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import { LauncherErrorBoundary } from '@/components/LauncherErrorBoundary';
import Index from '@/pages/Index';
import { SkipToContent } from '@/components/accessibility/SkipToContent';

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
    // Feature 40 Screen Requirements: skip link, one main landmark, one h1 (in Index).
    return (
      <>
        <SkipToContent />
        <main id="main-content" tabIndex={-1}>
          <Index />
        </main>
      </>
    );
  }

  return (
    <Suspense
      fallback={
        <Box
          role="status"
          aria-busy="true"
          aria-live="polite"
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

const App = () => (
  <BrowserRouter>
    <LauncherErrorBoundary>
      <RoutedApplication />
    </LauncherErrorBoundary>
  </BrowserRouter>
);

export default App;

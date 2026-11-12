import { lazy, Suspense } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import { LauncherErrorBoundary } from '@/components/LauncherErrorBoundary';
import Index from '@/pages/Index';
import { StepUpProvider } from '@/components/auth/StepUpProvider';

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

const App = () => (
  <BrowserRouter>
    <LauncherErrorBoundary>
      <StepUpProvider><RoutedApplication /></StepUpProvider>
    </LauncherErrorBoundary>
  </BrowserRouter>
);

export default App;

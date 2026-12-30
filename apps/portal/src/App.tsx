import { lazy, Suspense } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import { CacheProvider } from '@emotion/react';
import { cspEmotionCache } from '@/lib/csp-emotion-cache';
import { LauncherErrorBoundary } from '@/components/LauncherErrorBoundary';
import { StepUpProvider } from '@/components/auth/StepUpProvider';
import Index from '@/pages/Index';
import { purgeLegacyBrowserSession } from '@/lib/bff/legacy-session-purge';
import { SkipToContent } from '@/components/accessibility/SkipToContent';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import { Toaster as SonnerToaster } from '@/components/ui/sonner';

const AuthenticatedApplication = lazy(() => import('@/AuthenticatedApplication'));

// Cutover hygiene uses keys only; never read a persisted provider credential.
purgeLegacyBrowserSession();

function RoutedApplication() {
  const location = useLocation();

  if (location.pathname === '/') {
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

// Feature 79 FR-009: every Emotion style in the app goes through a speedy,
// CSP-compatible cache, so the portal CSP needs no style-src 'unsafe-inline'.
const App = () => (
  <CacheProvider value={cspEmotionCache}>
    {/* Forced teardown unmounts the authenticated branch; its loss notice must survive. */}
    <SonnerToaster />
    <BrowserRouter>
      <UnsavedInputGuardProvider>
        <LauncherErrorBoundary>
          <StepUpProvider>
            <RoutedApplication />
          </StepUpProvider>
        </LauncherErrorBoundary>
      </UnsavedInputGuardProvider>
    </BrowserRouter>
  </CacheProvider>
);

export default App;

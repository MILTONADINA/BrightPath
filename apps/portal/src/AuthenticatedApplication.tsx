import '@/lib/auth/terminal-unauthorized-handler';
import { QueryClientProvider } from '@tanstack/react-query';
import { Provider as ReduxProvider } from 'react-redux';
import CssBaseline from '@mui/material/CssBaseline';
import { AuthProvider } from '@/contexts/AuthContext';
import { DirectionProvider } from '@/components/DirectionProvider';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { ThemeProvider } from '@/components/theme-provider';
import { AppRoutes } from '@/routes';
import { PortalPrincipalBoundary } from '@/layouts/PortalPrincipalBoundary';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as SonnerToaster } from '@/components/ui/sonner';
import { SkipToContent } from '@/components/accessibility/SkipToContent';
import { PWAInstallPrompt } from '@/components/pwa/PWAInstallPrompt';
import { UpdateNotification } from '@/components/pwa/UpdateNotification';
import { SplashScreen } from '@/components/pwa/SplashScreen';
import { OfflineRetirementBanner } from '@/components/offline/OfflineRetirementBanner';
import { RealtimeToast } from '@/components/common/RealtimeToast';
import { CohortExportRequestHost } from '@/components/exports/CohortExportRequestHost';
import { AppWrapper } from '@/components/AppWrapper';
import { TourProvider } from '@/components/onboarding/TourProvider';
import { queryClient } from '@/lib/queryClient';
import { store } from '@/store';
import { validateAuthenticatedEnvironment } from '@/lib/env/validate-authenticated';

validateAuthenticatedEnvironment();

/**
 * Full authenticated/public-route shell. Kept behind a route-level dynamic
 * import so the portal launcher at `/` does not download auth, analytics,
 * Redux, offline-sync, and the complete protected route catalog before it is
 * interactive.
 */
export default function AuthenticatedApplication() {
  return (
    <DirectionProvider>
      <CssBaseline />
      <ThemeProvider defaultTheme="light" storageKey="school-hub-theme">
        <ErrorBoundary>
          <ReduxProvider store={store}>
            <QueryClientProvider client={queryClient}>
              <TooltipProvider>
                <AuthProvider>
                  <TourProvider>
                    <AppWrapper>
                      <SplashScreen />
                      <SkipToContent />
                      {/* Feature 39 FR-002: full-width online-only message (LB-18). */}
                      <OfflineRetirementBanner />
                      <PortalPrincipalBoundary>
                        <AppRoutes />
                      </PortalPrincipalBoundary>
                      <CohortExportRequestHost />
                      <PWAInstallPrompt />
                      <UpdateNotification />
                      <RealtimeToast />
                      <Toaster />
                      <SonnerToaster />
                    </AppWrapper>
                  </TourProvider>
                </AuthProvider>
              </TooltipProvider>
            </QueryClientProvider>
          </ReduxProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </DirectionProvider>
  );
}

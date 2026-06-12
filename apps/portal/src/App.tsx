import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Provider as ReduxProvider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { CssBaseline, Box, Button } from "@mui/material";
import { DirectionProvider } from "@/components/DirectionProvider";
import * as Sentry from "@sentry/react";
import { AuthProvider } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { AppRoutes } from "@/routes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { SkipToContent } from "@/components/accessibility/SkipToContent";
import { ThemeProvider } from "@/components/theme-provider";
import { PWAInstallPrompt } from "@/components/pwa/PWAInstallPrompt";
import { UpdateNotification } from "@/components/pwa/UpdateNotification";
import { SplashScreen } from "@/components/pwa/SplashScreen";
import { OfflineIndicator } from "@/components/offline/OfflineIndicator";
import { RealtimeToast } from "@/components/common/RealtimeToast";
import { AppWrapper } from "@/components/AppWrapper";
import { TourProvider } from "@/components/onboarding/TourProvider";
import { store } from "@/store";
import "@/i18n/config";


const App = () => {
  return (
    // Sentry.ErrorBoundary is the outermost layer. It captures unhandled React errors
    // and reports them to Sentry before handing off to the inner ErrorBoundary for UI.
    // The fallback here is a last-resort minimal screen; the inner ErrorBoundary
    // handles the rich "Something went wrong" UI for errors that occur below it.
    <Sentry.ErrorBoundary
      fallback={({ resetError }) => (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '100vh',
            fontFamily: 'sans-serif',
            p: '2rem',
            textAlign: 'center',
          }}
        >
          <h2>An unexpected error occurred</h2>
          <p>This error has been reported. Please try again.</p>
          <Button onClick={resetError} sx={{ mt: '1rem', p: '0.5rem 1.5rem' }}>
            Try Again
          </Button>
        </Box>
      )}
    >
      <DirectionProvider>
        <CssBaseline />
        <ReduxProvider store={store}>
          <QueryClientProvider client={queryClient}>
            <ThemeProvider defaultTheme="light" storageKey="school-hub-theme">
              <TooltipProvider>
                <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                  {/* Inner ErrorBoundary: renders the rich "Something went wrong" UI */}
                  <ErrorBoundary>
                    <AuthProvider>
                      <TourProvider>
                        <AppWrapper>
                          <SplashScreen />
                          <SkipToContent />
                          <AppRoutes />
                          <PWAInstallPrompt />
                          <UpdateNotification />
                          <OfflineIndicator />
                          <RealtimeToast />
                          <Toaster />
                        </AppWrapper>
                      </TourProvider>
                    </AuthProvider>
                  </ErrorBoundary>
                </BrowserRouter>
              </TooltipProvider>
            </ThemeProvider>
          </QueryClientProvider>
        </ReduxProvider>
      </DirectionProvider>
    </Sentry.ErrorBoundary>
  );
};

export default App;


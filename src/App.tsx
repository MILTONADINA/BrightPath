import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider as ReduxProvider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider as MuiThemeProvider, CssBaseline } from "@mui/material";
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
import { AppWrapper } from "@/components/AppWrapper";
import { store } from "@/store";
import { muiTheme } from "@/theme/muiTheme";
import "@/i18n/config";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 300000, // 5 min
      gcTime: 600000, // 10 min
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      retry: (failureCount, error) => {
        // Don't retry on 4xx errors (client errors)
        if (error && typeof error === 'object' && 'status' in error) {
          const status = (error as { status?: number }).status;
          if (status && status >= 400 && status < 500) {
            return false;
          }
        }
        // Retry up to 3 times for network/server errors
        return failureCount < 3;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      retry: false, // Don't retry mutations by default
      onError: async (error) => {
        // Log mutation errors
        if (typeof window !== 'undefined') {
          const { prodConsole } = await import('@/lib/production-logger');
          prodConsole.error('Mutation error:', error);
        }
      },
    },
  },
});

const App = () => {
  return (
    <MuiThemeProvider theme={muiTheme}>
      <CssBaseline />
      <ReduxProvider store={store}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider defaultTheme="system" storageKey="school-hub-theme">
            <TooltipProvider>
              <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <ErrorBoundary>
                  <AuthProvider>
                    <AppWrapper>
                      <SplashScreen />
                      <SkipToContent />
                      <AppRoutes />
                      <PWAInstallPrompt />
                      <UpdateNotification />
                      <OfflineIndicator />
                      <Toaster />
                    </AppWrapper>
                  </AuthProvider>
                </ErrorBoundary>
              </BrowserRouter>
            </TooltipProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </ReduxProvider>
    </MuiThemeProvider>
  );
};

export default App;


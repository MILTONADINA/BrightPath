import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { useSecurityHeaders } from "@/hooks/useSecurityHeaders";
import { getConfig } from "@/lib/config";
import { validateEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { ThemeProvider } from "@/components/theme-provider";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { UpdateNotification } from "@/components/pwa/UpdateNotification";
import { CommandMenu } from "@/components/navigation/CommandMenu";
import { OnboardingGuard } from "@/components/auth/OnboardingGuard";
import { AppRoutes } from "@/routes";
import "@/i18n/config";

// Validate environment before app initialization
try {
  validateEnv();
} catch (error) {
  logger.error('Fatal: Environment validation failed', error);
  throw error;
}

const config = getConfig();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: config.api.query.staleTime,
      gcTime: config.api.query.gcTime,
      refetchOnWindowFocus: config.api.query.refetchOnWindowFocus,
      refetchOnMount: config.api.query.refetchOnMount,
      retry: config.api.query.retry,
    },
  },
});

const App = () => {
  useSecurityHeaders();
  
  // Global error handlers with proper logging
  React.useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      logger.error('Global error caught', event.error, {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    };
    
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      logger.error('Unhandled promise rejection', event.reason);
    };
    
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);
  
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <ThemeProvider defaultTheme="system" storageKey="school-hub-theme">
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AuthProvider>
                <OnboardingGuard>
                  <CommandMenu />
                  <AppRoutes />
                  <InstallPrompt />
                  <UpdateNotification />
                </OnboardingGuard>
              </AuthProvider>
            </BrowserRouter>
          </TooltipProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </QueryClientProvider>
  );
};

export default App;

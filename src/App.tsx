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

// Config will be initialized by config.ts module load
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
  
  // Validate environment at component mount (not module load)
  React.useEffect(() => {
    try {
      validateEnv();
    } catch (error) {
      logger.error('Fatal: Environment validation failed', error);
      // Don't throw - let the app show the error UI
    }
  }, []);
  
  // Initialize accessibility checks in development
  React.useEffect(() => {
    if (import.meta.env.DEV) {
      import('@/lib/axe-init').then(({ initializeAxe }) => {
        initializeAxe();
      });
    }
  }, []);
  
  // Register service worker (kill switch handled in main.tsx)
  React.useEffect(() => {
    import('@/lib/pwaSetup').then(({ registerServiceWorker }) => {
      registerServiceWorker();
    });
  }, []);
  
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
        {/* Skip link for keyboard accessibility (WCAG 2.2) */}
        <a 
          href="#main-content" 
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
        >
          Skip to main content
        </a>
        <ThemeProvider defaultTheme="system" storageKey="school-hub-theme">
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AuthProvider>
                <OnboardingGuard>
                  <CommandMenu />
                  <main id="main-content" tabIndex={-1}>
                    <AppRoutes />
                  </main>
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

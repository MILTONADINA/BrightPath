import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ThemeProvider } from "@/components/theme-provider";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { UpdateNotification } from "@/components/pwa/UpdateNotification";
import { CommandMenu } from "@/components/navigation/CommandMenu";
import { OnboardingGuard } from "@/components/auth/OnboardingGuard";
import { AppRoutes } from "@/routes";
import "@/i18n/config";

const App = () => {
  const [queryClient, setQueryClient] = React.useState<QueryClient | null>(null);

  // Initialize query client when config is ready
  React.useEffect(() => {
    const initializeQueryClient = async () => {
      try {
        // Import and initialize config dynamically to avoid module-load issues
        const { initializeConfig, getConfig } = await import("@/lib/config");
        await initializeConfig(); // Initialize first
        const config = getConfig();
        
        const client = new QueryClient({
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
        setQueryClient(client);
      } catch (error) {
        console.error('[App] Failed to initialize QueryClient:', error);
        // Fallback to default config
        const client = new QueryClient({
          defaultOptions: {
            queries: {
              staleTime: 300000, // 5 min
              gcTime: 600000, // 10 min  
              refetchOnWindowFocus: false,
              refetchOnMount: false,
              retry: 1,
            },
          },
        });
        setQueryClient(client);
      }
    };

    initializeQueryClient();
  }, []);
  
  // Validate environment at component mount (not module load)
  React.useEffect(() => {
    import("@/lib/env").then(({ validateEnv }) => {
      try {
        validateEnv();
      } catch (error) {
        import("@/lib/logger").then(({ logger }) => {
          logger.error('Fatal: Environment validation failed', error);
        });
      }
    });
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
    import("@/lib/logger").then(({ logger }) => {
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
    });
  }, []);
  
  // Show loading until QueryClient is ready
  if (!queryClient) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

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

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { AppRoutes } from "@/routes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SkipToContent } from "@/components/accessibility/SkipToContent";
import "@/i18n/config";

const App = () => {
  const [queryClient, setQueryClient] = React.useState<QueryClient | null>(null);
  const [ComponentsLoaded, setComponentsLoaded] = React.useState(false);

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
              onError: (error) => {
                import("@/lib/production-logger").then(({ prodConsole }) => {
                  prodConsole.error('[QueryClient] Query error:', error);
                }).catch(() => {});
              },
            },
            mutations: {
              onError: (error) => {
                import("@/lib/production-logger").then(({ prodConsole }) => {
                  prodConsole.error('[QueryClient] Mutation error:', error);
                }).catch(() => {});
              },
            },
          },
        });
        setQueryClient(client);
      } catch (error) {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error('[App] Failed to initialize QueryClient:', error);
        }).catch(() => {});
        // Fallback to default config
        const client = new QueryClient({
          defaultOptions: {
            queries: {
              staleTime: 300000, // 5 min
              gcTime: 600000, // 10 min
              refetchOnWindowFocus: false,
              refetchOnMount: false,
              retry: 1,
              onError: (error) => {
                import("@/lib/production-logger").then(({ prodConsole }) => {
                  prodConsole.error('[QueryClient] Query error:', error);
                }).catch(() => {});
              },
            },
            mutations: {
              onError: (error) => {
                import("@/lib/production-logger").then(({ prodConsole }) => {
                  prodConsole.error('[QueryClient] Mutation error:', error);
                }).catch(() => {});
              },
            },
          },
        });
        setQueryClient(client);
      }
    };

    initializeQueryClient();
  }, []);

  // Dynamically load UI components to prevent circular dependencies
  React.useEffect(() => {
    // Import UI components after initial render to avoid vendor bundle issues
    // Note: tooltip and SkipToContent are statically imported above
    Promise.all([
      import("@/components/ui/toaster"),
      import("@/components/theme-provider"),
      import("@/components/pwa/PWAInstallPrompt"),
      import("@/components/pwa/UpdateNotification"),
      import("@/components/navigation/CommandMenu"),
      import("@/components/auth/OnboardingGuard"),
    ]).then(() => {
      setComponentsLoaded(true);
    }).catch((error) => {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error('[App] Failed to load components:', error);
      }).catch(() => {});
      setComponentsLoaded(true); // Still allow app to load
    });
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

  // Initialize Web Vitals monitoring
  React.useEffect(() => {
    import('@/lib/web-vitals').then(({ initWebVitals }) => {
      initWebVitals();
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


  // Show loading until QueryClient and components are ready
  if (!queryClient || !ComponentsLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <React.Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>}>
          <DynamicAppContent />
        </React.Suspense>
      </ErrorBoundary>
    </QueryClientProvider>
  );
};

// Separate component for dynamic loading to avoid circular dependencies
const DynamicAppContent = React.lazy(async () => {
  const [
    { Toaster },
    { Toaster: Sonner },
    { ThemeProvider },
    { PWAInstallPrompt },
    { UpdateNotification },
    { CommandMenu },
    { OnboardingGuard },
  ] = await Promise.all([
    import("@/components/ui/toaster"),
    import("@/components/ui/sonner"),
    import("@/components/theme-provider"),
    import("@/components/pwa/PWAInstallPrompt"),
    import("@/components/pwa/UpdateNotification"),
    import("@/components/navigation/CommandMenu"),
    import("@/components/auth/OnboardingGuard"),
  ]);

  const AppContent = () => (
    <>
      {/* Skip link for keyboard accessibility (WCAG 2.2) */}
      <SkipToContent />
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
                <PWAInstallPrompt />
                <UpdateNotification />
              </OnboardingGuard>
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
    </>
  );

  return { default: AppContent };
});

export default App;

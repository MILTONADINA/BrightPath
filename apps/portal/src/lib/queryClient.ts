import { QueryClient } from "@tanstack/react-query";

/**
 * The app-wide React Query client singleton.
 *
 * Exported from its own module (rather than inlined in App.tsx) so that
 * non-React code — notably flushClientSessionData in contexts/auth-helpers.ts —
 * can purge the in-memory cache on EVERY sign-out vector (forced/suspended,
 * server token revocation, cross-tab SIGNED_OUT), not just the UI logout
 * button. This is the same instance handed to <QueryClientProvider>, so
 * useQueryClient() resolves to it too.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 300000, // 5 min
      gcTime: 600000, // 10 min
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      retry: (failureCount, error) => {
        // Don't retry on 4xx errors (client errors)
        if (error && typeof error === "object" && "status" in error) {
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
      // Online-only (BP-PORTAL-OFFLINE-BOUNDARY-001): the default mode pauses a
      // write made offline and sends it on reconnect. Send now and fail instead.
      networkMode: "always",
      onError: async (error) => {
        // Log mutation errors
        if (typeof window !== "undefined") {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Mutation error:", error);
        }
      },
    },
  },
});

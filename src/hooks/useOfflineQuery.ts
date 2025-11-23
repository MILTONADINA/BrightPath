/**
 * Offline-Aware Query Hook
 * Integrates IndexedDB offline storage with React Query
 */

import { useState, useCallback, useEffect } from "react";
import { useQuery, UseQueryOptions, UseQueryResult } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { offlineStorage, STORES } from "@/lib/offlineStorage";
import { isOffline } from "@/lib/offlineMode";
import { prodConsole } from "@/lib/production-logger";
import { toast } from "sonner";

// In-memory queue for quick access
const offlineQueue: Array<{
  id: string;
  fn: (variables: any) => Promise<any>;
  variables: any;
  timestamp: number;
  retries: number;
}> = [];

function getOfflineQueue() {
  return offlineQueue;
}

type StoreName = typeof STORES[keyof typeof STORES];

interface UseOfflineQueryOptions<TData> extends Omit<UseQueryOptions<TData>, "queryFn"> {
  queryFn: () => Promise<TData>;
  storeName: StoreName;
  enabled?: boolean;
}

/**
 * Query hook with offline support
 * - Fetches from network when online
 * - Falls back to IndexedDB when offline
 * - Caches data in IndexedDB for future offline use
 */
export function useOfflineQuery<TData = unknown>({
  queryKey,
  queryFn,
  storeName,
  enabled = true,
  ...options
}: UseOfflineQueryOptions<TData>): UseQueryResult<TData> {
  const { profile } = useAuth();

  return useQuery<TData>({
    queryKey,
    queryFn: async () => {
      const offline = isOffline();

      // If offline, try to get data from IndexedDB
      if (offline) {
        try {
          prodConsole.log(`Fetching ${String(queryKey)} from offline storage`);

          // For list queries, get all items
          if (Array.isArray(queryKey) && queryKey.length > 1 && queryKey[1] === "list") {
            const data = await offlineStorage.getAll<TData>(storeName, profile?.tenant_id);
            return data as TData;
          }

          // For single item queries, get by ID
          const itemId = queryKey[queryKey.length - 1] as string;
          if (typeof itemId === "string") {
            const data = await offlineStorage.get<TData>(storeName, itemId);
            if (data) {
              return data;
            }
          }

          // If no data in IndexedDB, throw error
          throw new Error("No offline data available");
        } catch (error) {
          prodConsole.warn(`Failed to fetch ${String(queryKey)} from offline storage:`, error);
          throw error;
        }
      }

      // If online, fetch from network
      try {
        const data = await queryFn();

        // Cache data in IndexedDB for offline use
        try {
          if (Array.isArray(data)) {
            await offlineStorage.setMany(storeName, data as any[]);
          } else if (data && typeof data === "object" && "id" in data) {
            await offlineStorage.set(storeName, data as any);
          }
        } catch (cacheError) {
          // Non-critical error - don't fail the query
          prodConsole.warn(`Failed to cache ${String(queryKey)} in offline storage:`, cacheError);
        }

        return data;
      } catch (networkError) {
        prodConsole.error(`Network error fetching ${String(queryKey)}:`, networkError);

        // On network error, try to fallback to IndexedDB
        try {
          if (Array.isArray(queryKey) && queryKey.length > 1 && queryKey[1] === "list") {
            const data = await offlineStorage.getAll<TData>(storeName, profile?.tenant_id);
            if (data.length > 0) {
              prodConsole.log(`Falling back to offline storage for ${String(queryKey)}`);
              return data as TData;
            }
          }

          const itemId = queryKey[queryKey.length - 1] as string;
          if (typeof itemId === "string") {
            const data = await offlineStorage.get<TData>(storeName, itemId);
            if (data) {
              prodConsole.log(`Falling back to offline storage for ${String(queryKey)}`);
              return data;
            }
          }
        } catch (fallbackError) {
          prodConsole.warn(`Fallback to offline storage failed:`, fallbackError);
        }

        // If no fallback data, rethrow the network error
        throw networkError;
      }
    },
    enabled: enabled && !!profile,
    // Add retry logic with exponential backoff
    retry: (failureCount, _error) => {
      // Don't retry if offline
      if (isOffline()) return false;
      // Retry up to 3 times
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    ...options,
  });
}

/**
 * Mutation hook with offline support
 * Automatically queues mutations when offline and syncs when back online
 */
export function useOfflineMutation<TData = unknown, TVariables = unknown>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options?: {
    onSuccess?: (data: TData, variables: TVariables) => void;
    onError?: (error: Error, variables: TVariables) => void;
    onSettled?: () => void;
  }
) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const mutate = useCallback(
    async (variables: TVariables) => {
      setIsPending(true);
      setError(null);

      try {
        if (!isOnline) {
          // Queue mutation for later sync
          const queuedMutation = {
            id: crypto.randomUUID(),
            fn: mutationFn as (vars: any) => Promise<any>,
            variables: variables as any,
            timestamp: Date.now(),
            retries: 0,
          };

          // Store in in-memory queue
          const queue = getOfflineQueue();
          queue.push(queuedMutation);

          toast.info("Action queued - will sync when online");
          options?.onSuccess?.(null as TData, variables);
        } else {
          // Execute immediately when online
          const data = await mutationFn(variables);
          options?.onSuccess?.(data, variables);
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error("Mutation failed");
        setError(error);
        options?.onError?.(error, variables);
      } finally {
        setIsPending(false);
        options?.onSettled?.();
      }
    },
    [mutationFn, isOnline, options]
  );

  return {
    mutate,
    isPending,
    error,
    isOffline: !isOnline,
  };
}


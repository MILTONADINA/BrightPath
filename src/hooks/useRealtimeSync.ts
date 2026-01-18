import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { subscribeToTableChanges, unsubscribe } from "@/lib/api/realtime";

export function useRealtimeSync(table: string, queryKey: string[]) {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  useEffect(() => {
    if (!profile?.tenant_id) return;

    // We don't really pass filter here in original code for non-notification tables
    const filter = undefined; 

    const channel = subscribeToTableChanges(table, filter, (payload) => {
          // Safety check: Verify tenant_id matches before updating cache
          // This prevents cross-tenant data leaks if RLS is misconfigured
          const payloadTenantId =
            (payload.new as { tenant_id?: string })?.tenant_id ||
            (payload.old as { tenant_id?: string })?.tenant_id;

          if (payloadTenantId && payloadTenantId !== profile.tenant_id) {
            // Log potential security issue but don't update cache
            import("@/lib/production-logger")
              .then(({ prodConsole }) => {
                prodConsole.warn(
                  `[useRealtimeSync] Tenant mismatch detected for table ${table}`
                );
              })
              .catch(() =>
                console.warn("[useRealtimeSync] Logger import failed")
              );
            return;
          }

          // Invalidate relevant queries to refetch data
          queryClient.invalidateQueries({ queryKey });

          // Optionally update cache directly for faster UI updates
          if (payload.eventType === "INSERT") {
            queryClient.setQueryData(queryKey, (oldData: unknown) => {
              if (Array.isArray(oldData)) {
                // Double-check tenant_id before adding to cache
                const newItem = payload.new as { tenant_id?: string };
                if (
                  newItem.tenant_id &&
                  newItem.tenant_id !== profile.tenant_id
                ) {
                  return oldData;
                }
                return [...oldData, payload.new];
              }
              return oldData;
            });
          } else if (payload.eventType === "UPDATE") {
            queryClient.setQueryData(queryKey, (oldData: unknown) => {
              if (Array.isArray(oldData)) {
                const updatedItem = payload.new as { tenant_id?: string };
                if (
                  updatedItem.tenant_id &&
                  updatedItem.tenant_id !== profile.tenant_id
                ) {
                  return oldData;
                }
                return oldData.map((item: unknown) =>
                  item.id === payload.new.id ? payload.new : item
                );
              }
              return oldData;
            });
          } else if (payload.eventType === "DELETE") {
            queryClient.setQueryData(queryKey, (oldData: unknown) => {
              if (Array.isArray(oldData)) {
                return oldData.filter(
                  (item: unknown) => item.id !== payload.old.id
                );
              }
              return oldData;
            });
          }
    });

    return () => {
      unsubscribe(channel);
    };
  }, [table, queryKey, queryClient, profile?.tenant_id]);
}

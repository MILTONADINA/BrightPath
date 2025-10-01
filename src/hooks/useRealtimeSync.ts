import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

export function useRealtimeSync(table: string, queryKey: string[]) {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  useEffect(() => {
    if (!profile?.tenant_id) return;

    console.log(`Setting up realtime sync for ${table}`);

    const channel = supabase
      .channel(`${table}-changes`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: table,
        },
        (payload) => {
          console.log(`Received ${table} change:`, payload);

          // Invalidate relevant queries to refetch data
          queryClient.invalidateQueries({ queryKey });

          // Optionally update cache directly for faster UI updates
          if (payload.eventType === "INSERT") {
            queryClient.setQueryData(queryKey, (oldData: any) => {
              if (Array.isArray(oldData)) {
                return [...oldData, payload.new];
              }
              return oldData;
            });
          } else if (payload.eventType === "UPDATE") {
            queryClient.setQueryData(queryKey, (oldData: any) => {
              if (Array.isArray(oldData)) {
                return oldData.map((item: any) =>
                  item.id === payload.new.id ? payload.new : item
                );
              }
              return oldData;
            });
          } else if (payload.eventType === "DELETE") {
            queryClient.setQueryData(queryKey, (oldData: any) => {
              if (Array.isArray(oldData)) {
                return oldData.filter((item: any) => item.id !== payload.old.id);
              }
              return oldData;
            });
          }
        }
      )
      .subscribe();

    return () => {
      console.log(`Cleaning up realtime sync for ${table}`);
      supabase.removeChannel(channel);
    };
  }, [table, queryKey, queryClient, profile?.tenant_id]);
}
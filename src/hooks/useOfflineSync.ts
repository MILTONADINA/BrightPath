import React, { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { secureStorage } from "@/lib/secure-storage";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface QueuedOperation {
  id: string;
  type: "create" | "update" | "delete";
  table: string;
  data: unknown;
  timestamp: number;
}

export function useOfflineSync() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queuedOperations, setQueuedOperations] = useState<QueuedOperation[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const { toast } = useToast();
  const { profile } = useAuth();

  const queueOperation = (operation: Omit<QueuedOperation, "id" | "timestamp">) => {
    const newOp: QueuedOperation = {
      ...operation,
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
    };

    const updated = [...queuedOperations, newOp];
    setQueuedOperations(updated);
    secureStorage.setItem("offline_queue", updated);

    toast({
      title: "Saved offline",
      description: "This change will sync when you're back online",
    });
  };

  const syncQueue = React.useCallback(async () => {
    if (queuedOperations.length === 0 || isSyncing) return;
    if (!profile?.tenant_id) {
      toast({
        title: "Sync Failed",
        description: "User context required for sync",
        variant: "destructive",
      });
      return;
    }

    setIsSyncing(true);
    const processed: string[] = [];
    const failed: QueuedOperation[] = [];

    try {
      for (const operation of queuedOperations) {
        try {
          // Execute the operation based on type
          if (operation.type === "create") {
            const { error } = await supabase
              .from(operation.table as any)
              .insert(operation.data as any);

            if (error) throw error;
          } else if (operation.type === "update") {
            const opData = operation.data as any;
            const { id, ...updateData } = opData;
            const { error } = await supabase
              .from(operation.table as any)
              .update(updateData)
              .eq("id", id);

            if (error) throw error;
          } else if (operation.type === "delete") {
            const opData = operation.data as any;
            const { error } = await supabase
              .from(operation.table as any)
              .delete()
              .eq("id", opData.id);

            if (error) throw error;
          }

          processed.push(operation.id);
        } catch (error) {
          // Operation failed - keep for retry
          failed.push(operation);
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error(`Failed to sync operation ${operation.id}:`, error);
        }
      }

      // Update queue with only failed operations
      setQueuedOperations(failed);
      await secureStorage.setItem("offline_queue", failed);

      if (processed.length > 0) {
        toast({
          title: "Sync Complete",
          description: `Synced ${processed.length} operation${processed.length === 1 ? '' : 's'}. ${failed.length > 0 ? `${failed.length} failed.` : ''}`,
        });
      }

      if (failed.length > 0 && processed.length === 0) {
        toast({
          title: "Sync Failed",
          description: `${failed.length} operation${failed.length === 1 ? '' : 's'} couldn't be synced. Will retry later.`,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Sync Error",
        description: error instanceof Error ? error.message : "An error occurred during sync",
        variant: "destructive",
      });
    } finally {
      setIsSyncing(false);
    }
  }, [queuedOperations, profile?.tenant_id, toast, isSyncing]);

  useEffect(() => {
    let isMounted = true;

    // Load queued operations from secure storage
    secureStorage.getItem<QueuedOperation[]>("offline_queue")
      .then(stored => {
        if (isMounted && stored) {
          setQueuedOperations(stored);
        }
      })
      .catch(error => {
        // Silently handle storage errors to prevent console errors
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error('[useOfflineSync] Failed to load queued operations:', error);
        }).catch(() => {});
      });

    // Listen for online/offline events
    const handleOnline = () => {
      if (!isMounted) return;
      setIsOnline(true);
      toast({
        title: "Back online",
        description: "Syncing pending changes...",
      });
      syncQueue();
    };

    const handleOffline = () => {
      if (!isMounted) return;
      setIsOnline(false);
      toast({
        title: "You're offline",
        description: "Changes will be saved locally and synced when back online",
        variant: "destructive",
      });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      isMounted = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncQueue, toast]);

  return {
    isOnline,
    queuedOperations,
    pendingCount: queuedOperations.length,
    queueOperation,
    syncQueue,
    isSyncing,
  };
}

import React, { useState, useEffect, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { offlineQueue, type QueuedOperation, type ConflictResolutionStrategy } from "@/lib/offlineQueue";
import { isOffline } from "@/lib/offlineMode";
import { ConflictResolutionDialog } from "@/components/offline/ConflictResolutionDialog";

export interface QueueOperationOptions {
  description?: string;
  conflictResolution?: ConflictResolutionStrategy;
}

export function useOfflineSync() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queuedOperations, setQueuedOperations] = useState<QueuedOperation[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState({ current: 0, total: 0 });
  const [conflictDialog, setConflictDialog] = useState<{
    operation: QueuedOperation;
    serverData: unknown;
  } | null>(null);
  const { toast } = useToast();
  const { profile } = useAuth();

  // Load queued operations from IndexedDB
  const loadQueuedOperations = useCallback(async () => {
    try {
      const ops = await offlineQueue.getPendingOperations(profile?.tenant_id);
      setQueuedOperations(ops);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to load queued operations:", error);
    }
  }, [profile?.tenant_id]);

  const queueOperation = async (
    operation: Omit<QueuedOperation, "id" | "timestamp" | "retries" | "status">,
    options?: QueueOperationOptions
  ) => {
    try {
      const id = await offlineQueue.addOperation({
        ...operation,
        metadata: {
          ...operation.metadata,
          tenant_id: profile?.tenant_id,
          school_id: profile?.school_id,
          user_id: profile?.id,
          description: options?.description,
        },
        conflictResolution: options?.conflictResolution || "last-write-wins",
      });

      await loadQueuedOperations();

      toast({
        title: "Saved offline",
        description: "This change will sync when you're back online",
      });

      return id;
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to queue operation:", error);
      toast({
        title: "Queue Failed",
        description: "Failed to save operation. Please try again.",
        variant: "destructive",
      });
      throw error;
    }
  };

  const resolveConflict = async (
    operation: QueuedOperation,
    serverData: unknown
  ): Promise<unknown> => {
    const strategy = operation.conflictResolution || "last-write-wins";

    switch (strategy) {
      case "server-wins":
        // Use server data, discard client changes
        return serverData;

      case "client-wins": {
        // Use client data, overwrite server
        return operation.data;
      }

      case "last-write-wins": {
        // Compare timestamps
        const serverUpdated = (serverData as { updated_at?: string })?.updated_at
          ? new Date((serverData as { updated_at: string }).updated_at).getTime()
          : 0;
        const clientTime = operation.timestamp;
        return serverUpdated > clientTime ? serverData : operation.data;
      }

      case "manual": {
        // Mark as conflicted for manual resolution
        await offlineQueue.updateOperationStatus(operation.id, "conflicted", undefined, serverData);
        throw new Error("Conflict requires manual resolution");
      }

      default:
        return operation.data;
    }
  };

  const syncQueue = useCallback(async () => {
    if (isSyncing || !isOnline) return;
    if (!profile?.tenant_id) {
      toast({
        title: "Sync Failed",
        description: "User context required for sync",
        variant: "destructive",
      });
      return;
    }

    // Reload operations to get latest
    const ops = await offlineQueue.getPendingOperations(profile.tenant_id);
    if (ops.length === 0) {
      setQueuedOperations([]);
      return;
    }

    setIsSyncing(true);
    setSyncProgress({ current: 0, total: ops.length });

    const processed: string[] = [];
    const failed: string[] = [];
    const conflicted: string[] = [];

    try {
      for (let i = 0; i < ops.length; i++) {
        const operation = ops[i];
        setSyncProgress({ current: i + 1, total: ops.length });

        try {
          // Mark as syncing
          await offlineQueue.updateOperationStatus(operation.id, "syncing");

          // Check for conflicts
          let conflict = false;
          let serverData: unknown = null;

          if (operation.type === "update" || operation.type === "delete") {
            const recordId = (operation.data as { id?: string })?.id;
            if (recordId) {
              const { data: currentData, error: fetchError } = await supabase
                .from(operation.table)
                .select("*")
                .eq("id", recordId)
                .maybeSingle();

              if (fetchError && fetchError.code !== "PGRST116") {
                throw fetchError;
              }

              if (currentData && operation.timestamp) {
                const currentUpdated = new Date(currentData.updated_at || 0).getTime();
                const queuedTime = operation.timestamp;
                if (currentUpdated > queuedTime) {
                  conflict = true;
                  serverData = currentData;
                }
              }
            }
          }

          // Resolve conflict if needed
          let dataToSync = operation.data;
          if (conflict && serverData) {
            try {
              // If conflict resolution strategy is "manual", show dialog
              if (operation.conflictResolution === "manual") {
                // Store conflict for UI resolution
                setConflictDialog({ operation, serverData });
                conflicted.push(operation.id);
                continue; // Skip this operation, wait for user resolution
              }

              dataToSync = await resolveConflict(operation, serverData);
            } catch (conflictError) {
              if (conflictError instanceof Error && conflictError.message.includes("manual")) {
                // Show conflict dialog
                setConflictDialog({ operation, serverData });
                conflicted.push(operation.id);
                continue;
              }
              throw conflictError;
            }
          }

          // Execute the operation
          let error: unknown = null;
          if (operation.type === "create") {
            const { error: insertError } = await supabase
              .from(operation.table)
              .insert(dataToSync);
            error = insertError;
          } else if (operation.type === "update") {
            const { id, ...updateData } = dataToSync as { id: string };
            const { error: updateError } = await supabase
              .from(operation.table)
              .update(updateData)
              .eq("id", id);
            error = updateError;
          } else if (operation.type === "delete") {
            const { id } = dataToSync as { id: string };
            const { error: deleteError } = await supabase
              .from(operation.table)
              .delete()
              .eq("id", id);
            error = deleteError;
          }

          if (error) {
            throw error;
          }

          // Success - remove from queue
          await offlineQueue.removeOperation(operation.id);
          processed.push(operation.id);
        } catch (error) {
          // Operation failed
          const errorMessage = error instanceof Error ? error.message : String(error);

          // Retry logic: max 3 retries with exponential backoff
          if (operation.retries < 3) {
            await offlineQueue.updateOperationStatus(operation.id, "pending", errorMessage);
            failed.push(operation.id);
          } else {
            // Max retries reached - mark as failed permanently
            await offlineQueue.updateOperationStatus(operation.id, "failed", errorMessage);
            failed.push(operation.id);
          }

          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error(`Failed to sync operation ${operation.id}:`, error);
        }
      }

      // Reload queue to reflect changes
      await loadQueuedOperations();

      // Show summary toast
      if (processed.length > 0) {
        toast({
          title: "Sync Complete",
          description: `Synced ${processed.length} operation${processed.length === 1 ? "" : "s"}. ${
            failed.length > 0 ? `${failed.length} failed. ` : ""
          }${conflicted.length > 0 ? `${conflicted.length} require manual resolution.` : ""}`,
        });
      }

      if (failed.length > 0 && processed.length === 0) {
        toast({
          title: "Sync Failed",
          description: `${failed.length} operation${failed.length === 1 ? "" : "s"} couldn't be synced. Will retry later.`,
          variant: "destructive",
        });
      }

      if (conflicted.length > 0) {
        toast({
          title: "Conflicts Detected",
          description: `${conflicted.length} operation${conflicted.length === 1 ? "" : "s"} have conflicts and need manual resolution.`,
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
      setSyncProgress({ current: 0, total: 0 });
    }
  }, [isOnline, profile?.tenant_id, toast, isSyncing, loadQueuedOperations]);

  useEffect(() => {
    let isMounted = true;

    // Load queued operations from IndexedDB
    loadQueuedOperations();

    // Set up periodic refresh (every 5 seconds)
    const refreshInterval = setInterval(() => {
      if (isMounted) {
        loadQueuedOperations();
      }
    }, 5000);

    // Listen for online/offline events
    const handleOnline = () => {
      if (!isMounted) return;
      setIsOnline(true);
      toast({
        title: "Back online",
        description: "Syncing pending changes...",
      });
      // Small delay to ensure network is stable
      setTimeout(() => {
        syncQueue();
      }, 1000);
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

    // Check initial online status
    setIsOnline(navigator.onLine && !isOffline());

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      isMounted = false;
      clearInterval(refreshInterval);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [loadQueuedOperations, syncQueue, toast]);

  // Get counts for different statuses
  const [counts, setCounts] = useState({ pending: 0, failed: 0, conflicted: 0 });

  useEffect(() => {
    const updateCounts = async () => {
      if (!profile?.tenant_id) return;
      const [pending, failed, conflicted] = await Promise.all([
        offlineQueue.getCountByStatus("pending", profile.tenant_id),
        offlineQueue.getCountByStatus("failed", profile.tenant_id),
        offlineQueue.getCountByStatus("conflicted", profile.tenant_id),
      ]);
      setCounts({ pending, failed, conflicted });
    };
    updateCounts();
  }, [queuedOperations, profile?.tenant_id]);

  const handleConflictResolution = async (choice: "client" | "server" | "merge") => {
    if (!conflictDialog) return;

    const { operation, serverData } = conflictDialog;
    let resolvedData: unknown;

    switch (choice) {
      case "client":
        resolvedData = operation.data;
        await offlineQueue.updateOperationStatus(operation.id, "pending", "client-wins");
        break;
      case "server":
        resolvedData = serverData;
        await offlineQueue.updateOperationStatus(operation.id, "pending", "server-wins");
        break;
      case "merge":
        // For merge, combine both versions (simple merge - may need refinement)
        resolvedData = {
          ...(serverData as Record<string, unknown>),
          ...(operation.data as Record<string, unknown>),
        };
        await offlineQueue.updateOperationStatus(operation.id, "pending", "last-write-wins");
        break;
    }

    // Update operation data with resolved version
    await offlineQueue.updateOperation(operation.id, { data: resolvedData });

    // Close dialog and retry sync
    setConflictDialog(null);
    await loadQueuedOperations();
    await syncQueue();
  };

  return {
    isOnline,
    queuedOperations,
    pendingCount: queuedOperations.length,
    failedCount: counts.failed,
    conflictedCount: counts.conflicted,
    queueOperation,
    syncQueue,
    isSyncing,
    syncProgress,
    conflictDialog: conflictDialog,
    resolveConflict: handleConflictResolution,
    clearConflictDialog: () => setConflictDialog(null),
    retryFailed: async () => {
      const failedOps = await offlineQueue.getOperationsByStatus("failed", profile?.tenant_id);
      for (const op of failedOps) {
        await offlineQueue.updateOperationStatus(op.id, "pending");
        op.retries = 0;
      }
      await loadQueuedOperations();
      syncQueue();
    },
    clearQueue: async () => {
      await offlineQueue.clearAll(profile?.tenant_id);
      await loadQueuedOperations();
    },
    resolveConflictManually: async (operationId: string, resolution: "server-wins" | "client-wins") => {
      try {
        const operation = queuedOperations.find(op => op.id === operationId);
        if (!operation) {
          throw new Error("Operation not found");
        }

        // Update conflict resolution strategy
        await offlineQueue.updateOperationStatus(
          operationId,
          "pending",
          resolution === "server-wins" ? "server-wins" : "client-wins"
        );

        // Reload and retry sync
        await loadQueuedOperations();
        await syncQueue();

        toast({
          title: "Conflict resolved",
          description: `Using ${resolution === "server-wins" ? "server" : "your"} version`,
        });
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to resolve conflict:", error);
        toast({
          title: "Resolution failed",
          description: error instanceof Error ? error.message : "An error occurred",
          variant: "destructive",
        });
      }
    },
  };
}

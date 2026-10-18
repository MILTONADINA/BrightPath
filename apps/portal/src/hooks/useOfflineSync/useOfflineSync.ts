/**
 * Offline Sync Hook
 *
 * Manages offline operation queue with conflict resolution.
 * Uses IndexedDB for persistent storage and syncs when back online.
 */

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { offlineQueue, type QueuedOperation, type ConflictResolutionStrategy } from "@/lib/offline/offlineQueue";
import { isOffline } from "@/lib/offlineMode";
import { prodConsole } from "@/lib/production-logger";
import { processSingleOperation, applyConflictChoice, recoverInterruptedOperations, runWithTenantSyncLock, loadVisibleQueuedOperations } from "./helpers";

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

  const loadQueuedOperations = useCallback(async () => {
    try {
      const { operations, restoredConflict } = await loadVisibleQueuedOperations(profile?.tenant_id);
      setQueuedOperations(operations);
      setConflictDialog((current) => current ?? restoredConflict);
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

  const syncQueue = useCallback(async () => {
    if (!navigator.onLine || isOffline()) return;
    if (!profile?.tenant_id) {
      toast({
        title: "Sync Failed",
        description: "User context required for sync",
        variant: "destructive",
      });
      return;
    }
    await runWithTenantSyncLock(profile.tenant_id, async () => {
      setIsSyncing(true);
      const processed: string[] = [];
      const failed: string[] = [];
      const conflicted: string[] = [];

      try {
        const ops = await offlineQueue.getPendingOperations(profile.tenant_id);
        if (ops.length === 0) {
          setQueuedOperations([]);
          return;
        }
        setSyncProgress({ current: 0, total: ops.length });

        for (let i = 0; i < ops.length; i++) {
          const operation = ops[i];
          setSyncProgress({ current: i + 1, total: ops.length });

          try {
            const result = await processSingleOperation(operation, setConflictDialog);
            if (result === "processed") {
              processed.push(operation.id);
            } else if (result === "conflicted") {
              conflicted.push(operation.id);
            }
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);

            if (operation.retries < 3) {
              await offlineQueue.updateOperationStatus(operation.id, "pending", errorMessage);
              failed.push(operation.id);
            } else {
              await offlineQueue.updateOperationStatus(operation.id, "failed", errorMessage);
              failed.push(operation.id);
            }

            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.error(`Failed to sync operation ${operation.id}:`, error);
          }
        }

        await loadQueuedOperations();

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
    });
  }, [profile?.tenant_id, toast, loadQueuedOperations]);

  useEffect(() => {
    let isMounted = true;

    const refreshQueue = async () => {
      try {
        if (profile?.tenant_id) await recoverInterruptedOperations(profile.tenant_id);
        await loadQueuedOperations();
        if (profile?.tenant_id && navigator.onLine && !isOffline()) await syncQueue();
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to refresh offline sync queue:", error);
      }
    };
    void refreshQueue();

    const refreshInterval = setInterval(() => {
      if (isMounted) void refreshQueue();
    }, 5000);

    const handleOnline = () => {
      if (!isMounted) return;
      setIsOnline(true);
      toast({ title: "Back online", description: "Syncing pending changes..." });
      void syncQueue();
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

    setIsOnline(navigator.onLine && !isOffline());

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      isMounted = false;
      clearInterval(refreshInterval);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [loadQueuedOperations, profile?.tenant_id, syncQueue, toast]);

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
    updateCounts().catch((error: unknown) => {
      prodConsole.error("Failed to update offline queue counts:", error);
    });
  }, [queuedOperations, profile?.tenant_id]);

  const handleConflictResolution = async (choice: "client" | "server" | "merge") => {
    if (!conflictDialog) return;
    await applyConflictChoice(conflictDialog.operation, conflictDialog.serverData, choice);
    setConflictDialog(null);
    await loadQueuedOperations();
    await syncQueue();
  };

  return {
    isOnline,
    queuedOperations,
    pendingCount: queuedOperations.filter((operation) => operation.status === 'pending').length,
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
      try {
        const failedOps = await offlineQueue.getOperationsByStatus("failed", profile?.tenant_id);
        for (const op of failedOps) {
          await offlineQueue.updateOperationStatus(op.id, "pending");
          op.retries = 0;
        }
        await loadQueuedOperations();
        await syncQueue();
      } catch (error) {
        prodConsole.error("Failed to retry failed operations:", error);
        toast({ title: "Retry Failed", description: "Couldn't retry the failed operations. Please try again.", variant: "destructive" });
      }
    },
    clearQueue: async () => {
      try {
        await offlineQueue.clearAll(profile?.tenant_id);
        await loadQueuedOperations();
      } catch (error) {
        prodConsole.error("Failed to clear the offline queue:", error);
        toast({ title: "Clear Failed", description: "Couldn't clear the offline queue. Please try again.", variant: "destructive" });
      }
    },
    resolveConflictManually: async (operationId: string, resolution: "server-wins" | "client-wins") => {
      try {
        const operation = queuedOperations.find(op => op.id === operationId);
        if (!operation) throw new Error("Operation not found");

        await offlineQueue.updateOperationStatus(
          operationId,
          "pending",
          undefined,
          undefined,
          resolution === "server-wins" ? "server-wins" : "client-wins"
        );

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

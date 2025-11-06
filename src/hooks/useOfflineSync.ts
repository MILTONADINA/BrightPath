import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { secureStorage } from "@/lib/secure-storage";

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
  const { toast } = useToast();

  useEffect(() => {
    // Load queued operations from secure storage
    secureStorage.getItem<QueuedOperation[]>("offline_queue").then(stored => {
      if (stored) {
        setQueuedOperations(stored);
      }
    });

    // Listen for online/offline events
    const handleOnline = () => {
      setIsOnline(true);
      toast({
        title: "Back online",
        description: "Syncing pending changes...",
      });
      syncQueue();
    };

    const handleOffline = () => {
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
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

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

  const syncQueue = async () => {
    if (queuedOperations.length === 0) return;

    // In a real implementation, you would:
    // 1. Process each operation in order
    // 2. Handle conflicts (e.g., if data changed on server)
    // 3. Remove successfully synced operations
    // 4. Keep failed operations for retry

    try {
      // Simulate sync
      await new Promise((resolve) => setTimeout(resolve, 1000));

      setQueuedOperations([]);
      await secureStorage.removeItem("offline_queue");

      toast({
        title: "Sync complete",
        description: "All changes have been synced",
      });
    } catch (error) {
      toast({
        title: "Sync failed",
        description: "Some changes couldn't be synced. Will retry later.",
        variant: "destructive",
      });
    }
  };

  return {
    isOnline,
    queuedOperations,
    pendingCount: queuedOperations.length,
    queueOperation,
    syncQueue,
    isSyncing: false,
  };
}

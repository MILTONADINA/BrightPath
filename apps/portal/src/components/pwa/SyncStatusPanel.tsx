/**
 * Sync Status Panel Component
 * Shows detailed sync status with pending changes and conflict resolution
 * Matches specification: Pending changes counter, conflict resolution, sync progress
 */

import { useState } from "react";

import CircularProgress from "@mui/material/CircularProgress";

import CloudIcon from "@mui/icons-material/Cloud";
import CloudOffIcon from "@mui/icons-material/CloudOff";

import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { ConflictResolutionDialog } from "@/components/offline/ConflictResolutionDialog";
import { SyncOperationsList } from "./SyncOperationsList";
import type { QueuedOperation } from "@/lib/offline/offlineQueue";
import { Box } from "@mui/material";

export function SyncStatusPanel() {
  const {
    isOnline,
    queuedOperations,
    pendingCount,
    isSyncing,
    syncQueue,
    conflictDialog,
    resolveConflict,
    clearConflictDialog,
  } = useOfflineSync();
  const [isOpen, setIsOpen] = useState(false);

  // Resolve conflict manually
  const resolveConflictManually = async (operationId: string, resolution: "server-wins" | "client-wins") => {
    const { offlineQueue } = await import("@/lib/offlineQueue");
    const { toast } = await import("sonner");

    try {
      // Update conflict resolution strategy
      await offlineQueue.updateOperationStatus(
        operationId,
        "pending",
        undefined,
        undefined,
        resolution
      );

      // Retry sync
      await syncQueue();

      toast.success(`Conflict resolved - using ${resolution === "server-wins" ? "server" : "your"} version`);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to resolve conflict:", error);
      toast.error("Failed to resolve conflict. Please try again.");
    }
  };

  if (isOnline && pendingCount === 0) {
    return null;
  }

  const failedOperations = queuedOperations.filter((op: QueuedOperation) => op.status === "failed");
  const conflictedOperations = queuedOperations.filter((op: QueuedOperation) => op.status === "conflicted");
  const pendingOperations = queuedOperations.filter((op: QueuedOperation) => !op.status || op.status === "pending");

  const getOperationLabel = (op: QueuedOperation) => {
    const tableName = op.table.replace(/_/g, " ");
    switch (op.type) {
      case "create":
        return `Create ${tableName}`;
      case "update":
        return `Update ${tableName}`;
      case "delete":
        return `Delete ${tableName}`;
      default:
        return `${op.type} ${tableName}`;
    }
  };

  return (
    <>
      {/* Conflict Resolution Dialog */}
      {conflictDialog && (
        <ConflictResolutionDialog
          operation={conflictDialog.operation}
          serverData={conflictDialog.serverData}
          onResolve={async (choice) => {
            await resolveConflict(choice);
          }}
          onCancel={clearConflictDialog}
        />
      )}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          sx={{ position: 'relative' }}
        >
          {isOnline ? (
            isSyncing ? (
              <>
                <CircularProgress size={16} sx={{ mr: 1 }} />
                Syncing...
              </>
            ) : (
              <>
                <CloudIcon sx={{ height: 16, width: 16, mr: 1 }} />
                {pendingCount} pending
                {pendingCount > 0 && (
                  <Badge variant="destructive" sx={{ ml: 1, height: 20, width: 20, p: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {pendingCount}
                  </Badge>
                )}
              </>
            )
          ) : (
            <>
              <CloudOffIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Offline
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '80vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {isOnline ? (
              isSyncing ? (
                <>
                  <CircularProgress size={20} />
                  Syncing Changes
                </>
              ) : (
                <>
                  <CloudIcon sx={{ height: 20, width: 20 }} />
                  Sync Status
                </>
              )
            ) : (
              <>
                <CloudOffIcon sx={{ height: 20, width: 20 }} />
                Offline Mode
              </>
            )}
          </DialogTitle>
          <DialogDescription>
            {isOnline
              ? "View and manage pending changes that will be synced"
              : "You're offline. Changes will sync when you reconnect."}
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Status Summary */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pendingOperations.length}</Box>
              </CardContent>
            </Card>
            {failedOperations.length > 0 && (
              <Card sx={{ borderColor: 'error.main' }}>
                <CardHeader sx={{ pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>Failed</CardTitle>
                </CardHeader>
                <CardContent>
                  <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{failedOperations.length}</Box>
                </CardContent>
              </Card>
            )}
            {conflictedOperations.length > 0 && (
              <Card sx={{ borderColor: 'warning.main' }}>
                <CardHeader sx={{ pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Conflicts</CardTitle>
                </CardHeader>
                <CardContent>
                  <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{conflictedOperations.length}</Box>
                </CardContent>
              </Card>
            )}
          </Box>

          {/* Sync Progress */}
          {isSyncing && (
            <Card>
              <CardContent sx={{ pt: 3 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span>Syncing changes...</span>
                    <span>{pendingOperations.length} remaining</span>
                  </Box>
                  <Progress value={((queuedOperations.length - pendingOperations.length) / queuedOperations.length) * 100} />
                </Box>
              </CardContent>
            </Card>
          )}

          {/* Operations Lists */}
          <SyncOperationsList
            pendingOperations={pendingOperations}
            failedOperations={failedOperations}
            conflictedOperations={conflictedOperations}
            onRetrySync={() => { void syncQueue(); /* syncQueue catches its own errors */ }}
            onResolveConflict={(a0, a1) => { void resolveConflictManually(a0, a1); /* resolveConflictManually catches its own errors */ }}
            getOperationLabel={getOperationLabel}
          />

          {/* Actions */}
          {isOnline && pendingCount > 0 && !isSyncing && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button onClick={() => { void syncQueue(); /* syncQueue catches its own errors */ }} sx={{ flex: 1 }}>
                <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Sync Now
              </Button>
            </Box>
          )}

          {!isOnline && (
            <Card>
              <CardContent sx={{ pt: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <CloudOffIcon sx={{ height: 20, width: 20 }} />
                  <p>
                    You're offline. {pendingCount} change{pendingCount !== 1 ? "s" : ""} will sync automatically when you reconnect.
                  </p>
                </Box>
              </CardContent>
            </Card>
          )}
        </Box>
      </DialogContent>
    </Dialog>
    </>
  );
}


/**
 * Sync Status Panel Component
 * Shows detailed sync status with pending changes and conflict resolution
 * Matches specification: Pending changes counter, conflict resolution, sync progress
 */

import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import CloudIcon from "@mui/icons-material/Cloud";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { format } from "date-fns";
import { ConflictResolutionDialog } from "@/components/offline/ConflictResolutionDialog";
import type { QueuedOperation } from "@/lib/offlineQueue";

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
  const conflictedOperations = queuedOperations.filter((op: QueuedOperation) => op.status === "conflict");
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
          className="relative"
        >
          {isOnline ? (
            isSyncing ? (
              <>
                <CircularProgress className="h-4 w-4 mr-2 animate-spin" />
                Syncing...
              </>
            ) : (
              <>
                <CloudIcon className="h-4 w-4 mr-2" />
                {pendingCount} pending
                {pendingCount > 0 && (
                  <Badge variant="destructive" className="ml-2 h-5 w-5 p-0 flex items-center justify-center">
                    {pendingCount}
                  </Badge>
                )}
              </>
            )
          ) : (
            <>
              <CloudOffIcon className="h-4 w-4 mr-2" />
              Offline
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isOnline ? (
              isSyncing ? (
                <>
                  <CircularProgress className="h-5 w-5 animate-spin" />
                  Syncing Changes
                </>
              ) : (
                <>
                  <CloudIcon className="h-5 w-5" />
                  Sync Status
                </>
              )
            ) : (
              <>
                <CloudOffIcon className="h-5 w-5" />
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

        <div className="space-y-4">
          {/* Status Summary */}
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Pending</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{pendingOperations.length}</div>
              </CardContent>
            </Card>
            {failedOperations.length > 0 && (
              <Card className="border-destructive">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-destructive">Failed</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">{failedOperations.length}</div>
                </CardContent>
              </Card>
            )}
            {conflictedOperations.length > 0 && (
              <Card className="border-warning">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-warning">Conflicts</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-warning">{conflictedOperations.length}</div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sync Progress */}
          {isSyncing && (
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Syncing changes...</span>
                    <span>{pendingOperations.length} remaining</span>
                  </div>
                  <Progress value={((queuedOperations.length - pendingOperations.length) / queuedOperations.length) * 100} />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pending Operations */}
          {pendingOperations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Pending Changes</CardTitle>
                <CardDescription>These changes will sync when online</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {pendingOperations.map((op: QueuedOperation) => (
                  <div
                    key={op.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium">{getOperationLabel(op)}</p>
                      <p className="text-xs text-muted-foreground">
                        Queued {format(new Date(op.timestamp), "MMM d, h:mm a")}
                      </p>
                    </div>
                    <Badge variant="outline">Pending</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Failed Operations */}
          {failedOperations.length > 0 && (
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-base text-destructive">Failed to Sync</CardTitle>
                <CardDescription>These changes couldn't be synced</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {failedOperations.map((op: QueuedOperation) => (
                  <div
                    key={op.id}
                    className="flex items-start justify-between p-3 border border-destructive rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium">{getOperationLabel(op)}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {op.error || "Sync failed"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          // Retry failed operation
                          syncQueue();
                        }}
                      >
                        <RefreshIcon className="h-3 w-3 mr-1" />
                        Retry
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Conflicted Operations */}
          {conflictedOperations.length > 0 && (
            <Card className="border-warning">
              <CardHeader>
                <CardTitle className="text-base text-warning">Conflicts Detected</CardTitle>
                <CardDescription>These changes conflict with server data</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {conflictedOperations.map((op: QueuedOperation) => (
                  <div
                    key={op.id}
                    className="flex items-start justify-between p-3 border border-warning rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium">{getOperationLabel(op)}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Data was modified on server
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (resolveConflictManually) {
                            resolveConflictManually(op.id, "server-wins");
                          }
                        }}
                      >
                        Keep Server
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (resolveConflictManually) {
                            resolveConflictManually(op.id, "client-wins");
                          }
                        }}
                      >
                        Keep Mine
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          {isOnline && pendingCount > 0 && !isSyncing && (
            <div className="flex gap-2">
              <Button onClick={syncQueue} className="flex-1">
                <RefreshIcon className="h-4 w-4 mr-2" />
                Sync Now
              </Button>
            </div>
          )}

          {!isOnline && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <CloudOffIcon className="h-5 w-5" />
                  <p>
                    You're offline. {pendingCount} change{pendingCount !== 1 ? "s" : ""} will sync automatically when you reconnect.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}


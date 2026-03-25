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
          sx={{ position: 'relative' }}
        >
          {isOnline ? (
            isSyncing ? (
              <>
                <CircularProgress sx={{ height: 16, width: 16, mr: 1, animation: 'spin 1s linear infinite' }} />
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
                  <CircularProgress sx={{ height: 20, width: 20, animation: 'spin 1s linear infinite' }} />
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
              <Card className="border-destructive">
                <CardHeader sx={{ pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>Failed</CardTitle>
                </CardHeader>
                <CardContent>
                  <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{failedOperations.length}</Box>
                </CardContent>
              </Card>
            )}
            {conflictedOperations.length > 0 && (
              <Card className="border-warning">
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

          {/* Pending Operations */}
          {pendingOperations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle sx={{ fontSize: '1rem' }}>Pending Changes</CardTitle>
                <CardDescription>These changes will sync when online</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {pendingOperations.map((op: QueuedOperation) => (
                  <Box
                    key={op.id}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                  >
                    <Box sx={{ flex: 1 }}>
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{getOperationLabel(op)}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Queued {format(new Date(op.timestamp), "MMM d, h:mm a")}
                      </Box>
                    </Box>
                    <Badge variant="outline">Pending</Badge>
                  </Box>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Failed Operations */}
          {failedOperations.length > 0 && (
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle sx={{ fontSize: '1rem', color: 'error.main' }}>Failed to Sync</CardTitle>
                <CardDescription>These changes couldn't be synced</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {failedOperations.map((op: QueuedOperation) => (
                  <Box
                    key={op.id}
                    className="border-destructive" sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                  >
                    <Box sx={{ flex: 1 }}>
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{getOperationLabel(op)}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        {op.error || "Sync failed"}
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          // Retry failed operation
                          syncQueue();
                        }}
                      >
                        <RefreshIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        Retry
                      </Button>
                    </Box>
                  </Box>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Conflicted Operations */}
          {conflictedOperations.length > 0 && (
            <Card className="border-warning">
              <CardHeader>
                <CardTitle sx={{ fontSize: '1rem', color: 'warning.main' }}>Conflicts Detected</CardTitle>
                <CardDescription>These changes conflict with server data</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {conflictedOperations.map((op: QueuedOperation) => (
                  <Box
                    key={op.id}
                    className="border-warning" sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                  >
                    <Box sx={{ flex: 1 }}>
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{getOperationLabel(op)}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        Data was modified on server
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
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
                    </Box>
                  </Box>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          {isOnline && pendingCount > 0 && !isSyncing && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button onClick={syncQueue} sx={{ flex: 1 }}>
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


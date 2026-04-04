/**
 * Sync Operations List
 * Shows pending, failed, and conflicted operations in the sync panel
 */

import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { QueuedOperation } from "@/lib/offline/offlineQueue";
import { format } from "date-fns";
import { Box } from "@mui/material";

interface SyncOperationsListProps {
  failedOperations: QueuedOperation[];
  conflictedOperations: QueuedOperation[];
  pendingOperations: QueuedOperation[];
  onRetrySync: () => void;
  onResolveConflict: (operationId: string, resolution: "server-wins" | "client-wins") => void;
  getOperationLabel: (op: QueuedOperation) => string;
}

export function SyncOperationsList({
  failedOperations,
  conflictedOperations,
  pendingOperations,
  onRetrySync,
  onResolveConflict,
  getOperationLabel,
}: SyncOperationsListProps) {
  return (
    <>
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
        <Card sx={{ borderColor: 'error.main' }}>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1rem', color: 'error.main' }}>Failed to Sync</CardTitle>
            <CardDescription>These changes couldn't be synced</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {failedOperations.map((op: QueuedOperation) => (
              <Box
                key={op.id}
                sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'error.main', borderRadius: 2 }}
              >
                <Box sx={{ flex: 1 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{getOperationLabel(op)}</Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                    {op.error || "Sync failed"}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button size="sm" variant="outline" onClick={onRetrySync}>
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
        <Card sx={{ borderColor: 'warning.main' }}>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1rem', color: 'warning.main' }}>Conflicts Detected</CardTitle>
            <CardDescription>These changes conflict with server data</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {conflictedOperations.map((op: QueuedOperation) => (
              <Box
                key={op.id}
                sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'warning.main', borderRadius: 2 }}
              >
                <Box sx={{ flex: 1 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{getOperationLabel(op)}</Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                    Data was modified on server
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button size="sm" variant="outline" onClick={() => onResolveConflict(op.id, "server-wins")}>
                    Keep Server
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => onResolveConflict(op.id, "client-wins")}>
                    Keep Mine
                  </Button>
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
}

/**
 * Conflict Resolution Dialog
 * Shown when offline sync detects conflicts between local and server data
 */

import { useState } from "react";
import { toast } from "sonner";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { QueuedOperation } from "@/lib/offline/offlineQueue";
import { Box } from "@mui/material";

interface ConflictResolutionDialogProps {
  operation: QueuedOperation;
  serverData: unknown;
  onResolve: (choice: "client" | "server" | "merge") => Promise<void>;
  onCancel?: () => void;
}

export function ConflictResolutionDialog({
  operation,
  serverData,
  onResolve,
  onCancel,
}: ConflictResolutionDialogProps) {
  const [isResolving, setIsResolving] = useState(false);

  const handleResolve = async (choice: "client" | "server" | "merge") => {
    setIsResolving(true);
    try {
      await onResolve(choice);
    } catch {
      toast.error("Could not resolve the conflict. Please try again.");
    } finally {
      setIsResolving(false);
    }
  };

  const operationType = operation.type === "create" ? "Creating" : operation.type === "update" ? "Updating" : "Deleting";
  const entityType = operation.table || "record";

  return (
    <Dialog open={true} onOpenChange={() => onCancel?.()}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
            Data Conflict Detected
          </DialogTitle>
          <DialogDescription>
            The {entityType} you're trying to sync has been changed on the server since you last saved it offline.
            Choose how to resolve this conflict.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <WarningIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <strong>Operation:</strong> {operationType} {entityType}
              <br />
              <strong>Queued at:</strong> {new Date(operation.timestamp).toLocaleString()}
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
            <Card>
              <CardHeader>
                <CardTitle sx={{ fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CancelIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  Your Version (Offline)
                </CardTitle>
                <CardDescription>Changes you made while offline</CardDescription>
              </CardHeader>
              <CardContent>
                <Box component="pre" sx={{ maxHeight: 128 }} sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', p: 1, borderRadius: 1, overflow: 'auto' }}>
                  {JSON.stringify(operation.data, null, 2)}
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle sx={{ fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                  Server Version (Current)
                </CardTitle>
                <CardDescription>Current data on the server</CardDescription>
              </CardHeader>
              <CardContent>
                <Box component="pre" sx={{ maxHeight: 128 }} sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', p: 1, borderRadius: 1, overflow: 'auto' }}>
                  {JSON.stringify(serverData, null, 2)}
                </Box>
              </CardContent>
            </Card>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Choose resolution:</Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(1, 1fr)', gap: 1 }}>
              <Button
                variant="outline"
                onClick={() => { void handleResolve("client"); }}
                disabled={isResolving}
                sx={{ justifyContent: 'flex-start' }}
              >
                Use My Version
                <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary', ml: 1 }}>
                  (Overwrite server with your offline changes)
                </Box>
              </Button>
              <Button
                variant="outline"
                onClick={() => { void handleResolve("server"); }}
                disabled={isResolving}
                sx={{ justifyContent: 'flex-start' }}
              >
                Use Server Version
                <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary', ml: 1 }}>
                  (Discard your offline changes)
                </Box>
              </Button>
              {operation.type === "update" && (
                <Button
                  variant="outline"
                  onClick={() => { void handleResolve("merge"); }}
                  disabled={isResolving}
                  sx={{ justifyContent: 'flex-start' }}
                >
                  Merge Changes
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary', ml: 1 }}>
                    (Combine both versions - may require manual review)
                  </Box>
                </Button>
              )}
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          {onCancel && (
            <Button variant="ghost" onClick={onCancel} disabled={isResolving}>
              Cancel
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


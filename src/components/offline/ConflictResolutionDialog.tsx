/**
 * Conflict Resolution Dialog
 * Shown when offline sync detects conflicts between local and server data
 */

import { useState } from "react";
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
import type { QueuedOperation } from "@/lib/offlineQueue";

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
    } finally {
      setIsResolving(false);
    }
  };

  const operationType = operation.type === "create" ? "Creating" : operation.type === "update" ? "Updating" : "Deleting";
  const entityType = operation.table || "record";

  return (
    <Dialog open={true} onOpenChange={() => onCancel?.()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WarningIcon className="h-5 w-5 text-warning" />
            Data Conflict Detected
          </DialogTitle>
          <DialogDescription>
            The {entityType} you're trying to sync has been changed on the server since you last saved it offline.
            Choose how to resolve this conflict.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Alert>
            <WarningIcon className="h-4 w-4" />
            <AlertDescription>
              <strong>Operation:</strong> {operationType} {entityType}
              <br />
              <strong>Queued at:</strong> {new Date(operation.timestamp).toLocaleString()}
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <CancelIcon className="h-4 w-4 text-muted-foreground" />
                  Your Version (Offline)
                </CardTitle>
                <CardDescription>Changes you made while offline</CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="text-xs bg-muted p-2 rounded overflow-auto max-h-32">
                  {JSON.stringify(operation.data, null, 2)}
                </pre>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <CheckCircleIcon className="h-4 w-4 text-primary" />
                  Server Version (Current)
                </CardTitle>
                <CardDescription>Current data on the server</CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="text-xs bg-muted p-2 rounded overflow-auto max-h-32">
                  {JSON.stringify(serverData, null, 2)}
                </pre>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Choose resolution:</p>
            <div className="grid grid-cols-1 gap-2">
              <Button
                variant="outline"
                onClick={() => handleResolve("client")}
                disabled={isResolving}
                className="justify-start"
              >
                Use My Version
                <span className="text-xs text-muted-foreground ml-2">
                  (Overwrite server with your offline changes)
                </span>
              </Button>
              <Button
                variant="outline"
                onClick={() => handleResolve("server")}
                disabled={isResolving}
                className="justify-start"
              >
                Use Server Version
                <span className="text-xs text-muted-foreground ml-2">
                  (Discard your offline changes)
                </span>
              </Button>
              {operation.type === "update" && (
                <Button
                  variant="outline"
                  onClick={() => handleResolve("merge")}
                  disabled={isResolving}
                  className="justify-start"
                >
                  Merge Changes
                  <span className="text-xs text-muted-foreground ml-2">
                    (Combine both versions - may require manual review)
                  </span>
                </Button>
              )}
            </div>
          </div>
        </div>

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


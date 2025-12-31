/**
 * Impersonate User Dialog
 * Allows platform admins to impersonate users for support
 * Requires reason and logs all actions
 */

import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { startImpersonation } from "@/lib/auth/impersonation";
import { supabase } from "@/integrations/supabase/client";

interface ImpersonateUserDialogProps {
  open: boolean;
  onClose: () => void;
  targetUserId: string;
  targetUserName?: string;
  targetTenantName?: string;
  onImpersonate?: () => void;
}

export function ImpersonateUserDialog({
  open,
  onClose,
  targetUserId,
  targetUserName,
  targetTenantName,
  onImpersonate,
}: ImpersonateUserDialogProps) {
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleImpersonate = async () => {
    if (!reason.trim()) {
      toast({
        title: "Reason required",
        description: "Please provide a reason for impersonating this user.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const { session } = await startImpersonation(targetUserId, reason.trim(), {
        target_user_name: targetUserName,
        target_tenant_name: targetTenantName,
      });

      toast({
        title: "Impersonation started",
        description: `You are now impersonating ${targetUserName || "this user"}. All actions will be logged.`,
      });

      // Reload to switch to target user's context
      window.location.reload();
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to start impersonation:", error);
      toast({
        title: "Failed to impersonate",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ManageAccountsIcon className="h-5 w-5" />
            Impersonate User
          </DialogTitle>
          <DialogDescription>
            Impersonate this user to provide support. All actions will be logged for audit purposes.
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            <strong>Important:</strong> You will be logged in as this user. All actions you take will be
            recorded in the audit log with your admin ID. This session will expire after 30 minutes.
          </AlertDescription>
        </Alert>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Target User</Label>
            <Input
              value={targetUserName || targetUserId}
              disabled
              className="bg-muted"
            />
          </div>

          {targetTenantName && (
            <div className="space-y-2">
              <Label>Tenant</Label>
              <Input
                value={targetTenantName}
                disabled
                className="bg-muted"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="reason">
              Reason for Impersonation <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="reason"
              placeholder="e.g., Support ticket #1234 - User reports login issues"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
            />
            <p className="text-xs text-muted-foreground">
              Provide a clear reason for this impersonation session. This will be logged for audit purposes.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            onClick={handleImpersonate}
            disabled={!reason.trim() || isLoading}
            className="flex items-center gap-2"
          >
            <ManageAccountsIcon className="h-4 w-4" />
            Start Impersonation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


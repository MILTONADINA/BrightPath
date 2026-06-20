/**
 * Impersonate User Dialog
 * Allows platform admins to impersonate users for support
 * Requires reason and logs all actions
 */

import { useState } from "react";
import Box from "@mui/material/Box";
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
import { useToast } from "@/hooks/useToast";
import { startImpersonation } from "@/lib/auth/impersonation";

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
      await startImpersonation(targetUserId, reason.trim(), {
        target_user_name: targetUserName,
        target_tenant_name: targetTenantName,
      });

      toast({
        title: "Impersonation started",
        description: `You are now impersonating ${targetUserName || "this user"}. All actions will be logged.`,
      });

      // Notify caller (e.g. close the dialog) before swapping context
      onImpersonate?.();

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
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ManageAccountsIcon sx={{ height: 20, width: 20 }} />
            Impersonate User
          </DialogTitle>
          <DialogDescription>
            Impersonate this user to provide support. All actions will be logged for audit purposes.
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <strong>Important:</strong> You will be logged in as this user. All actions you take will be
            recorded in the audit log with your admin ID. This session will expire after 30 minutes.
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Target User</Label>
            <Input
              value={targetUserName || targetUserId}
              disabled
              sx={{ bgcolor: 'grey.100' }}
            />
          </Box>

          {targetTenantName && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Tenant</Label>
              <Input
                value={targetTenantName}
                disabled
                sx={{ bgcolor: 'grey.100' }}
              />
            </Box>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="reason">
              Reason for Impersonation <Box component="span" sx={{ color: 'error.main' }}>*</Box>
            </Label>
            <Textarea
              id="reason"
              placeholder="e.g., Support ticket #1234 - User reports login issues"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Provide a clear reason for this impersonation session. This will be logged for audit purposes.
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            onClick={handleImpersonate}
            disabled={!reason.trim() || isLoading}
            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          >
            <ManageAccountsIcon sx={{ height: 16, width: 16 }} />
            Start Impersonation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

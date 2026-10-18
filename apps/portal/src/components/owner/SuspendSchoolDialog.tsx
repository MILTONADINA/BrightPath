import { useState } from "react";
import BlockIcon from "@mui/icons-material/Block";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import { Box } from "@mui/material";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { backendApi } from "@/lib/backend-api";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

interface SuspendSchoolDialogProps {
  open: boolean;
  onClose: () => void;
  schoolId: string;
  schoolName: string;
  isSuspended: boolean;
}

export function SuspendSchoolDialog({
  open,
  onClose,
  schoolId,
  schoolName,
  isSuspended,
}: SuspendSchoolDialogProps) {
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const handleAction = async () => {
    if (!reason.trim() && isSuspended) {
      // Reactivation doesn't require reason
    } else if (!reason.trim()) {
      toast({
        title: "Reason required",
        description: "Please provide a reason for suspending this school.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Only SuspendSchoolDto-whitelisted fields (active + metadata). The
      // suspension timestamp lives inside metadata, which the service merges
      // into the org settings JSON — there is no top-level suspended_at column.
      const updateData: Record<string, unknown> = {
        // R79: the NEW active state is the opposite of the action — when the
        // school is currently suspended (isSuspended) we reactivate (active=true);
        // when currently active we suspend (active=false). Was `!isSuspended`,
        // which inverted both, so "Suspend" left the school active.
        active: isSuspended,
        metadata: {
          suspension_reason: isSuspended ? null : reason,
          suspended_at: isSuspended ? null : new Date().toISOString(),
          reactivated_at: isSuspended ? new Date().toISOString() : null,
        },
      };

      await backendApi.put(`/organization/schools/${schoolId}`, updateData);

      // Log audit event via API. tenant_id + user_id are intentionally NOT sent:
      // the controller derives both from the caller's JWT (CreateAuditLogDto
      // rejects them as non-whitelisted).
      if (profile?.tenant_id) {
        await backendApi.post('/audit-logs', {
          action: isSuspended ? "reactivate_school" : "suspend_school",
          entity_type: "school",
          entity_id: schoolId,
          metadata: {
            school_name: schoolName,
            reason: isSuspended ? "Reactivated" : reason,
          },
        });
      }

      await queryClient.invalidateQueries({ queryKey: ["schools"] });
      await queryClient.invalidateQueries({ queryKey: ["owner-dashboard"] });

      toast({
        title: isSuspended ? "School reactivated" : "School suspended",
        description: isSuspended
          ? `${schoolName} has been reactivated and is now accessible.`
          : `${schoolName} has been suspended. All users will be unable to access the system.`,
      });

      onClose();
      setReason("");
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error(`Failed to ${isSuspended ? "reactivate" : "suspend"} school:`, error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : `Failed to ${isSuspended ? "reactivate" : "suspend"} school`,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isSuspended ? "Reactivate School" : "Suspend School"}
          </DialogTitle>
          <DialogDescription>
            {isSuspended
              ? `Reactivate ${schoolName} to restore access for all users.`
              : `Suspend ${schoolName}. This will prevent all users from accessing the system.`}
          </DialogDescription>
        </DialogHeader>

        {!isSuspended && (
          <Alert variant="destructive">
            <WarningIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Suspending a school will immediately prevent all users from accessing the system.
              This action should only be used in cases of non-payment, policy violations, or
              security concerns.
            </AlertDescription>
          </Alert>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          {!isSuspended && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="reason">
                Reason for Suspension <Box component="span" sx={{ color: 'error.main' }}>*</Box>
              </Label>
              <Textarea
                id="reason"
                placeholder="e.g., Non-payment, policy violation, security concern..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                required
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                This reason will be recorded in the audit log.
              </Box>
            </Box>
          )}
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={() => { void handleAction(); /* handleAction catches its own errors */ }}
            disabled={(!isSuspended && !reason.trim()) || isSubmitting}
            variant={isSuspended ? "default" : "destructive"}
          >
            {isSuspended ? (
              <>
                <CheckCircleIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Reactivate
              </>
            ) : (
              <>
                <BlockIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Suspend School
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

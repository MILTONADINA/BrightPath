import { useState } from "react";
import BlockIcon from "@mui/icons-material/Block";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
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
      const updateData: Record<string, unknown> = {
        active: !isSuspended,
        suspended_at: isSuspended ? null : new Date().toISOString(),
        metadata: {
          suspension_reason: isSuspended ? null : reason,
          suspended_at: isSuspended ? null : new Date().toISOString(),
          reactivated_at: isSuspended ? new Date().toISOString() : null,
        },
      };

      await backendApi.put(`/schools/${schoolId}`, updateData);

      // Log audit event via API
      if (profile?.tenant_id) {
        await backendApi.post('/audit-logs', {
          tenant_id: profile.tenant_id,
          user_id: profile.id,
          action: isSuspended ? "reactivate_school" : "suspend_school",
          entity_type: "school",
          entity_id: schoolId,
          metadata: {
            school_name: schoolName,
            reason: isSuspended ? "Reactivated" : reason,
          },
        });
      }

      queryClient.invalidateQueries({ queryKey: ["schools"] });
      queryClient.invalidateQueries({ queryKey: ["owner-dashboard"] });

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
            <WarningIcon className="h-4 w-4" />
            <AlertDescription>
              Suspending a school will immediately prevent all users from accessing the system.
              This action should only be used in cases of non-payment, policy violations, or
              security concerns.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-4 py-4">
          {!isSuspended && (
            <div className="space-y-2">
              <Label htmlFor="reason">
                Reason for Suspension <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="reason"
                placeholder="e.g., Non-payment, policy violation, security concern..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                required
              />
              <p className="text-xs text-muted-foreground">
                This reason will be recorded in the audit log.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleAction}
            disabled={(!isSuspended && !reason.trim()) || isSubmitting}
            variant={isSuspended ? "default" : "destructive"}
          >
            {isSuspended ? (
              <>
                <CheckCircleIcon className="h-4 w-4 mr-2" />
                Reactivate
              </>
            ) : (
              <>
                <BlockIcon className="h-4 w-4 mr-2" />
                Suspend School
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


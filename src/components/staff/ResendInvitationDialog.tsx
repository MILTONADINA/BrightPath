import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { backendApi } from "@/lib/backend-api";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

interface ResendInvitationDialogProps {
  open: boolean;
  onClose: () => void;
  invitationId: string;
  email: string;
  fullName: string;
  expiresAt: string;
}

export function ResendInvitationDialog({
  open,
  onClose,
  invitationId,
  email,
  fullName,
  expiresAt,
}: ResendInvitationDialogProps) {
  const [isResending, setIsResending] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const isExpired = new Date(expiresAt) < new Date();

  const handleResend = async () => {
    setIsResending(true);
    try {
      // Use backend API to resend invitation
      // Backend handles: new password generation, expiry update, email sending
      const newExpiresAt = new Date();
      newExpiresAt.setDate(newExpiresAt.getDate() + 7); // 7 days from now
      
      await backendApi.post(`/invitations/${invitationId}/resend`, {
        email,
        fullName,
      });

      queryClient.invalidateQueries({ queryKey: ["staff-invitations"] });
      queryClient.invalidateQueries({ queryKey: ["staff"] });

      toast({
        title: "Invitation resent",
        description: `A new invitation has been sent to ${email}. The invitation expires on ${format(newExpiresAt, "MMMM d, yyyy")}.`,
      });

      onClose();
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to resend invitation:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to resend invitation",
        variant: "destructive",
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Resend Invitation</DialogTitle>
          <DialogDescription>
            Send a new invitation to {fullName} ({email})
          </DialogDescription>
        </DialogHeader>

        {isExpired && (
          <Alert>
            <ErrorIcon className="h-4 w-4" />
            <AlertDescription>
              This invitation expired on {format(new Date(expiresAt), "MMMM d, yyyy")}. A new invitation will be generated with a new expiry date.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-4 py-4">
          <div className="text-sm text-muted-foreground">
            <p>A new invitation email will be sent with:</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>New temporary password</li>
              <li>7-day expiry period</li>
              <li>Link to accept invitation</li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isResending}>
            Cancel
          </Button>
          <Button onClick={handleResend} disabled={isResending}>
            {isResending ? (
              <>
                <RefreshIcon className="h-4 w-4 mr-2 animate-spin" />
                Resending...
              </>
            ) : (
              <>
                <MailIcon className="h-4 w-4 mr-2" />
                Resend Invitation
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


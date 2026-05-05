import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/useToast";
import { useInvitations } from "@/hooks/useInvitations";
import { useAuth } from "@/contexts/AuthContext";
import { InviteSuccessView } from "./InviteSuccessView";
import { InviteUserForm } from "./InviteUserForm";
import { type InviteFormData } from "./InviteUserForm.types";

interface InviteUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function InviteUserDialog({ open, onOpenChange, onSuccess }: InviteUserDialogProps) {
  const { toast } = useToast();
  const { profile } = useAuth();
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  const { createInvitation, isCreating: isSubmitting } = useInvitations();

  const onSubmit = (data: InviteFormData) => {
    createInvitation(
      {
        username: data.username,
        display_name: data.display_name,
        email: data.email || undefined,
        phone: data.phone,
        role: data.role,
        tenant_note: data.tenant_note,
      },
      {
        onSuccess: (result) => {
          if (!result.invitation || !result.tempPassword) {
            toast({
              title: "Error",
              description: "Failed to generate invitation details",
              variant: "destructive",
            });
            return;
          }

          const link = `${window.location.origin}/accept-invitation?token=${result.invitation.invitation_token}`;
          setInviteLink(link);
          setTempPassword(result.tempPassword);
        },
      }
    );
  };

  const handleClose = () => {
    setInviteLink(null);
    setTempPassword(null);
    onOpenChange(false);
    onSuccess?.();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent sx={{ maxWidth: { sm: '2xl' }, maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Invite New User</DialogTitle>
          <DialogDescription>
            Create a username-based invitation. Email is optional - users can login with username alone.
          </DialogDescription>
        </DialogHeader>

        {inviteLink && tempPassword ? (
          <InviteSuccessView
            inviteLink={inviteLink}
            tempPassword={tempPassword}
            onClose={handleClose}
          />
        ) : (
          <InviteUserForm
            tenantId={profile?.tenant_id}
            isSubmitting={isSubmitting}
            onSubmit={onSubmit}
            onCancel={handleClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { isStaffRole } from "@/lib/constants/roles";
import type { InviteFormData } from "../InviteUserWizard";

// Extended invite interface matching bulk import structure
export interface Invite extends InviteFormData {
  id: string;
  status: "pending" | "sent" | "failed";
}

export function useInviteManagement(correlationId: string) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const [sendError, setSendError] = useState<string | null>(null);
  const { toast } = useToast();

  const addInviteFromWizard = (data: InviteFormData) => {
    const newInvite: Invite = {
      ...data,
      id: crypto.randomUUID(),
      status: "pending",
      email: data.email,
      role: data.role || "teacher",
    };
    setInvites([...invites, newInvite]);
    toast({
      title: "Invite Added",
      description: `Added ${data.full_name || data.email} to invite list`,
    });
  };

  const removeInvite = (id: string) => {
    setInvites(invites.filter((inv) => inv.id !== id));
  };

  const sendInvites = async () => {
    setSendError(null);
    const actionableInvites = invites.filter(
      (invite) => invite.status === "pending" || invite.status === "failed",
    );
    if (actionableInvites.length === 0) {
      const errorMsg = "Add at least one invite before sending";
      setSendError(errorMsg);
      toast({
        title: "No Invites",
        description: errorMsg,
        variant: "destructive",
      });
      return;
    }

    setIsSending(true);
    let successCount = 0;
    let deliveredCount = 0;

    try {
      for (const invite of actionableInvites) {
        try {
          // No client-side profile pre-create: the invitee's profile is created
          // server-side AT ACCEPTANCE keyed on their real auth user.sub
          // (onboarding-invitation-acceptance.service). The old STEP-1
          // createInvitationProfile passed a client-generated UUID, which the
          // backend guard (id === callerSub) 403'd — aborting EVERY invite.

          // STEP 1: Create staff record if applicable.
          // Maps to the backend CreateStaffDto contract (fullName/email/phone/
          // staffNumber/hireDate/designation). The global ValidationPipe is
          // forbidNonWhitelisted, so only DTO-recognised keys may be sent, and
          // hireDate must be an ISO date string (@IsDateString). tenant_id is
          // derived server-side from the JWT — never sent from the client.
          if (!isStaffRole(invite.role)) {
            throw new Error("Only staff roles can be provisioned from this step");
          }

          await backendApi.post('/staff', {
            fullName: invite.full_name,
            email: invite.email,
            phone: invite.phone || undefined,
            staffNumber: invite.employee_number || undefined,
            hireDate: invite.hire_date.toISOString(),
            role: invite.role,
            departmentId: invite.department_id || undefined,
            designation: invite.designation || undefined,
          });

          setInvites((prev) =>
            prev.map((inv) =>
              inv.id === invite.id
                ? { ...inv, status: "sent" }
                : inv
            )
          );

          successCount++;
          deliveredCount++;
        } catch (error) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to send invite:", error);
          setInvites((prev) =>
            prev.map((inv) =>
              inv.id === invite.id
                ? { ...inv, status: "failed" }
                : inv
            )
          );
        }
      }

      setSentCount(successCount);

      await Analytics.trackInvitesSent(deliveredCount, ["email"], correlationId);

      toast({
        title: "Invitations Created",
        description:
          `${successCount} of ${actionableInvites.length} invitations created; ` +
          `${deliveredCount} email${deliveredCount === 1 ? "" : "s"} sent.`,
      });
    } catch (error: unknown) {
      const errorMessage = (error instanceof Error ? error.message : String(error)) || "Failed to send invites";
      setSendError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  return {
    invites,
    isSending,
    sentCount,
    sendError,
    addInviteFromWizard,
    removeInvite,
    sendInvites,
  };
}

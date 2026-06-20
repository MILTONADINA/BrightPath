import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { prodConsole } from "@/lib/production-logger";
import type { InviteFormData } from "../InviteUserWizard";
import {
  getCurrentUserForOnboarding,
  getUserOnboardingContext,
  createInvitationProfile,
} from "@/lib/api/onboarding-reference";

const inviteSchema = z.object({
  email: z.string().email("Invalid email address"),
  role: z.string().min(1, "Role is required"),
  channel: z.enum(["email", "sms", "whatsapp"]),
});

type InviteForm = z.infer<typeof inviteSchema>;

// Extended invite interface matching bulk import structure
export interface Invite extends Partial<InviteFormData> {
  id: string;
  status: "pending" | "sent" | "failed";
  email: string;
  role: string;
  channel: "email" | "sms" | "whatsapp";
}

export function useInviteManagement(correlationId: string) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const [sendError, setSendError] = useState<string | null>(null);
  const { toast } = useToast();

  const {
    _register,
    _handleSubmit,
    setValue,
    watch,
    reset,
  } = useForm<InviteForm>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      role: "teacher",
      channel: "email",
    },
  });

  const _selectedRole = watch("role") as string | undefined;
  const _selectedChannel = watch("channel") as string | undefined;

  const _handleRoleChange = (value: string): void => {
    setValue("role", value, { shouldValidate: true });
  };

  const _handleChannelChange = (value: string): void => {
    if (value === "email" || value === "sms" || value === "whatsapp") {
      setValue("channel", value as "sms" | "email" | "whatsapp", {
        shouldValidate: true,
      });
    }
  };

  const addInviteFromWizard = (data: InviteFormData) => {
    const newInvite: Invite = {
      ...data,
      id: crypto.randomUUID(),
      status: "pending",
      email: data.email,
      role: data.role || "teacher",
      channel: data.channel || "email",
    };
    setInvites([...invites, newInvite]);
    toast({
      title: "Invite Added",
      description: `Added ${data.full_name || data.email} to invite list`,
    });
  };

  const _addInvite = (data: InviteForm) => {
    const newInvite: Invite = {
      ...data,
      id: crypto.randomUUID(),
      status: "pending",
    };
    setInvites([...invites, newInvite]);
    reset();
    toast({
      title: "Invite Added",
      description: `Added ${data.email} to invite list`,
    });
  };

  const removeInvite = (id: string) => {
    setInvites(invites.filter((inv) => inv.id !== id));
  };

  const sendInvites = async () => {
    setSendError(null);
    if (invites.length === 0) {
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

    try {
      const user = await getCurrentUserForOnboarding();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to send invitations.",
          variant: "destructive",
        });
        return;
      }

      for (const invite of invites) {
        try {
          const context = await getUserOnboardingContext(user.id);
          if (!context?.tenant_id) {
            throw new Error('No tenant context');
          }

          // STEP 1: Create complete profile record
          const profileId = crypto.randomUUID();
          await createInvitationProfile({
            id: profileId,
            tenant_id: context.tenant_id,
            school_id: context.school_id,
            full_name: invite.full_name || invite.email.split('@')[0],
            email: invite.email,
            phone: invite.phone,
            date_of_birth: invite.date_of_birth,
            gender: invite.gender,
          });

          // STEP 2: Create staff record if applicable.
          // Maps to the backend CreateStaffDto contract (fullName/email/phone/
          // staffNumber/hireDate/designation). The global ValidationPipe is
          // forbidNonWhitelisted, so only DTO-recognised keys may be sent, and
          // hireDate must be an ISO date string (@IsDateString). tenant_id is
          // derived server-side from the JWT — never sent from the client.
          const staffRoles = ['teacher', 'admin', 'principal', 'hod', 'exam_officer', 'finance', 'school_admin'];
          if (staffRoles.includes(invite.role)) {
            const hireDate =
              invite.hire_date instanceof Date
                ? invite.hire_date.toISOString()
                : invite.hire_date || new Date().toISOString();
            await backendApi.post('/staff', {
              fullName: invite.full_name || invite.email.split('@')[0],
              email: invite.email,
              phone: invite.phone || undefined,
              staffNumber: invite.employee_number || undefined,
              hireDate,
              designation: invite.specialization || undefined,
            });
          }

          // STEP 3: Create user_roles
          try {
            await backendApi.post('/auth/roles/contexts', {
              userId: profileId,
              role: invite.role,
            });
          } catch (error) {
            prodConsole.error('Failed to assign user role:', error);
          }

          // STEP 4: Send invitation
          const tempPassword =
            Math.random().toString(36).slice(-8) +
            Math.random().toString(36).slice(-8).toUpperCase() +
            "!@#";

          const result = await backendApi.post('/onboarding/invitations', {
            email: invite.email,
            role: invite.role,
            display_name: invite.full_name || invite.email.split("@")[0],
            temp_password: tempPassword,
            phone: invite.phone,
            channel: invite.channel,
            expires_in_hours: 168,
          });

          if (!result?.success) {
            throw new Error(result?.error || "Failed to create invitation");
          }

          setInvites((prev) =>
            prev.map((inv) =>
              inv.id === invite.id ? { ...inv, status: "sent" } : inv
            )
          );

          successCount++;
        } catch (error) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to send invite:", error);
          setInvites((prev) =>
            prev.map((inv) =>
              inv.id === invite.id ? { ...inv, status: "failed" } : inv
            )
          );
        }
      }

      setSentCount(successCount);

      const channels = [...new Set(invites.map((inv) => inv.channel))];
      await Analytics.trackInvitesSent(successCount, channels, correlationId);

      toast({
        title: "Invites Sent",
        description: `Successfully sent ${successCount} of ${invites.length} invites`,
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

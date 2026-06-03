import { useState, useEffect } from "react";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { prodConsole } from "@/lib/production-logger";
import {
  getCurrentUserForOnboarding,
  getUserOnboardingContext,
  getImportedStaffWithoutAuth,
} from "@/lib/api/onboarding-reference";

export interface ImportedUser {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  created_at: string;
}

export function useBulkInvites(correlationId: string) {
  const [importedStaff, setImportedStaff] = useState<ImportedUser[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());
  const [bulkChannel, setBulkChannel] = useState<'email' | 'sms' | 'whatsapp'>('email');
  const [isSendingBulk, setIsSendingBulk] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [isLoadingStaff, setIsLoadingStaff] = useState(true);
  const { toast } = useToast();

  const loadImportedStaff = async () => {
    try {
      const user = await getCurrentUserForOnboarding();
      if (!user) return;

      const context = await getUserOnboardingContext(user.id);
      if (!context?.tenant_id) return;

      const staff = await getImportedStaffWithoutAuth(context.tenant_id);
      setImportedStaff(staff || []);
    } catch (error) {
      prodConsole.error("Error in loadImportedStaff:", error);
    } finally {
      setIsLoadingStaff(false);
    }
  };

  useEffect(() => {
    loadImportedStaff();
  }, []);

  const toggleUser = (userId: string) => {
    const newSelected = new Set(selectedUsers);
    if (newSelected.has(userId)) {
      newSelected.delete(userId);
    } else {
      newSelected.add(userId);
    }
    setSelectedUsers(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedUsers.size === importedStaff.length) {
      setSelectedUsers(new Set());
    } else {
      setSelectedUsers(new Set(importedStaff.map((u) => u.id)));
    }
  };

  const sendBulkInvites = async () => {
    if (selectedUsers.size === 0) {
      toast({
        title: "No Selection",
        description: "Please select at least one user to invite",
        variant: "destructive",
      });
      return;
    }

    setIsSendingBulk(true);
    setBulkProgress(0);

    const usersToInvite = importedStaff.filter((u) => selectedUsers.has(u.id));
    const total = usersToInvite.length;
    let success = 0;
    let failed = 0;

    for (let i = 0; i < usersToInvite.length; i++) {
      const user = usersToInvite[i];

      try {
        const _invitationToken = crypto.randomUUID();
        const tempPassword =
          Math.random().toString(36).slice(-8) +
          Math.random().toString(36).slice(-8).toUpperCase() +
          "!@#";

        const { data: result } = await backendApi.post('/onboarding/invitations', {
          email: user.email,
          role: user.role,
          username: user.email.split("@")[0],
          display_name: user.full_name,
          temp_password: tempPassword,
          expires_in_hours: 168,
          channel: bulkChannel,
        });

        if (result?.success) {
          success++;
        } else {
          failed++;
        }
      } catch (error) {
        failed++;
        prodConsole.error(`Failed to invite ${user.email}:`, error);
      }

      setBulkProgress(((i + 1) / total) * 100);

      // Small delay to avoid rate limiting
      if (i < total - 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    setIsSendingBulk(false);
    setBulkProgress(0);

    // Refresh imported staff list
    await loadImportedStaff();

    // Clear selection
    setSelectedUsers(new Set());

    await Analytics.trackInvitesSent(success, [bulkChannel], correlationId);

    toast({
      title: "Bulk Invitations Complete",
      description: `${success} invitations sent successfully${
        failed > 0 ? `, ${failed} failed` : ""
      }`,
      variant: failed > 0 ? "destructive" : "default",
    });
  };

  return {
    importedStaff,
    selectedUsers,
    bulkChannel,
    setBulkChannel,
    isSendingBulk,
    bulkProgress,
    isLoadingStaff,
    toggleUser,
    toggleSelectAll,
    sendBulkInvites,
  };
}

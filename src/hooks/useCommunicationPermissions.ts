import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type {
  CommunicationSettings,
  MessageApprovalWithDetails,
} from "@/types/communication";
import type { Database } from "@/integrations/supabase/types";

export function useCommunicationSettings() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["communication_settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("communication_settings")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useUpdateCommunicationSettings() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (settings: Partial<CommunicationSettings>) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      const { data, error } = await supabase
        .from("communication_settings")
        .upsert({
          tenant_id: profile.tenant_id,
          ...settings,
        })
        .select()
        .single();

      if (error) throw error;
      return data as CommunicationSettings;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communication_settings"] });
      toast.success("Communication settings updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update settings: ${error.message}`);
    },
  });
}

export function useCommunicationPermissions() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["communication_permissions", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("communication_permissions")
        .select(
          "id, tenant_id, role, channel, can_send, can_broadcast, requires_approval, daily_limit, created_at, updated_at"
        )
        .eq("tenant_id", profile.tenant_id)
        .order("role", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useUpdateCommunicationPermission() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      role,
      channel,
      permissions,
    }: {
      role: string;
      channel: string;
      permissions: Partial<{
        can_send: boolean;
        can_broadcast: boolean;
        requires_approval: boolean;
      }>;
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      const { data, error } = await supabase
        .from("communication_permissions")
        .upsert({
          tenant_id: profile.tenant_id,
          role: role as Database['public']['Enums']['user_role'],
          channel,
          ...permissions,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["communication_permissions"],
      });
      toast.success("Permission updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update permission: ${error.message}`);
    },
  });
}

// Get allowed recipient roles for current user
export function useAllowedRecipients() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["allowed_recipients", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];

      // Get user's roles
      const { data: userRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", profile.id);

      if (rolesError) throw rolesError;

      // Get permissions for user's roles
      const { data: permissions, error: permError } = await supabase
        .from("communication_permissions")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .in(
          "role",
          userRoles.map((r: unknown) => r.role)
        );

      if (permError) throw permError;

      return permissions || [];
    },
    enabled: !!profile?.id && !!profile?.tenant_id,
  });
}

// Message approvals
export function useMessageApprovals() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["message_approvals", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("message_approvals")
        .select(
          `
          *,
          communication:communications!message_id(
            body,
            recipients:communication_recipients(count)
          ),
          requested_by_profile:profiles!message_approvals_requested_by_fkey(full_name, email),
          reviewed_by_profile:profiles!message_approvals_reviewed_by_fkey(full_name)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      interface ApprovalItem {
        communication?: {
          body?: string | null;
          recipients?: Array<{ count: number }>;
        };
        [key: string]: unknown;
      }

      return (data || []).map(
        (item: ApprovalItem): MessageApprovalWithDetails => ({
          ...(item as unknown as Omit<MessageApprovalWithDetails, 'message_preview' | 'recipient_count'>),
          message_preview: item.communication?.body || "",
          recipient_count: item.communication?.recipients?.[0]?.count || 0,
        })
      );
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useApproveMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      approvalId,
      status,
      rejectionReason,
    }: {
      approvalId: string;
      status: "approved" | "rejected";
      rejectionReason?: string;
    }) => {
      const { data, error } = await supabase
        .from("message_approvals")
        .update({
          status,
          reviewed_by: (await supabase.auth.getUser()).data.user?.id,
          reviewed_at: new Date().toISOString(),
          rejection_reason: rejectionReason,
        })
        .eq("id", approvalId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message_approvals"] });
      toast.success("Message approval processed");
    },
    onError: (error: Error) => {
      toast.error(`Failed to process approval: ${error.message}`);
    },
  });
}

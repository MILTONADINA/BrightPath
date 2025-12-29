/**
 * Communication Templates Hook
 * Manages standardized messaging templates
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import type {
  CommunicationTemplate,
  MessageApproval,
} from "@/types/communication";

// Re-export for backwards compatibility
export type { CommunicationTemplate, MessageApproval };

export function useCommunicationTemplates() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: templates, isLoading } = useQuery({
    queryKey: ["communication-templates", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) {
        return [] as CommunicationTemplate[];
      }
      
      const { data, error } = await supabase
        .from("communication_templates")
        .select(
          "id, organization_id, tenant_id, template_name, template_type, subject_template, body_template, variables, default_channels, requires_approval, is_active, created_by, created_at, updated_at"
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as CommunicationTemplate[];
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: pendingApprovals } = useQuery({
    queryKey: ["pending-approvals", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) {
        return [] as MessageApproval[];
      }
      
      const { data, error } = await supabase
        .from("message_approvals")
        .select(
          "id, tenant_id, message_id, reviewer_role, reviewer_id, status, rejection_reason, created_at, updated_at"
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as MessageApproval[];
    },
    enabled: !!profile?.tenant_id,
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (
      templateData: Omit<
        CommunicationTemplate,
        "id" | "created_at" | "updated_at" | "created_by" | "tenant_id"
      >
    ) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("No tenant context available");
      }
      
      const { data, error } = await supabase
        .from("communication_templates")
        .insert({
          ...templateData,
          tenant_id: profile.tenant_id,
          created_by: profile.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communication-templates"] });
      toast({
        title: "Template created",
        description: "Communication template is now available.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to create template",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    },
  });

  const requestApprovalMutation = useMutation({
    mutationFn: async (approvalData: {
      messageId: string;
      reviewerRole: string;
      expiresAt?: string;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("No tenant context available");
      }
      
      // Use backend API for message approvals  
      try {
        await backendApi.post('/communication/approvals', {
          messageId: approvalData.messageId,
          reviewerRole: approvalData.reviewerRole,
          expiresAt: approvalData.expiresAt || new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
          priority: approvalData.priority || "normal",
          reason: approvalData.reason,
        });
      } catch (error) {
        console.error('Failed to create approval request:', error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      toast({
        title: "Approval requested",
        description: "Your message has been submitted for approval.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to request approval",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    },
  });

  const reviewApprovalMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      rejectionReason,
    }: {
      id: string;
      status: "approved" | "rejected";
      rejectionReason?: string;
    }) => {
      if (!profile?.id) {
        throw new Error("No user context available");
      }
      
      const { error } = await supabase
        .from("message_approvals")
        .update({
          status,
          reviewed_by: profile.id,
          reviewed_at: new Date().toISOString(),
          rejection_reason: rejectionReason,
        })
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id || ""); // Add tenant_id filter for security

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      toast({
        title: "Approval processed",
        description: "The message approval has been updated.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to process approval",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    },
  });

  return {
    templates: templates || [],
    pendingApprovals: pendingApprovals || [],
    isLoading,
    createTemplate: createTemplateMutation.mutate,
    requestApproval: requestApprovalMutation.mutate,
    reviewApproval: reviewApprovalMutation.mutate,
    isCreating: createTemplateMutation.isPending,
    isRequesting: requestApprovalMutation.isPending,
    isReviewing: reviewApprovalMutation.isPending,
  };
}

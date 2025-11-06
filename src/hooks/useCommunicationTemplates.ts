/**
 * Communication Templates Hook
 * Manages standardized messaging templates
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface CommunicationTemplate {
  id: string;
  organization_id: string | null;
  tenant_id: string | null;
  template_name: string;
  template_type: 'announcement' | 'alert' | 'reminder' | 'newsletter' | 'emergency';
  subject_template: string;
  body_template: string;
  variables: unknown;
  default_channels: string[];
  requires_approval: boolean;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageApproval {
  id: string;
  tenant_id: string;
  message_id: string;
  requested_by: string;
  reviewer_role: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  expires_at: string | null;
  created_at: string;
}

export function useCommunicationTemplates() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: templates, isLoading } = useQuery({
    queryKey: ["communication-templates", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("communication_templates")
        .select("id, organization_id, tenant_id, template_name, template_type, subject_template, body_template, variables, default_channels, requires_approval, is_active, created_by, created_at, updated_at")
        .eq("tenant_id", profile?.tenant_id || "")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as CommunicationTemplate[];
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: pendingApprovals } = useQuery({
    queryKey: ["pending-approvals", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_approvals")
        .select("id, tenant_id, message_id, reviewer_role, reviewer_id, status, rejection_reason, created_at, updated_at")
        .eq("tenant_id", profile?.tenant_id || "")
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as MessageApproval[];
    },
    enabled: !!profile?.tenant_id,
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (templateData: Omit<CommunicationTemplate, 'id' | 'created_at' | 'updated_at' | 'created_by'>) => {
      const { data, error } = await supabase
        .from("communication_templates")
        .insert({
          ...templateData,
          created_by: profile?.id || "",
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
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const requestApprovalMutation = useMutation({
    mutationFn: async (approvalData: { messageId: string; reviewerRole: string; expiresAt?: string }) => {
      const { error } = await supabase
        .from("message_approvals")
        .insert({
          tenant_id: profile?.tenant_id || "",
          message_id: approvalData.messageId,
          requested_by: profile?.id || "",
          reviewer_role: approvalData.reviewerRole,
          expires_at: approvalData.expiresAt || new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        });

      if (error) throw error;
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
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const reviewApprovalMutation = useMutation({
    mutationFn: async ({ id, status, rejectionReason }: { id: string; status: 'approved' | 'rejected'; rejectionReason?: string }) => {
      const { error } = await supabase
        .from("message_approvals")
        .update({
          status,
          reviewed_by: profile?.id || "",
          reviewed_at: new Date().toISOString(),
          rejection_reason: rejectionReason,
        })
        .eq("id", id);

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
        description: (error instanceof Error ? error.message : String(error)),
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

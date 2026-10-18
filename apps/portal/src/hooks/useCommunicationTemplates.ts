/**
 * Communication Templates Hook - with authorization
 * Uses backendApi instead of direct Supabase access
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import type { CommunicationTemplate, MessageApproval } from "@/types/communication";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import {
  fetchAllCommunicationTemplates,
  fetchAllPendingMessageApprovals,
} from "@/lib/api/communication/list-pages";

export type { CommunicationTemplate, MessageApproval };

export function useCommunicationTemplates() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: templates, isLoading: templatesLoading, error: templatesError, refetch: refetchTemplates } = useQuery({
    queryKey: ["communication-templates", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [] as CommunicationTemplate[];
      return fetchAllCommunicationTemplates<CommunicationTemplate>();
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: pendingApprovals, isLoading: approvalsLoading, error: approvalsError, refetch: refetchApprovals } = useQuery({
    queryKey: ["pending-approvals", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [] as MessageApproval[];
      return fetchAllPendingMessageApprovals<MessageApproval>();
    },
    enabled: !!profile?.tenant_id,
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (templateData: Omit<CommunicationTemplate, "id" | "created_at" | "updated_at" | "created_by" | "tenant_id">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "communication_templates");

      const response = await backendApi.post<CommunicationTemplate>('/communication/templates', templateData);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "communication_template.created", entityType: "communication_template", entityId: response.data.id,
        details: { templateName: templateData.template_name },
      });

      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["communication-templates"] });
      toast({ title: "Template created", description: "Communication template is now available." });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to create template", description: error instanceof Error ? error.message : String(error), variant: "destructive" });
    },
  });

  const requestApprovalMutation = useMutation({
    mutationFn: async (approvalData: { messageId: string; reviewerRole: string; expiresAt?: string; priority?: string; reason?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "message_approvals");

      await backendApi.post('/communication/approvals', {
        messageId: approvalData.messageId, reviewerRole: approvalData.reviewerRole,
        expiresAt: approvalData.expiresAt || new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        priority: approvalData.priority || "normal", reason: approvalData.reason,
      });

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "message_approval.requested", entityType: "message_approval",
        details: { messageId: approvalData.messageId },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      toast({ title: "Approval requested", description: "Your message has been submitted for approval." });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to request approval", description: error instanceof Error ? error.message : String(error), variant: "destructive" });
    },
  });

  const reviewApprovalMutation = useMutation({
    mutationFn: async ({ id, status, rejectionReason }: { id: string; status: "approved" | "rejected"; rejectionReason?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "message_approvals", id);

      await backendApi.post(`/communication/approvals/${id}/review`, { status, rejectionReason });

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: `message_approval.${status}`, entityType: "message_approval", entityId: id,
        details: { status, rejectionReason },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      toast({ title: "Approval processed", description: "The message approval has been updated." });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to process approval", description: error instanceof Error ? error.message : String(error), variant: "destructive" });
    },
  });

  return {
    // INV-TRUTH-001: both reads feed visible empty states/KPIs; preserve one
    // aggregate error/loading/retry contract rather than hiding approvals loss.
    templates: templates ?? [], pendingApprovals: pendingApprovals ?? [],
    isLoading: templatesLoading || approvalsLoading,
    error: templatesError ?? approvalsError,
    refetch: () => Promise.all([refetchTemplates(), refetchApprovals()]),
    createTemplate: createTemplateMutation.mutate, requestApproval: requestApprovalMutation.mutate, reviewApproval: reviewApprovalMutation.mutate,
    isCreating: createTemplateMutation.isPending, isRequesting: requestApprovalMutation.isPending, isReviewing: reviewApprovalMutation.isPending,
  };
}

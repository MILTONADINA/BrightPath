/**
 * Report Templates Hook - with authorization
 */

import axios from "axios";
import { useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as reportsApi from "@/lib/api/reports";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { ReportTemplate } from "@/lib/api/reports";

export function useReportTemplates() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: templates, isLoading, error, refetch } = useQuery({
    queryKey: ["report-templates", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return reportsApi.fetchReportTemplates(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // One key per create intent: a retry or double-submit reuses it (the backend
  // replays instead of inserting twice); a success or definitive 4xx rejection
  // ends the intent, so the next submit gets a fresh key.
  const createKey = useRef<string | null>(null);

  const createMutation = useMutation({
    mutationFn: async (templateData: Omit<reportsApi.ReportTemplate, 'id' | 'created_at' | 'updated_at' | 'tenant_id' | 'created_by'>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authz is enforced by the backend RolesGuard (TPL_ROLES: admin,
      // principal, school_admin, finance). No client-side pre-gate — the
      // /auth/permissions/check allow-list omits school_admin/finance and
      // would wrongly block them; a 403 surfaces through onError instead.
      createKey.current ??= crypto.randomUUID();
      const result = await reportsApi.createReportTemplate(
        templateData,
        profile.tenant_id,
        profile.id,
        createKey.current,
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "report_template.created", entityType: "report_template", entityId: result?.id,
        details: { name: templateData.name },
      });

      return result;
    },
    onSuccess: () => {
      createKey.current = null;
      toast({ title: "Report template created", description: "You can now use this template to generate reports." });
      void queryClient.invalidateQueries({ queryKey: ["report-templates"] });
    },
    onError: (error: unknown) => {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status !== undefined && status >= 400 && status < 500) createKey.current = null;
      toast({ title: "Failed to create template", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<reportsApi.ReportTemplate> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      const result = await reportsApi.updateReportTemplate(id, updates);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "report_template.updated", entityType: "report_template", entityId: id,
        details: { updates: Object.keys(updates) },
      });

      return result;
    },
    onSuccess: () => {
      toast({ title: "Template updated" });
      void queryClient.invalidateQueries({ queryKey: ["report-templates"] });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to update template", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await reportsApi.deleteReportTemplate(id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "report_template.deleted", entityType: "report_template", entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      toast({ title: "Template deleted" });
      void queryClient.invalidateQueries({ queryKey: ["report-templates"] });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to delete template", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });

  return {
    templates: templates || [], isLoading, error: (error as Error | null), refetch,
    createTemplate: createMutation.mutate, updateTemplate: updateMutation.mutate, deleteTemplate: deleteMutation.mutate,
    isCreating: createMutation.isPending, isUpdating: updateMutation.isPending, isDeleting: deleteMutation.isPending,
  };
}

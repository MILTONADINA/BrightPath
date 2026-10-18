import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as communicationApi from "@/lib/api/communication";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { AutomationWorkflow, WorkflowExecution } from "@/lib/api/communication";

export function useAutomationWorkflows() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: workflows, isLoading, error, refetch } = useQuery({
    queryKey: ["automation-workflows", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return communicationApi.fetchAutomationWorkflows();
    },
    enabled: !!profile?.tenant_id,
  });

  const createWorkflow = useMutation({
    mutationFn: async (params: {
      name: string;
      description?: string;
      trigger_type: string;
      trigger_config?: Record<string, unknown>;
      actions?: Array<{ type: string; config: Record<string, unknown> }>;
      is_enabled?: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "automation_workflows");

      const result = await communicationApi.createAutomationWorkflow({
        name: params.name,
        description: params.description,
        trigger_type: params.trigger_type as communicationApi.AutomationWorkflow["trigger_type"],
        trigger_config: params.trigger_config ?? {},
        actions: params.actions ?? [],
        is_enabled: params.is_enabled ?? true,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "automation_workflow.created",
        entityType: "automation_workflow",
        entityId: result?.id,
        details: { name: params.name },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["automation-workflows"] });
      toast({ title: "Workflow Created", description: "Automation workflow has been set up" });
    },
    onError: (error: Error) => {
      toast({ title: "Error creating workflow", description: error.message, variant: "destructive" });
    },
  });

  const updateWorkflow = useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<communicationApi.AutomationWorkflow>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "automation_workflows", id);

      const result = await communicationApi.updateAutomationWorkflow(id, updates);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "automation_workflow.updated",
        entityType: "automation_workflow",
        entityId: id,
        details: { updates: Object.keys(updates) },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["automation-workflows"] });
      toast({ title: "Workflow Updated", description: "Automation workflow has been updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error updating workflow", description: error.message, variant: "destructive" });
    },
  });

  const toggleWorkflow = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "automation_workflows", id);

      const result = await communicationApi.toggleAutomationWorkflow(id, enabled);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: enabled ? "automation_workflow.activated" : "automation_workflow.deactivated",
        entityType: "automation_workflow",
        entityId: id,
        details: { is_enabled: enabled },
      });

      return result;
    },
    onSuccess: async (_, { enabled }) => {
      await queryClient.invalidateQueries({ queryKey: ["automation-workflows"] });
      toast({ title: enabled ? "Workflow Activated" : "Workflow Deactivated", description: `Workflow has been ${enabled ? "enabled" : "disabled"}` });
    },
    onError: (error: Error) => {
      toast({ title: "Error toggling workflow", description: error.message, variant: "destructive" });
    },
  });

  const deleteWorkflow = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "automation_workflows", id);

      await communicationApi.deleteAutomationWorkflow(id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "automation_workflow.deleted",
        entityType: "automation_workflow",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["automation-workflows"] });
      toast({ title: "Workflow Deleted", description: "Automation workflow has been removed" });
    },
    onError: (error: Error) => {
      toast({ title: "Error deleting workflow", description: error.message, variant: "destructive" });
    },
  });

  return {
    workflows,
    isLoading,
    // INV-TRUTH-001: consumers must render a rejected list read as an error,
    // never as the same zero-workflow state as a successful empty response.
    error,
    // INV-TRUTH-001: an error state without a real retry path strands the
    // viewer on false-empty infrastructure; expose the query refetch contract.
    refetch,
    createWorkflow: createWorkflow.mutate,
    updateWorkflow: updateWorkflow.mutate,
    toggleWorkflow: toggleWorkflow.mutate,
    deleteWorkflow: deleteWorkflow.mutate,
  };
}

export function useWorkflowExecutions(workflowId: string) {
  const { data: executions, isLoading } = useQuery({
    queryKey: ["workflow-executions", workflowId],
    queryFn: async () => {
      return communicationApi.fetchWorkflowExecutions(workflowId);
    },
  });

  return { executions, isLoading };
}

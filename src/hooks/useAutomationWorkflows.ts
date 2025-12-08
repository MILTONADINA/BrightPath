import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import type { Json } from "@/integrations/supabase/types";

export interface AutomationWorkflow {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  trigger_type: string;
  trigger_config: unknown;
  actions: unknown[];
  conditions: unknown[];
  is_active: boolean;
  execution_count: number;
  last_executed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface WorkflowExecution {
  id: string;
  workflow_id: string;
  status: "success" | "failed" | "partial";
  trigger_data: unknown;
  execution_log: unknown;
  error_message?: string;
  duration_ms: number;
  created_at: string;
}

export function useAutomationWorkflows() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: workflows, isLoading } = useQuery({
    queryKey: ["automation-workflows", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("automation_workflows")
        .select("id, tenant_id, name, description, trigger_type, trigger_config, actions, conditions, is_active, execution_count, last_executed_at, created_at, updated_at")
        .eq("tenant_id", profile.tenant_id) // Ensure tenant isolation
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  const createWorkflow = useMutation({
    mutationFn: async (params: {
      name: string;
      description?: string;
      trigger_type: string;
      trigger_config: unknown;
      actions: unknown[];
      conditions?: unknown[];
    }) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded - tenant_id required");
      }

      const { data, error } = await supabase
        .from("automation_workflows")
        .insert({
          ...params,
          tenant_id: profile.tenant_id,
          trigger_config: params.trigger_config as Json,
          actions: params.actions as Json,
          conditions: params.conditions as Json | undefined,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automation-workflows"] });
      toast({
        title: "Workflow Created",
        description: "Automation workflow has been set up",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error creating workflow",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateWorkflow = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<AutomationWorkflow> & { id: string }) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded - tenant_id required");
      }

      const updateData: Record<string, Json | boolean | string> = { ...updates };
      if (updates.trigger_config !== undefined) {
        updateData.trigger_config = updates.trigger_config as Json;
      }
      if (updates.actions !== undefined) {
        updateData.actions = updates.actions as Json;
      }
      if (updates.conditions !== undefined) {
        updateData.conditions = updates.conditions as Json;
      }
      const { data, error } = await supabase
        .from("automation_workflows")
        .update(updateData)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id) // Ensure tenant isolation
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automation-workflows"] });
      toast({
        title: "Workflow Updated",
        description: "Automation workflow has been updated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error updating workflow",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const toggleWorkflow = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded - tenant_id required");
      }

      const { data, error } = await supabase
        .from("automation_workflows")
        .update({ is_active })
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id) // Ensure tenant isolation
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_data: AutomationWorkflow, { is_active }: { is_active: boolean }) => {
      queryClient.invalidateQueries({ queryKey: ["automation-workflows"] });
      toast({
        title: is_active ? "Workflow Activated" : "Workflow Deactivated",
        description: `Workflow has been ${is_active ? "enabled" : "disabled"}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error toggling workflow",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteWorkflow = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded - tenant_id required");
      }

      const { error } = await supabase
        .from("automation_workflows")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id); // Ensure tenant isolation

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automation-workflows"] });
      toast({
        title: "Workflow Deleted",
        description: "Automation workflow has been removed",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error deleting workflow",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    workflows,
    isLoading,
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
      const { data, error } = await supabase
        .from("workflow_executions")
        .select("*")
        .eq("workflow_id", workflowId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data || [];
    },
  });

  return { executions, isLoading };
}

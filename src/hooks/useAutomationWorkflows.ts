import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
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
    queryKey: ["automation-workflows"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("automation_workflows")
        .select("id, tenant_id, name, description, trigger_type, trigger_config, actions, conditions, is_active, execution_count, last_executed_at, created_at, updated_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as AutomationWorkflow[];
    },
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
      const { data, error } = await supabase
        .from("automation_workflows")
        .insert([{
          ...params,
          tenant_id: profile?.tenant_id || "",
          trigger_config: params.trigger_config as unknown as Json,
          actions: params.actions as unknown as Json,
          conditions: params.conditions as unknown as Json | undefined,
        }])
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
      const updateData: Record<string, unknown> = { ...updates };
      if (updates.trigger_config !== undefined) {
        updateData.trigger_config = updates.trigger_config as unknown as Json;
      }
      if (updates.actions !== undefined) {
        updateData.actions = updates.actions as unknown as Json;
      }
      if (updates.conditions !== undefined) {
        updateData.conditions = updates.conditions as unknown as Json;
      }
      const { data, error } = await supabase
        .from("automation_workflows")
        .update(updateData as Record<string, Json>)
        .eq("id", id)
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
      const { data, error } = await supabase
        .from("automation_workflows")
        .update({ is_active })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, { is_active }) => {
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
      const { error } = await supabase
        .from("automation_workflows")
        .delete()
        .eq("id", id);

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
      return (data || []) as unknown as WorkflowExecution[];
    },
  });

  return { executions, isLoading };
}

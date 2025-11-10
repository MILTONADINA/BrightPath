import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

export interface BatchOperation {
  id: string;
  tenant_id: string;
  operation_type: string;
  entity_type: string;
  total_records: number;
  processed_records: number;
  failed_records: number;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  parameters: unknown;
  results: unknown[];
  error_log: unknown[];
  created_at: string;
  started_at?: string;
  completed_at?: string;
}

export function useBatchOperations() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: operations, isLoading } = useQuery({
    queryKey: ["batch-operations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("batch_operations")
        .select("id, tenant_id, operation_type, entity_type, total_records, processed_records, failed_records, status, parameters, results, error_log, created_at, started_at, completed_at")
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return (data || []) as unknown as BatchOperation[];
    },
  });

  const createBatchOperation = useMutation({
    mutationFn: async (params: {
      operation_type: string;
      entity_type: string;
      total_records: number;
      parameters: unknown;
    }) => {
      const { data, error } = await supabase
        .from("batch_operations")
        .insert([{ ...params, tenant_id: profile?.tenant_id || "", status: "pending" }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-operations"] });
      toast({
        title: "Batch Operation Queued",
        description: "Operation has been scheduled for processing",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error creating batch operation",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const cancelBatchOperation = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from("batch_operations")
        .update({ status: "cancelled" })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-operations"] });
      toast({
        title: "Operation Cancelled",
        description: "Batch operation has been cancelled",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error cancelling operation",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    operations,
    isLoading,
    createBatchOperation: createBatchOperation.mutate,
    cancelBatchOperation: cancelBatchOperation.mutate,
  };
}

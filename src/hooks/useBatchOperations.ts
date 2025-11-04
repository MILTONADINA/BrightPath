import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

export interface BatchOperation {
  id: string;
  tenant_id: string;
  operation_type: string;
  entity_type: string;
  total_records: number;
  processed_records: number;
  failed_records: number;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  parameters: any;
  results: any[];
  error_log: any[];
  created_at: string;
  started_at?: string;
  completed_at?: string;
}

export function useBatchOperations() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: operations, isLoading } = useQuery({
    queryKey: ["batch-operations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("batch_operations" as any)
        .select("*")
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
      parameters: any;
    }) => {
      const { data, error } = await supabase
        .from("batch_operations" as any)
        .insert([{ ...params, status: "pending" }])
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
        .from("batch_operations" as any)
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

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface ErrorLog {
  id: string;
  tenant_id?: string;
  user_id?: string;
  error_type: string;
  severity: "low" | "medium" | "high" | "critical";
  message: string;
  stack_trace?: string;
  context: unknown;
  resolved: boolean;
  resolved_at?: string;
  resolved_by?: string;
  created_at: string;
}

export const useErrorLogs = (tenantId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: errors, isLoading } = useQuery({
    queryKey: ["error-logs", tenantId],
    queryFn: async () => {
      const query = supabase
        .from("error_logs")
        .select("id, tenant_id, user_id, error_type, severity, message, stack_trace, context, resolved, resolved_at, resolved_by, created_at")
        .order("created_at", { ascending: false })
        .limit(100);

      if (tenantId) {
        query.eq("tenant_id", tenantId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ErrorLog[];
    },
  });

  const logError = useMutation({
    mutationFn: async (errorLog: Omit<ErrorLog, "id" | "created_at" | "resolved" | "resolved_at" | "resolved_by">) => {
      const { data, error } = await supabase
        .from("error_logs")
        .insert([errorLog] as any)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["error-logs"] });
    },
  });

  const resolveError = useMutation({
    mutationFn: async (errorId: string) => {
      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("error_logs")
        .update({
          resolved: true,
          resolved_at: new Date().toISOString(),
          resolved_by: user?.id,
        })
        .eq("id", errorId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["error-logs"] });
      toast({
        title: "Success",
        description: "Error marked as resolved",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to resolve error: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  return {
    errors,
    isLoading,
    logError: logError.mutate,
    resolveError: resolveError.mutate,
  };
};

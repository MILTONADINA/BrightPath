import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface AssignHODParams {
  departmentId: string;
  newHodId: string;
  reason?: string;
}

export function useAssignHOD() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ departmentId, newHodId, reason }: AssignHODParams) => {
      const { data, error } = await (supabase as any).rpc("assign_hod", {
        p_department_id: departmentId,
        p_new_hod_id: newHodId,
        p_reason: reason || null,
      }) as { data: any; error: any };

      if (error) throw error;
      
      const result = data as { success: boolean; error?: string; old_hod_id?: string; new_hod_id?: string };
      if (!result.success) {
        throw new Error(result.error || "Failed to assign HOD");
      }

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      queryClient.invalidateQueries({ queryKey: ["hod-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["user-roles"] });
      toast.success("HOD assigned successfully");
    },
    onError: (error: Error) => {
      toast.error("Failed to assign HOD", {
        description: error.message,
      });
    },
  });
}

export function useHODAssignments(schoolId?: string) {
  return useQuery({
    queryKey: ["hod-assignments", schoolId],
    queryFn: async () => {
      if (!schoolId) return [];

      const { data, error } = await (supabase as Record<string, unknown>)
        .from("hod_assignments")
        .select(`
          *,
          department:departments(name, code),
          old_hod:old_hod_id(full_name, email),
          new_hod:new_hod_id(full_name, email),
          assigner:assigned_by(full_name)
        `)
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data || [];
    },
    enabled: !!schoolId,
  });
}

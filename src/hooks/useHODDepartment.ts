import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Hook to get HOD's assigned department
 * Returns null if user is not an HOD or has no department assigned
 */
export function useHODDepartment() {
  const { user, profile } = useAuth();

  return useQuery({
    queryKey: ["hod-department", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      // Get HOD role with department_id
      const { data: roleData, error: roleError } = await supabase
        .from("user_roles")
        .select("department_id")
        .eq("user_id", user.id)
        .eq("role", "hod")
        .single();

      if (roleError || !roleData?.department_id) return null;

      // Get full department details
      const { data: deptData, error: deptError } = await supabase
        .from("departments")
        .select("*")
        .eq("id", roleData.department_id)
        .single();

      if (deptError) throw deptError;
      
      // Cast to include new fields that aren't in generated types yet
      return deptData as unknown;
    },
    enabled: !!user?.id,
  });
}

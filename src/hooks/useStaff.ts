import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface StaffStats {
  totalStaff: number;
  teachers: number;
  admin: number;
  support: number;
}

export function useStaffStats() {
  const { profile } = useAuth();
  
  return useQuery({
    queryKey: ["staff-stats", profile?.school_id],
    queryFn: async (): Promise<StaffStats> => {
      // Fetch counts from user_roles + profiles
      // This is a placeholder implementation to satisfy build
      const { count: total } = await supabase
        .from('user_roles')
        .select('*', { count: 'exact', head: true })
        .in('role', ['teacher', 'admin', 'school_admin', 'principal', 'platform_admin']);

      const { count: teachers } = await supabase
        .from('user_roles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'teacher');

      const { count: admin } = await supabase
        .from('user_roles')
        .select('*', { count: 'exact', head: true })
        .in('role', ['admin', 'school_admin', 'principal']);

      return {
        totalStaff: total || 0,
        teachers: teachers || 0,
        admin: admin || 0,
        support: 0 // No separate support role clear mapping yet
      };
    },
    enabled: !!profile?.school_id
  });
}

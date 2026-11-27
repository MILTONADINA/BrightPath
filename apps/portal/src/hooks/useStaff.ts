import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { getStaffStatistics } from "@/lib/api/staff";

export interface StaffStats {
  totalStaff: number;
  teachers: number;
  nonTeaching: number;
}

export function useStaffStats() {
  const { profile } = useAuth();
  
  return useQuery({
    queryKey: ["staff-stats", profile?.school_id],
    queryFn: async (): Promise<StaffStats> => {
      // No school context disables this query in production; if called
      // directly, it still represents a genuine empty scope, not a failed read.
      if (!profile?.school_id) return {
        totalStaff: 0,
        teachers: 0,
        nonTeaching: 0,
      };

      // INV-TRUTH-001: let transport/database failures reject so renderers can
      // distinguish an outage from a school with zero staff. INV-TRUTH-002:
      // expose the backend's real nonTeaching count; there is no support/admin
      // split in the applied schema, so the portal must not invent one.
      const stats = await getStaffStatistics(profile.school_id);
      return {
        totalStaff: stats.total ?? 0,
        teachers: stats.teaching ?? 0,
        nonTeaching: stats.nonTeaching ?? 0,
      };
    },
    enabled: !!profile?.school_id,
  });
}

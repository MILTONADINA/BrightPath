import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { getStaffStatistics } from "@/lib/api/staff";
import { prodConsole } from "@/lib/production-logger";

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
      if (!profile?.school_id) return {
        totalStaff: 0, 
        teachers: 0, 
        admin: 0, 
        support: 0
      };

      try {
        const stats = await getStaffStatistics(profile.school_id);
        
        return {
          totalStaff: stats.total || 0,
          teachers: stats.teaching || 0,
          // Mapping approximation based on available API data
          admin: stats.nonTeaching || 0,
          support: 0
        };
      } catch (error) {
        prodConsole.error("Error fetching staff stats:", error);
        return {
          totalStaff: 0,
          teachers: 0,
          admin: 0,
          support: 0
        };
      }
    },
    enabled: !!profile?.school_id
  });
}


import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";

export interface SchoolStats {
  totalStudents: number;
  totalStaff: number;
  activeTerms: number;
  pendingInvites: number;
}

// Backend response matches our interface directly
interface BackendStatsResponse {
  totalStudents: number;
  activeStudents: number;
  totalStaff: number;
  totalClasses: number;
  attendanceRate: number;
  collectionRate: number;
  pendingInvites: number;
}

export function useSchoolStats() {
  const { profile } = useAuth();
  const schoolId = profile?.school_id;

  return useQuery({
    queryKey: ["school-stats", schoolId],
    queryFn: async (): Promise<SchoolStats> => {
      const { data } = await backendApi.get<BackendStatsResponse>('/analytics/dashboard/stats');

      return {
        totalStudents: data.totalStudents || 0,
        totalStaff: data.totalStaff || 0,
        activeTerms: data.totalClasses || 0, // Using totalClasses as proxy for activeTerms
        pendingInvites: data.pendingInvites || 0,
      };
    },
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}


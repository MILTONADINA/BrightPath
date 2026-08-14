import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";

export interface SchoolStats {
  totalStudents: number;
  activeStudents: number;
  totalStaff: number;
  totalClasses: number;
  attendanceRate: number;
  passRate: number;
  collectionRate?: number;
  revenue?: number;
  pendingInvites: number;
}

export function useSchoolStats() {
  const { profile } = useAuth();
  const schoolId = profile?.school_id;

  return useQuery({
    queryKey: ["school-stats", schoolId],
    queryFn: async (): Promise<SchoolStats> => {
      const { data } = await backendApi.get<SchoolStats>('/analytics/dashboard/stats');
      return data;
    },
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

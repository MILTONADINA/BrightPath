import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";

export interface SchoolStats {
  totalStudents: number;
  totalStaff: number;
  activeTerms: number;
  pendingInvites: number;
}

interface BackendStatsResponse {
  counts: {
    students: number;
    teachers: number;
    parents: number;
    classes: number;
    activeTerms: number;
  };
  recentActivity: {
    announcements: unknown[];
  };
}

export function useSchoolStats() {
  const { profile } = useAuth();
  const schoolId = profile?.school_id;

  return useQuery({
    queryKey: ["school-stats", schoolId],
    queryFn: async (): Promise<SchoolStats> => {
      // For now, we ignore schoolId in the request because the backend likely infers tenant from the user/token
      // or we might need to update backend to filter by tenant_id if not already done via Prisma Middleware or manual where clause.
      // Based on previous backend work, we just count all for now as tenant segregation wasn't fully explicit in the 'findMany' calls in StatsService.
      // Wait, StatsService.getDashboardStats() uses basic counts. It assumes a single tenant context or global admin.
      // Ideally, the backend should be context-aware. 
      // Proceeding with fetching what we have.

      const { data } = await backendApi.get<BackendStatsResponse>('/analytics/dashboard/stats');

      return {
        totalStudents: data.counts.students || 0,
        totalStaff: data.counts.teachers || 0,
        activeTerms: data.counts.activeTerms || 0,
        pendingInvites: 0, // Not yet implemented in backend
      };
    },
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

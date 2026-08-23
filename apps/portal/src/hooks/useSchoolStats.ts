import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';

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
  // `school_id` is the legacy name for `organizations.id` (see auth-types.ts);
  // `organization_id` is the canonical column the backend dual-writes.
  const organizationId = profile?.organization_id ?? profile?.school_id;

  return useQuery({
    queryKey: ['school-stats', organizationId],
    queryFn: async (): Promise<SchoolStats> => {
      // INV-TENANCY-003: the backend derives the organization from the
      // authenticated profile and applies that predicate to every aggregate.
      // Do not send a client-selected scope that the endpoint cannot honor.
      const { data } = await backendApi.get<SchoolStats>('/analytics/dashboard/stats');
      return data;
    },
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";

export interface GradeLevelOverviewRow {
  gradeLevelId: string;
  name: string;
  level: number;
  students: number;
  classes: number;
  avgAttendance: number | null;
}

/**
 * Per-grade-level enrollment, class count and 30-day attendance for the
 * headteacher dashboard. Backed by GET /analytics/grade-levels/overview, which
 * derives the tenant from the JWT and returns [] when no grade levels exist —
 * so the dashboard renders an honest empty state instead of fabricated figures.
 * avgAttendance is null when the caller has no school-leadership role for that
 * grade's school (INV-TENANCY-020); render a placeholder, never 0%.
 */
export function useGradeLevelOverview() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["grade-level-overview", profile?.tenant_id],
    queryFn: async (): Promise<GradeLevelOverviewRow[]> => {
      const response = await backendApi.get<
        GradeLevelOverviewRow[] | { data?: GradeLevelOverviewRow[] }
      >("/analytics/grade-levels/overview");
      const body = response.data as unknown;
      return Array.isArray(body)
        ? body
        : ((body as { data?: GradeLevelOverviewRow[] })?.data ?? []);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

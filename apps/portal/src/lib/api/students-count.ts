/**
 * Tenant-wide active-student count.
 *
 * The BECE and KCPE prep pages rendered `students?.length` from
 * GET /institution/pre-primary/active-students — a PICKER capped at `take: 100`
 * — as a headline figure, so any school past 100 students saw exactly "100"
 * forever. A count is not the length of somebody else's page.
 */
import { backendApi } from './backend-api-client';

export async function fetchActiveStudentCount(): Promise<number> {
  // tenant_id is derived server-side from the JWT — never sent by the client.
  const { data } = await backendApi.get<{ count: number }>('/students/count', {
    params: { enrollment_status: 'active' },
  });
  return typeof data?.count === 'number' ? data.count : 0;
}

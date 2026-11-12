/**
 * Dormitory custody dashboard API (US-06.1, FR-001, FR-013).
 *
 * GET /boarding/dormitories/{id}/dashboard returns counts and statuses only.
 * The portal projects the response through an explicit allow-list, so even if
 * the server ever added a field, no welfare, health, conduct, clinical or
 * contact value could reach the screen. Unknown physical-state keys collapse
 * into NOT_RECORDED (an unknown state is never shown as a fact).
 */
import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

export interface CustodyDashboardCounts {
  capacity: number | null;
  rooms: number | null;
  placements: number | null;
  pending_leave_requests: number | null;
  leave_not_returned: number | null;
  overdue_not_arrived: number | null;
}

export interface CustodyPhysicalStateCounts {
  NOT_RECORDED: number;
  PRESENT: number;
  ABSENT: number;
}

export interface CustodyDashboard {
  dormitory_id: string;
  name: string;
  counts: CustodyDashboardCounts;
  physical_state_counts: CustodyPhysicalStateCounts;
}

const COUNT_KEYS: (keyof CustodyDashboardCounts)[] = [
  'capacity',
  'rooms',
  'placements',
  'pending_leave_requests',
  'leave_not_returned',
  'overdue_not_arrived',
];

function countOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** Allow-list projection: only named counts and the three physical states survive. */
export function toCustodyDashboard(raw: unknown): CustodyDashboard {
  const body = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const rawCounts = (typeof body.counts === 'object' && body.counts !== null
    ? body.counts
    : {}) as Record<string, unknown>;
  const counts = {} as CustodyDashboardCounts;
  for (const key of COUNT_KEYS) counts[key] = countOrNull(rawCounts[key]);

  const physical: CustodyPhysicalStateCounts = { NOT_RECORDED: 0, PRESENT: 0, ABSENT: 0 };
  const rawPhysical = body.physical_state_counts;
  if (typeof rawPhysical === 'object' && rawPhysical !== null) {
    for (const [state, value] of Object.entries(rawPhysical as Record<string, unknown>)) {
      const n = countOrNull(value) ?? 0;
      if (state === 'PRESENT' || state === 'ABSENT') physical[state] += n;
      else physical.NOT_RECORDED += n;
    }
  }
  return {
    dormitory_id: typeof body.dormitory_id === 'string' ? body.dormitory_id : '',
    name: typeof body.name === 'string' ? body.name : '',
    counts,
    physical_state_counts: physical,
  };
}

export async function fetchDormitoryCustodyDashboard(dormitoryId: string): Promise<CustodyDashboard> {
  const { data } = await backendApi.get<unknown>(
    `/boarding/dormitories/${encodeURIComponent(dormitoryId)}/dashboard`,
  );
  return toCustodyDashboard(data);
}

export interface CustodyDormitoryOption {
  id: string;
  name: string;
}

/** Dormitories the caller may see, reduced to id and name for pickers. */
export async function fetchCustodyDormitories(): Promise<CustodyDormitoryOption[]> {
  const rows = await fetchAllRows<Record<string, unknown>>(
    (after) =>
      backendApi.get('/boarding/dormitories', { params: after ? { after } : undefined }),
    { maxRows: 1000, resource: 'Dormitories' },
  );
  return rows
    .filter((row) => typeof row.id === 'string')
    .map((row) => ({
      id: row.id as string,
      name: typeof row.name === 'string' && row.name.trim() ? row.name : 'Dormitory',
    }));
}

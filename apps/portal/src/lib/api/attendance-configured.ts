/**
 * Configured attendance sessions (BP-ATTENDANCE-CAPTURE-001 / FR-002).
 *
 * Wraps the canonical capture path: the server issues the roster (every learner
 * starts UNMARKED) with its roster_version and policy_version_id, and a commit
 * carries both back with a client intent id. Shapes mirror
 * backend/src/attendance/dto/attendance-configured-{session,commit}.dto.ts.
 */
import { backendApi } from './backendApi';

export type ConfiguredRosterStatus = 'UNMARKED' | 'PRESENT' | 'ABSENT' | 'EXCUSED';
export type ConfiguredCommitStatus = Exclude<ConfiguredRosterStatus, 'UNMARKED'>;

export interface ConfiguredAttendancePolicy {
  id: string;
  version_no: number;
  status: string;
  configuration: { sessions: { id: string }[]; statuses: string[] } | null;
}

export interface ConfiguredSessionView {
  id: string;
  organization_id: string;
  cohort_id: string;
  session_date: string;
  configured_session_id: string;
  policy_version_id: string;
  roster_version: number;
  status: 'open' | 'committed';
  opened_at: string;
}

export interface ConfiguredRosterEntry {
  learner_id: string;
  status: ConfiguredRosterStatus;
}

interface CursorPage<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

export interface OpenConfiguredSessionInput {
  intent_id: string;
  cohort_id: string;
  session_date: string;
  configured_session_id: string;
}

export interface CommitConfiguredSessionInput {
  intent_id: string;
  base_roster_version: number;
  policy_version_id: string;
  marks: { learner_id: string; status: ConfiguredCommitStatus }[];
}

export interface ConfiguredCommitView {
  id: string;
  session_id: string;
  intent_id: string;
  effect_id: string;
  base_roster_version: number;
  policy_version_id: string;
  entry_count: number;
  committed_at: string;
}

/** Hard ceiling on roster pages (100 learners each); a larger roster is refused, not truncated. */
const MAX_ROSTER_PAGES = 50;

export async function fetchCurrentAttendancePolicy(): Promise<ConfiguredAttendancePolicy> {
  const { data } = await backendApi.get<ConfiguredAttendancePolicy>(
    '/attendance/policies/current',
  );
  return data;
}

export async function openConfiguredSession(
  input: OpenConfiguredSessionInput,
): Promise<ConfiguredSessionView> {
  const { data } = await backendApi.post<ConfiguredSessionView>(
    '/attendance/configured-sessions',
    input,
  );
  return data;
}

export async function fetchConfiguredSession(id: string): Promise<ConfiguredSessionView> {
  const { data } = await backendApi.get<ConfiguredSessionView>(
    `/attendance/configured-sessions/${encodeURIComponent(id)}`,
  );
  return data;
}

/** The complete roster of one session, read page by page (max 100 per page). */
export async function fetchConfiguredRoster(id: string): Promise<ConfiguredRosterEntry[]> {
  const rows: ConfiguredRosterEntry[] = [];
  let after: string | undefined;
  for (let page = 0; page < MAX_ROSTER_PAGES; page += 1) {
    const { data } = await backendApi.get<CursorPage<ConfiguredRosterEntry>>(
      `/attendance/configured-sessions/${encodeURIComponent(id)}/roster`,
      { params: { limit: 100, ...(after ? { after } : {}) } },
    );
    rows.push(...data.data);
    if (!data.meta.hasMore || !data.meta.nextCursor) return rows;
    after = data.meta.nextCursor;
  }
  throw new Error('The roster is larger than this page can load completely');
}

export async function commitConfiguredSession(
  id: string,
  input: CommitConfiguredSessionInput,
): Promise<ConfiguredCommitView> {
  const { data } = await backendApi.post<ConfiguredCommitView>(
    `/attendance/configured-sessions/${encodeURIComponent(id)}/commits`,
    input,
  );
  return data;
}

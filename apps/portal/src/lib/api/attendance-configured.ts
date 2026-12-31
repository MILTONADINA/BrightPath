/**
 * Configured attendance sessions, policy versions and commits
 * (feature 31: BP-ATTENDANCE-POLICY-001, BP-ATTENDANCE-SESSION-001,
 * BP-ATTENDANCE-COMMIT-001; FR-006, FR-007, FR-011, FR-017).
 *
 * Every effectful call carries a client intent_id that the caller keeps stable
 * across retries, and sends the same value as the Idempotency-Key header. A
 * retry after a lost response therefore reaches the same aggregate and returns
 * the same server-issued effect_id. Nothing here writes to Supabase directly.
 */
import { isAxiosError } from 'axios';
import { backendApi } from './backendApi';

export type PolicyStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED';
/** UNMARKED is a roster state, never a committable mark (FR-012). */
export type RosterStatus = 'UNMARKED' | PolicyStatus;

export interface AttendancePolicyConfiguration {
  sessions: { id: string }[];
  statuses: PolicyStatus[];
  correction_window_days?: number;
}

export interface AttendancePolicyVersion {
  id: string;
  version_no: number;
  status: 'draft' | 'published' | 'superseded';
  configuration: AttendancePolicyConfiguration | null;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
}

export interface ConfiguredSession {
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
  status: RosterStatus;
}

export interface CursorPage<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

export interface CommitMark {
  learner_id: string;
  status: PolicyStatus;
}

export interface ConfiguredCommitInput {
  intent_id: string;
  base_roster_version: number;
  policy_version_id: string;
  marks: CommitMark[];
}

export interface ConfiguredCommit {
  commit_id: string;
  session_id: string;
  intent_id: string;
  effect_id: string;
  base_roster_version: number;
  policy_version_id: string;
  entry_count: number;
  status: 'committed';
  committed_at: string;
}

/** The coded refusal the backend returns, or null when the error is not one. */
export interface AttendanceApiRefusal {
  status: number | null;
  code: string;
  message: string;
  details: Record<string, unknown> | null;
}

/** Codes that mean "your local marks were taken against an old version". */
export const ATTENDANCE_VERSION_CONFLICT_CODES = [
  'ATTENDANCE_ROSTER_CONFLICT',
  'ATTENDANCE_POLICY_CONFLICT',
] as const;

/** Read the backend error envelope ({ error: { code, message, details } }). */
export function readAttendanceRefusal(error: unknown): AttendanceApiRefusal | null {
  if (!isAxiosError(error) || !error.response) return null;
  const body = error.response.data as
    | { error?: { code?: unknown; message?: unknown; details?: unknown }; code?: unknown; message?: unknown }
    | undefined;
  const envelope = body?.error ?? body;
  if (!envelope || typeof envelope.code !== 'string') return null;
  const details =
    'details' in envelope && envelope.details && typeof envelope.details === 'object'
      ? (envelope.details as Record<string, unknown>)
      : null;
  return {
    status: error.response.status ?? null,
    code: envelope.code,
    message: typeof envelope.message === 'string' ? envelope.message : envelope.code,
    details,
  };
}

/** True when the request may have reached the server (no answer or a 5xx). */
export function isIndeterminate(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return !error.response || (status !== undefined && status >= 500);
}

/** A fresh intent id; callers store it and reuse it for every retry. */
export function newIntentId(): string {
  return crypto.randomUUID();
}

const intentHeaders = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

// ── Policy versions (admin) ─────────────────────────────────────────────────

export async function createPolicyDraft(
  intentId: string,
  configuration: AttendancePolicyConfiguration,
): Promise<AttendancePolicyVersion> {
  const { data } = await backendApi.post<AttendancePolicyVersion>(
    '/attendance/policies',
    { intent_id: intentId, configuration },
    intentHeaders(intentId),
  );
  return data;
}

export async function publishPolicy(
  versionId: string,
  intentId: string,
): Promise<AttendancePolicyVersion> {
  const { data } = await backendApi.post<AttendancePolicyVersion>(
    `/attendance/policies/${encodeURIComponent(versionId)}/publish`,
    { intent_id: intentId },
    intentHeaders(intentId),
  );
  return data;
}

/** The published version, or null when the school has none (no default policy). */
export async function getCurrentPolicy(): Promise<AttendancePolicyVersion | null> {
  try {
    const { data } = await backendApi.get<AttendancePolicyVersion>('/attendance/policies/current');
    return data;
  } catch (error: unknown) {
    const refusal = readAttendanceRefusal(error);
    if (refusal?.code === 'ATTENDANCE_POLICY_NOT_CONFIGURED') return null;
    throw error;
  }
}

export async function listPolicies(params: {
  limit?: number;
  before_version_no?: number;
} = {}): Promise<CursorPage<AttendancePolicyVersion>> {
  const { data } = await backendApi.get<CursorPage<AttendancePolicyVersion>>(
    '/attendance/policies',
    { params: { limit: Math.min(params.limit ?? 20, 100), before_version_no: params.before_version_no } },
  );
  return data;
}

// ── Configured sessions (teacher/admin) ─────────────────────────────────────

export interface OpenConfiguredSessionInput {
  intent_id: string;
  cohort_id: string;
  /** Local calendar day, YYYY-MM-DD; never a timestamp. */
  session_date: string;
  configured_session_id: string;
}

export async function openConfiguredSession(
  input: OpenConfiguredSessionInput,
): Promise<ConfiguredSession> {
  const { data } = await backendApi.post<ConfiguredSession>(
    '/attendance/configured-sessions',
    input,
    intentHeaders(input.intent_id),
  );
  return data;
}

export async function listConfiguredSessions(params: {
  cohort_id: string;
  limit?: number;
  after?: string;
}): Promise<CursorPage<ConfiguredSession>> {
  const { data } = await backendApi.get<CursorPage<ConfiguredSession>>(
    '/attendance/configured-sessions',
    { params: { ...params, limit: Math.min(params.limit ?? 20, 100) } },
  );
  return data;
}

export async function getConfiguredSession(sessionId: string): Promise<ConfiguredSession> {
  const { data } = await backendApi.get<ConfiguredSession>(
    `/attendance/configured-sessions/${encodeURIComponent(sessionId)}`,
  );
  return data;
}

/** Upper bound on roster pages read for one session (100 learners per page). */
export const MAX_ROSTER_PAGES = 50;

/**
 * The complete roster of one session. The commit must cover every learner, so
 * the pages are read to the end; an over-large roster fails rather than
 * silently truncating (a truncated roster would let a commit omit learners).
 */
export async function getFullConfiguredRoster(sessionId: string): Promise<ConfiguredRosterEntry[]> {
  const entries: ConfiguredRosterEntry[] = [];
  let after: string | undefined;
  for (let page = 0; page < MAX_ROSTER_PAGES; page += 1) {
    const { data } = await backendApi.get<CursorPage<ConfiguredRosterEntry>>(
      `/attendance/configured-sessions/${encodeURIComponent(sessionId)}/roster`,
      { params: { limit: 100, ...(after ? { after } : {}) } },
    );
    entries.push(...data.data);
    if (!data.meta.hasMore || !data.meta.nextCursor) return entries;
    after = data.meta.nextCursor;
  }
  throw new Error('The roster is larger than this page can load safely');
}

export async function commitConfiguredSession(
  sessionId: string,
  input: ConfiguredCommitInput,
): Promise<ConfiguredCommit> {
  const { data } = await backendApi.post<ConfiguredCommit>(
    `/attendance/configured-sessions/${encodeURIComponent(sessionId)}/commits`,
    input,
    intentHeaders(input.intent_id),
  );
  return data;
}

/** Upper bound on markable-class pages read (100 ids per page). */
export const MAX_MARKABLE_PAGES = 50;

export interface MarkableCohort {
  id: string;
  name?: string;
}

/**
 * Cohorts the caller may mark, with their names (the backend owns the authorization).
 * Follows the cursor to the end: stopping at page one would hide every later
 * class as unmarkable. A feed longer than the page bound fails rather than
 * silently truncating.
 */
export async function listMarkableCohorts(): Promise<MarkableCohort[]> {
  const rows: MarkableCohort[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_MARKABLE_PAGES; page += 1) {
    const { data } = await backendApi.get<CursorPage<MarkableCohort> | MarkableCohort[]>(
      '/attendance/markable-classes',
      { params: { limit: 100, ...(cursor ? { cursor } : {}) } },
    );
    if (Array.isArray(data)) return data;
    rows.push(...data.data);
    if (!data.meta.hasMore || !data.meta.nextCursor) return rows;
    cursor = data.meta.nextCursor;
  }
  throw new Error('The markable class list is larger than this page can load safely');
}

export async function listMarkableCohortIds(): Promise<string[]> {
  return (await listMarkableCohorts()).map((row) => row.id);
}

// Compatibility names for the feature 01 MarkAttendance configured flow
// (attendance-configured-submit.ts, useConfiguredAttendanceSession.ts).
export type ConfiguredRosterStatus = RosterStatus;
export type ConfiguredCommitStatus = PolicyStatus;
export type ConfiguredAttendancePolicy = AttendancePolicyVersion;
export type ConfiguredSessionView = ConfiguredSession;
export type CommitConfiguredSessionInput = ConfiguredCommitInput;
export type ConfiguredCommitView = ConfiguredCommit;

/** The published policy; refuses (throws) when none is configured. */
export async function fetchCurrentAttendancePolicy(): Promise<ConfiguredAttendancePolicy> {
  const { data } = await backendApi.get<ConfiguredAttendancePolicy>('/attendance/policies/current');
  return data;
}

export const fetchConfiguredSession = getConfiguredSession;
export const fetchConfiguredRoster = getFullConfiguredRoster;

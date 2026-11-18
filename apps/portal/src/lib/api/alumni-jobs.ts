// Alumni Jobs API (feature 47, BPB-ALUMNI-JOBS-COMMUNITY; FR-001..FR-004,
// US-47.1, US-47.2). Every call goes through the NestJS backend via the shared
// authenticated transport; nothing here talks to Supabase. Tenant and principal
// come from the session on the server, never from this client.
//
// There is deliberately no CV, application or application-status type or
// function in this file: the only application mechanism is the reviewed
// external hand-off (FR-003 / FR-004). Error discrimination by code lives in
// pages/alumni/jobs/jobs-errors.ts.

import { backendApi } from './backendApi';

// ---- Wire types (mirror backend/src/alumni/dto/alumni-jobs-community.dto.ts
// and the helper projections; replace with the generated projection once the
// OpenAPI client covers these routes) ----

export const ALUMNI_JOB_MODERATION_DECISIONS = ['APPROVED', 'REJECTED', 'WITHDRAWN'] as const;
export type AlumniJobModerationDecision = (typeof ALUMNI_JOB_MODERATION_DECISIONS)[number];
export type AlumniJobModerationState = 'PENDING' | 'FLAGGED' | AlumniJobModerationDecision;

/** Staff projection returned by POST /alumni/jobs (projectPostingForStaff). */
export interface AlumniJobStaffRow {
  id: string;
  organization_id: string;
  title: string;
  company: string;
  moderation_state: AlumniJobModerationState | string;
  destination_result: 'VALID' | 'DENIED' | string;
  expires_at: string;
  version: number;
}

/** Viewer projection from GET /alumni/jobs (projectPostingForViewer). */
export interface AlumniJobListing {
  id: string;
  title: string;
  company: string;
  description: string;
  expires_at: string;
  disclaimer: string;
  abuse_report_route: string;
}

export interface AlumniJobsPage {
  items: AlumniJobListing[];
  next_cursor: string | null;
}

export interface AlumniJobHandoffNoticeText {
  version: string;
  text: string;
  external_identity_boundary: string;
  data_boundary: string;
  employer_access_boundary: string;
}

export interface AlumniJobHandoffNotice {
  posting_id: string;
  company: string;
  destination_host: string;
  notice: AlumniJobHandoffNoticeText;
  collects_cv: false;
  tracks_application: false;
}

/** A replay answers with token null and no URL; ask again with a new intent. */
export interface AlumniJobHandoffIssued {
  handoff_id: string;
  token: string | null;
  expires_at: string;
  notice_version: string;
  destination_url?: string | null;
  replayed: boolean;
}

export interface AlumniJobModerationResult {
  posting_id: string;
  decision: AlumniJobModerationDecision;
  version: number;
}

export interface AlumniJobReportResult {
  report_id: string;
  posting_id: string;
}

export interface CreateAlumniJobInput {
  organization_id: string;
  title: string;
  company: string;
  description: string;
  destination_url: string;
  audience_graduation_years: number[];
  audience_programme_ids: string[];
  expires_at: string;
}

export interface ModerateAlumniJobInput {
  decision: AlumniJobModerationDecision;
  reason: string;
  expected_version: number;
}

export interface ListAlumniJobsParams {
  cursor?: string | null;
  limit?: number;
  /** Narrowing filter only; grants no access and asserts nothing about the viewer. */
  graduation_year?: number | null;
}

export const ALUMNI_JOBS_DEFAULT_LIMIT = 25;
export const ALUMNI_JOBS_MAX_LIMIT = 100;

/** New client intent for one effectful attempt (also sent as Idempotency-Key). */
export function newAlumniJobsIntent(): string {
  return crypto.randomUUID();
}

function intentConfig(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

function toPage(body: unknown): AlumniJobsPage {
  if (Array.isArray(body)) return { items: body as AlumniJobListing[], next_cursor: null };
  const page = (body ?? {}) as Partial<AlumniJobsPage>;
  return {
    items: Array.isArray(page.items) ? page.items : [],
    next_cursor: typeof page.next_cursor === 'string' ? page.next_cursor : null,
  };
}

function jobPath(postingId: string, suffix: string): string {
  return `/alumni/jobs/${encodeURIComponent(postingId)}/${suffix}`;
}

// ---- Operations ----

/** GET /alumni/jobs — keyset discovery inside the server-derived audience. */
export async function listAlumniJobs(params: ListAlumniJobsParams = {}): Promise<AlumniJobsPage> {
  const requested = params.limit ?? ALUMNI_JOBS_DEFAULT_LIMIT;
  const limit = Math.min(Math.max(requested, 1), ALUMNI_JOBS_MAX_LIMIT);
  const query: Record<string, string | number> = { limit };
  if (params.cursor) query.cursor = params.cursor;
  if (typeof params.graduation_year === 'number') query.graduation_year = params.graduation_year;
  const { data } = await backendApi.get<unknown>('/alumni/jobs', { params: query });
  return toPage(data);
}

/** POST /alumni/jobs — draft a posting for moderation (alumni.job.post). */
export async function createAlumniJob(
  input: CreateAlumniJobInput,
  intentId: string,
): Promise<AlumniJobStaffRow> {
  const { data } = await backendApi.post<AlumniJobStaffRow>(
    '/alumni/jobs',
    { ...input, intent_id: intentId },
    intentConfig(intentId),
  );
  return data;
}

/** POST /alumni/jobs/:id/moderation — decision with reason under CAS. */
export async function moderateAlumniJob(
  postingId: string,
  input: ModerateAlumniJobInput,
  intentId: string,
): Promise<AlumniJobModerationResult> {
  const { data } = await backendApi.post<AlumniJobModerationResult>(
    jobPath(postingId, 'moderation'),
    { ...input, intent_id: intentId },
    intentConfig(intentId),
  );
  return data;
}

/** GET /alumni/jobs/:id/handoff-notice — read only; issues no token. */
export async function getAlumniJobHandoffNotice(postingId: string): Promise<AlumniJobHandoffNotice> {
  const { data } = await backendApi.get<AlumniJobHandoffNotice>(jobPath(postingId, 'handoff-notice'));
  return data;
}

/** POST /alumni/jobs/:id/handoffs — only after an explicit confirm in the notice. */
export async function issueAlumniJobHandoff(
  postingId: string,
  intentId: string,
): Promise<AlumniJobHandoffIssued> {
  const { data } = await backendApi.post<AlumniJobHandoffIssued>(
    jobPath(postingId, 'handoffs'),
    { intent_id: intentId },
    intentConfig(intentId),
  );
  return data;
}

/** POST /alumni/jobs/:id/reports — report an abusive or unsafe posting. */
export async function reportAlumniJob(
  postingId: string,
  reason: string,
  intentId: string,
): Promise<AlumniJobReportResult> {
  const { data } = await backendApi.post<AlumniJobReportResult>(
    jobPath(postingId, 'reports'),
    { reason, intent_id: intentId },
    intentConfig(intentId),
  );
  return data;
}

// ---- Staff moderation reads (backend/src/alumni/dto/alumni-job-moderation-queue.dto.ts) ----

export type AlumniJobQueueState = 'PENDING' | 'APPROVED';

export interface AlumniJobQueueItem {
  id: string;
  organization_id: string;
  title: string;
  company: string;
  description: string;
  poster_verified: boolean;
  is_own_posting: boolean;
  destination: {
    result: string;
    host: string | null;
    scheme: string | null;
    reason: string | null;
    validated_at: string | null;
  };
  audience: { graduation_years: number[]; programme_count: number };
  expires_at: string;
  moderation_state: string;
  version: number;
  latest_decision: {
    decision: string;
    reason: string;
    posting_version: number;
    decided_at: string;
  } | null;
  report_count: number;
}

export interface AlumniJobReportItem {
  id: string;
  posting_id: string;
  /** Per-posting pseudonym; the reporter's identity is never sent. */
  reporter_ref: string;
  reason: string;
  reported_at: string;
}

export interface KeysetPage<T> {
  items: T[];
  next_cursor: string | null;
}

export interface ModerationPageParams {
  organization_id: string;
  cursor?: string | null;
  limit?: number;
}

function moderationQuery(params: ModerationPageParams): Record<string, string | number> {
  const requested = params.limit ?? ALUMNI_JOBS_DEFAULT_LIMIT;
  const query: Record<string, string | number> = {
    organization_id: params.organization_id,
    limit: Math.min(Math.max(requested, 1), ALUMNI_JOBS_MAX_LIMIT),
  };
  if (params.cursor) query.cursor = params.cursor;
  return query;
}

function toKeysetPage<T>(body: unknown): KeysetPage<T> {
  const page = (body ?? {}) as Partial<KeysetPage<T>>;
  return {
    items: Array.isArray(page.items) ? page.items : [],
    next_cursor: typeof page.next_cursor === 'string' ? page.next_cursor : null,
  };
}

/** GET /alumni/jobs/moderation-queue — staff queue for one leaf school (alumni.job.moderate). */
export async function listAlumniJobModerationQueue(
  params: ModerationPageParams & { state?: AlumniJobQueueState },
): Promise<KeysetPage<AlumniJobQueueItem>> {
  const query = moderationQuery(params);
  if (params.state) query.state = params.state;
  const { data } = await backendApi.get<unknown>('/alumni/jobs/moderation-queue', { params: query });
  return toKeysetPage<AlumniJobQueueItem>(data);
}

/** GET /alumni/jobs/:id/reports — append-only abuse reports (alumni.job.moderate). */
export async function listAlumniJobReports(
  postingId: string,
  params: ModerationPageParams,
): Promise<KeysetPage<AlumniJobReportItem>> {
  const { data } = await backendApi.get<unknown>(jobPath(postingId, 'reports'), {
    params: moderationQuery(params),
  });
  return toKeysetPage<AlumniJobReportItem>(data);
}

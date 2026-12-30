/**
 * Feature 24 (BPA-LOCALE-POLICY) portal client. Same-origin BFF through
 * backendApi only.
 *
 * FR-006: this feature is online-only. Nothing here is queued, stored on the
 * device or replayed in the background. A lost response is
 * retried online by the user with the SAME intent id, so the server returns the
 * first outcome (ZERO_OR_ONE) instead of a second effect.
 *
 * The request/response types mirror backend DTOs until the pinned OpenAPI
 * generation is re-run for this feature (CLAUDE.md rule 10).
 */
import { backendApi } from '@/lib/backend-api';
import { API_OPERATIONS } from '@brightpath/shared/api';

export const LOCALE_POLICY_OFFLINE_CAPABLE = false as const;

export interface LocalePolicyPage<T> {
  data: T[];
  meta: { nextCursor: string | null; complete: boolean };
}

export interface LocalePolicyLevel {
  id: string;
  code: string;
  name: string;
  ordinal: number;
}

export interface LocalePolicyLevelStructure {
  id: string;
  organization_id: string;
  institution_type: string;
  schema_variant_id: string;
  version_no: number;
  status: 'current' | 'superseded';
  effective_from: string;
  effective_to: string | null;
  prior_version_id: string | null;
  levels: LocalePolicyLevel[];
}

export interface LocalePolicySubject {
  id: string;
  subject_key: string;
  organization_id: string;
  code: string;
  name: string;
  curriculum_version: string;
  schema_variant_id: string;
  status: 'active' | 'superseded' | 'archived';
  version_no: number;
  prior_version_id: string | null;
  /** School-calendar window (BP-GLOBAL-AC-006): in force from, until (exclusive). */
  effective_from: string;
  effective_to: string | null;
}

/** GET /academic/subject-versions/in-force: the page is the school-date view. */
export interface LocalePolicySubjectInForcePage extends LocalePolicyPage<LocalePolicySubject> {
  on_date: string;
}

/** GET /academic/level-structures/in-force: the one version in force today, or null. */
export interface LocalePolicyLevelStructureInForce {
  on_date: string;
  version: LocalePolicyLevelStructure | null;
}

export interface LocalePolicyVariant {
  id: string;
  kind: string;
  code: string;
  name: string;
  version: string;
  availability: 'available' | 'unavailable_pending_schema';
}

export interface LocalePolicyView {
  organization_id: string;
  institution_type: string;
  jurisdiction: {
    status: 'configured' | 'not_configured';
    country_code: string | null;
    matrix_version: string | null;
    rights_deadline_policy_ref: string | null;
    retention_policy_ref: string | null;
  };
  variants: LocalePolicyVariant[];
  variants_truncated: boolean;
}

/**
 * Every success body is the backend ResponseInterceptor envelope
 * `{ success, data }` (backend/openapi.json, x-brightpath-response-envelope);
 * a bare body passes through unchanged.
 */
function unwrap<T>(body: unknown): T {
  if (typeof body === 'object' && body !== null && 'success' in body && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

/** A fresh intent per user action; reused on retry of the same action. */
export function newLocalePolicyIntentId(): string {
  return `lp-${crypto.randomUUID()}`;
}

const intentHeaders = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

export async function fetchLevelStructures(organizationId: string, after?: string) {
  const { data } = await backendApi.get('/academic/level-structures', {
    params: { organization_id: organizationId, limit: 25, ...(after ? { after } : {}) },
  });
  return unwrap<LocalePolicyPage<LocalePolicyLevelStructure>>(data);
}

/** The level structure version in force on the school's calendar date today (BP-GLOBAL-AC-006). */
export async function fetchLevelStructureInForce(organizationId: string) {
  const { data } = await backendApi.get('/academic/level-structures/in-force', {
    params: { organization_id: organizationId },
  });
  return unwrap<LocalePolicyLevelStructureInForce>(data);
}

export async function createLevelStructure(body: {
  intent_id: string;
  organization_id: string;
  schema_variant_id: string;
  effective_from: string;
  levels: Array<{ code: string; name: string; ordinal: number }>;
}) {
  const { data } = await backendApi.post('/academic/level-structures', body, intentHeaders(body.intent_id));
  return unwrap<LocalePolicyLevelStructure>(data);
}

export async function fetchSubjects(organizationId: string, includeHistory: boolean, after?: string) {
  const { data } = await backendApi.get('/academic/subject-versions', {
    params: {
      organization_id: organizationId,
      limit: 25,
      include_history: includeHistory,
      ...(after ? { after } : {}),
    },
  });
  return unwrap<LocalePolicyPage<LocalePolicySubject>>(data);
}

/** The subject versions in force on the school's calendar date today, first 100 (BP-GLOBAL-AC-006). */
export async function fetchSubjectsInForce(organizationId: string) {
  const { data } = await backendApi.get('/academic/subject-versions/in-force', {
    params: { organization_id: organizationId, limit: 100 },
  });
  return unwrap<LocalePolicySubjectInForcePage>(data);
}

/** POST /academic/subject-versions (LocalePolicyCreateSubjectDto); Idempotency-Key equals intent_id. */
export async function createSubject(body: {
  intent_id: string;
  organization_id: string;
  code: string;
  name: string;
  curriculum_version: string;
  schema_variant_id: string;
  effective_from: string;
}) {
  const { data } = await backendApi.post('/academic/subject-versions', body, intentHeaders(body.intent_id));
  return unwrap<LocalePolicySubject>(data);
}

export async function archiveSubject(
  organizationId: string,
  subject: Pick<LocalePolicySubject, 'id' | 'version_no'>,
  intentId: string,
) {
  const { data } = await backendApi.post(
    `/academic/subject-versions/${encodeURIComponent(subject.id)}/archive`,
    { intent_id: intentId, base_version_no: subject.version_no },
    { ...intentHeaders(intentId), params: { organization_id: organizationId } },
  );
  return unwrap<LocalePolicySubject>(data);
}

export async function supersedeLevelStructure(organizationId: string, id: string, body:
  Omit<Parameters<typeof createLevelStructure>[0], 'organization_id'> & { base_version_no: number },
) {
  const operation = API_OPERATIONS.LocalePolicyLevelStructureController_supersede;
  const { data } = await backendApi.request({
    method: operation.method,
    url: operation.path.replace('/api/v1', '').replace('{id}', encodeURIComponent(id)),
    params: { organization_id: organizationId },
    ...intentHeaders(body.intent_id), data: body,
  });
  return unwrap<LocalePolicyLevelStructure>(data);
}

export async function supersedeSubject(organizationId: string, id: string, body:
  Omit<Parameters<typeof createSubject>[0], 'organization_id' | 'code'> & { base_version_no: number },
) {
  const operation = API_OPERATIONS.LocalePolicySubjectController_supersede;
  const { data } = await backendApi.request({
    method: operation.method,
    url: operation.path.replace('/api/v1', '').replace('{id}', encodeURIComponent(id)),
    params: { organization_id: organizationId },
    ...intentHeaders(body.intent_id), data: body,
  });
  return unwrap<LocalePolicySubject>(data);
}

export async function fetchLocalePolicyView(organizationId: string) {
  const { data } = await backendApi.get('/settings/locale-policy', {
    params: { organization_id: organizationId },
  });
  return unwrap<LocalePolicyView>(data);
}

export interface LocalePolicyErasureWorkItem {
  id: string;
  copy_kind: 'primary' | 'search' | 'cache' | 'device' | 'provider' | 'backup' | 'tombstone';
  copy_ref: string;
  state: 'pending' | 'completed' | 'failed' | 'lawfully_excepted';
  exception_ground: string | null;
  failure_class: string | null;
  attempts: number;
}

export interface LocalePolicyRightsCase {
  id: string;
  organization_id: string;
  right_kind: string;
  state: string;
  clock_origin: string;
  deadline_policy_ref: string | null;
  matrix_version: string | null;
  request_count: number;
  work_items: LocalePolicyErasureWorkItem[];
}

/**
 * Read-only case receipt (GET /privacy/rights-cases/:id). Disabled in V1
 * (LB-08-RIGHTS-INCIDENT): the server answers RELEASE.OPERATION.DISABLED.
 * The portal exposes no intake, approve or execute call (FR-005).
 */
export async function fetchRightsCase(organizationId: string, caseId: string) {
  const { data } = await backendApi.get(`/privacy/rights-cases/${encodeURIComponent(caseId)}`, {
    params: { organization_id: organizationId },
  });
  return unwrap<LocalePolicyRightsCase>(data);
}

/**
 * Discriminates by the registered code, never by HTTP status alone. The global
 * exception filter sends the canonical envelope `{ error: { code } }`; a flat
 * `{ code }` is still read.
 */
export function localePolicyErrorKind(error: unknown): 'denied' | 'disabled' | 'conflict' | 'error' {
  const response = (
    error as { response?: { status?: number; data?: { code?: string; error?: { code?: string } } } }
  )?.response;
  const code = response?.data?.error?.code ?? response?.data?.code;
  if (code === 'RELEASE.OPERATION.DISABLED') return 'disabled';
  if (response?.status === 403) return 'denied';
  if (response?.status === 409) return 'conflict';
  return 'error';
}

/**
 * True when no HTTP response arrived (dropped connection, timeout). The server
 * may already have applied the write, so the outcome is indeterminate, never a
 * failure: retry with the same intent id and the server replays the first outcome.
 */
export function localePolicyResponseLost(error: unknown): boolean {
  return (error as { response?: unknown } | null)?.response === undefined;
}

export function localePolicyRequestId(error: unknown): string | null {
  const headers = (error as { response?: { headers?: Record<string, string> } })?.response?.headers;
  return headers?.['x-request-id'] ?? null;
}

/**
 * Feature 49 (alumni outcomes) portal client: staff-only report views over
 * the NestJS routes in backend/src/alumni-outcomes/. No Supabase access.
 *
 * FR-001..FR-006 / US-49.1..US-49.3. Errors are discriminated by the stable
 * envelope `error.code`, never by HTTP status (features/README.md item 4).
 * Effectful mutations send an `Idempotency-Key` header; a body `intent_id`
 * is sent only where the backend DTO declares it (the global ValidationPipe
 * runs with forbidNonWhitelisted, so an undeclared field is a 400).
 */
import { backendApi } from './backendApi';

export const METRIC_DEFINITION_ELEMENTS = [
  'event_inventory_ref', 'purpose', 'legal_basis_ref', 'population',
  'denominator_rule', 'nonresponse_rule', 'window', 'retention',
  'min_cohort', 'access_rule', 'correction_route', 'kill_switch_owner_ref',
] as const;
export type MetricDefinitionElement = (typeof METRIC_DEFINITION_ELEMENTS)[number];
export type MetricCompleteness = 'NOT_MEASURED' | 'INCOMPLETE' | 'COMPLETE';

/**
 * GET /alumni/outcomes/metrics/:metricId. `name`, `window`, `state` and
 * `version` are NOT returned by the backend today; they are typed optional so
 * the UI renders "not reported" instead of inventing them (open question).
 */
export interface AlumniMetricRead {
  id: string;
  as_of: string | null;
  completeness: MetricCompleteness;
  suppressed: boolean;
  missing_elements: MetricDefinitionElement[];
  numerator: string | null;
  denominator: string | null;
  nonresponse_count: number | null;
  name?: string | null;
  window?: string | null;
  state?: 'ACTIVE' | 'WITHDRAWN' | null;
  version?: number | null;
  kill_switch_engaged?: boolean | null;
}

export type AlumniActivateMetricInput = Partial<
  Record<Exclude<MetricDefinitionElement, 'min_cohort'>, string>
> & { name: string; min_cohort?: number };

export const METRIC_WITHDRAWAL_REASONS = [
  'SOURCE_EVIDENCE_MISSING', 'NONRESPONSE_EVIDENCE_MISSING', 'DENOMINATOR_INVALID',
  'CORRECTION_ISSUED', 'SMALL_COHORT_DISCLOSURE',
] as const;
export type MetricWithdrawalReason = (typeof METRIC_WITHDRAWAL_REASONS)[number];

export interface DisclosedCell {
  key: string;
  count: number | null;
  suppressed: boolean;
  reason: 'BELOW_MIN_COHORT' | 'COMPLEMENTARY' | null;
}

export interface AlumniEmploymentReport {
  cohort: {
    id: string;
    purpose: string;
    period_start: string;
    period_end: string;
    provenance_ref: string;
    selection_bias_note: string;
    member_digest: string;
  };
  denominator: number | null;
  coverage: 'PARTIAL' | 'COMPLETE_POPULATION' | 'SUPPRESSED';
  categories: DisclosedCell[];
  industries: DisclosedCell[];
  salary: { state: 'NOT_MEASURED'; reason: string };
  nonresponse_is_unemployment: false;
}

/** Only these levels are offered; CITY/PRECISE are refused server-side. */
export const COARSE_GEOGRAPHY_LEVELS = ['COUNTRY', 'REGION'] as const;
export type GeographyLevel = 'COUNTRY' | 'REGION' | 'CITY' | 'PRECISE';

export interface AlumniGeographyProjection {
  level: GeographyLevel;
  as_of: string | null;
  regions: DisclosedCell[];
  total: number | null;
  person_markers: [];
}

export interface AlumniChapter {
  id: string;
  name: string;
  region_level: string;
  region_code: string;
  international: boolean;
  state: string;
  implementation: 'NOT_ACTIVE' | 'APPROVED_NO_IMPLEMENTATION_CLAIM';
  inferred_members: 0;
  wire_authority: false;
  reviewed_digest: string;
}

export interface AlumniChapterPage {
  data: AlumniChapter[];
  next_cursor: string | null;
}

export interface AlumniCreateChapterInput {
  name: string;
  region_level: 'COUNTRY' | 'REGION';
  region_code: string;
  international: boolean;
  purpose_grant_ref: string;
  cohort_grant_ref: string;
}

/* ----------------------------------------------------------------- errors */

export type AlumniOutcomesErrorKind =
  | 'NOT_MEASURED' | 'COHORT_TOO_SMALL' | 'PRECISION_REFUSED'
  | 'DENOMINATOR_REJECTED' | 'APPROVAL_REQUIRED' | 'CONFLICT' | 'DISABLED'
  | 'DENIED' | 'NOT_FOUND' | 'RATE_LIMITED' | 'INVALID' | 'OFFLINE' | 'UNKNOWN';

const CODE_KIND: Record<string, AlumniOutcomesErrorKind> = {
  'ALUMNI.METRIC.NOT_MEASURED': 'NOT_MEASURED',
  'ALUMNI.COHORT.TOO_SMALL': 'COHORT_TOO_SMALL',
  'ALUMNI.GEOGRAPHY.PRECISION_REFUSED': 'PRECISION_REFUSED',
  'ALUMNI.OUTCOME.DENOMINATOR_REJECTED': 'DENOMINATOR_REJECTED',
  'ALUMNI.CHAPTER.APPROVAL_REQUIRED': 'APPROVAL_REQUIRED',
  'ALUMNI.OUTCOMES.VERSION_CONFLICT': 'CONFLICT',
  'ALUMNI.COHORT.DIGEST_MISMATCH': 'CONFLICT',
  // The single registered disabled-operation response (O-53-4) and the
  // transitional spellings used while the release authority is unavailable.
  'RELEASE.OPERATION.DISABLED': 'DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'DISABLED',
  RELEASE_AUTHORITY_UNAVAILABLE: 'DISABLED',
  'OPERATION.NOT_PERMITTED': 'DENIED',
  FORBIDDEN: 'DENIED',
  UNAUTHORIZED: 'DENIED',
  'RESOURCE.NOT_FOUND': 'NOT_FOUND',
  NOT_FOUND: 'NOT_FOUND',
  TOO_MANY_REQUESTS: 'RATE_LIMITED',
  'VALIDATION.FAILED': 'INVALID',
  'VALIDATION.FIELD_INVALID': 'INVALID',
};

export interface AlumniOutcomesError {
  kind: AlumniOutcomesErrorKind;
  code: string | null;
  message: string | null;
  details: Record<string, unknown> | null;
}

type Envelope = { code?: unknown; message?: unknown; details?: unknown };

function envelope(error: unknown): Envelope | null {
  if (typeof error !== 'object' || error === null) return null;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const inner = (data as { error?: unknown }).error;
  return typeof inner === 'object' && inner !== null ? (inner as Envelope) : null;
}

/** Classify by envelope code only; a request with no response is OFFLINE. */
export function classifyAlumniOutcomesError(error: unknown): AlumniOutcomesError {
  const env = envelope(error);
  const code = typeof env?.code === 'string' ? env.code : null;
  const message = typeof env?.message === 'string' ? env.message : null;
  const details =
    typeof env?.details === 'object' && env.details !== null
      ? (env.details as Record<string, unknown>)
      : null;
  if (code) return { kind: CODE_KIND[code] ?? 'UNKNOWN', code, message, details };
  const response =
    typeof error === 'object' && error !== null
      ? (error as { response?: unknown }).response
      : undefined;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return { kind: response === undefined || offline ? 'OFFLINE' : 'UNKNOWN', code: null, message, details };
}

/** `missing_elements` from an ALUMNI.METRIC.NOT_MEASURED activation denial. */
export function missingElementsOf(error: AlumniOutcomesError): MetricDefinitionElement[] {
  const raw = error.details?.missing_elements;
  const known = METRIC_DEFINITION_ELEMENTS as readonly string[];
  return Array.isArray(raw)
    ? raw.filter((e): e is MetricDefinitionElement => known.includes(String(e)))
    : [];
}

/* ------------------------------------------------------------------ calls */

export const newIntentId = (): string => crypto.randomUUID();
const idem = (key: string) => ({ headers: { 'Idempotency-Key': key } });
const enc = encodeURIComponent;

export async function getAlumniMetric(orgId: string, metricId: string): Promise<AlumniMetricRead> {
  const { data } = await backendApi.get<AlumniMetricRead>(
    `/alumni/outcomes/metrics/${enc(metricId)}`,
    { params: { organization_id: orgId } },
  );
  return data;
}

export type MetricActivation = { id: string; state: 'ACTIVE'; version: number };

export async function activateAlumniMetric(
  orgId: string, intentId: string, input: AlumniActivateMetricInput,
): Promise<MetricActivation> {
  const { data } = await backendApi.post<MetricActivation>(
    '/alumni/outcomes/metrics',
    { ...input, organization_id: orgId, intent_id: intentId },
    idem(intentId),
  );
  return data;
}

export type MetricWithdrawal = { id: string; state: 'WITHDRAWN'; version: number };

export async function withdrawAlumniMetric(
  orgId: string, metricId: string, idempotencyKey: string,
  input: { expected_version: number; reason_code: MetricWithdrawalReason; correction_ref: string },
): Promise<MetricWithdrawal> {
  const { data } = await backendApi.post<MetricWithdrawal>(
    `/alumni/outcomes/metrics/${enc(metricId)}/withdraw`,
    { ...input, organization_id: orgId, intent_id: idempotencyKey },
    idem(idempotencyKey),
  );
  return data;
}

export type MetricKillSwitch = { id: string; kill_switch_engaged: true; version: number };

export async function engageAlumniMetricKillSwitch(
  orgId: string, metricId: string, idempotencyKey: string, expectedVersion: number,
): Promise<MetricKillSwitch> {
  const { data } = await backendApi.post<MetricKillSwitch>(
    `/alumni/outcomes/metrics/${enc(metricId)}/kill-switch`,
    { organization_id: orgId, intent_id: idempotencyKey, expected_version: expectedVersion },
    idem(idempotencyKey),
  );
  return data;
}

/** The portal never asks for a complete-population label (FR-004). */
export async function getAlumniEmploymentReport(
  orgId: string, cohortId: string,
): Promise<AlumniEmploymentReport> {
  const { data } = await backendApi.get<AlumniEmploymentReport>('/alumni/outcomes/employment', {
    params: { organization_id: orgId, cohort_id: cohortId },
  });
  return data;
}

export async function getAlumniGeography(
  orgId: string, level: GeographyLevel, filterKey?: string,
): Promise<AlumniGeographyProjection> {
  const { data } = await backendApi.get<AlumniGeographyProjection>('/alumni/outcomes/geography', {
    params: { organization_id: orgId, level, ...(filterKey ? { filter_key: filterKey } : {}) },
  });
  return data;
}

export async function listAlumniChapters(
  orgId: string, after?: string | null, limit = 25,
): Promise<AlumniChapterPage> {
  const { data } = await backendApi.get<AlumniChapterPage>('/alumni/chapters', {
    params: {
      organization_id: orgId,
      limit: Math.min(Math.max(limit, 1), 100),
      ...(after ? { after } : {}),
    },
  });
  return data;
}

export async function createAlumniChapter(
  orgId: string, intentId: string, input: AlumniCreateChapterInput,
): Promise<AlumniChapter> {
  const { data } = await backendApi.post<AlumniChapter>(
    '/alumni/chapters',
    { ...input, organization_id: orgId, intent_id: intentId },
    idem(intentId),
  );
  return data;
}

export async function approveAlumniChapter(
  orgId: string, chapterId: string, idempotencyKey: string, approvalRef: string, reviewedDigest: string,
): Promise<AlumniChapter> {
  const { data } = await backendApi.post<AlumniChapter>(
    `/alumni/chapters/${enc(chapterId)}/approve`,
    { organization_id: orgId, intent_id: idempotencyKey, approval_ref: approvalRef, reviewed_digest: reviewedDigest },
    idem(idempotencyKey),
  );
  return data;
}

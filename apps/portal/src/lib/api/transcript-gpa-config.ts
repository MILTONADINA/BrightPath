import { isAxiosError } from 'axios';
import { backendApi } from './backendApi';

/**
 * Feature 90 (transcript and GPA) registrar configuration client: versioned
 * grading scales (FR-003/FR-004), GPA rule versions (FR-007/FR-008), GPA
 * projections (FR-009) and transcript readiness (FR-001). Backend API only; no
 * Supabase. Tenant and scope are derived server-side from the session.
 *
 * FR-002: this module carries no default scale, rule or "4.0" maximum. When the
 * backend answers "not configured" the caller shows that state and nothing else.
 */

export interface GradingScaleBand {
  label: string;
  lower: string;
  upper: string;
  lower_inclusive: boolean;
  upper_inclusive: boolean;
  points: string;
}

export interface GradingScaleRounding {
  stage: 'before_banding';
  places: number;
  mode: 'half_up';
}

export interface GradingScaleSpec {
  input_unit: string;
  resolution_places: number;
  domain_min: string;
  domain_max: string;
  rounding: GradingScaleRounding | null;
  bands: GradingScaleBand[];
}

export interface GradingScaleVersion {
  id: string;
  version_no: number;
  spec: GradingScaleSpec;
  created_at?: string;
  created_by?: string;
}

export interface ActivateGradingScaleInput extends GradingScaleSpec {
  intent_id: string;
}

export interface GradingScaleBandAnswer {
  version_no: number;
  rounded_value: string;
  band: GradingScaleBand;
}

/** Mirrors backend GPA_RULE_REQUIRED_ELEMENTS (gpa-rule-completeness.helper.ts). */
export const GPA_RULE_ELEMENTS = [
  'publication_states',
  'periods',
  'attempted_vs_earned',
  'transfer',
  'failed',
  'withdrawn',
  'incomplete',
  'repeats',
  'amnesty',
  'programme_change',
  'rounding',
] as const;

export type GpaRuleElement = (typeof GPA_RULE_ELEMENTS)[number];

/** Mirrors backend GPA_RULE_VALUES: the closed vocabulary the server accepts. */
export const GPA_RULE_VALUES: Record<GpaRuleElement, readonly string[]> = {
  publication_states: ['published'],
  periods: ['all_terms'],
  attempted_vs_earned: ['earned_credits', 'attempted_credits'],
  transfer: ['include', 'exclude'],
  failed: ['include_zero'],
  withdrawn: ['include', 'exclude'],
  incomplete: ['exclude'],
  repeats: ['latest_attempt', 'all_attempts'],
  amnesty: ['none'],
  programme_change: ['carry_forward'],
  rounding: ['half_up_2dp'],
};

export type GpaTreatments = Partial<Record<GpaRuleElement, string>>;

export interface GpaRuleVersion {
  version_no: number;
  treatments: GpaTreatments;
}

export interface GpaProjection {
  id: string;
  student_id: string;
  version_no: number;
  rule_version_no: number;
  content_address: string;
  source_count: number;
  /** Prisma Decimal serialises as a string. */
  gpa: string;
  total_credits: string;
  total_grade_points: string;
  supersedes: string | null;
  created_at: string;
}

export type TranscriptOperation = 'grade_mapping' | 'gpa' | 'official_transcript' | 'fee';

export type TranscriptReadiness =
  | { status: 'ready' }
  | { status: 'not_configured'; operation: TranscriptOperation; missing: string[] };

const idempotent = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

export async function fetchCurrentGradingScale(): Promise<GradingScaleVersion> {
  const { data } = await backendApi.get<GradingScaleVersion>('/grades/scale-versions/current');
  return data;
}

export async function activateGradingScale(input: ActivateGradingScaleInput): Promise<GradingScaleVersion> {
  const { data } = await backendApi.post<GradingScaleVersion>('/grades/scale-versions', input, idempotent(input.intent_id));
  return data;
}

export async function fetchGradingScaleBand(value: string, unit: string): Promise<GradingScaleBandAnswer> {
  const { data } = await backendApi.get<GradingScaleBandAnswer>('/grades/scale-versions/current/band', { params: { value, unit } });
  return data;
}

export async function fetchCurrentGpaRule(): Promise<GpaRuleVersion> {
  const { data } = await backendApi.get<GpaRuleVersion>('/grades/gpa-rules/current');
  return data;
}

export async function activateGpaRule(input: { intent_id: string; treatments: GpaTreatments }): Promise<GpaRuleVersion> {
  const { data } = await backendApi.post<GpaRuleVersion>('/grades/gpa-rules', input, idempotent(input.intent_id));
  return data;
}

export async function fetchCurrentGpaProjection(studentId: string): Promise<GpaProjection> {
  const { data } = await backendApi.get<GpaProjection>(`/grades/gpa-projections/students/${encodeURIComponent(studentId)}/current`);
  return data;
}

export async function publishGpaProjection(studentId: string, intentId: string): Promise<GpaProjection> {
  const { data } = await backendApi.post<GpaProjection>(
    `/grades/gpa-projections/students/${encodeURIComponent(studentId)}`,
    { intent_id: intentId },
    idempotent(intentId),
  );
  return data;
}

export async function fetchTranscriptReadiness(operation: TranscriptOperation): Promise<TranscriptReadiness> {
  const { data } = await backendApi.get<TranscriptReadiness>(`/grades/transcript-readiness/${operation}`);
  return data;
}

/** What a screen shows for a failed request. Clients branch on `code`, then status. */
export type ConfigErrorKind =
  | 'not_configured'
  | 'incomplete'
  | 'refused'
  | 'denied'
  | 'not_found'
  | 'conflict'
  | 'offline'
  | 'error';

export interface ConfigError {
  kind: ConfigErrorKind;
  code: string | null;
  message: string;
  status: number | null;
}

const NOT_CONFIGURED_CODES = new Set(['GRADING.SCALE.NOT_CONFIGURED', 'GPA.RULE.MISSING']);

export function classifyConfigError(error: unknown): ConfigError {
  if (!isAxiosError(error)) {
    return { kind: 'error', code: null, message: error instanceof Error ? error.message : 'Request failed', status: null };
  }
  if (!error.response) {
    return { kind: 'offline', code: null, message: 'You are offline. Configuration needs a connection.', status: null };
  }
  const status = error.response.status;
  const body = error.response.data as { error?: { code?: string; message?: string }; code?: string; message?: string } | undefined;
  const code = body?.error?.code ?? body?.code ?? null;
  const message = body?.error?.message ?? body?.message ?? error.message;
  if (code && NOT_CONFIGURED_CODES.has(code)) return { kind: 'not_configured', code, message, status };
  if (code === 'GPA.RULE.INCOMPLETE') return { kind: 'incomplete', code, message, status };
  if (status === 401 || status === 403) return { kind: 'denied', code, message, status };
  if (status === 404) return { kind: 'not_found', code, message, status };
  if (status === 409) return { kind: 'conflict', code, message, status };
  if (status === 422 || status === 400) return { kind: 'refused', code, message, status };
  return { kind: 'error', code, message, status };
}

/** New client idempotency key (UUID v4, as the DTOs require). */
export function newIntentId(): string {
  return crypto.randomUUID();
}

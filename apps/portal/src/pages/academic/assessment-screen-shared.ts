/**
 * Shared client contract for the grading policy and assessment definition screens
 * (BP-ASSESSMENT-POLICY-001, BP-ASSESSMENT-DEFINE-001). Decimals stay strings end to end:
 * nothing here converts a weight, maximum or total to a JavaScript number.
 */

/** Same exact-decimal grammar as the backend DTOs (academic-structure.dto.ts). */
export const EXACT_DECIMAL_PATTERN = /^-?(0|[1-9]\d*)(\.\d{1,4})?$/;
export const NON_NEGATIVE_DECIMAL_PATTERN = /^(0|[1-9]\d*)(\.\d{1,4})?$/;
export const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Closed catalogue of named rounding policies (O-02-1); keep in step with the backend. */
export const ROUNDING_POLICY_OPTIONS = ['HALF_UP_2DP'] as const;

export const OFFLINE_COPY = "You're offline. Nothing was saved. Reconnect and try again.";

export interface AssessmentWeight {
  component_key: string;
  weight: string;
}

export interface AssessmentPolicyVersion {
  id: string;
  organization_id: string;
  version: number;
  effective_from: string;
  effective_to: string | null;
  rounding_policy: string;
  required_total: string;
  weights: AssessmentWeight[];
  status_semantics: Record<string, string>;
  descriptor_profile_key: string | null;
}

export interface KeysetPage<T> {
  items: T[];
  has_more: boolean;
  next_cursor: string | null;
}

/** Visible copy per refusal code. Codes are support references only, never shown to users. */
const REFUSAL_COPY: Record<string, string> = {
  MAX_NOT_POSITIVE: 'The maximum score must be greater than zero.',
  WEIGHT_INVALID: 'The weight must be greater than zero and at most 100.',
  WEIGHTS_OVERLAP:
    'These weights overlap or leave gaps. Fix the weights so every component is counted exactly once.',
  WEIGHTS_INCOMPLETE:
    'These weights overlap or leave gaps. Fix the weights so every component is counted exactly once.',
  ROUNDING_POLICY_UNKNOWN: 'Choose a rounding policy from the list.',
  STATUS_UNDEFINED:
    'This status has no treatment in the grading policy yet. Not entered is not zero.',
  DATE_INVALID: 'Enter a valid date inside the policy effective period.',
  UNIT_REQUIRED: 'Enter a unit for the assessment.',
  POLICY_STALE:
    'The grading policy changed after you opened this. Reload to use the current version.',
  NO_ASSIGNMENT: 'You have no subject and cohort assignment for the current period.',
  COLLISION:
    'An assessment for this subject, cohort and period already exists. Open it or change the component.',
  STALE_BASE_VERSION: 'This changed since you opened it. Reload and try again.',
};

function responseData(error: unknown): unknown {
  return (error as { response?: { data?: unknown } } | null)?.response?.data;
}

/** Backend refusal code from an error envelope ({ error: { code } } or { code }). */
export function refusalCode(error: unknown): string | null {
  const data = responseData(error);
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  const candidate =
    typeof nested === 'object' && nested !== null
      ? (nested as { code?: unknown }).code
      : (data as { code?: unknown }).code;
  return typeof candidate === 'string' ? candidate : null;
}

export function httpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}

/** Visible message for any failed save. A failed save never reads as success. */
export function refusalMessage(error: unknown): string {
  const code = refusalCode(error);
  if (code !== null && code in REFUSAL_COPY) return REFUSAL_COPY[code];
  if (httpStatus(error) === 403) return 'You do not have permission to do this.';
  return 'This was not saved. Nothing changed. Try again.';
}

/** Client-side check that a decimal string is strictly greater than zero (no float math). */
export function isPositiveDecimal(value: string): boolean {
  return NON_NEGATIVE_DECIMAL_PATTERN.test(value) && /[1-9]/.test(value);
}

/** Exact range check for a weight in percentage points: 0 < w <= 100, compared as text. */
export function isWeightInRange(value: string): boolean {
  if (!isPositiveDecimal(value)) return false;
  const [whole, fraction = ''] = value.split('.');
  return whole.length < 3 || (whole === '100' && /^0*$/.test(fraction));
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

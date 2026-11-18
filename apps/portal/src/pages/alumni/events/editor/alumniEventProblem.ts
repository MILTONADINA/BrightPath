// Classifies a failed alumni-event call (feature 46) by the server's envelope
// `code`, never by HTTP status alone (features/README.md convention: clients
// discriminate by code). The canonical envelope is
// `{ success: false, error: { code, message, details } }`.

export type AlumniEventProblemKind =
  | 'offline'
  | 'indeterminate'
  | 'denied'
  | 'disabled'
  | 'not_found'
  | 'conflict'
  | 'intent_reused'
  | 'refused'
  | 'invalid'
  | 'rate_limited'
  | 'unknown';

export interface AlumniEventProblem {
  kind: AlumniEventProblemKind;
  status: number | null;
  code: string | null;
  message: string;
  details: Record<string, unknown> | null;
  /** Publication contracts the server named (`interval_contract`, ...). */
  missing: string[];
  /** Local-time refusal (`local_time_dst_gap`, ...), when the server named one. */
  intervalCode: string | null;
  /** Fields the server refused (`fields` detail), e.g. a forbidden key. */
  fields: string[];
}

const RELEASE_DISABLED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

const INDETERMINATE_CODES = new Set([
  'IDEMPOTENCY_OUTCOME_INDETERMINATE',
  'IDEMPOTENCY_COMPLETION_FAILED',
  'IDEMPOTENCY_STORAGE_UNAVAILABLE',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function browserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function readAlumniEventProblem(error: unknown): AlumniEventProblem {
  const response = isRecord(error) && isRecord(error.response) ? error.response : null;
  const status = typeof response?.status === 'number' ? response.status : null;
  const envelope = isRecord(response?.data) && isRecord(response.data.error) ? response.data.error : null;
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const details = isRecord(envelope?.details) ? envelope.details : null;
  const message =
    (typeof envelope?.message === 'string' && envelope.message) ||
    (error instanceof Error ? error.message : 'Request failed');
  const base = {
    status,
    code,
    message,
    details,
    missing: stringList(details?.missing),
    intervalCode: typeof details?.interval_code === 'string' ? details.interval_code : null,
    fields: stringList(details?.fields),
  };
  if (status === null) {
    // No response: the request may or may not have reached the server.
    return { ...base, kind: browserOffline() ? 'offline' : 'indeterminate' };
  }
  if (code && RELEASE_DISABLED_CODES.has(code)) return { ...base, kind: 'disabled' };
  if (code && INDETERMINATE_CODES.has(code)) return { ...base, kind: 'indeterminate' };
  if (code === 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST') return { ...base, kind: 'intent_reused' };
  if (status === 401 || status === 403) return { ...base, kind: 'denied' };
  if (status === 404) return { ...base, kind: 'not_found' };
  if (status === 409) {
    // A stale version names both versions; an in-flight duplicate does not.
    const stale = code === 'ALUMNI.EVENT.VERSION_STALE' || code === 'ALUMNI.EVENT.POLICY_VERSION_STALE';
    return { ...base, kind: stale ? 'conflict' : 'indeterminate' };
  }
  if (status === 422) return { ...base, kind: 'refused' };
  if (status === 400) return { ...base, kind: 'invalid' };
  if (status === 429) return { ...base, kind: 'rate_limited' };
  if (status >= 500) return { ...base, kind: 'indeterminate' };
  return { ...base, kind: 'unknown' };
}

/** A failed read is never "indeterminate": nothing was changed. */
export function readProblemForQuery(error: unknown): AlumniEventProblem {
  const problem = readAlumniEventProblem(error);
  return problem.kind === 'indeterminate' ? { ...problem, kind: 'unknown' } : problem;
}

export function versionsOf(problem: AlumniEventProblem): {
  yours: number | null;
  current: number | null;
} {
  const yours = problem.details?.expected_version;
  const current = problem.details?.current_version;
  return {
    yours: typeof yours === 'number' ? yours : null,
    current: typeof current === 'number' ? current : null,
  };
}

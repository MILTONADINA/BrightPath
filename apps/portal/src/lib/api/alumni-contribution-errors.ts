// Alumni contribution error classification (feature 44).
//
// Clients discriminate by the stable `code` of the platform error envelope
// ({ error: { code } }), never by HTTP status alone. A mutation that received
// no answer is INDETERMINATE: the server may have committed it, so the UI
// offers a status/reconcile action that replays the same intent, never a
// fresh repeat (spec Failure Modes: "Lost response after acceptance").

export type ContributionFailureKind =
  /** The device was offline before sending; nothing was sent or stored. */
  | 'offline'
  /** No answer (or a gateway/server failure): the write may have committed. */
  | 'indeterminate'
  /** 409 compare-and-swap or state conflict: show both versions. */
  | 'conflict'
  /** 409/422 refusal before any write (family, relationship, currency...). */
  | 'refused'
  /** 401/403: the caller lacks the capability. */
  | 'denied'
  /** 404: not in the caller's tenant and schools (existence not disclosed). */
  | 'not_found'
  /** 400 validation failure. */
  | 'invalid'
  /** 429 throttled or 503 operation not admitted by the release profile. */
  | 'unavailable';

export interface ContributionFailure {
  kind: ContributionFailureKind;
  status?: number;
  code?: string;
  /** 400 only: the request fields the validation envelope names, if any. */
  fields?: string[];
}

/** 409 codes that are a version/state race, answered with the conflict banner. */
export const CONTRIBUTION_CONFLICT_CODES: readonly string[] = [
  'contribution_version_conflict',
  'contribution_state_conflict',
];

/**
 * Stable refusal codes the engagement (service) actions surface by name
 * (US-44.1, US-44.2). All are refusals before any write: nothing was saved.
 * `completion_evidence_required` is the PROPOSED code for a completion sent
 * without its evidence reference (spec: "completion requires its own evidence
 * reference"); a 400 that names the `completion_evidence_ref` field maps to it.
 */
export const CONTRIBUTION_REFUSAL_CODES = {
  relationshipStale: 'relationship_stale',
  calendarUnconfigured: 'school_calendar_unconfigured',
  familyInvalid: 'contribution_family_invalid',
  completionEvidenceRequired: 'completion_evidence_required',
} as const;

export const COMPLETION_EVIDENCE_FIELD = 'completion_evidence_ref';

/** Plain-language copy for the refusals above, shown in the action dialogs. */
export const CONTRIBUTION_REFUSAL_MESSAGES: Record<string, string> = {
  relationship_stale:
    "The alumnus's relationship has changed or was withdrawn. Re-verify the relationship, then try again. Nothing was saved.",
  school_calendar_unconfigured:
    'This school has no configured timezone and calendar, so the event time cannot be recorded. Nothing was saved.',
  contribution_family_invalid:
    'This record is not a service (engagement) contribution, so this action does not apply. Nothing was saved.',
  completion_evidence_required:
    'Completion needs its own evidence reference (for example a signed attendance sheet number). Nothing was saved.',
};

/** Copy for an engagement failure, or null to fall back to the shared labels. */
export function engagementFailureMessage(failure: ContributionFailure): string | null {
  return failure.code ? CONTRIBUTION_REFUSAL_MESSAGES[failure.code] ?? null : null;
}

interface ErrorWithResponse {
  response?: { status?: number; data?: unknown };
}

function envelopeCode(data: unknown): string | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const record = data as { error?: unknown; code?: unknown };
  if (typeof record.error === 'object' && record.error !== null) {
    const code = (record.error as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim() !== '') return code;
  }
  return typeof record.code === 'string' && record.code.trim() !== '' ? record.code : undefined;
}

/** Field names from the validation envelope { error: { errors: { fields } } }. */
function validationFields(data: unknown): string[] {
  const error = (data as { error?: { errors?: { fields?: unknown } } } | null)?.error;
  const fields = error?.errors?.fields;
  if (!Array.isArray(fields)) return [];
  return fields
    .map((entry) =>
      typeof entry === 'string' ? entry : (entry as { field?: unknown } | null)?.field,
    )
    .filter((field): field is string => typeof field === 'string');
}

export function classifyContributionError(error: unknown): ContributionFailure {
  const response =
    typeof error === 'object' && error !== null ? (error as ErrorWithResponse).response : undefined;
  if (!response || typeof response.status !== 'number') {
    return { kind: 'indeterminate' };
  }
  const status = response.status;
  const code = envelopeCode(response.data);
  if (status === 409) {
    const isRace = code !== undefined && CONTRIBUTION_CONFLICT_CODES.includes(code);
    return { kind: isRace ? 'conflict' : 'refused', status, code };
  }
  if (status === 422) return { kind: 'refused', status, code };
  if (status === 401 || status === 403) return { kind: 'denied', status, code };
  if (status === 404) return { kind: 'not_found', status, code };
  if (status === 400) {
    const fields = validationFields(response.data);
    if (fields.includes(COMPLETION_EVIDENCE_FIELD)) {
      return { kind: 'refused', status, code: CONTRIBUTION_REFUSAL_CODES.completionEvidenceRequired, fields };
    }
    return { kind: 'invalid', status, code, ...(fields.length > 0 ? { fields } : {}) };
  }
  if (status === 429 || status === 503) return { kind: 'unavailable', status, code };
  // 500/502/504 and anything else unrecognised: the commit state is unknown.
  return { kind: 'indeterminate', status, code };
}

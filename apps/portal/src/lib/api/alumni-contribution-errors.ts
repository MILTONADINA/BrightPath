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
}

/** 409 codes that are a version/state race, answered with the conflict banner. */
export const CONTRIBUTION_CONFLICT_CODES: readonly string[] = [
  'contribution_version_conflict',
  'contribution_state_conflict',
];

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
  if (status === 400) return { kind: 'invalid', status, code };
  if (status === 429 || status === 503) return { kind: 'unavailable', status, code };
  // 500/502/504 and anything else unrecognised: the commit state is unknown.
  return { kind: 'indeterminate', status, code };
}

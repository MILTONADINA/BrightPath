// Feature 48 (US-48.1 / FR-001, FR-002): staff-side alumni onboarding calls.
//
// Only the backend write that exists is projected here: POST /alumni/invitations
// (AlumniOnboardIssueInvitationDto). There is deliberately NO eligibility list,
// count or invitation-state read: the backend exposes none and the feature spec
// defines none, so the portal must not invent one (open question recorded in
// the feature-48 group notes). Tenant is derived from the JWT; the leaf school
// (ADR-006) travels as organization_id exactly as the DTO requires.

import { backendApi } from './backendApi';

/** Client-generated logical mutation id; matches the DTO pattern ^[A-Za-z0-9._:-]{8,128}$. */
export function newAlumniIntentId(): string {
  return crypto.randomUUID();
}

/** One submission identity: the body intent_id and the Idempotency-Key header travel together. */
export interface AlumniMutationIdentity {
  intentId: string;
  idempotencyKey: string;
}

export function newAlumniMutationIdentity(): AlumniMutationIdentity {
  const id = newAlumniIntentId();
  return { intentId: id, idempotencyKey: id };
}

export interface IssueAlumniInvitationInput {
  organizationId: string;
  eligibilityId: string;
  /** Reference to an already verified destination; never a raw address. */
  destinationRef: string;
}

/** AlumniOnboardInvitationResultDto. */
export interface AlumniInvitationResult {
  id: string;
  state: 'ISSUED';
  expires_at: string;
}

export async function issueAlumniInvitation(
  input: IssueAlumniInvitationInput,
  identity: AlumniMutationIdentity,
): Promise<AlumniInvitationResult> {
  const { data } = await backendApi.post<AlumniInvitationResult>(
    '/alumni/invitations',
    {
      intent_id: identity.intentId,
      organization_id: input.organizationId,
      eligibility_id: input.eligibilityId,
      destination_ref: input.destinationRef,
    },
    { headers: { 'Idempotency-Key': identity.idempotencyKey } },
  );
  return data;
}

// ---------------------------------------------------------------------------
// Outcome classification. Clients discriminate by the envelope `error.code`,
// never by HTTP status alone (features/README.md item 4). A request that may
// have reached the server without a definitive answer is INDETERMINATE: the
// caller may only re-send the identical intent (the backend replays the
// committed result), never a fresh one.
// ---------------------------------------------------------------------------

export type AlumniOecOutcome =
  | { kind: 'disabled' }
  | { kind: 'unavailable' }
  | { kind: 'forbidden' }
  | { kind: 'not_found' }
  | { kind: 'conflict'; code: string }
  | { kind: 'rejected'; code: string }
  | { kind: 'expired' }
  | { kind: 'rate_limited'; retryAfterSeconds: number | null }
  | { kind: 'invalid' }
  | { kind: 'offline' }
  | { kind: 'indeterminate' }
  | { kind: 'error'; code: string | null };

const DISABLED_CODES = new Set(['RELEASE.OPERATION.DISABLED']);
const UNAVAILABLE_CODES = new Set(['RELEASE.AUTHORITY.UNAVAILABLE', 'RELEASE_AUTHORITY_UNAVAILABLE']);
const FORBIDDEN_CODES = new Set(['ALUMNI.CAPABILITY.MISSING']);
const NOT_FOUND_CODES = new Set(['RESOURCE.NOT_FOUND']);
const CONFLICT_CODES = new Set([
  'FINANCE.FUND.HEADROOM_EXCEEDED',
  'ALUMNI.VERSION.STALE',
  'ALUMNI.INTENT.REUSED',
  'ALUMNI.INVITATION.REPLAYED',
]);
const REJECTED_CODES = new Set([
  'FINANCE.FUND.MISMATCH',
  'FINANCE.AMOUNT.NOT_REPRESENTABLE',
  'FINANCE.SETTLEMENT.NOT_AUTHENTIC',
  'ALUMNI.ELIGIBILITY.PURPOSE_MISSING',
  'ALUMNI.INVITATION.DESTINATION_UNVERIFIED',
  'ALUMNI.PROVIDER.UNADMITTED',
  // Refused by a guard before any write (feature 48 AO-7).
  'SECURITY.STEP_UP.REQUIRED',
]);
const RATE_LIMIT_CODES = new Set(['ALUMNI.INVITATION.RATE_LIMITED']);

interface WireError {
  code?: unknown;
  response?: {
    status?: number;
    headers?: Record<string, unknown>;
    data?: { error?: { code?: unknown }; code?: unknown };
  };
}

export function alumniErrorCode(error: unknown): string | null {
  const wire = error as WireError | null;
  const data = wire?.response?.data;
  const code = data?.error?.code ?? data?.code;
  return typeof code === 'string' ? code : null;
}

function retryAfter(headers: Record<string, unknown> | undefined): number | null {
  const raw = headers?.['retry-after'] ?? headers?.['Retry-After'];
  const seconds = typeof raw === 'string' || typeof raw === 'number' ? Number(raw) : NaN;
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

export function classifyAlumniOecError(error: unknown): AlumniOecOutcome {
  const wire = error as WireError | null;
  const response = wire?.response;
  if (!response) {
    // No answer at all. If the browser is offline the request never left;
    // otherwise it may have committed, so the outcome is unknown.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { kind: 'offline' };
    return { kind: 'indeterminate' };
  }
  const code = alumniErrorCode(error);
  if (code && DISABLED_CODES.has(code)) return { kind: 'disabled' };
  if (code && UNAVAILABLE_CODES.has(code)) return { kind: 'unavailable' };
  if (code && FORBIDDEN_CODES.has(code)) return { kind: 'forbidden' };
  if (code && NOT_FOUND_CODES.has(code)) return { kind: 'not_found' };
  if (code && CONFLICT_CODES.has(code)) return { kind: 'conflict', code };
  if (code && REJECTED_CODES.has(code)) return { kind: 'rejected', code };
  if (code === 'ALUMNI.INVITATION.EXPIRED') return { kind: 'expired' };
  if ((code && RATE_LIMIT_CODES.has(code)) || response.status === 429) {
    return { kind: 'rate_limited', retryAfterSeconds: retryAfter(response.headers) };
  }
  if (response.status === 400) return { kind: 'invalid' };
  // A 5xx/408/504 without a definitive domain code may have committed.
  const status = response.status ?? 0;
  if (status >= 500 || status === 408) return { kind: 'indeterminate' };
  return { kind: 'error', code };
}

/** True when the action must be removed from the screen (denied means absent). */
export function isAbsentOutcome(outcome: AlumniOecOutcome): boolean {
  return outcome.kind === 'disabled' || outcome.kind === 'forbidden';
}

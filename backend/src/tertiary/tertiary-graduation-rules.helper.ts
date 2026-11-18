import { sha256Hex } from './tertiary-db.helper';

/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION D2 - pure graduation-side rules (FR-012 to
 * FR-016). No Prisma, no Nest, no clock: callers pass `now`.
 */

// ------------------------------------------------------------------ FR-014

export interface CeremonyFacts {
  status: string;
  audience: string;
  capacity: number;
  reserved_count: number;
  interval_start: Date;
}

export type RegistrationVerdict =
  | { ok: true }
  | { ok: false; code: 'superseded' | 'audience' | 'closed' | 'full' };

/**
 * Registration for ONE published ceremony version within its audience,
 * capacity and interval policy. A superseded version (the interval changed and
 * a new version was published) never registers; registration closes when the
 * half-open ceremony interval [start, end) begins.
 */
export function ceremonyRegistrationAllowed(
  ceremony: CeremonyFacts,
  participant: { audience: string; requestedAudience: string },
  now: Date,
): RegistrationVerdict {
  if (ceremony.status !== 'published') return { ok: false, code: 'superseded' };
  if (
    participant.audience !== ceremony.audience ||
    participant.requestedAudience !== ceremony.audience
  ) {
    return { ok: false, code: 'audience' };
  }
  if (now.getTime() >= ceremony.interval_start.getTime()) {
    return { ok: false, code: 'closed' };
  }
  if (ceremony.reserved_count >= ceremony.capacity) {
    return { ok: false, code: 'full' };
  }
  return { ok: true };
}

// ------------------------------------------------------------------ FR-015

export const ATTENDANCE_STATUSES = ['PRESENT', 'NOT_PRESENT'] as const;

export type AttendanceVerdict =
  | { ok: true }
  | { ok: false; code: 'not_registered' | 'evidence_required' | 'not_started' };

/**
 * Attendance is recorded only for a RESERVED participant of this ceremony,
 * from attributable check-in evidence and not before the ceremony begins.
 * Registration alone never marks anyone present.
 */
export function attendanceAllowed(
  registration: { state: string } | null,
  checkinEvidenceRef: string,
  ceremony: { interval_start: Date },
  now: Date,
): AttendanceVerdict {
  if (!registration || registration.state !== 'RESERVED') {
    return { ok: false, code: 'not_registered' };
  }
  if (checkinEvidenceRef.trim() === '')
    return { ok: false, code: 'evidence_required' };
  if (now.getTime() < ceremony.interval_start.getTime()) {
    return { ok: false, code: 'not_started' };
  }
  return { ok: true };
}

// ------------------------------------------------------------------ FR-016

export interface CertificateContentFacts {
  award_id: string;
  award_version_no: number;
  award_ref: string;
  learner_ref: string;
  awarded_on: string;
  class_code: string;
  issuer_ref: string;
  supersedes_certificate_id: string | null;
}

/** Exact canonical bytes (sorted keys) that are hashed and signed. */
export function certificateContent(facts: CertificateContentFacts): string {
  const sorted = Object.fromEntries(
    Object.entries({ certificate_format: 1, ...facts }).sort(([a], [b]) =>
      a < b ? -1 : 1,
    ),
  );
  return JSON.stringify(sorted);
}

export type IssuerStatus = 'valid' | 'revoked' | 'unknown';
export type CertificateResult =
  | 'valid'
  | 'superseded'
  | 'revoked'
  | 'issuer_revoked'
  | 'invalid'
  | 'unavailable';

/**
 * `certificateVerifies(certificate, award, issuer)`. A certificate verifies
 * only if its stored bytes still hash to its content address AND name the exact
 * authoritative award version and date. A revocation, supersession or revoked
 * issuer evidence can never validate a current issue; supersession and issuer
 * revocation stay distinguishable so lawful historical verification keeps its
 * attribution. An issuer we cannot assess degrades to "unavailable", never to
 * "valid".
 */
export function certificateVerifies(
  certificate: {
    content_json: string;
    content_sha256: string;
    award_version_no: number;
    awarded_on: string;
  },
  award: { version_no: number; awarded_on: string } | null,
  state: { revoked: boolean; superseded: boolean; issuer: IssuerStatus },
): CertificateResult {
  if (
    sha256Hex(certificate.content_json) !== certificate.content_sha256 ||
    !award ||
    award.version_no !== certificate.award_version_no ||
    award.awarded_on !== certificate.awarded_on
  ) {
    return 'invalid';
  }
  if (state.revoked) return 'revoked';
  if (state.superseded) return 'superseded';
  if (state.issuer === 'unknown') return 'unavailable';
  if (state.issuer === 'revoked') return 'issuer_revoked';
  return 'valid';
}

// ------------------------------------------------------------------ FR-013

export interface InvitationFacts {
  state: string;
  expires_at: Date;
}

export type DispatchVerdict =
  | { ok: true }
  | {
      ok: false;
      code: 'withdrawn' | 'expired' | 'already_dispatched' | 'closed';
    };

/** Dispatch is re-decided at the moment of dispatch, so a withdrawal always wins. */
export function invitationDispatchAllowed(
  invitation: InvitationFacts,
  now: Date,
): DispatchVerdict {
  if (invitation.state === 'WITHDRAWN') return { ok: false, code: 'withdrawn' };
  if (invitation.state === 'DISPATCHED')
    return { ok: false, code: 'already_dispatched' };
  if (invitation.state !== 'QUEUED') return { ok: false, code: 'closed' };
  if (now.getTime() >= invitation.expires_at.getTime())
    return { ok: false, code: 'expired' };
  return { ok: true };
}

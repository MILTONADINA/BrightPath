import type { AppRole } from '../auth/app-roles';
import {
  rolesForTertiaryCapability,
  type TertiaryCapability,
} from '../common/capabilities/tertiary-admission-progression.capabilities';

/**
 * Read-side helpers of the graduation lane (feature 84, US-84.9, US-84.10).
 * Pure: selects, row-to-view mappers and the read grant. Every mapper builds
 * ONE projection; nothing here derives a merged "graduation status".
 */

/**
 * A read is granted to the holders of the capabilities that already operate
 * on that exact resource (no new capability, OWNER-GRANT-001 undecided). An
 * unknown capability contributes no role, so the result stays deny-by-default.
 */
export function rolesForAnyTertiaryCapability(
  ...capabilities: TertiaryCapability[]
): AppRole[] {
  return [...new Set(capabilities.flatMap(rolesForTertiaryCapability))];
}

/** Upper bound of one history read behind a page (events, versions). */
export const GRADUATION_HISTORY_MAX = 500;

const iso = (value: Date): string => value.toISOString();
const isoOrNull = (value: Date | null): string | null =>
  value ? value.toISOString() : null;

export const AWARD_READ_SELECT = {
  id: true,
  classification_id: true,
  learner_ref: true,
  award_ref: true,
  audience: true,
  version_no: true,
  awarded_on: true,
  awarded_at: true,
  supersedes_id: true,
} as const;

export const CLASSIFICATION_READ_SELECT = {
  id: true,
  policy_version_id: true,
  scale_version: true,
  rounding_version: true,
  repeat_treatment: true,
  final_score: true,
  class_code: true,
} as const;

export const CLEARANCE_READ_SELECT = {
  id: true,
  learner_ref: true,
  kind: true,
  status: true,
  policy_version_id: true,
  restriction_scope: true,
  notice_ref: true,
  appeal_until: true,
  version_no: true,
  supersedes_id: true,
  created_at: true,
} as const;

export const CEREMONY_READ_SELECT = {
  id: true,
  ceremony_key: true,
  version_no: true,
  title: true,
  audience: true,
  capacity: true,
  reserved_count: true,
  interval_start: true,
  interval_end: true,
  status: true,
} as const;

export const REGISTRATION_READ_SELECT = {
  id: true,
  ceremony_id: true,
  award_id: true,
  state: true,
  created_at: true,
} as const;

export const REGISTRATION_EVENT_READ_SELECT = {
  id: true,
  registration_id: true,
  event: true,
  reason: true,
  created_at: true,
} as const;

export const ATTENDANCE_READ_SELECT = {
  id: true,
  registration_id: true,
  version_no: true,
  status: true,
  correction_reason: true,
  supersedes_id: true,
  created_at: true,
} as const;

/** No `content_json`, no `signature`: a list never carries certificate bytes. */
export const CERTIFICATE_READ_SELECT = {
  id: true,
  award_id: true,
  award_version_no: true,
  content_sha256: true,
  issuer_ref: true,
  supersedes_id: true,
  issued_at: true,
} as const;

export const CERTIFICATE_EVENT_READ_SELECT = {
  certificate_id: true,
  event: true,
  reason: true,
  created_at: true,
} as const;

/** No `recipient_ref`: the list names the recipient kind only. */
export const INVITATION_READ_SELECT = {
  id: true,
  award_id: true,
  purpose: true,
  recipient_kind: true,
  channel: true,
  state: true,
  expires_at: true,
  state_changed_at: true,
} as const;

export interface SuccessorRow {
  id: string;
  supersedes_id: string | null;
}

/** predecessor id -> the id of the row that supersedes it. */
export function successorIndex(rows: SuccessorRow[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const row of rows) {
    if (row.supersedes_id) index.set(row.supersedes_id, row.id);
  }
  return index;
}

export interface AwardReadRow {
  id: string;
  classification_id: string;
  learner_ref: string;
  award_ref: string;
  audience: string;
  version_no: number;
  awarded_on: Date;
  awarded_at: Date;
  supersedes_id: string | null;
}

export interface ClassificationReadRow {
  id: string;
  policy_version_id: string;
  scale_version: string;
  rounding_version: string;
  repeat_treatment: string;
  final_score: { toString(): string };
  class_code: string;
}

/** The award with the exact classification authority it was earned under. */
export function awardReadView(
  row: AwardReadRow,
  classifications: Map<string, ClassificationReadRow>,
  successors: Map<string, string>,
) {
  const classification = classifications.get(row.classification_id);
  return {
    id: row.id,
    learner_ref: row.learner_ref,
    award_ref: row.award_ref,
    audience: row.audience,
    version_no: row.version_no,
    awarded_on: iso(row.awarded_on).slice(0, 10),
    awarded_at: iso(row.awarded_at),
    supersedes_id: row.supersedes_id,
    superseded_by_id: successors.get(row.id) ?? null,
    classification: classification
      ? {
          id: classification.id,
          policy_version_id: classification.policy_version_id,
          scale_version: classification.scale_version,
          rounding_version: classification.rounding_version,
          repeat_treatment: classification.repeat_treatment,
          final_score: classification.final_score.toString(),
          class_code: classification.class_code,
        }
      : null,
  };
}

export interface ClearanceReadRow {
  id: string;
  learner_ref: string;
  kind: string;
  status: string;
  policy_version_id: string | null;
  restriction_scope: string | null;
  notice_ref: string | null;
  appeal_until: Date | null;
  version_no: number;
  supersedes_id: string | null;
  created_at: Date;
}

/**
 * The clearance record, with its restriction as a separate nullable block
 * that exists only for a RESTRICTED record. No earned result is read or
 * returned here: clearance never rewrites academic truth.
 */
export function clearanceReadView(
  row: ClearanceReadRow,
  successors: Map<string, string>,
) {
  return {
    id: row.id,
    learner_ref: row.learner_ref,
    kind: row.kind,
    status: row.status,
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    superseded_by_id: successors.get(row.id) ?? null,
    recorded_at: iso(row.created_at),
    restriction:
      row.status === 'RESTRICTED'
        ? {
            policy_version_id: row.policy_version_id,
            restriction_scope: row.restriction_scope,
            notice_ref: row.notice_ref,
            appeal_until: isoOrNull(row.appeal_until),
          }
        : null,
  };
}

export interface CeremonyReadRow {
  id: string;
  ceremony_key: string;
  version_no: number;
  title: string;
  audience: string;
  capacity: number;
  reserved_count: number;
  interval_start: Date;
  interval_end: Date;
  status: string;
}

export function ceremonyReadView(row: CeremonyReadRow) {
  return {
    id: row.id,
    ceremony_key: row.ceremony_key,
    version_no: row.version_no,
    title: row.title,
    audience: row.audience,
    capacity: row.capacity,
    reserved_count: row.reserved_count,
    interval_start: iso(row.interval_start),
    interval_end: iso(row.interval_end),
    status: row.status,
  };
}

export interface RegistrationReadRow {
  id: string;
  ceremony_id: string;
  award_id: string;
  state: string;
  created_at: Date;
}

export interface RegistrationEventReadRow {
  id: string;
  registration_id: string;
  event: string;
  reason: string | null;
  created_at: Date;
}

export interface AttendanceReadRow {
  id: string;
  registration_id: string;
  version_no: number;
  status: string;
  correction_reason: string | null;
  supersedes_id: string | null;
  created_at: Date;
}

/**
 * The reservation with its retained history and its attendance versions.
 * An empty `attendance` list means none was recorded: a registration (or an
 * award) never implies attendance.
 */
export function registrationReadView(
  row: RegistrationReadRow,
  events: RegistrationEventReadRow[],
  attendance: AttendanceReadRow[],
) {
  return {
    id: row.id,
    ceremony_id: row.ceremony_id,
    award_id: row.award_id,
    state: row.state,
    created_at: iso(row.created_at),
    events: events
      .filter((event) => event.registration_id === row.id)
      .sort((a, b) => a.created_at.getTime() - b.created_at.getTime())
      .map((event) => ({
        id: event.id,
        event: event.event,
        reason: event.reason,
        created_at: iso(event.created_at),
      })),
    attendance: attendance
      .filter((version) => version.registration_id === row.id)
      .sort((a, b) => a.version_no - b.version_no)
      .map((version) => ({
        id: version.id,
        version_no: version.version_no,
        status: version.status,
        correction_reason: version.correction_reason,
        supersedes_id: version.supersedes_id,
        created_at: iso(version.created_at),
      })),
  };
}

export interface CertificateReadRow {
  id: string;
  award_id: string;
  award_version_no: number;
  content_sha256: string;
  issuer_ref: string;
  supersedes_id: string | null;
  issued_at: Date;
}

export interface CertificateEventReadRow {
  certificate_id: string;
  event: string;
  reason: string | null;
  created_at: Date;
}

/**
 * Certificate lineage from its append-only events: a revocation outranks a
 * supersession (the same order verification uses). This is the stored record
 * state only; whether the issuer evidence still verifies is decided by the
 * public verification operation, never by this list.
 */
export function certificateReadView(
  row: CertificateReadRow,
  events: CertificateEventReadRow[],
  successors: Map<string, string>,
) {
  const own = events.filter((event) => event.certificate_id === row.id);
  const revoked = own.find((event) => event.event === 'REVOKED');
  const superseded = own.some((event) => event.event === 'SUPERSEDED');
  return {
    id: row.id,
    award_id: row.award_id,
    award_version_no: row.award_version_no,
    content_sha256: row.content_sha256,
    issuer_ref: row.issuer_ref,
    status: revoked ? 'REVOKED' : superseded ? 'SUPERSEDED' : 'ISSUED',
    issued_at: iso(row.issued_at),
    supersedes_id: row.supersedes_id,
    superseded_by_id: successors.get(row.id) ?? null,
    revoked_at: revoked ? iso(revoked.created_at) : null,
    revocation_reason: revoked ? revoked.reason : null,
  };
}

export interface InvitationReadRow {
  id: string;
  award_id: string;
  purpose: string;
  recipient_kind: string;
  channel: string;
  state: string;
  expires_at: Date;
  state_changed_at: Date;
}

export function invitationReadView(row: InvitationReadRow) {
  return {
    id: row.id,
    award_id: row.award_id,
    purpose: row.purpose,
    recipient_kind: row.recipient_kind,
    channel: row.channel,
    state: row.state,
    expires_at: iso(row.expires_at),
    state_changed_at: iso(row.state_changed_at),
  };
}

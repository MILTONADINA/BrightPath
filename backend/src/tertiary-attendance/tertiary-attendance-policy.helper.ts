import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  SESSION_STATES,
  type SessionTransitionPolicy,
} from './tertiary-attendance-lifecycle.helper';

export const ATTENDANCE_POLICY_FAMILIES = [
  'attendance_session',
  'attendance_unit',
  'attendance_qr',
  'attendance_remark',
  'attendance_capture',
] as const;
export type AttendancePolicyFamily =
  (typeof ATTENDANCE_POLICY_FAMILIES)[number];

/** An approver family with no policy document: revoking a lost or shared card. */
export const CARD_REVOCATION_APPROVER_FAMILY = 'attendance_card_revocation';
/** Approver families of the attendance decision records (features/feature-85). */
export type AttendanceRecordApproverFamily =
  'tertiary_attendance_capability_grant' | 'tertiary_attendance_rule';
export type AttendanceApproverFamily =
  | AttendancePolicyFamily
  | typeof CARD_REVOCATION_APPROVER_FAMILY
  | AttendanceRecordApproverFamily;

/**
 * Shared grant builder supplies the real issuer/binding. No role implies a grant.
 * A caller that writes on the answer passes its own transaction (feature 30
 * FR-026).
 */
export abstract class AttendanceNamedApprovers {
  abstract isNamedApprover(
    schoolOrInstitutionId: string,
    family: AttendanceApproverFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

export class RefusingAttendanceApprovers extends AttendanceNamedApprovers {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

export interface AttendancePolicyPublication {
  family: AttendancePolicyFamily;
  version: number;
  expectedPriorVersion: number | null;
  actorId: string;
  /** The policy's proposing person; nobody approves their own proposal. */
  subjectId: string;
  intentId: string;
  reason: string;
  effectiveFromIso: string;
  effectiveToIso: string | null;
  evidence: Prisma.InputJsonObject & { provenance: string };
  body: Prisma.InputJsonObject;
}

export function policyUnavailable(
  message: string,
  details?: Record<string, string>,
): never {
  throw new DomainException(
    ErrorCode.TERTIARY_POLICY_MISSING,
    message,
    details,
  );
}

/** Validate shape only. No transition or value is supplied by the platform. */
export function transitionPolicy(
  value: Prisma.JsonValue | Prisma.InputJsonObject,
): SessionTransitionPolicy | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result: Partial<
    Record<(typeof SESSION_STATES)[number], (typeof SESSION_STATES)[number][]>
  > = {};
  for (const [name, successors] of Object.entries(value)) {
    const from = SESSION_STATES.find((state) => state === name);
    if (!from || !Array.isArray(successors)) return null;
    const parsed: (typeof SESSION_STATES)[number][] = [];
    for (const successor of successors) {
      const to = SESSION_STATES.find((state) => state === successor);
      if (!to || from === to || parsed.includes(to)) return null;
      parsed.push(to);
    }
    result[from] = parsed;
  }
  return result;
}

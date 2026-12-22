import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { WiredTransitionKind } from './university-registration-transition-write.helper';
import {
  isAfterEffectiveAddDropDeadline,
  resolveRegistrationWindow,
  type RegistrationWindowDecision,
} from './university-registration-period-window.helper';
import { recordedPublishedVersion } from './registration-policies/policy-read.helper';

/**
 * FR-009 / BP-BLUEPRINT-0508-001 (scenario BP-BLUEPRINT-0508-AC-001): the
 * late-transition override for a drop or swap requested after the semester's
 * add_drop_deadline.
 *
 * Deny by default: a post-deadline request proceeds only when an approved,
 * unconsumed late permission or accommodation is bound to exactly this learner,
 * offering, swap target and transition kind, AND the policy version it names is
 * published for the same school and covers the kind. Without both, the existing
 * closed-window refusal stands. The spec sets no penalty, notation, fee or
 * default: the published policy supplies the notation and whether notice and
 * refund decisions are required. Those decisions are recorded as pending fields
 * on the transition row; no money is applied here.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** The kinds a late override may authorise. Add, correct and withdraw never use one. */
export const LATE_OVERRIDE_KINDS = ['drop', 'swap'] as const;
export type LateOverrideKind = (typeof LATE_OVERRIDE_KINDS)[number];

export type LateDecision = 'pending' | 'not_required';

/** The exact policy and permission a late transition is applied under. */
export interface LateOverride {
  permissionId: string;
  policyVersion: number;
  academicNotation: string | null;
  noticeDecision: LateDecision;
  refundDecision: LateDecision;
}

export interface TransitionWindowDecision {
  windowOpen: boolean;
  lateOverride: LateOverride | null;
  /** FR-002 / FR-009: which effective-dated window judged the request. */
  window: RegistrationWindowDecision;
}

/** True once the inclusive add_drop_deadline day (UTC calendar) has ended. */
export function isAfterAddDropDeadline(
  semester: { add_drop_deadline: Date },
  now: Date,
): boolean {
  return now.getTime() >= semester.add_drop_deadline.getTime() + DAY_MS;
}

function isLateOverrideKind(kind: string): kind is LateOverrideKind {
  return (LATE_OVERRIDE_KINDS as readonly string[]).includes(kind);
}

function notApplicable(): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_LATE_PERMISSION_NOT_APPLICABLE,
    'A late permission applies only to a drop or swap requested after the add/drop deadline',
  );
}

/**
 * Decides whether the transition may proceed. The plain window is the
 * effective-dated add/drop window of every offering the transition touches
 * (a published offering's bound period version in its timezone, else the
 * legacy semester window). With
 * no late_permission_id the plain window decides (closed stays closed). A
 * supplied permission is honoured only for drop and swap after the deadline;
 * while the window is open, before it opens, or for any other kind it is
 * refused so the stored permission always equals the one the caller sent.
 * Every query carries the tenant AND the school predicate.
 */
export async function resolveTransitionWindow(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    kind: WiredTransitionKind;
    studentId: string;
    offeringId: string;
    targetOfferingId: string | null;
    latePermissionId?: string;
    /** Every offering the transition touches (given up and gained). */
    offeringIds: string[];
    windowSemester: { registration_start: Date; add_drop_deadline: Date };
    now: Date;
  },
): Promise<TransitionWindowDecision> {
  const window = await resolveRegistrationWindow(tx, {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    offeringIds: input.offeringIds,
    semester: input.windowSemester,
    phase: 'add_drop',
    now: input.now,
  });
  const windowOpen = window.open;
  if (!input.latePermissionId) {
    return { windowOpen, lateOverride: null, window };
  }
  if (!isLateOverrideKind(input.kind) || windowOpen) throw notApplicable();
  const afterDeadline = await isAfterEffectiveAddDropDeadline(tx, {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    offeringIds: input.offeringIds,
    semester: input.windowSemester,
    now: input.now,
  });
  if (!afterDeadline) throw notApplicable();
  const permission = await tx.tertiary_late_transition_permissions.findFirst({
    where: {
      id: input.latePermissionId,
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      student_id: input.studentId,
      offering_id: input.offeringId,
      target_offering_id: input.targetOfferingId,
      transition_kind: input.kind,
      status: 'approved',
      consumed_transition_id: null,
    },
    select: { id: true, policy_version: true },
  });
  if (!permission) {
    throw new DomainException(
      ErrorCode.TERTIARY_LATE_PERMISSION_NOT_APPROVED,
      'No approved, unused late permission is bound to this learner, offering and transition',
    );
  }
  // The permission keeps the version it was approved under, and that version
  // must be a publication in the ledger.
  const version = await recordedPublishedVersion(
    tx,
    { tenant_id: input.tenantId, organization_id: input.organizationId },
    'late_transition',
    permission.policy_version,
  );
  const policy = await tx.tertiary_late_transition_policies.findFirst({
    where: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      version,
      status: 'published',
      transition_kinds: { has: input.kind },
    },
    select: {
      version: true,
      academic_notation: true,
      notice_decision_required: true,
      refund_decision_required: true,
    },
  });
  if (!policy) {
    throw new DomainException(
      ErrorCode.TERTIARY_LATE_POLICY_NOT_PUBLISHED,
      'The late-transition override policy named by the permission is not published for this transition',
    );
  }
  return {
    windowOpen: true,
    window,
    lateOverride: {
      permissionId: permission.id,
      policyVersion: policy.version,
      academicNotation: policy.academic_notation ?? null,
      noticeDecision: policy.notice_decision_required
        ? 'pending'
        : 'not_required',
      refundDecision: policy.refund_decision_required
        ? 'pending'
        : 'not_required',
    },
  };
}

/** Transition-row columns that record the override (all null for an in-window transition). */
export function lateOverrideColumns(
  override: LateOverride | null | undefined,
): {
  late_policy_version: number | null;
  late_permission_id: string | null;
  academic_notation: string | null;
  notice_decision: LateDecision | null;
  refund_decision: LateDecision | null;
} {
  return {
    late_policy_version: override?.policyVersion ?? null,
    late_permission_id: override?.permissionId ?? null,
    academic_notation: override?.academicNotation ?? null,
    notice_decision: override?.noticeDecision ?? null,
    refund_decision: override?.refundDecision ?? null,
  };
}

/**
 * Marks the permission as used by exactly this transition inside the same
 * Serializable transaction. A concurrent use leaves zero rows to claim and
 * throws a typed conflict, rolling the whole transition back.
 */
export async function consumeLatePermission(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    permissionId: string;
    transitionRowId: string;
  },
): Promise<void> {
  const claimed = await tx.tertiary_late_transition_permissions.updateMany({
    where: {
      id: input.permissionId,
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      status: 'approved',
      consumed_transition_id: null,
    },
    data: { consumed_transition_id: input.transitionRowId },
  });
  if (claimed.count !== 1) {
    throw new DomainException(
      ErrorCode.TERTIARY_LATE_PERMISSION_CONSUMED,
      'The late permission was used by another transition; nothing was changed',
    );
  }
}

/** The late-override part of a transition result, read from a stored row. */
export function lateOverrideResultOf(row: {
  late_policy_version?: number | null;
  late_permission_id?: string | null;
  academic_notation?: string | null;
  notice_decision?: string | null;
  refund_decision?: string | null;
}): {
  permission_id: string;
  policy_version: number;
  academic_notation: string | null;
  notice_decision: string | null;
  refund_decision: string | null;
} | null {
  if (!row.late_permission_id || row.late_policy_version == null) return null;
  return {
    permission_id: row.late_permission_id,
    policy_version: row.late_policy_version,
    academic_notation: row.academic_notation ?? null,
    notice_decision: row.notice_decision ?? null,
    refund_decision: row.refund_decision ?? null,
  };
}

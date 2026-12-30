import { Prisma } from '@prisma/client';
import type { RegistrationTransitionKind } from '../academic/tertiary-registration.helper';
import {
  consumeLatePermission,
  lateOverrideColumns,
  type LateOverride,
} from './university-registration-late-override.helper';
import type { TransitionLoadConsequence } from './university-registration-transition-checks.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/** Every transition kind the write path can apply. */
export type WiredTransitionKind = RegistrationTransitionKind;

/**
 * FR-009 write phase: the transition row, the seat changes, the checked
 * enrolled projection and the in-transaction audit row. Called only after the
 * pure rules returned 'applied'; every write is predicated on the tenant. A
 * late override (FR-009) records its exact policy version, permission id,
 * notation and pending notice/refund decisions on the transition row, consumes
 * the permission and is named in the audit row; it applies no money.
 */
export async function writeTransitionEffects(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    kind: WiredTransitionKind;
    transitionId: string;
    intentId: string;
    studentId: string;
    academicYearId: string;
    semester: number;
    offeringId: string;
    targetOfferingId: string | null;
    fromVersion: number;
    lateOverride?: LateOverride | null;
    /** FR-009: the revalidated load consequence, kept on the audit row. */
    loadConsequence?: TransitionLoadConsequence[];
  },
): Promise<{ id: string }> {
  const { tenantId, kind, offeringId, targetOfferingId } = input;
  const leaf = { tenant_id: tenantId, organization_id: input.organizationId };
  const transition = await tx.tertiary_registration_transitions.create({
    data: {
      tenant_id: tenantId,
      organization_id: input.organizationId,
      student_id: input.studentId,
      academic_year_id: input.academicYearId,
      semester: input.semester,
      kind,
      intent_id: input.intentId,
      transition_id: input.transitionId,
      offering_id: offeringId,
      target_offering_id: targetOfferingId,
      from_version: input.fromVersion,
      to_version: input.fromVersion + 1,
      actor_id: input.actorId,
      ...lateOverrideColumns(input.lateOverride),
    },
  });
  if (input.lateOverride) {
    await consumeLatePermission(tx, {
      tenantId,
      organizationId: input.organizationId,
      permissionId: input.lateOverride.permissionId,
      transitionRowId: transition.id,
    });
  }
  if (kind === 'add') {
    // Add holds no earlier seat: it only reserves the offering it names.
    await tx.tertiary_course_reservations.create({
      data: {
        tenant_id: tenantId,
        organization_id: input.organizationId,
        transition_id: transition.id,
        offering_id: offeringId,
        student_id: input.studentId,
        outcome: 'reserved',
      },
    });
  } else {
    // A withdrawn seat is kept as withdrawn; any other released seat is dropped.
    await tx.tertiary_course_reservations.updateMany({
      where: {
        ...leaf,
        student_id: input.studentId,
        offering_id: offeringId,
        outcome: 'reserved',
      },
      data: { outcome: kind === 'withdraw' ? 'withdrawn' : 'dropped' },
    });
  }
  if (targetOfferingId) {
    await tx.tertiary_course_reservations.create({
      data: {
        tenant_id: tenantId,
        organization_id: input.organizationId,
        transition_id: transition.id,
        offering_id: targetOfferingId,
        student_id: input.studentId,
        outcome: 'reserved',
      },
    });
  }
  for (const id of new Set([offeringId, targetOfferingId ?? offeringId])) {
    const enrolled = await tx.tertiary_course_reservations.count({
      where: { ...leaf, offering_id: id, outcome: 'reserved' },
    });
    await tx.course_offerings.updateMany({
      where: { ...leaf, id },
      data: { current_enrollment: enrolled },
    });
  }
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: tenantId,
      user_id: input.actorId,
      action: `tertiary.registration.${kind}`,
      resource_type: 'tertiary_registration_transition',
      resource_id: transition.id,
      school_id: input.organizationId,
      changes: {
        student_id: input.studentId,
        offering_id: offeringId,
        target_offering_id: targetOfferingId,
        from_version: input.fromVersion,
        to_version: input.fromVersion + 1,
        ...lateOverrideColumns(input.lateOverride),
        load_consequence: (input.loadConsequence ?? []).map((l) => ({ ...l })),
      },
      status: 'success',
    },
  });
  return { id: transition.id };
}

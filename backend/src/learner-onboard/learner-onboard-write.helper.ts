import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { EnrolmentTx } from '../enrolment-create/enrolment-create-helper';
import { membershipView } from '../enrolment-create/enrolment-create-helper';
import type { LearnerOnboardDto } from './dto/learner-onboard.dto';
import {
  EXISTING_LEARNER_PREREQUISITE_KIND,
  type LearnerAction,
  learnerNumberConflict,
} from './learner-onboard.helper';

export interface OnboardCommitInput {
  tenantId: string;
  actorId: string;
  dto: LearnerOnboardDto;
  intentId: string;
  digest: string;
  calendarVersionId: string;
  existingLearnerId: string | null;
  action: LearnerAction;
}

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

/**
 * The commit effect of BP-LEARNER-ONBOARD-001, inside the caller's transaction:
 * create the learner (minimum data) or reuse the reconciled one, authorize the
 * EXISTING_LEARNER_RECORD prerequisite, create the membership exactly as
 * BP-ENROLMENT-CREATE-001 does, consume the prerequisite and write the audit fact on the
 * same transaction. Any failure rolls back every write.
 */
export async function commitOnboarding(
  tx: EnrolmentTx,
  audit: Pick<AuditService, 'logAwait'>,
  input: OnboardCommitInput,
) {
  const { tenantId, actorId, dto } = input;
  const learnerId =
    input.existingLearnerId ?? (await createLearner(tx, tenantId, dto)).id;
  const prerequisite = await tx.enrolment_prerequisite_records.create({
    data: {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: learnerId,
      prerequisite_kind: EXISTING_LEARNER_PREREQUISITE_KIND,
      authorized_by: actorId,
    },
    select: { id: true },
  });
  const membership = await tx.enrolment_memberships.create({
    data: {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: learnerId,
      cohort_version_id: dto.cohort_version_id,
      calendar_version_id: input.calendarVersionId,
      effective_from: day(dto.effective_from),
      status: 'active',
      prerequisite_record_id: prerequisite.id,
      intent_id: input.intentId,
      request_digest: input.digest,
      created_by: actorId,
    },
  });
  const consumed = await tx.enrolment_prerequisite_records.updateMany({
    where: {
      id: prerequisite.id,
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: learnerId,
      consumed_at: null,
    },
    data: { consumed_at: new Date(), consumed_by_membership_id: membership.id },
  });
  if (consumed.count !== 1) {
    throw new ConflictException({
      code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
      message: 'The prerequisite was consumed by a concurrent enrolment',
    });
  }
  // Audit carries ids and the decision only; no name, number or date of birth (INV-SEC-005).
  await audit.logAwait(
    {
      tenantId,
      userId: actorId,
      action: 'CREATE',
      resourceType: 'LearnerOnboarding',
      resourceId: membership.id,
      schoolId: dto.organization_id,
      changes: { learner_action: input.action, learner_id: learnerId },
    },
    { tx },
  );
  return { learner_id: learnerId, membership: membershipView(membership) };
}

async function createLearner(
  tx: EnrolmentTx,
  tenantId: string,
  dto: LearnerOnboardDto,
) {
  try {
    return await tx.students.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        admission_number: dto.learner_number.trim(),
        first_name: dto.first_name.trim(),
        middle_name: dto.middle_name?.trim() || null,
        last_name: dto.last_name.trim(),
        date_of_birth: day(dto.date_of_birth),
        gender: dto.gender,
        current_status: 'active',
        enrollment_date: day(dto.effective_from),
      },
      select: { id: true },
    });
  } catch (error) {
    // The number is unique per tenant: a sibling school's or a concurrent record holds it.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw learnerNumberConflict();
    }
    throw error;
  }
}

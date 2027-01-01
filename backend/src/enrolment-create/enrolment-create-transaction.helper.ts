import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import { assertLearnerStatusPermitsMembership } from './enrolment-prerequisite-policy.helper';
import { assertCalendarPeriodOpen } from './enrolment-period.helper';
import { lockLearnerYears } from '../enrolment-read/learner-year-lock.helper';
import { openMembershipIds } from '../enrolment-read/membership-exit.helper';
import {
  EnrolmentTx,
  assertLearnerAtSchool,
  assertPrerequisiteAuthorized,
  duplicateActiveEnrolment,
  enrolmentRequestDigest,
  intentReused,
  loadCurrentCohort,
  loadPublishedPolicy,
  membershipView,
  prerequisiteNotConfigured,
} from './enrolment-create-helper';

/** The stored membership an intent replays, as the caller already read it in this transaction. */
export type EnrolmentReplayRow = Awaited<
  ReturnType<EnrolmentTx['enrolment_memberships']['findFirst']>
>;

/** The stored result of an intent, refused when the request differs. */
export function replayedMembership(
  replay: NonNullable<EnrolmentReplayRow>,
  dto: CreateEnrolmentMembershipDto,
) {
  if (replay.request_digest !== enrolmentRequestDigest(dto))
    throw intentReused();
  return membershipView(replay);
}

/** Shared atomic membership effect for single and bounded-batch enrolment.
 * The caller owns authorization, locking and transaction rollback. Never creates a learner.
 */
export async function createEnrolmentInTransaction(
  tx: EnrolmentTx,
  tenantId: string,
  actorId: string,
  dto: CreateEnrolmentMembershipDto,
  known?: { replay: EnrolmentReplayRow | null },
) {
  const digest = enrolmentRequestDigest(dto);
  const effectiveFrom = new Date(`${dto.effective_from}T00:00:00.000Z`);
  const replay = known
    ? known.replay
    : await tx.enrolment_memberships.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          intent_id: dto.intent_id,
        },
      });
  if (replay) return replayedMembership(replay, dto);
  const policy = await loadPublishedPolicy(tx, tenantId, dto.organization_id);
  if (!policy) throw prerequisiteNotConfigured();
  await assertLearnerAtSchool(
    tx,
    tenantId,
    dto.organization_id,
    dto.learner_id,
  );
  await assertLearnerStatusPermitsMembership(
    tx,
    tenantId,
    dto.organization_id,
    dto.learner_id,
  );
  const cohort = await loadCurrentCohort(
    tx,
    tenantId,
    dto.organization_id,
    dto.cohort_version_id,
  );
  // FR-023: the year's lock before anything that writes or locks a row.
  const academicYearId = await lockMembershipYear(tx, {
    tenantId,
    organizationId: dto.organization_id,
    learnerId: dto.learner_id,
    calendarVersionId: cohort.calendar_version_id,
  });
  await assertPrerequisiteAuthorized(
    tx,
    tenantId,
    dto.organization_id,
    dto.learner_id,
    dto.prerequisite_record_id,
    policy.prerequisiteKinds,
  );
  await assertNoActiveDuplicate(tx, tenantId, dto, academicYearId);
  await assertCalendarPeriodOpen(
    tx,
    tenantId,
    dto.organization_id,
    cohort.calendar_version_id,
  );
  try {
    const row = await tx.enrolment_memberships.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        learner_id: dto.learner_id,
        cohort_version_id: dto.cohort_version_id,
        calendar_version_id: cohort.calendar_version_id,
        effective_from: effectiveFrom,
        status: 'active',
        prerequisite_record_id: dto.prerequisite_record_id,
        intent_id: dto.intent_id,
        request_digest: digest,
        created_by: actorId,
      },
    });
    await consumePrerequisite(tx, tenantId, dto, row.id);
    return membershipView(row);
  } catch (error) {
    throw mapConcurrentWriteError(error);
  }
}

/** FR-023: takes the learner-year lock of a calendar; answers its year. */
export async function lockMembershipYear(
  tx: EnrolmentTx,
  target: {
    tenantId: string;
    organizationId: string;
    learnerId: string;
    calendarVersionId: string;
  },
): Promise<string | null> {
  const { tenantId, learnerId } = target;
  const academicYearId = await academicYearOfCalendar(
    tx,
    tenantId,
    target.organizationId,
    target.calendarVersionId,
  );
  if (academicYearId)
    await lockLearnerYears(tx, tenantId, [{ learnerId, academicYearId }]);
  return academicYearId;
}

/** Null when the calendar is unreadable; the period check then refuses. */
async function academicYearOfCalendar(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  calendarVersionId: string,
): Promise<string | null> {
  const calendar = await tx.academic_calendar_versions.findFirst({
    where: {
      id: calendarVersionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { academic_year_id: true },
  });
  return calendar?.academic_year_id ?? null;
}

/** FR-023: one open membership per learner and year, whatever the cohort. */
async function assertNoActiveDuplicate(
  tx: EnrolmentTx,
  tenantId: string,
  dto: CreateEnrolmentMembershipDto,
  academicYearId: string | null,
) {
  const existing = await tx.enrolment_memberships.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: dto.learner_id,
      cohort_version_id: dto.cohort_version_id,
      status: 'active',
    },
    select: { id: true },
  });
  if (existing) throw duplicateActiveEnrolment();
  if (!academicYearId) return;
  const open = await openMembershipIds(
    tx,
    { tenantId, organizationId: dto.organization_id },
    dto.learner_id,
    academicYearId,
  );
  if (open.length > 0) throw duplicateActiveEnrolment('year');
  // Do not remove: the answer is unused, because an old enrolled row never
  // refuses a placement (FR-015). Reading the learner's old rows of the year
  // inside this SERIALIZABLE transaction is what makes PostgreSQL abort a
  // legacy write that raced this one (FR-023).
  await tx.student_enrollments.count({
    where: {
      tenant_id: tenantId,
      student_id: dto.learner_id,
      academic_year_id: academicYearId,
    },
  });
}

async function consumePrerequisite(
  tx: EnrolmentTx,
  tenantId: string,
  dto: CreateEnrolmentMembershipDto,
  membershipId: string,
) {
  const consumed = await tx.enrolment_prerequisite_records.updateMany({
    where: {
      id: dto.prerequisite_record_id,
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: dto.learner_id,
      consumed_at: null,
    },
    data: { consumed_at: new Date(), consumed_by_membership_id: membershipId },
  });
  if (consumed.count !== 1) {
    throw new ConflictException({
      code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
      message: 'The prerequisite was consumed by a concurrent enrolment',
    });
  }
}

/** Database guards own the last-seat and superseded-cohort races. */
export function mapConcurrentWriteError(error: unknown): unknown {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('academic.section_capacity_full')) {
    return new ConflictException({
      code: 'ENROLMENT_SECTION_FULL',
      message: 'This class section is full.',
    });
  }
  if (message.includes('academic.cohort_capacity_full')) {
    return new ConflictException({
      code: 'ENROLMENT_COHORT_FULL',
      message: 'This cohort has no remaining seat',
    });
  }
  if (message.includes('academic.cohort_not_current')) {
    return new ConflictException({
      code: 'ENROLMENT_COHORT_NOT_CURRENT',
      message: 'The cohort was superseded; enrol against its current version',
    });
  }
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    return new ConflictException({
      code: 'ENROLMENT_CONFLICT',
      message: 'The enrolment conflicts with a concurrent change',
    });
  }
  return error;
}

import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { enrolmentGrantScope } from './enrolment-grant-scope.helper';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import { assertLearnerStatusPermitsMembership } from './enrolment-prerequisite-policy.helper';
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

/**
 * Creates one learner-school-period-cohort membership (BP-ENROLMENT-CREATE-001).
 *
 * Every step runs in one transaction under an intent-scoped lock: the replay
 * check, the prerequisite-policy gate, the authorized prerequisite, the
 * duplicate check, the membership insert and the prerequisite consumption. The
 * database also enforces one membership per prerequisite, one active membership
 * per learner and cohort version, and append-only rows, so a lost response or a
 * race yields the same membership or a typed refusal.
 */
@Injectable()
export class EnrolmentCreateService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    tenantId: string,
    actorId: string,
    dto: CreateEnrolmentMembershipDto,
  ) {
    const scope = await enrolmentGrantScope(this.prisma, tenantId, actorId);
    assertScopeCoversOrganization(
      scope,
      dto.organization_id,
      'the enrolment school',
    );
    const digest = enrolmentRequestDigest(dto);
    const effectiveFrom = new Date(`${dto.effective_from}T00:00:00.000Z`);

    return withNaturalKeyLock(
      this.prisma,
      'enrolment-membership-create',
      [tenantId, dto.intent_id],
      async (tx) => {
        const replay = await tx.enrolment_memberships.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (replay.request_digest !== digest) throw intentReused();
          return membershipView(replay);
        }

        const policy = await loadPublishedPolicy(
          tx,
          tenantId,
          dto.organization_id,
        );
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
        await assertPrerequisiteAuthorized(
          tx,
          tenantId,
          dto.organization_id,
          dto.learner_id,
          dto.prerequisite_record_id,
          policy.prerequisiteKinds,
        );
        await assertNoActiveDuplicate(tx, tenantId, dto);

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
      },
    );
  }
}

async function assertNoActiveDuplicate(
  tx: EnrolmentTx,
  tenantId: string,
  dto: CreateEnrolmentMembershipDto,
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
}

/** Stamp the prerequisite as consumed by this membership; exactly one row must change. */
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
    data: {
      consumed_at: new Date(),
      consumed_by_membership_id: membershipId,
    },
  });
  if (consumed.count !== 1) {
    throw new ConflictException({
      code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
      message: 'The prerequisite was consumed by a concurrent enrolment',
    });
  }
}

/**
 * A unique violation here is a concurrent enrolment that won the race. The cohort
 * capacity guard (20261110124411_31_academic_version_intents.sql) refuses the last
 * seat taken by a concurrent enrolment or a cohort superseded mid-request.
 */
export function mapConcurrentWriteError(error: unknown): unknown {
  const message = error instanceof Error ? error.message : '';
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

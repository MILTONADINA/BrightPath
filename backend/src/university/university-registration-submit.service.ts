import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { commitRegistrationAgainstSnapshot } from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { SubmitTertiaryRegistrationDto } from './dto/tertiary-registration-submit.dto';
import {
  UniversityTertiaryRegistrationService,
  type RegistrationCommitResult,
} from './university-registration-commit.service';
import {
  prepareRegistration,
  registrationRefusal,
} from './university-registration-snapshot.helper';
import { consumeAccommodations } from './university-registration-accommodation.helper';
import {
  type RegistrationPath,
  REGISTRATION_SUBMIT_CAPABILITY,
  UniversityRegistrationGrantGate,
} from './university-registration-grant.helper';
import { beforeWrite } from '../common/errors/before-write.helper';

/**
 * UniversityRegistrationSubmitService — FR-003 / FR-004 / FR-005 / BP-BLUEPRINT-0505-001.
 * One Serializable transaction is the one consistent snapshot: the offerings are
 * locked, then prepareRegistration reads the learner, the effective period window,
 * policy and load kinds, rule versions, held seats, slots, accommodation claims and
 * live versions under the tenant and leaf school; every predicate is evaluated and
 * the versions the caller validated against are compared with the live ones. Only
 * then is the aggregate committed through the FR-007 commit in the same
 * transaction, and each claimed accommodation of a committed course is consumed
 * with an audit row, so a stale check is never combined with newer capacity or
 * evidence; any change is an explicit conflict. A capacity-only refusal is left to
 * the commit's FR-008 per-course outcome plan.
 */
@Injectable()
export class UniversityRegistrationSubmitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly commits: UniversityTertiaryRegistrationService,
    private readonly grants: UniversityRegistrationGrantGate,
  ) {}

  async submit(
    context: UniversityAuthorizationContext,
    dto: SubmitTertiaryRegistrationDto,
    path: RegistrationPath = 'staff',
  ): Promise<RegistrationCommitResult> {
    try {
      return await this.prisma.$transaction(
        // Every throw inside rolls the transaction back: nothing was written.
        (tx) => beforeWrite(() => this.submitIn(tx, context, dto, path)),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'REGISTRATION_CHANGED_CONCURRENTLY',
          message: 'Registration changed concurrently; re-validate and retry',
        });
      }
      throw error;
    }
  }

  private async submitIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: SubmitTertiaryRegistrationDto,
    path: RegistrationPath,
  ): Promise<RegistrationCommitResult> {
    const tenantId = context.tenantId;
    const requested = [...dto.offering_ids].sort();
    const prior = await tx.tertiary_registration_aggregates.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
      select: { id: true, organization_id: true, created_by: true },
    });
    const admission = {
      path,
      studentId: dto.student_id,
      capability: REGISTRATION_SUBMIT_CAPABILITY,
      offeringIds: requested,
    };
    if (prior) {
      await this.grants.admit(tx, context, {
        ...admission,
        organizationId: prior.organization_id,
      });
      if (prior.created_by !== context.userId) {
        throw new ConflictException({
          code: 'REGISTRATION_INTENT_REUSED',
          message: 'This registration intent belongs to another request',
        });
      }
      return this.commits.commitInTransaction(tx, context, dto);
    }

    await tx.$queryRaw`SELECT id FROM public.course_offerings WHERE tenant_id = ${tenantId}::uuid AND id = ANY(${requested}::uuid[]) ORDER BY id FOR UPDATE`;
    const now = new Date();
    const prepared = await prepareRegistration(tx, context, dto, {
      now,
      validated: { ...dto.validated_versions, membership: dto.base_version },
    });
    const { leaf, live, offerings } = prepared;
    // After the lock, before any verdict: the live grant and second factor.
    await this.grants.admit(tx, context, {
      ...admission,
      organizationId: leaf.organization_id,
    });
    const heldCount = await tx.tertiary_course_reservations.groupBy({
      by: ['offering_id'],
      where: { ...leaf, offering_id: { in: requested }, outcome: 'reserved' },
      _count: { _all: true },
    });
    for (const { offeringId, snapshot } of prepared.snapshots) {
      const row = offerings.find((o) => o.id === offeringId);
      const taken = heldCount.find((h) => h.offering_id === offeringId);
      const verdict = commitRegistrationAgainstSnapshot({
        snapshot,
        liveVersions: live,
        seatsRemaining: (row?.max_enrollment ?? 0) - (taken?._count._all ?? 0),
      });
      // FR-008: a full course is decided by the commit's per-course outcome plan
      // (all_or_none refuses with diagnostics for every course; otherwise only
      // that course is recorded not committed). Every other refusal stays whole.
      if (verdict.status === 'refused' && verdict.reason !== 'capacity_full') {
        throw registrationRefusal(verdict.reason, offeringId, snapshot);
      }
    }
    const result = await this.commits.commitInTransaction(tx, context, dto);
    if (result.status !== 'replayed') {
      await consumeAccommodations(tx, leaf, {
        studentId: dto.student_id,
        userId: context.userId,
        aggregateId: result.aggregate_id,
        committedOfferingIds: result.reservations.map((r) => r.offering_id),
        claims: dto.accommodations,
        now,
      });
    }
    return result;
  }
}

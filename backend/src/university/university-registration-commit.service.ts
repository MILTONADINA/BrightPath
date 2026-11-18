import { ConflictException, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { CommitTertiaryRegistrationDto } from './dto/tertiary-registration-commit.dto';
import {
  checkOfferingScope,
  registrationScopeError,
  type CommitOfferingRow,
} from './university-registration-commit.helper';
import { membershipVersion } from './university-registration-transition.helper';
import {
  TertiaryRegistrationFeePolicy,
  UnboundTertiaryRegistrationFeePolicy,
  planFeeObligations,
} from './university-registration-fee-policy';
import {
  capacityConflict,
  feePolicyRefusal,
  planCourseOutcomes,
  replayPriorIntent,
  writeRegistrationCommit,
  type RegistrationCommitResult,
} from './university-registration-outcome.helper';

export type { RegistrationCommitResult } from './university-registration-outcome.helper';

/**
 * UniversityTertiaryRegistrationService — FR-007 / FR-008 / BP-BLUEPRINT-0507-001.
 * One serializable transaction: replay by intent (the stored committed set, per-course
 * outcomes and fee identities, no second write), version-check the learner's
 * aggregate, lock the requested offerings, then plan per-course outcomes. With
 * all_or_none a full course refuses before any write (409 with diagnostics); without
 * it the courses with seats commit and every requested course gets a persisted
 * outcome. The fee-policy port decides conditional obligations; unbound by default,
 * so no obligation is created. Every query predicates tenant and leaf school.
 */
@Injectable()
export class UniversityTertiaryRegistrationService {
  private readonly fees: TertiaryRegistrationFeePolicy;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() fees?: TertiaryRegistrationFeePolicy,
  ) {
    this.fees = fees ?? new UnboundTertiaryRegistrationFeePolicy();
  }

  async commit(
    context: UniversityAuthorizationContext,
    dto: CommitTertiaryRegistrationDto,
  ): Promise<RegistrationCommitResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.commitInTransaction(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'REGISTRATION_CHANGED_CONCURRENTLY',
          message: 'Registration changed concurrently; retry the request',
        });
      }
      throw error;
    }
  }

  /** Runs inside the caller's Serializable transaction so a validated submit shares one snapshot. */
  async commitInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    input: CommitTertiaryRegistrationDto,
  ): Promise<RegistrationCommitResult> {
    // Fail safe: only an explicit false opts out of all-or-none (the DTO requires the flag).
    const dto = { ...input, all_or_none: input.all_or_none !== false };
    const tenantId = context.tenantId;
    const requested = [...dto.offering_ids].sort();

    const replayed = await replayPriorIntent(tx, context, dto, requested);
    if (replayed) return replayed;

    const versions = await membershipVersion(
      tx,
      tenantId,
      dto.student_id,
      dto.academic_year_id,
      dto.semester,
    );
    if (versions !== dto.base_version) {
      throw new ConflictException({
        code: 'STALE_REGISTRATION_BASE',
        message: 'Registration changed since it was validated',
      });
    }

    await tx.$queryRaw`SELECT id FROM public.course_offerings WHERE tenant_id = ${tenantId}::uuid AND id = ANY(${requested}::uuid[]) ORDER BY id FOR UPDATE`;
    const offerings: CommitOfferingRow[] = await tx.course_offerings.findMany({
      where: {
        tenant_id: tenantId,
        id: { in: requested },
        academic_year_id: dto.academic_year_id,
        semester: dto.semester,
        is_active: true,
      },
      select: { id: true, organization_id: true, max_enrollment: true },
      // course_offerings.id is unique: at most one row per requested id.
      take: requested.length,
    });
    const scope = checkOfferingScope(
      offerings,
      requested.length,
      context.organizationScope,
    );
    if (!scope.ok) throw registrationScopeError(scope.refusal);
    const leaf = { tenant_id: tenantId, organization_id: scope.organizationId };

    const held = await tx.tertiary_course_reservations.groupBy({
      by: ['offering_id'],
      where: { ...leaf, offering_id: { in: requested }, outcome: 'reserved' },
      _count: { _all: true },
    });
    const heldBy = new Map(held.map((h) => [h.offering_id, h._count._all]));
    const alreadyHeld = await tx.tertiary_course_reservations.count({
      where: {
        ...leaf,
        student_id: dto.student_id,
        offering_id: { in: requested },
        outcome: 'reserved',
      },
    });
    if (alreadyHeld > 0) {
      throw new ConflictException({
        code: 'REGISTRATION_ALREADY_RESERVED',
        message: 'The learner already holds a seat in a requested offering',
      });
    }

    const plan = planCourseOutcomes(
      dto.intent_id,
      offerings.map((o) => ({
        offeringId: o.id,
        seatsRemaining: (o.max_enrollment as number) - (heldBy.get(o.id) ?? 0),
      })),
      dto.all_or_none,
    );
    if (plan.status === 'refused') throw capacityConflict(plan.diagnostics);

    const binding = await this.fees.resolve(tx, {
      tenantId,
      organizationId: scope.organizationId,
      studentId: dto.student_id,
      academicYearId: dto.academic_year_id,
      semester: dto.semester,
      offeringIds: requested,
    });
    const fee = planFeeObligations(binding, requested, plan.committed);
    if (!fee.ok) throw feePolicyRefusal(fee.refusal);

    return writeRegistrationCommit(tx, context, dto, leaf, plan, fee, heldBy);
  }
}

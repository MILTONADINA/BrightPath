import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { commitAllOrNone } from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { CommitTertiaryRegistrationDto } from './dto/tertiary-registration-commit.dto';
import {
  checkOfferingScope,
  type CommitOfferingRow,
} from './university-registration-commit.helper';

export interface RegistrationCommitResult {
  status: 'committed' | 'replayed';
  aggregate_id: string;
  organization_id: string;
  base_version: number;
  reservations: { offering_id: string; outcome: 'reserved' }[];
}

/**
 * UniversityTertiaryRegistrationService — FR-007 / BP-BLUEPRINT-0507-001.
 * One serializable transaction: replay by intent, version-check the learner's
 * aggregate, lock the requested offerings, refuse on any full course (all-or-none),
 * then write the aggregate, its reservations and the checked enrolled projection.
 * Every query is predicated on the tenant; offerings are also predicated on the
 * academic year and semester. A refusal throws before any write.
 */
@Injectable()
export class UniversityTertiaryRegistrationService {
  constructor(private readonly prisma: PrismaService) {}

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

  private async commitInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: CommitTertiaryRegistrationDto,
  ): Promise<RegistrationCommitResult> {
    const tenantId = context.tenantId;
    const requested = [...dto.offering_ids].sort();

    const prior = await tx.tertiary_registration_aggregates.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
      include: { tertiary_course_reservations: true },
    });
    if (prior) {
      const same =
        prior.student_id === dto.student_id &&
        prior.academic_year_id === dto.academic_year_id &&
        prior.semester === dto.semester &&
        JSON.stringify(
          prior.tertiary_course_reservations.map((r) => r.offering_id).sort(),
        ) === JSON.stringify(requested);
      if (!same) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different registration',
        });
      }
      return this.resultOf(prior, 'replayed');
    }

    const versions = await tx.tertiary_registration_aggregates.count({
      where: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        academic_year_id: dto.academic_year_id,
        semester: dto.semester,
      },
    });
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
    });
    const scope = checkOfferingScope(
      offerings,
      requested.length,
      context.organizationScope,
    );
    if (!scope.ok) {
      if (scope.refusal === 'school_scope_refused') {
        throw new ForbiddenException({
          code: 'REGISTRATION_SCHOOL_SCOPE_REFUSED',
          message: 'Your role is not scoped to these course offerings',
        });
      }
      throw new UnprocessableEntityException({
        code: `REGISTRATION_${scope.refusal.toUpperCase()}`,
        message: 'Course offerings cannot be registered',
      });
    }

    const held = await tx.tertiary_course_reservations.groupBy({
      by: ['offering_id'],
      where: { tenant_id: tenantId, offering_id: { in: requested } },
      _count: { _all: true },
    });
    const heldBy = new Map(held.map((h) => [h.offering_id, h._count._all]));
    const alreadyHeld = await tx.tertiary_course_reservations.count({
      where: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        offering_id: { in: requested },
      },
    });
    if (alreadyHeld > 0) {
      throw new ConflictException({
        code: 'REGISTRATION_ALREADY_RESERVED',
        message: 'The learner already holds a seat in a requested offering',
      });
    }

    const courses = offerings.map((o) => ({
      offeringId: o.id,
      seatsRemaining: (o.max_enrollment as number) - (heldBy.get(o.id) ?? 0),
    }));
    const outcome = commitAllOrNone(dto.intent_id, courses, new Map());
    if (outcome.status === 'not_committed') {
      throw new ConflictException({
        code: 'REGISTRATION_CAPACITY_FULL',
        message: 'A requested course has no free seat; nothing was reserved',
        diagnostics: outcome.diagnostics,
      });
    }

    const aggregate = await tx.tertiary_registration_aggregates.create({
      data: {
        tenant_id: tenantId,
        organization_id: scope.organizationId,
        student_id: dto.student_id,
        academic_year_id: dto.academic_year_id,
        semester: dto.semester,
        intent_id: dto.intent_id,
        base_version: dto.base_version,
        created_by: context.userId,
      },
    });
    await tx.tertiary_course_reservations.createMany({
      data: requested.map((offeringId) => ({
        tenant_id: tenantId,
        organization_id: scope.organizationId,
        aggregate_id: aggregate.id,
        offering_id: offeringId,
        student_id: dto.student_id,
      })),
    });
    for (const offeringId of requested) {
      await tx.course_offerings.update({
        where: { id: offeringId },
        data: {
          current_enrollment: (heldBy.get(offeringId) ?? 0) + 1,
        },
      });
    }

    return this.resultOf(
      {
        ...aggregate,
        tertiary_course_reservations: requested.map((id) => ({
          offering_id: id,
        })),
      },
      'committed',
    );
  }

  private resultOf(
    aggregate: {
      id: string;
      organization_id: string;
      base_version: number;
      tertiary_course_reservations: { offering_id: string }[];
    },
    status: 'committed' | 'replayed',
  ): RegistrationCommitResult {
    return {
      status,
      aggregate_id: aggregate.id,
      organization_id: aggregate.organization_id,
      base_version: aggregate.base_version,
      reservations: aggregate.tertiary_course_reservations.map((r) => ({
        offering_id: r.offering_id,
        outcome: 'reserved' as const,
      })),
    };
  }
}

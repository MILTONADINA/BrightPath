import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { validateCourseDraft } from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { CreateCourseDraftVersionDto } from './dto/tertiary-course-draft.dto';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import {
  COURSE_DRAFT_REFUSALS,
  assertLoadKindsPublished,
  courseDraftContext,
  courseDraftResult,
  latestByKey,
  loadUnitsComplete,
  type CourseDraftWriteResult,
  type CourseVersionRow,
} from './university-course-draft.helper';

/**
 * UniversityCourseDraftService — FR-020 / BP-TERTIARY-COURSE-VERSION-001.
 * Creates or supersedes one immutable same-leaf course draft version in one
 * Serializable transaction: replay by intent, school scope, the leaf's version
 * history, the pure validation (identity, same-leaf references, prerequisite
 * cycles, stale base) and then the row plus its audit row. Prior versions are
 * never changed.
 */
@Injectable()
export class UniversityCourseDraftService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async createVersion(
    context: UniversityAuthorizationContext,
    dto: CreateCourseDraftVersionDto,
  ): Promise<CourseDraftWriteResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.createInTransaction(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'COURSE_DRAFT_CHANGED_CONCURRENTLY',
          message: 'The course draft changed concurrently; re-read and retry',
        });
      }
      throw error;
    }
  }

  private async createInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: CreateCourseDraftVersionDto,
  ): Promise<CourseDraftWriteResult> {
    const tenantId = context.tenantId;
    const prior = await tx.tertiary_course_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        prior.course_key !== dto.course_key ||
        prior.organization_id !== dto.organization_id
      ) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different course draft',
        });
      }
      return courseDraftResult(prior, 'replayed');
    }
    if (
      !scopeCoversOrganization(context.organizationScope, dto.organization_id)
    ) {
      throw new ForbiddenException({
        code: 'COURSE_DRAFT_SCHOOL_SCOPE_REFUSED',
        message: 'Your role is not scoped to this school',
      });
    }
    await requireTertiaryCapability(
      this.grants,
      context,
      'CURRICULUM_EDIT',
      dto.organization_id,
      'COURSE_DRAFT_AUTHORITY_REFUSED',
    );
    const school = await tx.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school) {
      throw new UnprocessableEntityException({
        code: 'COURSE_DRAFT_SCHOOL_NOT_FOUND',
        message: 'The school is not defined for this tenant',
      });
    }
    if (!loadUnitsComplete(dto.load_units)) {
      throw new UnprocessableEntityException({
        code: 'COURSE_LOAD_UNITS_INVALID',
        message:
          'Load units must name at least one kind with a non-negative integer value; none are inferred',
      });
    }

    await assertLoadKindsPublished(
      tx,
      { tenant_id: tenantId, organization_id: dto.organization_id },
      dto.load_units,
    );

    const leaf: CourseVersionRow[] = await tx.tertiary_course_versions.findMany(
      {
        where: { tenant_id: tenantId, organization_id: dto.organization_id },
        select: {
          course_key: true,
          organization_id: true,
          version: true,
          prerequisites: true,
          corequisites: true,
          equivalencies: true,
        },
      },
    );
    const refs = [
      ...new Set([
        ...(dto.prerequisites ?? []),
        ...(dto.corequisites ?? []),
        ...(dto.equivalencies ?? []),
      ]),
    ];
    const elsewhere = refs.length
      ? await tx.tertiary_course_versions.findMany({
          where: {
            tenant_id: tenantId,
            course_key: { in: refs },
            organization_id: { not: dto.organization_id },
          },
          select: { course_key: true, organization_id: true },
        })
      : [];
    const verdict = validateCourseDraft(
      {
        courseCode: dto.course_key,
        namespace: dto.organization_id,
        leafId: dto.organization_id,
        prerequisites: dto.prerequisites ?? [],
        corequisites: dto.corequisites ?? [],
        equivalencies: dto.equivalencies ?? [],
        loadUnits: dto.load_units,
      },
      courseDraftContext(dto, latestByKey(leaf), elsewhere),
    );
    if (verdict.status === 'refused')
      throw COURSE_DRAFT_REFUSALS[verdict.reason]();

    const row = await tx.tertiary_course_versions.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        course_key: dto.course_key,
        version: verdict.version,
        prerequisites: dto.prerequisites ?? [],
        corequisites: dto.corequisites ?? [],
        equivalencies: dto.equivalencies ?? [],
        load_units: dto.load_units,
        intent_id: dto.intent_id,
        actor_id: context.userId,
      },
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: context.userId,
        action: 'tertiary.course_draft.version_created',
        resource_type: 'tertiary_course_version',
        resource_id: row.id,
        school_id: dto.organization_id,
        changes: { course_key: dto.course_key, version: verdict.version },
        status: 'success',
      },
    });
    return courseDraftResult(row, 'applied');
  }
}

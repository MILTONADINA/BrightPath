import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveTenantTimezone,
  tenantCalendarDate,
} from '../common/tenant-timezone.util';
import { levelStructureInForce } from '../locale-policy/locale-policy-in-force.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { withClassDerivation } from './academic-cohort-class-state.helper';
import {
  ACADEMIC_VERSION_PAGE_MAX,
  academicVersionNotFound,
} from './academic-version-common.helper';
import type {
  RecordBoundaryCohortListQueryDto,
  RecordBoundaryCohortPublishDto,
} from './dto/record-boundary-cohort.dto';

type Db = PrismaService | Prisma.TransactionClient;

export const COHORT_SELECT = {
  id: true,
  cohort_key: true,
  version_no: true,
  calendar_version_id: true,
  name: true,
  level_code: true,
  capacity: true,
  status: true,
  published_at: true,
  intent_id: true,
  intent_digest: true,
} as const;

export interface CohortRow {
  id: string;
  cohort_key: string;
  version_no: number;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
  status: string;
  published_at: Date;
  intent_id: string | null;
  intent_digest: string | null;
}

export type CohortView = Omit<
  CohortRow,
  'published_at' | 'intent_id' | 'intent_digest'
> & {
  published_at: string;
};

export function toCohortView(row: CohortRow): CohortView {
  const { intent_id: _i, intent_digest: _d, published_at, ...rest } = row;
  return { ...rest, published_at: published_at.toISOString() };
}

/**
 * Feature 24 migration order step 4 ("dual-read",
 * features/feature-24-locale-policy.md:320): a level code is this school's when
 * it is an active legacy grade level, or a level of the school's structure in
 * force on the school's calendar date. Step 5 drops the legacy read. Tenant AND
 * school predicates on both; a NULL-school grade level is never a wildcard.
 */
export async function schoolHasLevel(
  db: Db,
  tenantId: string,
  organizationId: string,
  code: string,
  now: Date,
): Promise<boolean> {
  const legacy = await db.grade_levels.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      code,
      is_active: true,
    },
    select: { id: true },
  });
  if (legacy) return true;
  const structure = await levelStructureInForce(
    db,
    tenantId,
    organizationId,
    tenantCalendarDate(await resolveTenantTimezone(db, tenantId), now),
  );
  return structure?.levels.some((level) => level.code === code) ?? false;
}

/**
 * A cohort lives in exactly one published period of this school, at a level of
 * this school (FR-005). A sibling school's period or level is simply not found.
 */
export async function assertCohortInputs(
  db: Db,
  tenantId: string,
  organizationId: string,
  dto: RecordBoundaryCohortPublishDto,
): Promise<void> {
  const period = await db.academic_calendar_versions.findFirst({
    where: {
      id: dto.calendar_version_id,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { status: true },
  });
  if (!period) throw academicVersionNotFound('Academic period');
  if (period.status !== 'published') {
    throw new DomainException(
      ErrorCode.ACADEMIC_PERIOD_NOT_PUBLISHED,
      'A cohort can only be placed in the published calendar version of its period.',
    );
  }
  if (
    !(await schoolHasLevel(
      db,
      tenantId,
      organizationId,
      dto.level_code,
      new Date(),
    ))
  ) {
    throw new DomainException(
      ErrorCode.ACADEMIC_COHORT_LEVEL_INVALID,
      'This level is not an active grade level of this school.',
      { level_code: dto.level_code },
    );
  }
}

/**
 * Active memberships of one cohort identity across all its versions. Existing
 * memberships keep the version they were created against, so capacity is counted
 * per identity, not per version.
 */
export async function activeCohortMembers(
  db: Db,
  tenantId: string,
  organizationId: string,
  cohortKey: string,
): Promise<number> {
  const versions = await db.academic_cohort_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      cohort_key: cohortKey,
    },
    select: { id: true },
    take: 1000,
  });
  return db.enrolment_memberships.count({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      cohort_version_id: { in: versions.map((v) => v.id) },
      status: 'active',
    },
  });
}

/** Current (published) cohorts of this school, cursor-paged by id. */
export async function listCohorts(
  db: Db,
  tenantId: string,
  organizationId: string,
  query: RecordBoundaryCohortListQueryDto,
) {
  const limit = Math.min(query.limit ?? 50, ACADEMIC_VERSION_PAGE_MAX);
  const rows = await db.academic_cohort_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
      ...(query.calendar_version_id
        ? { calendar_version_id: query.calendar_version_id }
        : {}),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: COHORT_SELECT,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const data = (hasMore ? rows.slice(0, limit) : rows).map(toCohortView);
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: await withClassDerivation(db, tenantId, organizationId, data),
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    },
  };
}

/** Every version of one cohort identity, newest first (history is never rewritten). */
export async function cohortHistory(
  db: Db,
  tenantId: string,
  organizationId: string,
  cohortKey: string,
): ReturnType<typeof withClassDerivation> {
  const rows = await db.academic_cohort_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      cohort_key: cohortKey,
    },
    select: COHORT_SELECT,
    orderBy: { version_no: 'desc' },
    take: ACADEMIC_VERSION_PAGE_MAX,
  });
  if (rows.length === 0) throw academicVersionNotFound('Cohort');
  return withClassDerivation(
    db,
    tenantId,
    organizationId,
    rows.map(toCohortView),
  );
}

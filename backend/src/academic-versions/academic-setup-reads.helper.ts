/**
 * Feature 31 FR-003.b and FR-001.b. Both reads resolve the same school the
 * academic writes use. Backend Prisma bypasses RLS, so every query is
 * predicated here.
 */
import { ConflictException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { fromDbDate, toDbDate } from './academic-version-common.helper';
import type {
  AcademicSetupListQueryDto,
  AcademicStaffChoicePageDto,
  AcademicStaffChoiceQueryDto,
  AcademicYearPageDto,
} from './dto/academic-setup-reads.dto';

const DEFAULT_PAGE = 50;
/** A record in one of these states is employed (as the import scope counts it). */
const LIVE_EMPLOYMENT = ['active', 'probation', 'on_leave'];
const logger = new Logger('authz.grant.denied');

export interface SetupActor {
  actorId: string;
  tenantId: string;
  scope: ActorOrganizationScope;
}

function page<T>(rows: T[], limit: number, cursorOf: (row: T) => string) {
  const data = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    pagination: 'LIVE_KEYSET' as const,
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? cursorOf(data[data.length - 1]) : null,
    },
  };
}

/**
 * Academic years carry no school column: they are the tenant's, and only its
 * standalone root school may create one, so only that school lists them.
 */
export async function listAcademicYears(
  prisma: PrismaService,
  { actorId, tenantId, scope }: SetupActor,
  query: AcademicSetupListQueryDto,
): Promise<AcademicYearPageDto> {
  const organizationId = await attendanceSchoolScope(
    prisma,
    actorId,
    tenantId,
    scope,
  );
  const root = await prisma.organizations.findFirst({
    where: {
      id: organizationId,
      tenant_id: tenantId,
      parent_organization_id: null,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
    select: { id: true },
  });
  if (!root) {
    logger.warn(
      'denied capability=BP-ACADEMIC-CALENDAR-001 reason=year-root-required',
    );
    throw new ConflictException({
      code: 'ACADEMIC_YEAR_GROUP_TENANT_UNSUPPORTED',
      message:
        'Academic years are available only at a standalone tenant root school.',
    });
  }
  const limit = query.limit ?? DEFAULT_PAGE;
  // The cursor is looked up inside the tenant: a foreign id is an unknown id.
  const cursor = query.after
    ? await prisma.academic_years.findFirst({
        where: { id: query.after, tenant_id: tenantId },
        select: { id: true, start_date: true },
      })
    : null;
  if (query.after && !cursor) return page([], limit, () => '');
  const rows = await prisma.academic_years.findMany({
    where: {
      tenant_id: tenantId,
      ...(cursor
        ? {
            OR: [
              { start_date: { lt: cursor.start_date } },
              { start_date: cursor.start_date, id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      start_date: true,
      end_date: true,
      is_current: true,
    },
    orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  return page(
    rows.map((year) => ({
      id: year.id,
      name: year.name,
      start_date: fromDbDate(year.start_date),
      end_date: fromDbDate(year.end_date),
      is_current: year.is_current,
    })),
    limit,
    (year) => year.id,
  );
}

/**
 * The staff of one school who may be named on the school date: the one answer
 * behind the choices read and every write that names a person from it.
 */
export function eligibleStaffWhere(
  tenantId: string,
  organizationId: string,
  today: Date,
): Prisma.staffWhereInput {
  return {
    tenant_id: tenantId,
    organization_id: organizationId,
    deleted_at: null,
    employment_status: { in: LIVE_EMPLOYMENT },
    AND: [
      {
        OR: [{ termination_date: null }, { termination_date: { gte: today } }],
      },
      {
        OR: [{ resignation_date: null }, { resignation_date: { gte: today } }],
      },
      {
        OR: [
          { contract_end_date: null },
          { contract_end_date: { gte: today } },
        ],
      },
    ],
  };
}

export async function listStaffChoices(
  prisma: PrismaService,
  { actorId, tenantId, scope }: SetupActor,
  query: AcademicStaffChoiceQueryDto,
): Promise<AcademicStaffChoicePageDto> {
  const organizationId = await attendanceSchoolScope(
    prisma,
    actorId,
    tenantId,
    scope,
  );
  const limit = query.limit ?? DEFAULT_PAGE;
  const today = toDbDate(await resolveTenantLocalDate(prisma, tenantId));
  const live = eligibleStaffWhere(tenantId, organizationId, today);
  // The cursor is looked up inside the school: a foreign id is an unknown id.
  if (
    query.after &&
    !(await prisma.staff.findFirst({
      where: { ...live, id: query.after },
      select: { id: true },
    }))
  )
    return page([], limit, () => '');
  const rows = await prisma.staff.findMany({
    where: {
      ...live,
      ...(query.after ? { id: { gt: query.after } } : {}),
      ...(query.q
        ? {
            profiles: {
              is: {
                tenant_id: tenantId,
                full_name: {
                  contains: query.q,
                  mode: 'insensitive' as const,
                },
              },
            },
          }
        : {}),
    },
    select: { id: true, profile_id: true },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const names = await prisma.profiles.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: rows.flatMap((row) => row.profile_id ?? []) },
    },
    select: { id: true, full_name: true },
    take: limit + 1,
  });
  const nameOf = new Map(names.map((row) => [row.id, row.full_name]));
  return page(
    rows.map((row) => ({
      id: row.id,
      display_name: (row.profile_id && nameOf.get(row.profile_id)) || null,
    })),
    limit,
    (row) => row.id,
  );
}

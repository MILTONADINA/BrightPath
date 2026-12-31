import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';
import { eligibleStaffWhere } from './academic-setup-reads.helper';
import { fromDbDate, toDbDate } from './academic-version-common.helper';
import type { RecordBoundaryChoiceQueryDto } from './dto/record-boundary-choices.dto';

const DEFAULT_PAGE = 25;

/** Keyset page by id: one extra row says whether another page exists. */
function pageArgs(query: RecordBoundaryChoiceQueryDto) {
  const limit = query.limit ?? DEFAULT_PAGE;
  return {
    limit,
    after: query.cursor ? { id: { gt: query.cursor } } : {},
    orderBy: { id: 'asc' as const },
    take: limit + 1,
  };
}

function page<R extends { id: string }, V>(
  rows: R[],
  limit: number,
  view: (row: R) => V,
) {
  const hasMore = rows.length > limit;
  const kept = rows.slice(0, limit);
  return {
    data: kept.map(view),
    pagination: 'LIVE_KEYSET' as const,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? kept[kept.length - 1].id : null,
    },
  };
}

/**
 * The tenant's academic years, each with the calendar version this school has
 * published for it (B1229-AC1). Years carry no school; calendars do.
 */
export async function listYearChoices(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  query: RecordBoundaryChoiceQueryDto,
) {
  const { limit, after, orderBy, take } = pageArgs(query);
  const years = await prisma.academic_years.findMany({
    where: { tenant_id: tenantId, ...after },
    select: { id: true, name: true, start_date: true, end_date: true },
    orderBy,
    take,
  });
  const published = await prisma.academic_calendar_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
      academic_year_id: { in: years.map((year) => year.id) },
    },
    select: { id: true, academic_year_id: true, version_no: true },
    // One published version per year and school, so the page bounds it.
    take,
  });
  const byYear = new Map(
    published.map((row) => [
      row.academic_year_id,
      { id: row.id, version_no: row.version_no },
    ]),
  );
  return page(years, limit, (year) => ({
    id: year.id,
    name: year.name,
    start_date: fromDbDate(year.start_date),
    end_date: fromDbDate(year.end_date),
    published_calendar: byYear.get(year.id) ?? null,
  }));
}

/** This school's staff as id, staff number and name only (B1229-AC2). */
export async function listStaffChoices(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  query: RecordBoundaryChoiceQueryDto,
) {
  const { limit, after, orderBy, take } = pageArgs(query);
  const today = toDbDate(await resolveTenantLocalDate(prisma, tenantId));
  const rows = await prisma.staff.findMany({
    where: {
      // Only the people the assignment write accepts on the school date.
      ...eligibleStaffWhere(tenantId, organizationId, today),
      tenant_id: tenantId,
      ...after,
    },
    select: {
      id: true,
      staff_number: true,
      users: {
        select: { tenant_id: true, first_name: true, last_name: true },
      },
    },
    orderBy,
    take,
  });
  return page(rows, limit, (row) => ({
    id: row.id,
    staff_number: row.staff_number,
    // The user relation is not keyed on tenant: another tenant's row names nobody.
    name:
      row.users.tenant_id && row.users.tenant_id !== tenantId
        ? 'Name unavailable'
        : `${row.users.first_name} ${row.users.last_name}`.trim(),
  }));
}

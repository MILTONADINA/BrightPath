import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  readTvetCursor,
  tvetCursorPage,
  tvetPageLimit,
  TvetPageQuery,
} from './tvet-catalog-pagination.helper';
import {
  optionalPlacementOrganizationWhere,
  TvetOrganizationCaller,
} from './tvet-organization-scope.helper';
import {
  governedPlacementRows,
  governedPlacementSchools,
} from './tvet-placement-record-read.helper';

const newestFirst = (
  a: { start_date: Date; id: string },
  b: { start_date: Date; id: string },
) => b.start_date.getTime() - a.start_date.getTime() || (a.id < b.id ? 1 : -1);

/** Liaison dashboard "Placements" tab. Schools without a published placement
 * record keep the legacy rows; schools with one are listed from their
 * attachments (feature 92 FR-019). */
export async function listTvetPlacements(
  prisma: PrismaService,
  tenantId: string,
  status?: string,
  page?: TvetPageQuery,
  caller?: TvetOrganizationCaller,
  at: Date = new Date(),
) {
  const limit = tvetPageLimit(page);
  const where: Prisma.attachment_placementsWhereInput = {
    tenant_id: tenantId,
    ...(status ? { status } : {}),
    ...optionalPlacementOrganizationWhere(caller),
  };
  const and: Prisma.attachment_placementsWhereInput[] = [];
  const cursor = readTvetCursor(page?.after, 'placements');
  if (cursor) {
    const startDate = new Date(cursor.startDate);
    and.push({ OR: [
      { start_date: { lt: startDate } },
      { start_date: startDate, id: { lt: cursor.id } },
    ] }); // prettier-ignore
  }
  const scope = caller?.organizationScope;
  const schools = await governedPlacementSchools(
    prisma,
    tenantId,
    !scope || scope.tenantWide ? null : [...scope.organizationIds],
    at,
  );
  if (schools.length)
    and.push({ students: { organization_id: { notIn: schools } } });
  if (and.length) where.AND = and;
  const legacy = await prisma.attachment_placements.findMany({
    where,
    select: {
      id: true,
      status: true,
      start_date: true,
      end_date: true,
      created_at: true,
      students: { select: { id: true, first_name: true, last_name: true } },
      industry_partners: { select: { id: true, company_name: true } },
    },
    orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  const governed = schools.length
    ? await governedPlacementRows(
        prisma,
        tenantId,
        schools,
        { status, cursor: cursor ?? undefined, take: limit + 1 },
        at,
      )
    : [];
  const rows = governed.length
    ? [...legacy, ...governed].sort(newestFirst).slice(0, limit + 1)
    : legacy;
  return tvetCursorPage(rows, limit, 'placements', (row) => ({
    startDate: row.start_date.toISOString(),
    id: row.id,
  }));
}

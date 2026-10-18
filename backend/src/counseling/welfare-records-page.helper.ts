import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { WelfareRecordsQueryDto } from './dto/welfare-records-query.dto';
import type { WelfareRow } from './counseling.helpers';
import { requireCounselingScope } from './counseling-organization-scope.helper';

interface WelfarePageRows {
  rows: WelfareRow[];
  total: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export async function loadScopedWelfarePage(
  prisma: PrismaService,
  tenantId: string,
  actorScope: ActorOrganizationScope | undefined,
  query: WelfareRecordsQueryDto,
): Promise<WelfarePageRows> {
  const scope = requireCounselingScope(actorScope);
  const organizationFilter = scope.tenantWide
    ? Prisma.empty
    : Prisma.sql`AND s.organization_id IN (${Prisma.join(
        scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
      )})`;
  const studentFilter = query.studentId
    ? Prisma.sql`AND wr.student_id = ${query.studentId}::uuid`
    : Prisma.empty;
  const statusFilter = query.status
    ? Prisma.sql`AND wr.status = ${query.status}`
    : Prisma.empty;
  const severityFilter = query.severity
    ? Prisma.sql`AND wr.severity = ${query.severity}`
    : Prisma.empty;
  const search = query.search?.trim();
  const searchFilter = search
    ? Prisma.sql`AND (
        wr.description ILIKE ${`%${search}%`} OR
        wr.category ILIKE ${`%${search}%`} OR
        s.first_name ILIKE ${`%${search}%`} OR
        s.last_name ILIKE ${`%${search}%`} OR
        s.admission_number ILIKE ${`%${search}%`}
      )`
    : Prisma.empty;
  const base = Prisma.sql`
    FROM public.welfare_records wr
    JOIN public.students s
      ON s.id = wr.student_id AND s.tenant_id = ${tenantId}::uuid
    WHERE wr.tenant_id = ${tenantId}::uuid
      ${organizationFilter}
      ${studentFilter}
      ${statusFilter}
      ${severityFilter}
      ${searchFilter}
  `;
  if (query.cursor) {
    const anchor = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT wr.id ${base} AND wr.id = ${query.cursor}::uuid LIMIT 1
    `);
    if (anchor.length !== 1)
      throw new BadRequestException('Invalid welfare cursor');
  }
  const cursorFilter = query.cursor
    ? Prisma.sql`AND (wr.created_at, wr.id) < (
        SELECT anchor.created_at, anchor.id
        FROM public.welfare_records anchor
        WHERE anchor.id = ${query.cursor}::uuid
          AND anchor.tenant_id = ${tenantId}::uuid
      )`
    : Prisma.empty;
  const limit = query.limit ?? 100;
  const [fetched, totals] = await Promise.all([
    prisma.$queryRaw<WelfareRow[]>(Prisma.sql`
      SELECT wr.id, wr.tenant_id, wr.student_id, wr.category, wr.severity,
             wr.description, wr.status, wr.reported_by, wr.reported_at,
             wr.resolved_at, wr.resolved_by, wr.created_at, wr.updated_at
      ${base}
      ${cursorFilter}
      ORDER BY wr.created_at DESC, wr.id DESC
      LIMIT ${limit + 1}
    `),
    prisma.$queryRaw<{ total: number }[]>(Prisma.sql`
      SELECT COUNT(*)::int AS total ${base}
    `),
  ]);
  const hasMore = fetched.length > limit;
  const rows = hasMore ? fetched.slice(0, limit) : fetched;
  return {
    rows,
    total: totals[0]?.total ?? 0,
    limit,
    hasMore,
    nextCursor: hasMore ? (rows.at(-1)?.id ?? null) : null,
  };
}

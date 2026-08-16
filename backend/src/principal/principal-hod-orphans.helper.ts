import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrphanedHod } from './principal.service';

export interface OrphanedHodPage {
  items: OrphanedHod[];
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
}

interface OrphanedHodRow extends OrphanedHod {
  user_id: string;
}

export async function loadOrphanedHods(
  prisma: PrismaService,
  tenantId: string,
  query: { cursor?: string; limit?: number } = {},
): Promise<OrphanedHodPage> {
  if (!tenantId) {
    return { items: [], total: 0, hasMore: false, nextCursor: null };
  }
  const limit = Math.min(query.limit ?? 100, 100);
  const cursor = query.cursor
    ? Prisma.sql`AND hr.user_id > ${query.cursor}::uuid`
    : Prisma.empty;
  const [rows, totals] = await Promise.all([
    prisma.$queryRaw<OrphanedHodRow[]>(Prisma.sql`
      WITH hod_role_users AS (
        SELECT DISTINCT ur.user_id
        FROM public.user_roles ur
        WHERE ur.tenant_id = ${tenantId}::uuid
          AND ur.role IN ('hod', 'hod_tvet')
      )
      SELECT hr.user_id,
             COALESCE(p.full_name, '') AS full_name,
             COALESCE(p.email, '') AS email,
             s.staff_number AS employee_number
      FROM hod_role_users hr
      LEFT JOIN public.profiles p
        ON p.id = hr.user_id AND p.tenant_id = ${tenantId}::uuid
      LEFT JOIN public.staff s
        ON s.user_id = hr.user_id AND s.tenant_id = ${tenantId}::uuid
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.hod_assignments ha
        WHERE ha.tenant_id = ${tenantId}::uuid
          AND ha.user_id = hr.user_id
          AND ha.end_date IS NULL
      )
      ${cursor}
      ORDER BY hr.user_id
      LIMIT ${limit + 1}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COUNT(DISTINCT ur.user_id)::bigint AS total
      FROM public.user_roles ur
      WHERE ur.tenant_id = ${tenantId}::uuid
        AND ur.role IN ('hod', 'hod_tvet')
        AND NOT EXISTS (
          SELECT 1
          FROM public.hod_assignments ha
          WHERE ha.tenant_id = ${tenantId}::uuid
            AND ha.user_id = ur.user_id
            AND ha.end_date IS NULL
        )
    `),
  ]);
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).map((row) => ({
    user_id: row.user_id,
    full_name: row.full_name,
    email: row.email,
    employee_number: row.employee_number ?? undefined,
  }));
  return {
    items,
    total: Number(totals[0]?.total ?? 0),
    hasMore,
    nextCursor: hasMore ? (items.at(-1)?.user_id ?? null) : null,
  };
}

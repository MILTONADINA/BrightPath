import { Prisma } from '@prisma/client';
import {
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';

type TicketRow = Record<string, unknown> & {
  id: string;
  created_at: Date | string | null;
};

export async function listSupportTicketPage(
  prisma: PrismaService,
  query: { limit?: number; after?: string; status?: string; search?: string },
) {
  const limit = Math.min(Math.max(1, Number(query.limit) || 50), 100);
  const take = limit + 1;
  const cursor = decodeCreatedAtCursor(query.after);
  const clauses: Prisma.Sql[] = [];
  const pattern = `%${query.search}%`;
  if (query.status) clauses.push(Prisma.sql`st.status = ${query.status}`);
  if (query.search) {
    clauses.push(Prisma.sql`(
      st.subject ILIKE ${pattern}
      OR COALESCE(st.description, '') ILIKE ${pattern}
      OR COALESCE(t.name, '') ILIKE ${pattern}
    )`);
  }
  if (cursor) {
    const boundary = cursor.inclusive
      ? Prisma.sql`(
          (cursor_row.created_at IS NULL AND st.created_at IS NULL AND st.id <= cursor_row.id)
          OR (cursor_row.created_at IS NOT NULL AND (
            st.created_at IS NULL OR (st.created_at, st.id) <= (cursor_row.created_at, cursor_row.id)
          ))
        )`
      : Prisma.sql`(
          (cursor_row.created_at IS NULL AND st.created_at IS NULL AND st.id < cursor_row.id)
          OR (cursor_row.created_at IS NOT NULL AND (
            st.created_at IS NULL OR (st.created_at, st.id) < (cursor_row.created_at, cursor_row.id)
          ))
        )`;
    // API-PAGE-AC-002: platform-wide list, so the cursor row's scope is the
    // search alone. Status is a row state: a ticket may change it between pages.
    const searched = query.search
      ? Prisma.sql`AND (
          cursor_row.subject ILIKE ${pattern}
          OR COALESCE(cursor_row.description, '') ILIKE ${pattern}
          OR COALESCE(cursor_tenant.name, '') ILIKE ${pattern}
        )`
      : Prisma.empty;
    clauses.push(Prisma.sql`EXISTS (
      SELECT 1 FROM support_tickets cursor_row
      LEFT JOIN tenants cursor_tenant ON cursor_tenant.id = cursor_row.tenant_id
      WHERE cursor_row.id = CAST(${cursor.id} AS uuid)
        ${searched}
        AND ${boundary}
    )`);
  }
  const where = clauses.length
    ? Prisma.sql`WHERE ${Prisma.join(clauses, ' AND ')}`
    : Prisma.empty;
  const countClauses = clauses.filter(
    (_, index) => index < clauses.length - (cursor ? 1 : 0),
  );
  const countWhere = countClauses.length
    ? Prisma.sql`WHERE ${Prisma.join(countClauses, ' AND ')}`
    : Prisma.empty;

  const [rows, totals, aggregates] = await Promise.all([
    prisma.$queryRaw<TicketRow[]>(Prisma.sql`
      SELECT st.*, t.name AS tenant_name
      FROM support_tickets st
      LEFT JOIN tenants t ON t.id = st.tenant_id
      ${where}
      ORDER BY st.created_at DESC NULLS LAST, st.id DESC
      LIMIT ${take}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COUNT(*) AS total
      FROM support_tickets st
      LEFT JOIN tenants t ON t.id = st.tenant_id
      ${countWhere}
    `),
    prisma.$queryRaw<
      Array<{
        total: bigint;
        open: bigint;
        in_progress: bigint;
        resolved: bigint;
      }>
    >(Prisma.sql`
      SELECT COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'open') AS open,
        COUNT(*) FILTER (WHERE status = 'in_progress') AS in_progress,
        COUNT(*) FILTER (WHERE status IN ('resolved', 'closed')) AS resolved
      FROM support_tickets
    `),
  ]);
  const counts = aggregates[0];
  return {
    ...toCursorPage(rows, limit, Number(totals[0]?.total ?? 0)),
    aggregates: {
      total: Number(counts?.total ?? 0),
      open: Number(counts?.open ?? 0),
      inProgress: Number(counts?.in_progress ?? 0),
      resolved: Number(counts?.resolved ?? 0),
    },
  };
}

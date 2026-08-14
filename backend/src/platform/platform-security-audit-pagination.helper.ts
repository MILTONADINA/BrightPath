import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';

type AuditCursorRow = Record<string, unknown> & {
  id: string;
  created_at: Date | string | null;
};

export async function listSecurityAuditPage(
  prisma: PrismaService,
  logger: Logger,
  limit = 100,
  after?: string,
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100);
  const cursor = decodeCreatedAtCursor(after);
  const take = safeLimit + 1;
  try {
    // Cursor convention is explicit: v3 names the first UNRETURNED row and is
    // inclusive; legacy v1/v2 name the last RETURNED row and are exclusive.
    // Keep both tuple arms aligned so nullable and non-null timestamps cannot
    // disagree at a page boundary.
    const boundaryComparison = cursor?.inclusive
      ? Prisma.sql`(
          (
            cursor_row.created_at IS NULL
            AND audit_logs.created_at IS NULL
            AND audit_logs.id <= cursor_row.id
          )
          OR (
            cursor_row.created_at IS NOT NULL
            AND (
              audit_logs.created_at IS NULL
              OR (audit_logs.created_at, audit_logs.id)
                <= (cursor_row.created_at, cursor_row.id)
            )
          )
        )`
      : Prisma.sql`(
          (
            cursor_row.created_at IS NULL
            AND audit_logs.created_at IS NULL
            AND audit_logs.id < cursor_row.id
          )
          OR (
            cursor_row.created_at IS NOT NULL
            AND (
              audit_logs.created_at IS NULL
              OR (audit_logs.created_at, audit_logs.id)
                < (cursor_row.created_at, cursor_row.id)
            )
          )
        )`;
    const cursorSql = cursor
      ? Prisma.sql`WHERE EXISTS (
          SELECT 1
          FROM audit_logs AS cursor_row
          WHERE cursor_row.id = CAST(${cursor.id} AS uuid)
            AND ${boundaryComparison}
        )`
      : Prisma.empty;
    const [rows, totals] = await Promise.all([
      prisma.$queryRaw<AuditCursorRow[]>(Prisma.sql`
        SELECT * FROM audit_logs
        ${cursorSql}
        ORDER BY created_at DESC NULLS LAST, id DESC
        LIMIT ${take}
      `),
      prisma.$queryRaw<Array<{ total: bigint }>>`
        SELECT COUNT(*) AS total FROM audit_logs
      `,
    ]);
    return toCursorPage(rows, safeLimit, Number(totals[0]?.total ?? 0));
  } catch (error) {
    logger.error(
      'getSecurityAuditLogs raw query failed, falling back to ORM',
      (error as Error)?.message || error,
    );
    const [rows, total] = await Promise.all([
      prisma.audit_log_entries.findMany({
        where: {},
        ...createdAtCursorArgs(cursor),
        take,
        orderBy: [
          { created_at: { sort: 'desc', nulls: 'last' } },
          { id: 'desc' },
        ],
      }),
      prisma.audit_log_entries.count(),
    ]);
    return toCursorPage(rows, safeLimit, total);
  }
}

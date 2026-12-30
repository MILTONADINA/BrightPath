import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { labelSecurityAuditRow } from '../audit/audit-read-scope.helper';

type SecurityAuditCursorRow = Record<string, unknown> & {
  id: string;
  created_at: Date | string | null;
  assertion_class: string | null;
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
            AND sae.created_at IS NULL
            AND sae.id <= cursor_row.id
          )
          OR (
            cursor_row.created_at IS NOT NULL
            AND (
              sae.created_at IS NULL
              OR (sae.created_at, sae.id)
                <= (cursor_row.created_at, cursor_row.id)
            )
          )
        )`
      : Prisma.sql`(
          (
            cursor_row.created_at IS NULL
            AND sae.created_at IS NULL
            AND sae.id < cursor_row.id
          )
          OR (
            cursor_row.created_at IS NOT NULL
            AND (
              sae.created_at IS NULL
              OR (sae.created_at, sae.id)
                < (cursor_row.created_at, cursor_row.id)
            )
          )
        )`;
    const cursorSql = cursor
      ? Prisma.sql`WHERE EXISTS (
          SELECT 1
          FROM security_audit_events AS cursor_row
          WHERE cursor_row.id = CAST(${cursor.id} AS uuid)
            AND ${boundaryComparison}
        )`
      : Prisma.empty;
    const [rows, totals] = await Promise.all([
      prisma.$queryRaw<SecurityAuditCursorRow[]>(Prisma.sql`
        SELECT sae.id, sae.tenant_id, sae.user_id, sae.event_type,
               sae.severity, sae.description, sae.ip_address, sae.user_agent,
               sae.metadata, sae.resolved, sae.created_at, sae.assertion_class,
               auth_user.email AS user_email
        FROM security_audit_events AS sae
        LEFT JOIN auth.users AS auth_user ON auth_user.id = sae.user_id
        ${cursorSql}
        ORDER BY sae.created_at DESC NULLS LAST, sae.id DESC
        LIMIT ${take}
      `),
      prisma.$queryRaw<Array<{ total: bigint }>>`
        SELECT COUNT(*) AS total FROM security_audit_events
      `,
    ]);
    const page = toCursorPage(rows, safeLimit, Number(totals[0]?.total ?? 0));
    // FR-011/FR-013 (feature 78): every row carries a visible evidence label.
    return {
      ...page,
      data: page.data.map((row) => labelSecurityAuditRow(row)),
    };
  } catch (error) {
    logger.error(
      'getSecurityAuditLogs canonical security-event query failed',
      (error as Error)?.message || error,
    );
    throw error;
  }
}

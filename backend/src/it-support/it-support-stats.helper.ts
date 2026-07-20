import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface TicketStatCounts {
  openTickets: number;
  resolvedToday: number;
  criticalIssues: number;
}

/**
 * Aggregate IT-ticket counts DB-side over the FULL set.
 *
 * Tickets live one row per ticket in tenant_settings
 * (setting_category LIKE 'it_ticket_%'), with status/priority/resolved_at
 * inside the settings JSONB. A capped, unordered findMany page silently
 * under-counts past the cap, so the buckets are computed with COUNT(*) FILTER
 * jsonb-path predicates instead.
 *
 * `todayStart` is the tenant-LOCAL day start (R75), computed by the caller so
 * the timezone logic stays in one place, and bound here as a timestamptz param
 * for the "resolved today" bucket. All values are bound parameters; the
 * 'it_ticket_%' prefix is a fixed literal. `resolved_at <> ''` guards the
 * timestamptz cast against a blank value (a NULL/absent key yields NULL and is
 * excluded), matching the prior JS `new Date('') >= today === false` semantics.
 */
export async function countTicketStats(
  prisma: PrismaService,
  tenantId: string,
  todayStart: Date,
): Promise<TicketStatCounts> {
  const rows = await prisma.$queryRaw<
    Array<{ open: bigint; resolved_today: bigint; critical: bigint }>
  >(Prisma.sql`
    SELECT
      COUNT(*) FILTER (
        WHERE settings->>'status' IN ('open', 'in_progress')
      ) AS open,
      COUNT(*) FILTER (
        WHERE settings->>'status' = 'resolved'
          AND settings->>'resolved_at' <> ''
          AND (settings->>'resolved_at')::timestamptz >= ${todayStart}
      ) AS resolved_today,
      COUNT(*) FILTER (
        WHERE settings->>'priority' = 'critical'
          -- R72: an in_progress critical ticket is still unresolved — match the
          -- 'open' bucket above, else a critical ticket a technician started
          -- working silently drops out of the Critical Issues KPI (shows 0).
          AND settings->>'status' IN ('open', 'in_progress')
      ) AS critical
    FROM tenant_settings
    WHERE tenant_id = ${tenantId}
      AND setting_category LIKE 'it_ticket_%'
  `);
  const counts = rows[0] ?? { open: 0n, resolved_today: 0n, critical: 0n };
  return {
    openTickets: Number(counts.open) || 0,
    resolvedToday: Number(counts.resolved_today) || 0,
    criticalIssues: Number(counts.critical) || 0,
  };
}

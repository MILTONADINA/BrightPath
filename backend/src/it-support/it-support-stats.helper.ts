import { Prisma } from '@prisma/client';
import type { IctCapabilityScope } from '../common/capabilities/ict-support.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { ICT_TICKET_OPEN_STATUSES } from './dto/ict-ticket-vocabulary';
import { leafScopeWhere } from './tickets/ict-ticket-access.helper';

export interface TicketStatCounts {
  openTickets: number;
  resolvedToday: number;
  criticalIssues: number;
}

/**
 * Dashboard ticket counts, computed DB-side (COUNT) over the FULL scoped set:
 * tenant AND leaf in the caller's ict.ticket.read grant. Never over a capped
 * page. `todayStart` is the tenant-LOCAL day start (R75), computed by the
 * caller. An empty grant scope counts nothing.
 */
export async function countTicketStats(
  prisma: PrismaService,
  tenantId: string,
  todayStart: Date,
  scope: IctCapabilityScope,
): Promise<TicketStatCounts> {
  const leaf = leafScopeWhere(scope);
  if (!leaf) return { openTickets: 0, resolvedToday: 0, criticalIssues: 0 };
  const base: Prisma.ict_support_ticketsWhereInput = {
    tenant_id: tenantId,
    AND: [leaf],
  };
  const open = { in: [...ICT_TICKET_OPEN_STATUSES] };
  const [openTickets, resolvedToday, criticalIssues] = await Promise.all([
    prisma.ict_support_tickets.count({ where: { ...base, status: open } }),
    prisma.ict_support_tickets.count({
      where: { ...base, status: 'resolved', resolved_at: { gte: todayStart } },
    }),
    // R72: an in_progress critical ticket is still unresolved.
    prisma.ict_support_tickets.count({
      where: { ...base, priority: 'critical', status: open },
    }),
  ]);
  return { openTickets, resolvedToday, criticalIssues };
}

/**
 * Active device count over the full scoped set (tenant AND leaf in the
 * caller's ict.inventory.read grant). The `ict_devices` table and its status
 * vocabulary belong to group g2 (devices/); this counts rows whose status is
 * 'active'. Returns null when the caller holds no inventory read grant, so the
 * dashboard never implies a device count it is not entitled to.
 */
export async function countActiveDevices(
  prisma: PrismaService,
  tenantId: string,
  scope: IctCapabilityScope,
): Promise<number | null> {
  if (!scope.tenantWide && scope.organizationIds.length === 0) return null;
  const leafSql = scope.tenantWide
    ? Prisma.empty
    : Prisma.sql`AND organization_id IN (${Prisma.join(
        scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
      )})`;
  const rows = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
    SELECT COUNT(*) AS count
    FROM public.ict_devices
    WHERE tenant_id = ${tenantId}::uuid
      AND status = 'active'
      ${leafSql}
  `);
  return Number(rows[0]?.count ?? 0);
}

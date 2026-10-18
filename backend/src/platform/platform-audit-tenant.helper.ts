import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

const logger = new Logger('PlatformAuditTenant');

type TenantRow = { tenant_id: string | null };

/**
 * support_tickets.tenant_id is nullable, so the owning tenant is read from the
 * row itself. Returns null when the row, the column value or the optional table
 * is absent; callers must not substitute ''.
 */
export async function findSupportTicketTenantId(
  prisma: PrismaService,
  id: string,
): Promise<string | null> {
  try {
    const rows = await prisma.$queryRaw<TenantRow[]>`
      SELECT tenant_id::text AS tenant_id FROM support_tickets WHERE id = ${id}::uuid
    `;
    return rows?.[0]?.tenant_id ?? null;
  } catch (error) {
    logger.warn(
      `support ticket tenant lookup failed: ${(error as Error).message}`,
    );
    return null;
  }
}

/** scheduled_jobs.tenant_id is nullable; same contract as the ticket lookup. */
export async function findScheduledJobTenantId(
  prisma: PrismaService,
  id: string,
): Promise<string | null> {
  try {
    const rows = await prisma.$queryRaw<TenantRow[]>`
      SELECT tenant_id::text AS tenant_id FROM scheduled_jobs WHERE id = ${id}::uuid
    `;
    return rows?.[0]?.tenant_id ?? null;
  } catch (error) {
    logger.warn(
      `scheduled job tenant lookup failed: ${(error as Error).message}`,
    );
    return null;
  }
}

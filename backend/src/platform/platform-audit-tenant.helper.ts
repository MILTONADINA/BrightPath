import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

const logger = new Logger('PlatformAuditTenant');

/**
 * The lookup runs AFTER the mutation committed, so it cannot fail the request
 * (a 5xx would invite a retry of a write that already landed). It must still
 * not be silent: a missing relation is "no tenant"; any other DB error means
 * the audit row for a committed change is lost, which is an error, not a warn.
 */
function reportLookupFailure(what: string, error: Error): void {
  const missing = /does not exist|undefined_table|42P01/i.test(error.message);
  const message = `${what} tenant lookup failed: ${error.message}`;
  if (missing) logger.warn(message);
  else logger.error(`${message}; audit row for a committed change is LOST`);
}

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
    reportLookupFailure('support ticket', error as Error);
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
    reportLookupFailure('scheduled job', error as Error);
    return null;
  }
}

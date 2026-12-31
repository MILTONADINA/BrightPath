import type { PrismaService } from '../prisma/prisma.service';

/**
 * J083 / decision Q1: auth.audit_log_entries is provider-owned history, not
 * the application audit producer. This adapter deliberately accepts no write
 * capability. It preserves the existing read contract; it does not establish
 * disclosure authorization or completeness of application audit facts.
 */
export type ProviderAuthAuditReader = Pick<
  PrismaService['audit_log_entries'],
  'findMany'
>;

export function readProviderAuthAudit(
  reader: ProviderAuthAuditReader,
  limit = 100,
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100);
  return reader.findMany({
    orderBy: { created_at: 'desc' },
    take: safeLimit,
  });
}

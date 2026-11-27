import type { Prisma } from '@prisma/client';

/**
 * LB-08-RETENTION: no retention period is defaulted in code. The period is
 * read from the latest approved versioned policy row; when none exists the
 * worker refuses to purge by age or to promise any retention horizon.
 */
export async function currentRetentionPolicy(
  tx: Pick<Prisma.TransactionClient, 'webhook_retention_policies'>,
): Promise<{
  version: number;
  outbox_retention_days: number;
  history_retention_days: number;
} | null> {
  return tx.webhook_retention_policies.findFirst({
    where: { approved_at: { not: null } },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      outbox_retention_days: true,
      history_retention_days: true,
    },
  });
}

/** Terminal delivery states eligible for history purge. */
export const WEBHOOK_TERMINAL_STATES = ['DELIVERED', 'FAILED', 'CANCELLED'];

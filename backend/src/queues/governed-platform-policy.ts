import type { Prisma } from '@prisma/client';
import type { Family } from './governed-standing.guard';
import type { Version } from './governed-store.helper';

/** Publish to the tables the purge workers already consult. The family lock
 * serializes allocation with every other publisher, including on first use. */
export async function applyRetention(
  tx: Prisma.TransactionClient,
  family: Family,
  row: Version,
) {
  if (!row.first || !row.second) throw new Error('Missing retention periods');
  if (family === 'webhook-retention') {
    const last = await tx.webhook_retention_policies.findFirst({
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    await tx.webhook_retention_policies.create({
      data: {
        version: (last?.version ?? 0) + 1,
        outbox_retention_days: row.first,
        history_retention_days: row.second,
        decision_ref: row.reason,
        approved_at: new Date(),
      },
    });
  } else {
    const last = await tx.job_retention_policies.findFirst({
      where: { queue: row.subject },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    await tx.job_retention_policies.create({
      data: {
        queue: row.subject,
        version: (last?.version ?? 0) + 1,
        completed_retention_days: row.first,
        terminal_retention_days: row.second,
        effective_at: new Date(),
        reason: row.reason,
        created_by: row.author,
      },
    });
  }
}

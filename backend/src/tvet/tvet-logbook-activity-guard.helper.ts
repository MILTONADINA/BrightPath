import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertPlacementActivityOpen } from './tvet-placement-case-activity.helper';

/**
 * feature-92 FR-017: the learner log-entry operations that count as new
 * placement activity. Each is refused on a suspended or terminated placement
 * by assertPlacementActivityOpen with PLACEMENT.SITE.SUSPENDED (409) and the
 * human recovery route (emergency, transfer, review or an explicit incomplete
 * outcome). A duplicate replay of an entry the server already stores returns
 * the stored version from the sync path before this check (no new write).
 */
export const LOG_ENTRY_ACTIVITY = {
  create: 'placement.log_entry.create',
  update: 'placement.log_entry.update',
  sync: 'placement.log_entry.sync',
} as const;

export type LogEntryActivity =
  (typeof LOG_ENTRY_ACTIVITY)[keyof typeof LOG_ENTRY_ACTIVITY];

/**
 * Stop a learner log-entry write when its placement is stopped. Callers pass
 * the tenant from the authenticated context and the placement id the server
 * already resolved under tenant + school scope (never a client-asserted
 * status). A missing placement id fails closed. Must run before any write.
 */
export async function assertLogbookActivityOpen(
  prisma: PrismaService,
  args: {
    tenantId: string;
    placementId: string | null | undefined;
    operation: LogEntryActivity;
  },
): Promise<void> {
  if (!args.tenantId || !args.placementId) {
    throw new NotFoundException('Attachment not found');
  }
  await assertPlacementActivityOpen(prisma, {
    tenantId: args.tenantId,
    placementId: args.placementId,
    operation: args.operation,
  });
}

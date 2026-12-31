import { Prisma } from '@prisma/client';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  EventFeedPrincipal,
  EventFeedReader,
  EventFeedRow,
} from './event-feed.types';

export const EVENT_FEED_SCAN_LIMIT = 101;
const EVENT_FEED_MIGRATION = PENDING_MIGRATION.DURABLE_REALTIME_EVENT_FEED;

function untargetedScopeWhere(
  reader: EventFeedReader,
  roleRows: readonly ActorRoleRow[],
) {
  // A grant-only reader sees the granted schools' rows, never tenant-wide.
  const scope = reader.teacherSchools
    ? { tenantWide: false, organizationIds: [...reader.teacherSchools] }
    : scopeFromRoleRows(roleRows);
  if (scope.tenantWide) return { user_id: null };
  return {
    user_id: null,
    OR: [
      { organization_id: null },
      { organization_id: { in: scope.organizationIds } },
    ],
  };
}

export function eventVisibilityWhere(
  principal: EventFeedReader,
  roleRows: readonly ActorRoleRow[],
): Prisma.realtime_eventsWhereInput {
  return {
    OR: [
      { user_id: principal.userId },
      untargetedScopeWhere(principal, roleRows),
    ],
  };
}

export async function currentEventHead(
  prisma: PrismaService,
  tenantId: string,
): Promise<bigint> {
  return requireAppliedSchema(
    'Durable realtime event feed',
    EVENT_FEED_MIGRATION,
    async () => {
      const row = await prisma.realtime_events.findFirst({
        where: { tenant_id: tenantId },
        select: { cursor: true },
        orderBy: { cursor: 'desc' },
      });
      // Read the retention watermark second. Cleanup deletes rows and advances
      // the watermark in one transaction, so this order can observe either the
      // old head or the new watermark, never manufacture a cursor behind both.
      const prunedThrough = await currentPrunedThroughCursor(prisma, tenantId);
      const rowHead = row?.cursor ?? 0n;
      return rowHead > prunedThrough ? rowHead : prunedThrough;
    },
  );
}

export async function currentPrunedThroughCursor(
  prisma: PrismaService,
  tenantId: string,
): Promise<bigint> {
  return requireAppliedSchema(
    'Durable realtime event feed',
    EVENT_FEED_MIGRATION,
    async () => {
      const row = await prisma.realtime_event_retention.findUnique({
        where: { tenant_id: tenantId },
        select: { pruned_through_cursor: true },
      });
      return row?.pruned_through_cursor ?? 0n;
    },
  );
}

export function candidateEventRows(
  prisma: PrismaService,
  principal: EventFeedPrincipal,
  roleRows: readonly ActorRoleRow[],
  after: bigint,
  now: Date,
  take = EVENT_FEED_SCAN_LIMIT,
): Promise<EventFeedRow[]> {
  return requireAppliedSchema(
    'Durable realtime event feed',
    EVENT_FEED_MIGRATION,
    () =>
      prisma.realtime_events.findMany({
        where: {
          tenant_id: principal.tenantId,
          cursor: { gt: after },
          expires_at: { gt: now },
          ...eventVisibilityWhere(principal, roleRows),
        },
        select: {
          cursor: true,
          id: true,
          tenant_id: true,
          organization_id: true,
          user_id: true,
          event_type: true,
          entity_type: true,
          entity_id: true,
          payload: true,
          created_at: true,
        },
        orderBy: { cursor: 'asc' },
        take: Math.max(1, Math.min(EVENT_FEED_SCAN_LIMIT, take)),
      }),
  );
}

/** An authorized expired row after the cursor proves a retained-history gap. */
export function expiredCandidateEventRows(
  prisma: PrismaService,
  principal: EventFeedPrincipal,
  roleRows: readonly ActorRoleRow[],
  after: bigint,
  now: Date,
): Promise<EventFeedRow[]> {
  return requireAppliedSchema(
    'Durable realtime event feed',
    EVENT_FEED_MIGRATION,
    () =>
      prisma.realtime_events.findMany({
        where: {
          tenant_id: principal.tenantId,
          cursor: { gt: after },
          expires_at: { lte: now },
          ...eventVisibilityWhere(principal, roleRows),
        },
        select: {
          cursor: true,
          id: true,
          tenant_id: true,
          organization_id: true,
          user_id: true,
          event_type: true,
          entity_type: true,
          entity_id: true,
          payload: true,
          created_at: true,
        },
        orderBy: { cursor: 'asc' },
        // Existence, not event contents, proves this cursor crossed retained
        // history. One row is enough and keeps recovery work bounded.
        take: 1,
      }),
  );
}

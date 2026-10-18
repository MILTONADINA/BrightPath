import { Prisma } from '@prisma/client';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';

export const EVENT_RETENTION_BATCH = 500;
export const EVENT_RETENTION_MAX_BATCHES = 50;
const EVENT_FEED_MIGRATION = PENDING_MIGRATION.DURABLE_REALTIME_EVENT_FEED;

interface CleanupBatchRow {
  deleted_count: number;
  oldest_expired_at: Date | null;
}

export async function cleanupExpiredEventBatch(
  prisma: PrismaService,
  now: Date,
  batchSize = EVENT_RETENTION_BATCH,
): Promise<CleanupBatchRow> {
  return requireAppliedSchema(
    'Durable realtime event retention',
    EVENT_FEED_MIGRATION,
    async () => {
      const [result] = await prisma.$queryRaw<CleanupBatchRow[]>(Prisma.sql`
      WITH victims AS (
        SELECT cursor, tenant_id
          FROM public.realtime_events
         WHERE expires_at <= ${now}
         ORDER BY expires_at ASC, cursor ASC
         LIMIT ${batchSize}
         FOR UPDATE SKIP LOCKED
      ), deleted AS (
        DELETE FROM public.realtime_events AS events
         USING victims
         WHERE events.cursor = victims.cursor
         RETURNING events.tenant_id, events.cursor
      ), maxima AS (
        SELECT tenant_id, MAX(cursor) AS cursor
          FROM deleted
         GROUP BY tenant_id
      ), advanced AS (
        INSERT INTO public.realtime_event_retention (
          tenant_id, pruned_through_cursor, updated_at
        )
        SELECT tenant_id, cursor, ${now}
          FROM maxima
        ON CONFLICT (tenant_id) DO UPDATE
          SET pruned_through_cursor = GREATEST(
                public.realtime_event_retention.pruned_through_cursor,
                EXCLUDED.pruned_through_cursor
              ),
              updated_at = EXCLUDED.updated_at
        RETURNING tenant_id
      )
      SELECT
        (SELECT COUNT(*)::int FROM deleted) AS deleted_count,
        (SELECT MIN(expires_at)
           FROM public.realtime_events
          WHERE expires_at <= ${now}) AS oldest_expired_at
    `);
      return result ?? { deleted_count: 0, oldest_expired_at: null };
    },
  );
}

export async function cleanupExpiredEvents(
  prisma: PrismaService,
  now = new Date(),
): Promise<{
  deleted: number;
  backlog: boolean;
  oldest_expired_at: string | null;
}> {
  let deleted = 0;
  let last: CleanupBatchRow = { deleted_count: 0, oldest_expired_at: null };
  for (let batch = 0; batch < EVENT_RETENTION_MAX_BATCHES; batch += 1) {
    last = await cleanupExpiredEventBatch(prisma, now);
    deleted += last.deleted_count;
    if (last.deleted_count < EVENT_RETENTION_BATCH) break;
  }
  return {
    deleted,
    backlog: last.oldest_expired_at !== null,
    oldest_expired_at: last.oldest_expired_at?.toISOString() ?? null,
  };
}

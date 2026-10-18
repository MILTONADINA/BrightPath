import type { PrismaService } from '../prisma/prisma.service';
import {
  cleanupExpiredEventBatch,
  cleanupExpiredEvents,
  EVENT_RETENTION_BATCH,
  EVENT_RETENTION_MAX_BATCHES,
} from './event-feed-retention.helper';

describe('event feed retention', () => {
  const now = new Date('2026-09-04T12:00:00.000Z');

  it('deletes one locked bounded batch and advances a tenant watermark', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ deleted_count: 2, oldest_expired_at: null }]);
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;

    await expect(cleanupExpiredEventBatch(prisma, now, 2)).resolves.toEqual({
      deleted_count: 2,
      oldest_expired_at: null,
    });
    const query = queryRaw.mock.calls[0][0] as { strings: readonly string[] };
    const sql = query.strings.join('?');
    expect(sql).toContain('LIMIT');
    expect(sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(sql).toContain('DELETE FROM public.realtime_events');
    expect(sql).toContain('INSERT INTO public.realtime_event_retention');
    expect(sql).toContain('GREATEST');
  });

  it('returns a safe empty result when the raw query yields nothing', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
    } as unknown as PrismaService;
    await expect(cleanupExpiredEventBatch(prisma, now)).resolves.toEqual({
      deleted_count: 0,
      oldest_expired_at: null,
    });
  });

  it('continues exact batches, stops on a short batch, and reports backlog', async () => {
    const oldest = new Date('2026-08-20T00:00:00.000Z');
    const prisma = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          { deleted_count: EVENT_RETENTION_BATCH, oldest_expired_at: oldest },
        ])
        .mockResolvedValueOnce([
          { deleted_count: 3, oldest_expired_at: oldest },
        ]),
    } as unknown as PrismaService;

    await expect(cleanupExpiredEvents(prisma, now)).resolves.toEqual({
      deleted: EVENT_RETENTION_BATCH + 3,
      backlog: true,
      oldest_expired_at: oldest.toISOString(),
    });
  });

  it('caps cleanup work per invocation', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([
        { deleted_count: EVENT_RETENTION_BATCH, oldest_expired_at: now },
      ]);
    const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;

    const result = await cleanupExpiredEvents(prisma, now);
    expect(queryRaw).toHaveBeenCalledTimes(EVENT_RETENTION_MAX_BATCHES);
    expect(result.deleted).toBe(
      EVENT_RETENTION_BATCH * EVENT_RETENTION_MAX_BATCHES,
    );
    expect(result.backlog).toBe(true);
  });
});

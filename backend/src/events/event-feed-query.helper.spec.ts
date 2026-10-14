/**
 * PENDING-MIGRATION-COVERAGE: realtime_events @ 20260904120000_durable_realtime_event_feed.sql
 * PENDING-MIGRATION-COVERAGE: realtime_event_retention @ 20260904120000_durable_realtime_event_feed.sql
 */
import type { PrismaService } from '../prisma/prisma.service';
import { PendingMigrationException } from '../common/pending-schema.helper';
import {
  candidateEventRows,
  currentEventHead,
  currentPrunedThroughCursor,
  eventVisibilityWhere,
  expiredCandidateEventRows,
} from './event-feed-query.helper';

describe('event feed queries [PENDING MIGRATION — NOT DEPLOYED: realtime_events] [PENDING MIGRATION — NOT DEPLOYED: realtime_event_retention]', () => {
  const principal = { tenantId: 'tenant-1', userId: 'user-1' };
  const now = new Date('2026-09-04T12:00:00.000Z');

  it('keeps tenant-wide and organization-scoped visibility explicit', () => {
    expect(
      eventVisibilityWhere(principal, [
        { role: 'teacher', organization_id: 'org-1' },
      ]),
    ).toEqual({
      OR: [
        { user_id: 'user-1' },
        {
          user_id: null,
          OR: [
            { organization_id: null },
            { organization_id: { in: ['org-1'] } },
          ],
        },
      ],
    });
    expect(
      eventVisibilityWhere(principal, [
        { role: 'admin', organization_id: null },
      ]),
    ).toEqual({ OR: [{ user_id: 'user-1' }, { user_id: null }] });
  });

  it('anchors at the retained watermark when all newer rows were pruned', async () => {
    const prisma = {
      realtime_events: { findFirst: jest.fn().mockResolvedValue(null) },
      realtime_event_retention: {
        findUnique: jest.fn().mockResolvedValue({ pruned_through_cursor: 19n }),
      },
    } as unknown as PrismaService;

    await expect(currentEventHead(prisma, 'tenant-1')).resolves.toBe(19n);
    expect(prisma.realtime_events.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
    );
  });

  it('uses zero when no retention watermark exists', async () => {
    const prisma = {
      realtime_event_retention: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;
    await expect(currentPrunedThroughCursor(prisma, 'tenant-1')).resolves.toBe(
      0n,
    );
  });

  it('reports an explicit migration-aware 503 when the durable feed is absent', async () => {
    const prisma = {
      realtime_events: {
        findFirst: jest
          .fn()
          .mockRejectedValue(
            Object.assign(new Error('missing'), { code: 'P2021' }),
          ),
      },
    } as unknown as PrismaService;

    const failure = await currentEventHead(prisma, 'tenant-1').catch(
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure).toMatchObject({
      feature: 'Durable realtime event feed',
      migration: '20260904120000_durable_realtime_event_feed.sql',
    });
    expect((failure as PendingMigrationException).getStatus()).toBe(503);
  });

  it('bounds active and expired scans and scopes every query by tenant', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      realtime_events: { findMany },
    } as unknown as PrismaService;
    const roles = [{ role: 'teacher', organization_id: 'org-1' }];

    await candidateEventRows(prisma, principal, roles, 7n, now, 999);
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          cursor: { gt: 7n },
          expires_at: { gt: now },
        }),
        orderBy: { cursor: 'asc' },
        take: 101,
      }),
    );

    await candidateEventRows(prisma, principal, roles, 7n, now, 0);
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 1 }),
    );

    await expiredCandidateEventRows(prisma, principal, roles, 7n, now);
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          expires_at: { lte: now },
        }),
        take: 1,
      }),
    );
  });
});

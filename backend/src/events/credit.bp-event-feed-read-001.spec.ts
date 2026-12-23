/**
 * PENDING-MIGRATION-COVERAGE: realtime_events @ 20260904120000_durable_realtime_event_feed.sql
 * PENDING-MIGRATION-COVERAGE: realtime_event_retention @ 20260904120000_durable_realtime_event_feed.sql
 */
import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service';
import { EventFeedCursorService } from './event-feed-cursor.service';
import type { EventFeedRow } from './event-feed.types';
import { EventsService } from './events.service';

/** Credited proofs for BP-EVENT-FEED-READ-001 (one title per row). */
const P = { tenantId: 'tenant-1', userId: 'user-1' };
const AT = new Date('2026-09-04T12:00:00.000Z');

const ev = (
  cursor: bigint,
  over: Partial<EventFeedRow> = {},
): EventFeedRow => ({
  cursor,
  id: `00000000-0000-4000-8000-${cursor.toString().padStart(12, '0')}`,
  tenant_id: P.tenantId,
  organization_id: null,
  user_id: P.userId,
  event_type: 'new_notification',
  entity_type: 'notification',
  entity_id: `10000000-0000-4000-8000-${cursor.toString().padStart(12, '0')}`,
  payload: {},
  created_at: AT,
  ...over,
});

function instance(db: ReturnType<typeof makeDb>, secret = 'cur-secret') {
  const cursors = new EventFeedCursorService(
    new ConfigService({ SUPABASE_JWT_SECRET: secret }),
  );
  return {
    cursors,
    service: new EventsService(db as unknown as PrismaService, cursors),
  };
}

function makeDb(
  head = 5n,
  roles: unknown[] = [{ role: 'admin', organization_id: null }],
) {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    // FR-007: a caller with no role row is looked up in the grant store.
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    realtime_events: {
      findFirst: jest.fn().mockResolvedValue({ cursor: head }),
      findMany: jest.fn(),
    },
    realtime_event_retention: { findUnique: jest.fn().mockResolvedValue(null) },
    notifications: {
      findFirst: jest.fn().mockResolvedValue({ id: 'visible' }),
    },
  };
}

/** expired-scan result then the page scan result. */
const feed = (db: ReturnType<typeof makeDb>, page: EventFeedRow[]) =>
  db.realtime_events.findMany
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce(page);

describe('BP-EVENT-FEED-READ-001 event feed credited rows', () => {
  it('BP-EVENT-FEED-READ-001 FR-007: a cursor minted by instance A resumes on restarted instance B, while tampered and foreign-scope cursors return nothing', async () => {
    const db = makeDb();
    const a = instance(db);
    const first = await a.service.list(P, { limit: 10 });
    expect(first.events).toEqual([]);
    feed(db, [ev(6n)]);
    const b = instance(db); // a fresh process with the same secret
    const resumed = await b.service.list(P, {
      after: first.next_cursor,
      limit: 10,
    });
    expect(resumed.resync_required).toBe(false);

    const tampered =
      first.next_cursor.slice(0, -2) +
      (first.next_cursor.endsWith('AA') ? 'BB' : 'AA');
    const foreign = a.cursors.encode('tenant-2', P.userId, 0n);
    const otherUser = a.cursors.encode(P.tenantId, 'user-2', 0n);
    db.realtime_events.findMany.mockClear();
    for (const after of [tampered, foreign, otherUser]) {
      const denied = await b.service.list(P, { after, limit: 10 });
      expect(denied).toMatchObject({
        events: [],
        has_more: false,
        resync_required: true,
      });
      // The response names no counts or scope of the rejected cursor.
      expect(JSON.stringify(denied)).not.toContain('tenant-2');
    }
    expect(db.realtime_events.findMany).not.toHaveBeenCalled();
    expect(
      instance(db, 'other-secret').cursors.decode(
        first.next_cursor,
        P.tenantId,
        P.userId,
      ),
    ).toBeNull();
  });

  it('BP-EVENT-FEED-READ-001 FR-008: beyond retention the answer is an explicit full resync, and replay from an unacknowledged cursor redelivers instead of losing the event', async () => {
    const db = makeDb(9n);
    const { service, cursors } = instance(db);
    const after = cursors.encode(P.tenantId, P.userId, 2n);

    feed(db, [ev(3n)]);
    const live = await service.list(P, { after, limit: 10 });
    expect(live.events.map((e) => e.id)).toEqual([ev(3n).id]);
    // Crash before the client checkpointed: the same cursor yields the same event again.
    feed(db, [ev(3n)]);
    const replay = await service.list(P, { after, limit: 10 });
    expect(replay.events.map((e) => e.id)).toEqual([ev(3n).id]);

    db.realtime_event_retention.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ pruned_through_cursor: 4n });
    feed(db, []);
    const resync = await service.list(P, { after, limit: 10 });
    expect(resync).toMatchObject({ events: [], resync_required: true });
    expect(
      cursors.decode(resync.next_cursor, P.tenantId, P.userId)?.cursor,
    ).toBe(9n);
  });

  it('BP-EVENT-FEED-READ-001 FR-009: a revoked relationship or role denies at the next poll and a stored payload cannot grant authority', async () => {
    const db = makeDb();
    const { service, cursors } = instance(db);
    const after = cursors.encode(P.tenantId, P.userId, 0n);

    feed(db, [
      ev(1n, { payload: { grant: 'admin', user_id: 'someone-else' } }),
    ]);
    expect((await service.list(P, { after, limit: 10 })).events).toHaveLength(
      1,
    );

    db.notifications.findFirst.mockResolvedValueOnce(null); // relationship revoked
    feed(db, [ev(1n)]);
    const revoked = await service.list(P, { after, limit: 10 });
    expect(revoked.events).toEqual([]);
    expect(
      db.notifications.findFirst.mock.calls.at(-1)?.[0].where,
    ).toMatchObject({
      tenant_id: P.tenantId,
      recipient_id: P.userId,
    });

    db.user_roles.findMany.mockResolvedValue([]); // authority revoked, cached cursor still valid
    await expect(service.list(P, { after, limit: 10 })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('BP-EVENT-FEED-READ-001 US-26.5: pages are bounded, deterministic and advance the scoped cursor without skipping a business event', async () => {
    const db = makeDb(9n);
    const { service, cursors } = instance(db);
    const after = cursors.encode(P.tenantId, P.userId, 0n);
    feed(db, [ev(1n), ev(2n), ev(3n)]);
    const page = await service.list(P, { after, limit: 2 });
    expect(page.events.map((e) => e.id)).toEqual([ev(1n).id, ev(2n).id]);
    expect(page.has_more).toBe(true);
    expect(cursors.decode(page.next_cursor, P.tenantId, P.userId)?.cursor).toBe(
      2n,
    );
    feed(db, [ev(3n)]);
    const next = await service.list(P, { after: page.next_cursor, limit: 2 });
    expect(next.events.map((e) => e.id)).toEqual([ev(3n).id]);
  });
});

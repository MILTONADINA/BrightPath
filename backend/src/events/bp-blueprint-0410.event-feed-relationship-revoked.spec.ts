/**
 * Feature 26 US-26.5 / BP-BLUEPRINT-0410-AC-001: an event is already stored
 * for a resource relationship that is later revoked. When the client polls
 * before retrieving it, retrieval denies, and the retained payload cannot
 * supply past authority (it names the resource but grants nothing).
 *
 * DB-backed: published on instance A, polled on instance B.
 */
import {
  BackendInstance,
  EVENT_FEED_DB_ENV,
  TwoTenantFixture,
  cleanupFixture,
  describeEventFeedPg,
  ownedEventFeedDatabaseUrl,
  publishConversationEvent,
  seedTwoTenantFixture,
  startInstance,
  stopInstance,
} from './event-feed-two-instance.fixture';

if (!process.env[EVENT_FEED_DB_ENV]) {
  describe('BP-BLUEPRINT-0410 PostgreSQL harness admission', () => {
    it('requires an explicitly supplied runner-owned database', () => {
      expect(ownedEventFeedDatabaseUrl).toThrow(
        `${EVENT_FEED_DB_ENV} is required`,
      );
    });
  });
}

describeEventFeedPg(
  'BP-BLUEPRINT-0410-AC-001 relationship revoked before poll',
  () => {
    let a: BackendInstance;
    let b: BackendInstance;
    let f: TwoTenantFixture;

    beforeAll(async () => {
      a = startInstance();
      b = startInstance();
      f = await seedTwoTenantFixture(a.pool);
    });

    afterAll(async () => {
      await cleanupFixture(a.pool, f);
      await stopInstance(a);
      await stopInstance(b);
    });

    it('denies a stored event once the participant relationship is revoked', async () => {
      const principal = { tenantId: f.tenantA, userId: f.revoked };
      const anchor = await b.events.list(principal, {});
      // The payload carries everything a naive client would need to "prove" access.
      await publishConversationEvent(a.pool, f, f.revoked, {
        conversation_id: f.conversationA1,
        participant: f.revoked,
        authorized: true,
      });

      // Relationship revoked on A after the event was stored, before any poll.
      await a.pool.query(
        `UPDATE public.conversation_participants SET left_at = now()
       WHERE tenant_id = $1 AND conversation_id = $2 AND user_id = $3`,
        [f.tenantA, f.conversationA1, f.revoked],
      );

      const page = await b.events.list(principal, {
        after: anchor.next_cursor,
      });
      expect(page.events).toHaveLength(0);
      expect(page.resync_required).toBe(false);
      // The cursor still advances past the denied event: no replay, no leak.
      const again = await b.events.list(principal, { after: page.next_cursor });
      expect(again.events).toHaveLength(0);
    });

    it('still delivers the same stored event shape to a participant whose relationship is current', async () => {
      const principal = { tenantId: f.tenantA, userId: f.authorized };
      const anchor = await b.events.list(principal, {});
      await publishConversationEvent(a.pool, f, f.authorized, {
        conversation_id: f.conversationA1,
      });
      const page = await b.events.list(principal, {
        after: anchor.next_cursor,
      });
      expect(page.events).toHaveLength(1);
    });

    it('a sibling-school actor targeted by a forged stored row receives nothing', async () => {
      const principal = { tenantId: f.tenantA, userId: f.forbidden };
      const anchor = await b.events.list(principal, {});
      // A row targeted at the forbidden user, but they hold no school-A1 role
      // and no participant relationship: the stored row is not authority.
      await publishConversationEvent(a.pool, f, f.forbidden, {
        conversation_id: f.conversationA1,
        authorized: true,
      });
      const page = await b.events.list(principal, {
        after: anchor.next_cursor,
      });
      expect(page.events).toHaveLength(0);
    });
  },
);

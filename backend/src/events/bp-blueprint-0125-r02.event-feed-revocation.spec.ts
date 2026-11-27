/**
 * Feature 26 US-26.5 / BP-BLUEPRINT-0125-R02-AC-001: revoke on instance A
 * while instance B serves cached authorization and the client polls on B.
 * B denies at the next protected boundary regardless of token expiry.
 *
 * DB-backed: two independent backend instances over one runner-owned
 * PostgreSQL database (see event-feed-two-instance.fixture.ts).
 */
import { ForbiddenException } from '@nestjs/common';
import { isSessionRevoked } from '../auth/session-tracking.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  BackendInstance,
  EVENT_FEED_DB_ENV,
  TwoTenantFixture,
  cleanupFixture,
  describeEventFeedPg,
  grantRole,
  ownedEventFeedDatabaseUrl,
  publishConversationEvent,
  seedTwoTenantFixture,
  startInstance,
  stopInstance,
} from './event-feed-two-instance.fixture';

if (!process.env[EVENT_FEED_DB_ENV]) {
  describe('BP-BLUEPRINT-0125-R02 PostgreSQL harness admission', () => {
    it('requires an explicitly supplied runner-owned database', () => {
      expect(ownedEventFeedDatabaseUrl).toThrow(
        `${EVENT_FEED_DB_ENV} is required`,
      );
    });
  });
}

describeEventFeedPg(
  'BP-BLUEPRINT-0125-R02-AC-001 revoke on A, poll on B',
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

    it('B delivers the event while authority holds, then denies after A revokes the role', async () => {
      const principal = { tenantId: f.tenantA, userId: f.revoked };
      // B "warms" its view of authority: an anchor poll and a delivering poll.
      const anchor = await b.events.list(principal, {});
      await publishConversationEvent(a.pool, f, f.revoked, {
        conversation_id: f.conversationA1,
      });
      const warm = await b.events.list(principal, {
        after: anchor.next_cursor,
      });
      expect(warm.events).toHaveLength(1);

      // Revocation recorded on instance A only.
      await a.pool.query(
        `DELETE FROM public.user_roles WHERE user_id = $1 AND tenant_id = $2`,
        [f.revoked, f.tenantA],
      );
      await publishConversationEvent(a.pool, f, f.revoked, {
        conversation_id: f.conversationA1,
      });

      // The still-valid cursor (and any token) is not authority: B re-reads.
      await expect(
        b.events.list(principal, { after: warm.next_cursor }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      // Restore for the following cases.
      await grantRole(a.pool, f.revoked, f.tenantA, f.schoolA1);
    });

    it('a session revoked on A is seen as revoked by B before token expiry', async () => {
      const sessionId = `sess-${f.revoked}`;
      const iat = Math.floor(Date.now() / 1000);
      await a.pool.query(
        `INSERT INTO public.user_sessions (user_id, tenant_id, session_token, expires_at)
       VALUES ($1, $2, $3, now() + interval '1 hour')`,
        [f.revoked, f.tenantA, sessionId],
      );
      const bPrisma = b.prisma as unknown as PrismaService;
      expect(
        await isSessionRevoked(bPrisma, f.revoked, sessionId, iat, f.tenantA),
      ).toBe(false);

      await a.pool.query(
        `UPDATE public.user_sessions SET is_active = false, ended_at = now()
       WHERE user_id = $1 AND session_token = $2`,
        [f.revoked, sessionId],
      );
      // Token has ~1 h left; B still denies at its next protected boundary.
      expect(
        await isSessionRevoked(bPrisma, f.revoked, sessionId, iat, f.tenantA),
      ).toBe(true);
    });

    it('forbidden sibling-school and cross-tenant actors never receive the event or its count', async () => {
      const anchorF = await b.events.list(
        { tenantId: f.tenantA, userId: f.forbidden },
        {},
      );
      const anchorX = await b.events.list(
        { tenantId: f.tenantB, userId: f.crossTenant },
        {},
      );
      await publishConversationEvent(a.pool, f, f.authorized, {
        conversation_id: f.conversationA1,
      });
      const sibling = await b.events.list(
        { tenantId: f.tenantA, userId: f.forbidden },
        { after: anchorF.next_cursor },
      );
      const foreign = await b.events.list(
        { tenantId: f.tenantB, userId: f.crossTenant },
        { after: anchorX.next_cursor },
      );
      expect(sibling.events).toHaveLength(0);
      expect(foreign.events).toHaveLength(0);
      // A tenant-A cursor replayed by the tenant-B actor is a resync, not data.
      const swapped = await b.events.list(
        { tenantId: f.tenantB, userId: f.crossTenant },
        { after: anchorF.next_cursor },
      );
      expect(swapped.events).toHaveLength(0);
      expect(swapped.resync_required).toBe(true);
    });
  },
);

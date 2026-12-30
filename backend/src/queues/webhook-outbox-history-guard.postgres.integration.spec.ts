/**
 * Gate [73] part 5, INV-TENANCY-030 / feature 76 FR-008: webhook_outbox events
 * are immutable except the one-time payload purge, and are deleted only by the
 * retention rule or a decommissioned tenant's purge. Runs against the
 * runner-owned PostgreSQL database carrying the whole migration chain. The
 * production WebhookRetentionService (purgeExpired, purgeTenant) is exercised
 * through the real PrismaService.
 */
import type { Pool, PoolClient } from 'pg';
import {
  commitAsReplica,
  describeGuardedHistory,
  DIGEST_A,
  expectAllowed,
  expectGuard,
  fixtureId,
  guardedHistoryDatabaseUrl,
  inRollback,
  openPool,
  registerAdmissionCase,
} from '../common/guarded-history-postgres.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { WebhookRetentionService } from './webhook-retention.service';

const T = fixtureId(7304, 1);
const T_DECOM = fixtureId(7304, 2);
const O = fixtureId(7304, 3);
const SUBSCRIPTION = fixtureId(7304, 4);
const E_EXPIRED = fixtureId(7304, 11);
const E_FRESH = fixtureId(7304, 12);
const E_NOEXP = fixtureId(7304, 13);
const E_PURGED = fixtureId(7304, 14);
const E_HELD = fixtureId(7304, 15);
const E_DECOM = fixtureId(7304, 16);
const W_EXPIRED = fixtureId(7304, 17);
const D_HELD = fixtureId(7304, 21);
const POLICY_VERSION = 7304;
const GUARD = 'webhook_outbox.history_guard';

type Expiry = 'past' | 'future' | 'none';

function eventRow(
  id: string,
  tenant: string,
  expiry: Expiry,
  purged: boolean,
): string {
  const expires = {
    past: `now() - interval '2 days'`,
    future: `now() + interval '2 days'`,
    none: 'NULL',
  }[expiry];
  return `INSERT INTO public.webhook_outbox
    (id, tenant_id, organization_id, event_type, schema_version, payload, payload_digest,
     occurred_at, expires_at, payload_purged_at)
    VALUES ('${id}', '${tenant}', '${O}', 'grade.published', '1', ${purged ? `'{}'` : `'{"learner":"ref-1"}'`},
     '${DIGEST_A}', now() - interval '3 days', ${expires}, ${purged ? `now() - interval '1 day'` : 'NULL'});`;
}

function tenantRow(
  id: string,
  slug: string,
  status: string,
  active: boolean,
): string {
  return `INSERT INTO public.tenants (id, name, type, slug, country_code, status, is_active)
    VALUES ('${id}', 'Outbox proof ${slug}', 'standalone', 'gate73-outbox-${slug}', 'KE', '${status}', ${active});`;
}

registerAdmissionCase('webhook outbox history guard');

describeGuardedHistory(
  'gate 73 part 5: webhook_outbox guarded history (feature 76 FR-008)',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    const events = [
      E_EXPIRED,
      E_FRESH,
      E_NOEXP,
      E_PURGED,
      E_HELD,
      E_DECOM,
      W_EXPIRED,
    ];
    const removeRows = `
    DELETE FROM public.webhook_deliveries WHERE id = '${D_HELD}';
    DELETE FROM public.webhook_outbox WHERE id IN (${events.map((id) => `'${id}'`).join(', ')});
    DELETE FROM public.webhook_retention_policies WHERE version = ${POLICY_VERSION};
    DELETE FROM public.tenants WHERE id IN ('${T}', '${T_DECOM}');`;

    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(
        pool,
        removeRows +
          tenantRow(T, 'active', 'active', true) +
          tenantRow(T_DECOM, 'decommissioned', 'decommissioned', false) +
          eventRow(E_EXPIRED, T, 'past', false) +
          eventRow(E_FRESH, T, 'future', false) +
          eventRow(E_NOEXP, T, 'none', false) +
          eventRow(E_PURGED, T, 'past', true) +
          eventRow(E_HELD, T, 'past', true) +
          eventRow(E_DECOM, T_DECOM, 'future', false) +
          `INSERT INTO public.webhook_deliveries (id, tenant_id, organization_id, outbox_id, subscription_id)
           VALUES ('${D_HELD}', '${T}', '${O}', '${E_HELD}', '${SUBSCRIPTION}');`,
      );
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      prisma = new PrismaService();
      await prisma.$connect();
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await commitAsReplica(pool, removeRows);
      await pool.end();
    });
    const inCase = (body: (db: PoolClient) => Promise<void>) =>
      inRollback(pool, body);

    /** webhook-retention.service.ts purgeExpired(): the one-time payload purge. */
    const purgePayload = (id: string) =>
      `UPDATE public.webhook_outbox SET payload = '{}', payload_purged_at = now()
     WHERE id = '${id}' AND expires_at < now() AND payload_purged_at IS NULL`;
    const forcePurge = (id: string) =>
      `UPDATE public.webhook_outbox SET payload = '{}', payload_purged_at = now() WHERE id = '${id}'`;

    it('allows the one-time payload purge of an expired event', () =>
      inCase((db) => expectAllowed(db, purgePayload(E_EXPIRED))));

    it('allows the retention delete of a purged event no delivery references', () =>
      inCase((db) =>
        expectAllowed(
          db,
          `DELETE FROM public.webhook_outbox WHERE id = '${E_PURGED}'`,
        ),
      ));

    it("NOT_PROVEN: FR-008 tenant purge precondition (which control-plane operation may purge is open); allowed only for a decommissioned tenant's events", () =>
      inCase((db) =>
        expectAllowed(
          db,
          `DELETE FROM public.webhook_outbox WHERE tenant_id = '${T_DECOM}'`,
        ),
      ));

    it.each([
      ['an unexpired event', E_FRESH],
      ['an event with no expiry', E_NOEXP],
      ['an event purged already', E_PURGED],
    ])('refuses the payload purge of %s', (_label, id) =>
      inCase((db) =>
        expectGuard(db, forcePurge(id), GUARD, 'payload_purge_once'),
      ),
    );

    it.each([
      ['payload rewritten, not purged', `payload = '{"learner":"ref-2"}'`],
      ['purge time without the payload purge', 'payload_purged_at = now()'],
      ['payload purged without the purge time', `payload = '{}'`],
    ])('refuses a payload change outside the purge (%s)', (_label, set) =>
      inCase((db) =>
        expectGuard(
          db,
          `UPDATE public.webhook_outbox SET ${set} WHERE id = '${E_EXPIRED}'`,
          GUARD,
          'payload_purge_once',
        ),
      ),
    );

    it.each([
      ['event type', `event_type = 'grade.withdrawn'`],
      ['schema version', `schema_version = '2'`],
      ['payload digest', `payload_digest = '${'c'.repeat(64)}'`],
      ['occurred time', `occurred_at = occurred_at - interval '1 day'`],
      ['expiry', `expires_at = now() + interval '9 days'`],
      ['tenant', `tenant_id = '${T_DECOM}'`],
      [
        'digest with an otherwise allowed purge',
        `payload = '{}', payload_purged_at = now(), payload_digest = '${'c'.repeat(64)}'`,
      ],
    ])('refuses a change to the event fact (%s)', (_label, set) =>
      inCase((db) =>
        expectGuard(
          db,
          `UPDATE public.webhook_outbox SET ${set} WHERE id = '${E_EXPIRED}'`,
          GUARD,
          'event_immutable',
        ),
      ),
    );

    it.each([
      ['an unpurged event of an active tenant', E_FRESH],
      ['a purged event a delivery still references', E_HELD],
    ])('refuses the delete of %s', (_label, id) =>
      inCase((db) =>
        expectGuard(
          db,
          `DELETE FROM public.webhook_outbox WHERE id = '${id}'`,
          GUARD,
          'delete_outside_retention',
        ),
      ),
    );

    it('refuses a tenant hard delete that would cascade into an unpurged event (accepted feature 14 behaviour)', () =>
      inCase((db) =>
        expectGuard(
          db,
          `DELETE FROM public.tenants WHERE id = '${T}'`,
          GUARD,
          'delete_outside_retention',
        ),
      ));

    it('refuses TRUNCATE', () =>
      inCase((db) =>
        expectGuard(
          db,
          'TRUNCATE public.webhook_outbox, public.webhook_deliveries',
          GUARD,
          'truncate_refused',
        ),
      ));

    // Production writers last: they commit, so they run after the rolled-back cases.
    it('production purgeTenant() refuses an active tenant (its unpurged events are not retention-deletable)', async () => {
      await expect(
        new WebhookRetentionService(prisma).purgeTenant(T),
      ).rejects.toThrow(GUARD);
      expect(
        await prisma.webhook_outbox.count({ where: { tenant_id: T } }),
      ).toBe(5);
    });

    it("production purgeTenant() purges a decommissioned tenant's events", async () => {
      await expect(
        new WebhookRetentionService(prisma).purgeTenant(T_DECOM),
      ).resolves.toEqual({
        deliveries: 0,
        events: 1,
      });
      expect(
        await prisma.webhook_outbox.count({ where: { tenant_id: T_DECOM } }),
      ).toBe(0);
    });

    it('production purgeExpired() purges expired payloads once and deletes only unreferenced purged events', async () => {
      await commitAsReplica(
        pool,
        `INSERT INTO public.webhook_retention_policies
         (version, outbox_retention_days, history_retention_days, decision_ref, approved_at)
         VALUES (${POLICY_VERSION}, 30, 30, 'gate73-part5-proof', now());` +
          eventRow(W_EXPIRED, T, 'past', false),
      );
      const result = await new WebhookRetentionService(prisma).purgeExpired();
      expect(result).toEqual(
        expect.objectContaining({
          purged: true,
          policy_version: POLICY_VERSION,
        }),
      );
      const left = await prisma.webhook_outbox.findMany({
        where: { tenant_id: T },
        select: { id: true, payload: true, payload_purged_at: true },
        orderBy: { id: 'asc' },
      });
      // Expired events were purged then deleted (no delivery); the held event and
      // the unexpired/no-expiry events stay, with their payloads intact.
      expect(left.map((e) => e.id)).toEqual([E_FRESH, E_NOEXP, E_HELD]);
      expect(left.find((e) => e.id === E_FRESH)?.payload).toEqual({
        learner: 'ref-1',
      });
      expect(left.find((e) => e.id === E_HELD)?.payload).toEqual({});
    });
  },
);

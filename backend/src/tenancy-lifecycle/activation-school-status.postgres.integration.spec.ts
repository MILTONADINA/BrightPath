/**
 * Unrun in the bounded builder lane: requires a disposable loopback PostgreSQL
 * database with the committed migration chain already replayed by its owner.
 * No ambient connection or hosted target is accepted; no migrations run here.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { tenantStateFromRow } from '../auth-ceremonies/authorization-snapshot.service';
import { SubscriptionActivationService } from './subscription-activation.service';
import { NOW, offerRow, presented } from './testing/offer-db.fixture';

function ownedDatabaseUrl(): string {
  const raw = process.env.BP_ACTIVATION_PROOF_URL;
  if (!raw) throw new Error('BP_ACTIVATION_PROOF_URL is required');
  const url = new URL(raw);
  if (
    url.hostname !== '127.0.0.1' ||
    !/^bp_job_activation_[a-z0-9_]+$/.test(url.pathname.slice(1)) ||
    process.env.DATABASE_URL !== raw
  ) {
    throw new Error(
      'Activation proof requires its disposable loopback database',
    );
  }
  return raw;
}

if (!process.env.BP_ACTIVATION_PROOF_URL) {
  describe('activation PostgreSQL proof admission', () => {
    it('requires the explicit disposable database without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow('BP_ACTIVATION_PROOF_URL is required');
    });
  });
}
const describePg = process.env.BP_ACTIVATION_PROOF_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

describePg('activation lifecycle persistence', () => {
  let db: PrismaService;

  beforeAll(async () => {
    ownedDatabaseUrl();
    db = new PrismaService();
    await db.$connect();
  });

  afterAll(async () => {
    await db?.$disconnect();
  });

  it.each([
    ['pending', '0', 'active'],
    ['restricted', '0', 'restricted'],
    ['pending', '10', 'pending'],
  ])(
    'persists lifecycle %s with price %s as %s, with one replay-stable audit fact',
    async (status, price, expectedStatus) => {
      const tenantId = randomUUID();
      const actorId = randomUUID();
      await db.tenants.create({
        data: {
          id: tenantId,
          name: 'Synthetic activation proof',
          type: 'school',
          slug: `activation-${tenantId}`,
          country_code: 'KE',
          currency: 'KES',
          status,
          subscription_status: 'pending',
        },
      });
      await db.$executeRaw`INSERT INTO auth.users (id) VALUES (${actorId}::uuid)`;
      await db.public_users.create({
        data: {
          id: actorId,
          tenant_id: tenantId,
          email: `${actorId}@example.test`,
          first_name: 'Synthetic',
          last_name: 'Operator',
        },
      });
      const offer = await db.commercial_offers.create({
        data: {
          ...offerRow({
            id: randomUUID(),
            offer_key: `activation-${tenantId}`,
            eligible_tenant_id: tenantId,
            authored_by: actorId,
            approved_by: randomUUID(),
            price_amount: new Prisma.Decimal(price),
            intent_id: randomUUID(),
          }),
          entitlements: { attendance: true },
        },
      });
      const service = new SubscriptionActivationService(db, {
        verify: async () => 'indeterminate',
        expectedMerchantRef: () => null,
      });
      const body = { ...presented(offer), evidence_ref: 'evidence-1' };
      const before = await db.tenants.findUniqueOrThrow({
        where: { id: tenantId },
      });
      expect(tenantStateFromRow(before).active).toBe(false);
      const first = await service.activate(tenantId, actorId, body, NOW);
      const after = await db.tenants.findUniqueOrThrow({
        where: { id: tenantId },
      });
      expect(after.status).toBe(expectedStatus);
      expect(tenantStateFromRow(after).active).toBe(
        expectedStatus === 'active',
      );
      const audits = await db.audit_logs.findMany({
        where: { tenant_id: tenantId },
      });
      expect(audits).toHaveLength(1);
      if (first.state === 'active') {
        expect(audits[0].changes).toMatchObject({
          subscription: {
            tenant_status: { from_status: status, to_status: expectedStatus },
          },
        });
      } else {
        expect(first.state).toBe('pending_evidence');
        expect(after.subscription_status).toBe('pending');
      }
      await expect(
        service.activate(tenantId, actorId, body, NOW),
      ).resolves.toEqual(first);
      expect(
        await db.audit_logs.findMany({ where: { tenant_id: tenantId } }),
      ).toEqual(audits);
      expect(
        await db.tenants.findUniqueOrThrow({ where: { id: tenantId } }),
      ).toEqual(after);
      console.log(
        `ACTIVATION_PG status=${status} result=${expectedStatus} replay=unchanged`,
      );
    },
  );
});

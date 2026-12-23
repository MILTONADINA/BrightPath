// Feature 93 PBR-4: the paid-until date never moves back. The real renewal and
// collection services over their in-memory Prisma fixture.
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { SaasRenewalService } from './saas-renewal.service';
import { SaasCollectionService } from './saas-collection.service';
import {
  SUB_ID,
  makeSubscription,
  makeTx,
} from './saas-lifecycle-fixture.spec-helper';

const FIRST = ['2027-01-31T00:00:00.000Z', '2027-02-28T00:00:00.000Z'];
const SECOND = ['2027-02-28T00:00:00.000Z', '2027-03-31T00:00:00.000Z'];

async function twoPendingTerms() {
  const life = makeTx(makeSubscription());
  const prisma = life.prisma as unknown as PrismaService;
  const audit = life.audit as unknown as AuditService;
  const renewals = new SaasRenewalService(prisma, audit);
  const collections = new SaasCollectionService(prisma, audit);
  for (const [index, [starts_at, ends_at]] of [FIRST, SECOND].entries())
    await renewals.renew(
      SUB_ID,
      {
        intent_id: `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${index + 1}`,
        base_version: life.state.sub.version,
        term_no: index + 1,
        starts_at,
        ends_at,
        plan_version_id: 'plan-v1',
        price_version_id: 'price-v1',
        currency: 'KES',
        amount: '1500.00',
        method: 'provider',
      },
      { userId: null, kind: 'job' },
    );
  const settle = (index: number) =>
    collections.reconcile(
      SUB_ID,
      String(life.intents[index].id),
      {
        effect_id: String(life.intents[index].effect_id),
        outcome: 'settled',
        evidence_ref: `evidence-${index}`,
        settled_amount: '1500.00',
        currency: 'KES',
      },
      { userId: null, kind: 'job' },
    );
  const period = () => [
    life.state.sub.current_period_start?.toISOString(),
    life.state.sub.current_period_end?.toISOString(),
  ];
  return { life, settle, period };
}

describe('PBR-4: paying an older term after a newer one', () => {
  it('keeps the paid-until date and still records the older settlement', async () => {
    const { life, settle, period } = await twoPendingTerms();
    await settle(1);
    expect(period()).toEqual(SECOND);
    const version = life.state.sub.version;
    const older = await settle(0);
    expect(period()).toEqual(SECOND);
    expect(older.collection_intent.status).toBe('settled');
    expect(life.tx.subscription_terms.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { status: 'active' } }),
    );
    expect(life.state.sub.version).toBe(version + 1);
  });
  it('moves the paid-until date forward in order', async () => {
    const { settle, period } = await twoPendingTerms();
    await settle(0);
    expect(period()).toEqual(FIRST);
    await settle(1);
    expect(period()).toEqual(SECOND);
  });
});

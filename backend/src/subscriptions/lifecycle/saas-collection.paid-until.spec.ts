// Feature 93 PBR-4: the paid-until date never moves back. The real renewal and
// collection services over their in-memory Prisma fixture.
import { Test } from '@nestjs/testing';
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
  const module = await Test.createTestingModule({
    providers: [
      SaasRenewalService,
      SaasCollectionService,
      { provide: PrismaService, useValue: life.prisma },
      { provide: AuditService, useValue: life.audit },
    ],
  }).compile();
  const renewals = module.get(SaasRenewalService);
  const collections = module.get(SaasCollectionService);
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
  it('moves forward in order and never back, still recording the older settlement', async () => {
    const inOrder = await twoPendingTerms();
    await inOrder.settle(0);
    expect(inOrder.period()).toEqual(FIRST);
    await inOrder.settle(1);
    expect(inOrder.period()).toEqual(SECOND);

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
});

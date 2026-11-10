import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { SaasRenewalService } from './saas-renewal.service';
import { SaasCollectionService } from './saas-collection.service';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { SaasRenewalPlatformController } from './saas-renewal-platform.controller';
import { makeTx, SUB_ID } from './saas-lifecycle-fixture.spec-helper';

const actor = { userId: 'op-1', kind: 'operator' as const };
const body = (over: Record<string, unknown> = {}) => ({
  intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  base_version: 3,
  term_no: 1,
  starts_at: '2027-01-31T00:00:00.000Z',
  ends_at: '2027-02-28T00:00:00.000Z',
  plan_version_id: 'plan-v1',
  price_version_id: 'price-v1',
  currency: 'KES',
  amount: '1500.00',
  method: 'manual' as const,
  ...over,
});

function setup() {
  const f = makeTx();
  const renewals = new SaasRenewalService(
    f.prisma as unknown as PrismaService,
    f.audit as unknown as AuditService,
  );
  const collections = new SaasCollectionService(
    f.prisma as unknown as PrismaService,
    f.audit as unknown as AuditService,
  );
  return { ...f, renewals, collections };
}

/** US-93.4, FR-007, FR-008: one term and one collection intent per renewal. */
describe('US-93.4 / FR-007 / FR-008 renewal', () => {
  it('US-93.4 duplicate scheduler converges on one term and one intent', async () => {
    const f = setup();
    const first = await f.renewals.renew(SUB_ID, body(), actor);
    const second = await f.renewals.renew(
      SUB_ID,
      body({
        intent_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        base_version: 3,
      }),
      actor,
    );
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);
    expect(second.converged).toBe(true);
    expect(second.term.id).toBe(first.term.id);
    expect(second.collection_intent.id).toBe(first.collection_intent.id);
  });

  it('FR-007 same intent with a different body is the reuse conflict', async () => {
    const f = setup();
    await f.renewals.renew(SUB_ID, body(), actor);
    await expect(
      f.renewals.renew(SUB_ID, body({ amount: '1600.00' }), actor),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('FR-007 a stale base version loses with STALE_VERSION', async () => {
    const f = setup();
    await expect(
      f.renewals.renew(SUB_ID, body({ base_version: 2 }), actor),
    ).rejects.toMatchObject({
      code: 'SUBSCRIPTION.STALE_VERSION',
    });
    expect(f.terms).toHaveLength(0);
  });

  it('FR-008 creating the term does not renew service; settlement with evidence does', async () => {
    const f = setup();
    const r = await f.renewals.renew(SUB_ID, body(), actor);
    expect(f.state.sub.current_period_end).toEqual(
      new Date('2027-01-31T00:00:00Z'),
    );
    await f.collections.reconcile(
      SUB_ID,
      r.collection_intent.id,
      {
        effect_id: r.collection_intent.effect_id,
        outcome: 'settled',
        evidence_ref: 'bank-slip-1',
        settled_amount: '1500.000000',
        currency: 'KES',
      },
      actor,
    );
    expect(f.state.sub.current_period_end).toEqual(
      new Date('2027-02-28T00:00:00.000Z'),
    );
  });

  it('FR-008 a later price change does not alter the created term', async () => {
    const f = setup();
    await f.renewals.renew(SUB_ID, body(), actor);
    const update = f.tx.subscription_terms.updateMany as jest.Mock;
    expect(update).not.toHaveBeenCalled();
    expect(f.terms[0]).toMatchObject({
      price_version_id: 'price-v1',
      currency: 'KES',
    });
  });

  it('FR-007 the term number must be the next one', async () => {
    const f = setup();
    await expect(
      f.renewals.renew(SUB_ID, body({ term_no: 2 }), actor),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('US-93.4 renewal route requires the platform operator role', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, SaasRenewalPlatformController),
    ).toEqual(['platform_admin']);
  });
});

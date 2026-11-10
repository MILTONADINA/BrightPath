import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import { SaasReactivationService } from './saas-reactivation.service';
import { SaasReactivationDependencyAdapter } from './saas-reactivation-dependency.adapter';
import {
  makeSubscription,
  makeTx,
  SUB_ID,
} from './saas-lifecycle-fixture.spec-helper';

const actor = { userId: 'op-1', kind: 'operator' as const };
const dto = {
  intent_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
  base_version: 3,
  new_terms_ref: 'terms-2027',
  starts_at: '2027-03-01T00:00:00.000Z',
  ends_at: '2027-04-01T00:00:00.000Z',
  plan_version_id: 'plan-v2',
  price_version_id: 'price-v2',
  currency: 'KES',
  amount: '1800.00',
};

function setup(eligible: boolean) {
  const f = makeTx(
    makeSubscription({ status: 'cancelled', cancel_at_period_end: true }),
  );
  const deps = new SaasReactivationDependencyAdapter();
  if (eligible) {
    jest.spyOn(deps, 'resolve').mockResolvedValue({
      priorProfileCurrent: true,
      evidenceExpiresAt: new Date('2028-01-01T00:00:00Z'),
      artifactsCompatible: true,
      usage: { students: 1, staff: 1, storageBytes: 0 },
      limits: { students: null, staff: null, storageBytes: null },
    });
  }
  const svc = new SaasReactivationService(
    f.prisma as unknown as PrismaService,
    f.audit as unknown as AuditService,
    deps,
  );
  return { ...f, svc };
}

/** US-93.7, FR-013, FR-014: reactivate only a still-eligible tenant. */
describe('US-93.7 / FR-013 / FR-014 reactivation', () => {
  it('US-93.7 stale profile and indeterminate effect refuse with no state change', async () => {
    const f = setup(false);
    f.intents.push({
      id: 'i1',
      status: 'indeterminate',
      amount: '1',
      currency: 'KES',
    });
    await expect(f.svc.reactivate(SUB_ID, dto, actor)).rejects.toMatchObject({
      code: 'SUBSCRIPTION.REACTIVATION_BLOCKED',
      details: {
        blockers: expect.arrayContaining([
          'PROFILE_STALE',
          'INDETERMINATE_EFFECT',
        ]),
      },
    });
    expect(f.state.sub.status).toBe('cancelled');
    expect(f.terms).toHaveLength(0);
    expect(f.tx.subscription_reactivations.create).not.toHaveBeenCalled();
  });

  it('FR-014 success appends a new term under the new terms', async () => {
    const f = setup(true);
    const r = await f.svc.reactivate(SUB_ID, dto, actor);
    expect(r.status).toBe('reactivation_pending');
    expect(f.terms).toHaveLength(1);
    expect(f.terms[0]).toMatchObject({
      source: 'reactivation',
      price_version_id: 'price-v2',
    });
    expect(f.tx.subscription_terms.updateMany).not.toHaveBeenCalled();
  });

  it('FR-014 reactivation replay by intent_id appends nothing', async () => {
    const f = setup(true);
    await f.svc.reactivate(SUB_ID, dto, actor);
    const digest = (f.tx.subscription_terms.create as jest.Mock).mock
      .calls[0][0].data.request_digest;
    (
      f.tx.subscription_reactivations.findFirst as jest.Mock
    ).mockResolvedValueOnce({
      request_digest: digest,
      new_term_id: f.terms[0].id,
    });
    const again = await f.svc.reactivate(SUB_ID, dto, actor);
    expect(again.replayed).toBe(true);
    expect(f.terms).toHaveLength(1);
  });
});

import 'reflect-metadata';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { CATALOGUE_OPERATION_KEY } from '../release/release-operation.decorator';
import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
  findBinding,
} from '../release/release-operation-catalogue';
import { SaasOperatorQueueController } from './saas-operator-queue.controller';
import { SaasReactivationService } from './saas-reactivation.service';
import { SaasReactivationDependencyAdapter } from './saas-reactivation-dependency.adapter';
import {
  makeSubscription,
  makeTx,
  NOW,
  SUB_ID,
} from './saas-lifecycle-fixture.spec-helper';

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

function setup(opts: { eligible: boolean; status?: string }) {
  const f = makeTx(
    makeSubscription({
      status: opts.status ?? 'cancelled',
      cancel_at_period_end: true,
    }),
  );
  const deps = new SaasReactivationDependencyAdapter();
  const resolve = jest.spyOn(deps, 'resolve');
  if (opts.eligible) {
    resolve.mockResolvedValue({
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
  return { ...f, svc, resolve };
}

function expectNoWrites(f: ReturnType<typeof setup>, version: number) {
  expect(f.tx.tenant_subscription.updateMany).not.toHaveBeenCalled();
  expect(f.tx.subscription_terms.create).not.toHaveBeenCalled();
  expect(f.tx.collection_intents.create).not.toHaveBeenCalled();
  expect(f.tx.subscription_transitions.create).not.toHaveBeenCalled();
  expect(f.tx.subscription_reactivations.create).not.toHaveBeenCalled();
  expect(f.audit.logAwait).not.toHaveBeenCalled();
  expect(f.state.sub.version).toBe(version);
}

/** US-93.7, FR-013: read-only eligibility with the itemized blocker list. */
describe('US-93.7 / FR-013 reactivation eligibility read', () => {
  it('US-93.7 a stale profile and an outstanding indeterminate effect are itemized with no state change', async () => {
    const f = setup({ eligible: false });
    f.intents.push({
      id: 'intent-x',
      status: 'indeterminate',
      tenant_id: f.state.sub.tenant_id,
    });
    const result = await f.svc.eligibility(SUB_ID, 'terms-2027');
    expect(result).toEqual({
      subscription_id: SUB_ID,
      status: 'cancelled',
      version: 3,
      state_reactivatable: true,
      eligible: false,
      blockers: [
        'PROFILE_STALE',
        'INDETERMINATE_EFFECT',
        'EVIDENCE_EXPIRED',
        'ARTIFACT_INCOMPATIBLE',
      ],
      evaluated_at: NOW.toISOString(),
    });
    expectNoWrites(f, 3);
  });

  it('FR-013 the indeterminate-effect count is predicated on the subscription tenant', async () => {
    const f = setup({ eligible: false });
    await f.svc.eligibility(SUB_ID, null);
    expect(f.tx.collection_intents.count).toHaveBeenCalledWith({
      where: {
        tenant_id: f.state.sub.tenant_id,
        subscription_id: SUB_ID,
        status: 'indeterminate',
      },
    });
    expect(f.resolve).toHaveBeenCalledWith(f.state.sub.tenant_id, '');
  });

  it('FR-013 a still-eligible tenant reports eligible with no blockers and still writes nothing', async () => {
    const f = setup({ eligible: true });
    const result = await f.svc.eligibility(SUB_ID, 'terms-2027');
    expect(result.eligible).toBe(true);
    expect(result.blockers).toEqual([]);
    expectNoWrites(f, 3);
  });

  it('FR-013 a non-reactivatable state is never eligible, even with no blockers', async () => {
    const f = setup({ eligible: true, status: 'active' });
    const result = await f.svc.eligibility(SUB_ID, 'terms-2027');
    expect(result.state_reactivatable).toBe(false);
    expect(result.eligible).toBe(false);
    expect(result.blockers).toEqual([]);
    expectNoWrites(f, 3);
  });

  it('FR-013 the read and the mutation share one evaluation: reactivate refuses with exactly the blockers the read reports', async () => {
    const f = setup({ eligible: false });
    const read = await f.svc.eligibility(SUB_ID, dto.new_terms_ref);
    let thrown: unknown;
    try {
      await f.svc.reactivate(SUB_ID, dto, {
        userId: 'op-1',
        kind: 'operator',
      });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toMatchObject({
      code: 'SUBSCRIPTION.REACTIVATION_BLOCKED',
    });
    expect((thrown as { details?: unknown }).details).toEqual({
      blockers: read.blockers,
    });
    expect(f.state.sub.version).toBe(3);
  });

  it('US-93.7 the route is a platform-operator read bound to its own catalogue operation and disabled in the active profile', () => {
    const handler = SaasOperatorQueueController.prototype
      .reactivationEligibility as unknown as object;
    expect(Reflect.getMetadata(CATALOGUE_OPERATION_KEY, handler)).toBe(
      'saas.subscription.reactivation_eligibility.read',
    );
    expect(Reflect.getMetadata(ROLES_KEY, SaasOperatorQueueController)).toEqual(
      ['platform_admin'],
    );
    expect(
      findBinding('saas.subscription.reactivation_eligibility.read'),
    ).toMatchObject({
      group: 'SAAS',
      requirement_id: 'BP-SAAS-REACTIVATE-001',
      method: 'GET',
      path: '/platform/subscriptions/:id/reactivation-eligibility',
    });
    expect(
      admitOperation(
        'saas.subscription.reactivation_eligibility.read',
        ACTIVE_RELEASE_PROFILE,
      ).admitted,
    ).toBe(false);
  });
});

import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import { SaasReactivationService } from './saas-reactivation.service';
import {
  SaasReactivationDependencyAdapter,
  type ReactivationDependencies,
} from './saas-reactivation-dependency.adapter';
import {
  makeSubscription,
  makeTx,
  NOW,
  SUB_ID,
  TENANT,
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
const clear: ReactivationDependencies = {
  priorProfileCurrent: true,
  evidenceExpiresAt: new Date(NOW.getTime() + 86_400_000),
  artifactsCompatible: true,
  usage: { students: 10, staff: 2, storageBytes: 100 },
  limits: { students: 50, staff: 5, storageBytes: 1000 },
};
const allBad: ReactivationDependencies = {
  priorProfileCurrent: false,
  evidenceExpiresAt: new Date(NOW.getTime() - 1000),
  artifactsCompatible: false,
  usage: { students: 60, staff: 2, storageBytes: 100 },
  limits: { students: 50, staff: 5, storageBytes: 1000 },
};

function setup(deps: ReactivationDependencies, status = 'cancelled') {
  const f = makeTx(makeSubscription({ status, cancel_at_period_end: true }));
  const adapter = new SaasReactivationDependencyAdapter();
  jest.spyOn(adapter, 'resolve').mockResolvedValue(deps);
  const created: Record<string, unknown>[] = [];
  f.tx.subscription_reactivations.create.mockImplementation(
    async ({ data }: { data: Record<string, unknown> }) => {
      created.push(data);
      return data;
    },
  );
  f.tx.subscription_reactivations.findFirst.mockImplementation(
    async ({ where }: { where: { tenant_id: string; intent_id: string } }) =>
      created.find(
        (c) =>
          c.tenant_id === where.tenant_id && c.intent_id === where.intent_id,
      ) ?? null,
  );
  const svc = new SaasReactivationService(
    f.prisma as unknown as PrismaService,
    f.audit as unknown as AuditService,
    adapter,
  );
  return { ...f, svc, created, adapter };
}

const noWrites = (f: ReturnType<typeof setup>) => {
  expect(f.state.sub.status).toBe('cancelled');
  expect(f.state.sub.version).toBe(3);
  expect(f.tx.tenant_subscription.updateMany).not.toHaveBeenCalled();
  expect(f.tx.subscription_terms.create).not.toHaveBeenCalled();
  expect(f.tx.subscription_terms.updateMany).not.toHaveBeenCalled();
  expect(f.tx.collection_intents.create).not.toHaveBeenCalled();
  expect(f.tx.subscription_reactivations.create).not.toHaveBeenCalled();
  expect(f.tx.subscription_transitions.create).not.toHaveBeenCalled();
};

describe('feature 93 reactivation rows', () => {
  it('BP-SAAS-REACTIVATE-001 FR-013 a request with every blocker is refused with the full itemized list and no state change', async () => {
    const f = setup(allBad);
    f.intents.push({ id: 'i1', status: 'indeterminate' });
    const err = await f.svc.reactivate(SUB_ID, dto, actor).catch((e) => e);
    expect(err).toMatchObject({
      code: 'SUBSCRIPTION.REACTIVATION_BLOCKED',
      details: {
        blockers: [
          'PROFILE_STALE',
          'INDETERMINATE_EFFECT',
          'EVIDENCE_EXPIRED',
          'QUOTA_EXCEEDED',
          'ARTIFACT_INCOMPATIBLE',
        ],
      },
    });
    noWrites(f);
    // The indeterminate-effect check is predicated on the subscription's tenant.
    expect(f.tx.collection_intents.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: TENANT,
        subscription_id: SUB_ID,
        status: 'indeterminate',
      }),
    });
  });

  it.each([
    ['PROFILE_STALE', { priorProfileCurrent: false }, false],
    ['EVIDENCE_EXPIRED', { evidenceExpiresAt: NOW }, false],
    ['EVIDENCE_EXPIRED', { evidenceExpiresAt: null }, false],
    ['ARTIFACT_INCOMPATIBLE', { artifactsCompatible: false }, false],
    ['QUOTA_EXCEEDED', { usage: { ...clear.usage, staff: 6 } }, false],
    [
      'QUOTA_EXCEEDED',
      { usage: { ...clear.usage, storageBytes: 1001 } },
      false,
    ],
    ['INDETERMINATE_EFFECT', {}, true],
  ])(
    'BP-SAAS-REACTIVATE-001 FR-013 the single blocker %s (%j) alone refuses reactivation',
    async (blocker, over, indeterminate) => {
      const f = setup({ ...clear, ...over });
      if (indeterminate) f.intents.push({ id: 'i1', status: 'indeterminate' });
      await expect(f.svc.reactivate(SUB_ID, dto, actor)).rejects.toMatchObject({
        details: { blockers: [blocker] },
      });
      noWrites(f);
    },
  );

  it('BP-SAAS-REACTIVATE-001 FR-013 eligibility is re-evaluated at every request: a cleared blocker lets it through and a re-opened one refuses again', async () => {
    const f = setup(allBad);
    await expect(f.svc.reactivate(SUB_ID, dto, actor)).rejects.toMatchObject({
      code: 'SUBSCRIPTION.REACTIVATION_BLOCKED',
    });
    f.adapter.resolve = jest.fn().mockResolvedValue(clear);
    const ok = await f.svc.reactivate(SUB_ID, dto, actor);
    expect(ok.status).toBe('reactivation_pending');
    expect(f.adapter.resolve).toHaveBeenCalledWith(TENANT, dto.new_terms_ref);
  });

  it('BP-SAAS-REACTIVATE-001 FR-013 a state that is not reactivatable is refused with no state change even when every dependency is clear', async () => {
    const f = setup(clear, 'active');
    await expect(f.svc.reactivate(SUB_ID, dto, actor)).rejects.toMatchObject({
      details: { refusals: ['STATE_NOT_REACTIVATABLE'] },
    });
    expect(f.state.sub.status).toBe('active');
    expect(f.tx.subscription_terms.create).not.toHaveBeenCalled();
    expect(f.tx.subscription_reactivations.create).not.toHaveBeenCalled();
  });

  it('BP-SAAS-REACTIVATE-001 FR-014 success appends a new term and facts under the new terms and rewrites no earlier history', async () => {
    const f = setup(clear);
    const prior = {
      id: 'term-0',
      term_no: 4,
      source: 'renewal',
      status: 'settled',
      price_version_id: 'price-v1',
    };
    f.terms.push({ ...prior });
    const priorSnapshot = JSON.parse(JSON.stringify(f.terms));
    const r = await f.svc.reactivate(SUB_ID, dto, actor);

    expect(r).toMatchObject({
      status: 'reactivation_pending',
      replayed: false,
    });
    expect(f.terms).toHaveLength(2);
    expect(f.terms[0]).toEqual(priorSnapshot[0]);
    expect(f.terms[1]).toMatchObject({
      tenant_id: TENANT,
      subscription_id: SUB_ID,
      term_no: 5,
      source: 'reactivation',
      plan_version_id: 'plan-v2',
      price_version_id: 'price-v2',
      currency: 'KES',
      status: 'pending_collection',
      intent_id: dto.intent_id,
    });
    expect(String(f.terms[1].amount)).toBe('1800');
    expect(f.state.sub).toMatchObject({
      status: 'reactivation_pending',
      version: 4,
    });
    expect(f.tx.subscription_terms.updateMany).not.toHaveBeenCalled();
    expect(f.intents).toHaveLength(1);
    expect(f.intents[0]).toMatchObject({
      tenant_id: TENANT,
      term_id: 'term-2',
      currency: 'KES',
      status: 'pending',
    });
    expect(f.created).toHaveLength(1);
    expect(f.created[0]).toMatchObject({
      new_terms_ref: 'terms-2027',
      new_term_id: 'term-2',
    });
    const transition = f.tx.subscription_transitions.create.mock.calls[0][0];
    expect(JSON.stringify(transition)).toContain('reactivated');
    expect(f.audit.logAwait).toHaveBeenCalled();
  });

  it('BP-SAAS-REACTIVATE-001 FR-014 the same intent_id twice returns the one appended term and writes nothing more; a changed body under that intent_id is refused', async () => {
    const f = setup(clear);
    const first = await f.svc.reactivate(SUB_ID, dto, actor);
    const writes = () => [
      f.tx.tenant_subscription.updateMany.mock.calls.length,
      f.tx.subscription_terms.create.mock.calls.length,
      f.tx.collection_intents.create.mock.calls.length,
      f.tx.subscription_reactivations.create.mock.calls.length,
      f.tx.subscription_transitions.create.mock.calls.length,
    ];
    expect(writes()).toEqual([1, 1, 1, 1, 1]);

    const again = await f.svc.reactivate(SUB_ID, dto, actor);
    expect(again.replayed).toBe(true);
    expect(again.term).toEqual(first.term);
    expect(writes()).toEqual([1, 1, 1, 1, 1]);
    expect(f.terms).toHaveLength(1);

    await expect(
      f.svc.reactivate(SUB_ID, { ...dto, amount: '9999.00' }, actor),
    ).rejects.toBeDefined();
    expect(writes()).toEqual([1, 1, 1, 1, 1]);
  });

  it('BP-SAAS-REACTIVATE-001 FR-014 a stale base_version refuses the reactivation and appends no term', async () => {
    const f = setup(clear);
    await expect(
      f.svc.reactivate(SUB_ID, { ...dto, base_version: 2 }, actor),
    ).rejects.toBeDefined();
    expect(f.state.sub.version).toBe(3);
    expect(f.state.sub.status).toBe('cancelled');
  });
});

/**
 * J136 (feature 36 FR-018c AC1, AC3, AC4): the live grant and step-up are read
 * again in the writing transaction, a refusal writes nothing, one intent is one
 * person's, and the owner's review states a scheduled cancellation.
 */
import { SKIP_IDEMPOTENCY_KEY } from '../common/skip-idempotency.decorator';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { CancellationTermsController } from './cancellation-terms.controller';
import { CancellationTermsService } from './cancellation-terms.service';
import { cancellationReview } from './owner-cancellation-review.helper';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { TenantCancellationController } from './tenant-cancellation.controller';
import { UnconfiguredTenantBillingStop } from './tenant-cancellation.helper';
import { TenantCancellationService } from './tenant-cancellation.service';

const lapsed = () =>
  Promise.reject(
    new StepUpRefusal(
      ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
      'lapsed during the wait',
    ),
  );
const allowed = () => Promise.resolve();

const dto = {
  intent_id: 'i1',
  subscription_id: 's1',
  policy_version: 1,
  requested_effective_at: '2027-01-01T00:00:00.000Z',
  reason: 'closing',
};
const terms = {
  intent_id: 'd1',
  notice_period_days: 1,
  appeal_period_days: 1,
  reactivation_window_days: 1,
  retained_paths: [],
  source_ref: 'memo',
  effective_from: '2026-01-01T00:00:00.000Z',
};

/** A database that records every write and holds the rows given to it. */
function world(found: Record<string, unknown> = {}) {
  const writes: string[] = [];
  const order: string[] = [];
  const write = (name: string) => () => {
    writes.push(name);
    return Promise.resolve({ id: 'x', count: 1 });
  };
  const tx = {
    $queryRaw: () => {
      order.push('lock');
      return Promise.resolve([{ id: 't1' }]);
    },
    $executeRaw: () => {
      order.push('lock');
      return Promise.resolve(1);
    },
    audit_logs: { create: write('audit') },
    tenant_cancellations: {
      findUnique: () => Promise.resolve(found.cancellation ?? null),
      findFirst: () => Promise.resolve(null),
      create: write('cancellation'),
    },
    tenant_cancellation_policies: {
      findFirst: () => Promise.resolve(found.version ?? null),
      findFirstOrThrow: () => Promise.resolve(found.version),
      create: write('terms'),
      updateMany: write('terms'),
    },
  };
  const prisma = { $transaction: (work: (t: unknown) => unknown) => work(tx) };
  return { prisma: prisma as never, writes, order, tx };
}

describe('J136 live read after the lock', () => {
  it.each([
    [
      'cancel',
      (p: never, recheck: () => Promise<void>) =>
        new TenantCancellationService(
          p,
          new UnconfiguredTenantBillingStop(),
        ).cancel('t1', 'owner', dto, recheck),
    ],
    [
      'draft',
      (p: never, recheck: () => Promise<void>) =>
        new CancellationTermsService(p).draft('a', 't1', terms, recheck),
    ],
    [
      'publish',
      (p: never, recheck: () => Promise<void>) =>
        new CancellationTermsService(p).publish('b', 't1', 'v1', 1, recheck),
    ],
  ])(
    '%s refuses with no row and a free key when the proof ran out',
    async (_act, run) => {
      const w = world();
      const recheck = jest.fn(() => {
        w.order.push('recheck');
        return lapsed();
      });
      await expect(run(w.prisma, recheck)).rejects.toMatchObject({
        provenNoEffect: true,
      });
      expect(recheck).toHaveBeenCalledWith(w.tx);
      expect(w.order).toEqual(['lock', 'recheck']);
      expect(w.writes).toEqual([]);
    },
  );

  it('refuses the same cancel intent from another person', async () => {
    const first = world();
    await new TenantCancellationService(
      first.prisma,
      new UnconfiguredTenantBillingStop(),
    )
      .cancel('t1', 'owner', dto, allowed)
      .catch(() => undefined);
    const held = world({
      cancellation: { requested_by: 'owner', request_digest: 'x' },
    });
    await expect(
      new TenantCancellationService(
        held.prisma,
        new UnconfiguredTenantBillingStop(),
      ).cancel('t1', 'other', dto, allowed),
    ).rejects.toMatchObject({ provenNoEffect: true });
    expect(held.writes).toEqual([]);
  });

  it('refuses a draft intent another person used', async () => {
    const service = new CancellationTermsService(
      world({ version: { id: 'v1', drafted_by: 'a', request_digest: 'x' } })
        .prisma,
    );
    await expect(
      service.draft('z', 't1', terms, allowed),
    ).rejects.toMatchObject({
      provenNoEffect: true,
    });
  });

  it('does not answer a publish replay that names another version', async () => {
    const service = new CancellationTermsService(
      world({
        version: { id: 'v1', state: 'approved', approved_by: 'b', version: 1 },
      }).prisma,
    );
    await expect(
      service.publish('b', 't1', 'v1', 2, allowed),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_CANCELLATION_CONFLICT });
  });

  it('never answers these acts from a stored response', () => {
    for (const handler of [
      TenantCancellationController.prototype.cancel,
      CancellationTermsController.prototype.draft,
      CancellationTermsController.prototype.publish,
    ])
      expect(Reflect.getMetadata(SKIP_IDEMPOTENCY_KEY, handler)).toBe(true);
  });

  it('asks the authority with the writing transaction', async () => {
    const assert = jest.fn(() => Promise.resolve());
    const cancel = jest.fn(
      (
        _t: string,
        _a: string,
        _d: unknown,
        recheck: (tx: unknown) => unknown,
      ) => recheck('TX'),
    );
    const controller = new TenantCancellationController(
      { assert } as unknown as TenancyLifecycleAuthority,
      { cancel } as never,
    );
    const req = { user: { sub: 'o', id: 'o', tenant_id: 't1' } } as never;
    await controller.cancel('t1', dto, req);
    expect(assert).toHaveBeenLastCalledWith(
      'o',
      'tenant.cancel',
      req,
      't1',
      'TX',
    );
  });
});

describe('J136 owner review after cancelling', () => {
  it('states the effective time, the policy version and what stays', async () => {
    const at = new Date('2027-03-01T00:00:00.000Z');
    const tx = {
      tenant_subscription: {
        findUnique: () =>
          Promise.resolve({ id: 's1', tenants: { name: 'Hill School' } }),
      },
      tenant_cancellations: {
        findFirst: jest.fn(() =>
          Promise.resolve({
            policy_version: 3,
            effective_at: at,
            notice_ends_at: at,
            appeal_ends_at: at,
            reactivation_eligible_until: at,
            retained_paths: ['export'],
            billing_stop_state: 'pending',
          }),
        ),
      },
    };
    const review = await cancellationReview(tx as never, 't1');
    expect(tx.tenant_cancellations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', state: 'scheduled' },
      }),
    );
    expect(review.scheduled).toEqual({
      policy_version: 3,
      effective_at: at.toISOString(),
      notice_ends_at: at.toISOString(),
      appeal_ends_at: at.toISOString(),
      reactivation_eligible_until: at.toISOString(),
      retained_paths: ['export'],
      billing_stop_state: 'pending',
    });
    expect(review.policy_version).toBeNull();
  });
});

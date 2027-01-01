import { CacheService } from '../cache/cache.service';
import { SubscriptionCacheService } from './subscription-cache.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { SaasCancellationService } from './lifecycle/saas-cancellation.service';
import {
  makeSubscription,
  makeTx,
  NOW,
  TENANT,
} from './lifecycle/saas-lifecycle-fixture.spec-helper';

describe('SubscriptionCacheService', () => {
  const cache = {
    isAvailable: jest.fn(),
    del: jest.fn(),
  };
  let service: SubscriptionCacheService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new SubscriptionCacheService(cache as unknown as CacheService);
  });

  it('deletes the tenant-scoped subscription status key', async () => {
    cache.isAvailable.mockReturnValue(true);
    cache.del.mockResolvedValue(undefined);

    await expect(service.invalidateTenantCache('tenant-1')).resolves.toBe(
      undefined,
    );

    expect(cache.del).toHaveBeenCalledWith('sub:status:tenant-1');
  });

  it('does nothing without a tenant or an available cache', async () => {
    cache.isAvailable.mockReturnValue(false);

    await service.invalidateTenantCache('');
    await service.invalidateTenantCache('tenant-1');

    expect(cache.del).not.toHaveBeenCalled();
  });

  it('does not make a successful write fail when cache deletion fails', async () => {
    cache.isAvailable.mockReturnValue(true);
    cache.del.mockRejectedValue(new Error('cache unavailable'));

    await expect(service.invalidateTenantCache('tenant-1')).resolves.toBe(
      undefined,
    );
  });
});

/**
 * Feature 93 Test Coverage Map, task D4 (US-93.6). The cache service is the
 * surface a cancellation reaches after commit: it only drops the tenant's
 * status cache entry so SubscriptionGuard re-reads the committed row. The
 * cancellation itself (SaasCancellationService) keeps the tenant, its data
 * and its entitlement until effective_at; nothing here deletes or archives.
 */
describe('SubscriptionCacheService', () => {
  it('BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant', async () => {
    const f = makeTx(
      makeSubscription({
        current_period_end: new Date('2027-02-28T00:00:00Z'),
      }),
    );
    f.intents.push(
      { id: 'i-s', status: 'settled', amount: '0.10', currency: 'KES' },
      // The concurrent renewal's collection intent, still pending.
      {
        id: 'i-p',
        status: 'pending',
        amount: '1500.000001',
        currency: 'KES',
        method: 'manual',
      },
      // A lost provider response, still indeterminate.
      { id: 'i-x', status: 'indeterminate', amount: '5.50', currency: 'USD' },
    );
    const cancellations = new SaasCancellationService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
    );
    const dto = {
      intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      base_version: 3,
      effective_at: '2027-02-15T00:00:00.000Z',
      reason: 'Moving to another provider',
    };
    const actor = { userId: 'admin-1', kind: 'school_admin' as const };
    const before = f.state.sub;

    const record = await cancellations.cancel(TENANT, dto, actor, 'sess');
    expect(record.billing_consequences).toMatchObject({
      currencies: [
        {
          currency: 'KES',
          settled: '0.100000',
          outstanding: '1500.000001',
          refunded: '0.000000',
          forgiven: '0.000000',
        },
        {
          currency: 'USD',
          settled: '0.000000',
          outstanding: '5.500000',
          refunded: '0.000000',
          forgiven: '0.000000',
        },
      ],
    });

    // Lost response: the retry is answered from the one record.
    const create = f.tx.subscription_cancellations.create as jest.Mock;
    (
      f.tx.subscription_cancellations.findFirst as jest.Mock
    ).mockResolvedValueOnce({
      id: record.id,
      subscription_id: record.subscription_id,
      intent_id: record.intent_id,
      effective_at: new Date(record.effective_at),
      reason: record.reason,
      consequences: record.billing_consequences,
      actor_user_id: create.mock.calls[0][0].data.actor_user_id,
      request_digest: create.mock.calls[0][0].data.request_digest,
    });
    await expect(
      cancellations.cancel(TENANT, dto, actor, 'sess'),
    ).resolves.toMatchObject({ id: record.id, replayed: true });
    expect(create).toHaveBeenCalledTimes(1);

    // The tenant keeps its subscription row and its entitlement until the
    // stated effective time; the pending effects stay reconcilable.
    expect(record.tenant_retained).toBe(true);
    expect(f.state.sub).toMatchObject({
      id: before.id,
      tenant_id: TENANT,
      status: 'cancelled',
      cancel_at_period_end: true,
      current_period_end: new Date(dto.effective_at),
    });
    expect((f.state.sub.current_period_end as Date).getTime()).toBeGreaterThan(
      NOW.getTime(),
    );
    expect(f.intents.map((i) => i.status)).toEqual([
      'settled',
      'pending',
      'indeterminate',
    ]);

    // After commit only the tenant's own status key is dropped, once per
    // write; no pattern purge and no tenant data is touched.
    const cache = {
      isAvailable: jest.fn().mockReturnValue(true),
      del: jest.fn().mockResolvedValue(undefined),
      delPattern: jest.fn(),
    };
    const service = new SubscriptionCacheService(
      cache as unknown as CacheService,
    );
    await service.invalidateTenantCache(TENANT);
    expect(cache.del).toHaveBeenCalledTimes(1);
    expect(cache.del).toHaveBeenCalledWith(`sub:status:${TENANT}`);
    expect(cache.delPattern).not.toHaveBeenCalled();
    // The cache service holds no handle that could delete a tenant.
    expect(
      Object.getOwnPropertyNames(SubscriptionCacheService.prototype).filter(
        (name) => /delete|archive|purge|remove|cancel/i.test(name),
      ),
    ).toEqual([]);
  });
});

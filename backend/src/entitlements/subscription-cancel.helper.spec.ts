import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  cancelTenantSubscription,
  TENANT_CANCELLABLE_STATUSES,
} from './subscription-cancel.helper';
import { subscriptionGrantsAccess } from './entitlements-failclosed.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Tenant cancellation must not be able to launder a platform-imposed denial
 * into an access-granting status.
 *
 * `cancelled` + a future current_period_end GRANTS access (SubscriptionGuard
 * and subscriptionGrantsAccess agree on this so a paying customer who cancels
 * mid-period keeps the period they paid for). The cancel write used to be
 * predicated on `tenant_id` alone, so a tenant suspended by a platform admin —
 * whose current_period_end is left in the future — could call the
 * @SkipSubscription route POST /entitlements/subscription/cancel and rewrite
 * `suspended` to `cancelled`, restoring guarded product access.
 */

const TENANT = 'tenant-cancel-fixture-0001';
const OTHER_TENANT = 'tenant-other-fixture-0002';
/** Distinctly in the future so a wrong-source date cannot pass by accident. */
const FUTURE_PERIOD_END = new Date(Date.now() + 20 * 86_400_000);

interface Row {
  tenant_id: string;
  status: string;
  cancel_at_period_end?: boolean;
  cancelled_at?: Date | null;
  updated_at?: Date | null;
}

/**
 * Minimal but FAITHFUL stand-in for `tenant_subscription`: `updateMany` honours
 * the WHERE predicate (including `status: { in: [...] }`), so a fix that drops
 * the predicate really does mutate the fixture row here.
 */
function fakeDb(rows: Row[]) {
  const store: Row[] = rows.map((r) => ({ ...r }));
  const updateMany = jest.fn(
    (args: {
      where: { tenant_id: string; status?: { in: string[] } };
      data: Record<string, unknown>;
    }) => {
      const allowed = args.where.status?.in;
      const matched = store.filter(
        (r) =>
          r.tenant_id === args.where.tenant_id &&
          (allowed === undefined || allowed.includes(r.status)),
      );
      matched.forEach((r) => Object.assign(r, args.data));
      return Promise.resolve({ count: matched.length });
    },
  );
  const findUnique = jest.fn((args: { where: { tenant_id: string } }) =>
    Promise.resolve(
      store.find((r) => r.tenant_id === args.where.tenant_id) ?? null,
    ),
  );
  const prisma = {
    tenant_subscription: { updateMany, findUnique },
  } as unknown as Pick<PrismaService, 'tenant_subscription'>;
  return { prisma, store, updateMany, findUnique };
}

describe('cancelTenantSubscription — platform-imposed states are not tenant-cancellable', () => {
  it('the allowlist is non-empty and covers every tenant-owned status', () => {
    expect(TENANT_CANCELLABLE_STATUSES.length).toBeGreaterThan(0);
    expect([...TENANT_CANCELLABLE_STATUSES].sort()).toEqual([
      'active',
      'past_due',
      'trial',
      'trialing',
    ]);
  });

  // ── REGRESSION ────────────────────────────────────────────────────────────
  it.each([['suspended'], ['expired']])(
    'REGRESSION: a platform-imposed %s subscription is refused and left untouched',
    async (platformStatus) => {
      const { prisma, store } = fakeDb([
        { tenant_id: TENANT, status: platformStatus },
      ]);

      await expect(cancelTenantSubscription(prisma, TENANT)).rejects.toThrow(
        ConflictException,
      );

      // The row still carries the platform's verdict…
      expect(store[0].status).toBe(platformStatus);
      expect(store[0].cancel_at_period_end).toBeUndefined();
      // …so the guard still denies it, and the escalation that a rewrite would
      // have produced is exactly the one asserted here to be access-granting.
      expect(subscriptionGrantsAccess(store[0].status, FUTURE_PERIOD_END)).toBe(
        false,
      );
      expect(subscriptionGrantsAccess('cancelled', FUTURE_PERIOD_END)).toBe(
        true,
      );
    },
  );

  it('REGRESSION: the refusal names the blocking status without inventing a 404', async () => {
    const { prisma } = fakeDb([{ tenant_id: TENANT, status: 'suspended' }]);
    await expect(cancelTenantSubscription(prisma, TENANT)).rejects.toThrow(
      /suspended/,
    );
    await expect(cancelTenantSubscription(prisma, TENANT)).rejects.not.toThrow(
      NotFoundException,
    );
  });

  // ── PRESERVATION ──────────────────────────────────────────────────────────
  // Literal statuses, NOT derived from TENANT_CANCELLABLE_STATUSES: a table
  // driven by the constant under test silently shrinks when that constant is
  // narrowed, so it could never catch an over-strict allowlist.
  it.each([['active'], ['trial'], ['trialing'], ['past_due']])(
    'PRESERVATION: a tenant may still cancel from %s',
    async (status) => {
      const { prisma, store } = fakeDb([{ tenant_id: TENANT, status }]);

      await expect(
        cancelTenantSubscription(prisma, TENANT),
      ).resolves.toBeUndefined();

      expect(store[0].status).toBe('cancelled');
      expect(store[0].cancel_at_period_end).toBe(true);
      expect(store[0].cancelled_at).toBeInstanceOf(Date);
    },
  );

  it('PRESERVATION: an active cancellation keeps access until period end', async () => {
    const { prisma, store } = fakeDb([{ tenant_id: TENANT, status: 'active' }]);
    await cancelTenantSubscription(prisma, TENANT);
    expect(store[0].status).toBe('cancelled');
    expect(subscriptionGrantsAccess(store[0].status, FUTURE_PERIOD_END)).toBe(
      true,
    );
  });

  it('PRESERVATION: no subscription row still raises the unchanged 404', async () => {
    const { prisma, findUnique } = fakeDb([]);
    await expect(cancelTenantSubscription(prisma, TENANT)).rejects.toThrow(
      NotFoundException,
    );
    await expect(cancelTenantSubscription(prisma, TENANT)).rejects.toThrow(
      'No active subscription to cancel',
    );
    expect(findUnique).toHaveBeenCalled();
  });

  it('PRESERVATION: another tenant’s active subscription is never touched', async () => {
    const { prisma, store, updateMany } = fakeDb([
      { tenant_id: TENANT, status: 'active' },
      { tenant_id: OTHER_TENANT, status: 'active' },
    ]);

    await cancelTenantSubscription(prisma, TENANT);

    const other = store.find((r) => r.tenant_id === OTHER_TENANT);
    expect(other?.status).toBe('active');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT }),
      }),
    );
  });

  it('the guarded UPDATE carries the status predicate (check and write are one statement)', async () => {
    const { prisma, updateMany } = fakeDb([
      { tenant_id: TENANT, status: 'active' },
    ]);
    await cancelTenantSubscription(prisma, TENANT);
    const where = updateMany.mock.calls[0][0].where;
    expect(where.status?.in).toEqual(
      expect.arrayContaining(['active', 'trial', 'trialing']),
    );
    expect(where.status?.in).not.toContain('suspended');
    expect(where.status?.in).not.toContain('expired');
  });
});

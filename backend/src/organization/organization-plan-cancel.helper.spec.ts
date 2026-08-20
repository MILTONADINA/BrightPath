import { ConflictException, NotFoundException } from '@nestjs/common';
import { cancelTenantPlanGuarded } from './organization-plan-cancel.helper';
import { TENANT_CANCELLABLE_STATUSES } from '../entitlements/subscription-cancel.helper';
import { subscriptionGrantsAccess } from '../entitlements/entitlements-failclosed.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * THE TWIN of subscription-cancel.helper.spec.ts.
 *
 * POST /organization/plan/cancel reaches the SAME tenant_subscription row as
 * POST /entitlements/subscription/cancel. The entitlements route was fixed; this
 * one still ran `UPDATE ... SET status='cancelled' WHERE tenant_id = $1` with no
 * status predicate, so it remained a laundering primitive: `cancelled` plus a
 * still-future current_period_end GRANTS access, and a platform-imposed
 * `suspended` deliberately keeps its future period_end.
 */

const TENANT = 'tenant-plan-cancel-0001';
const OTHER_TENANT = 'tenant-plan-cancel-0002';
/** Distinctly in the future so a wrong-source date cannot pass by accident. */
const FUTURE_PERIOD_END = new Date(Date.now() + 20 * 86_400_000);

interface Row {
  id?: string;
  tenant_id: string;
  status: string;
  cancel_at_period_end?: boolean;
  cancelled_at?: Date | null;
  updated_at?: Date | null;
}

/**
 * Minimal but FAITHFUL stand-in for `tenant_subscription`: `updateMany` honours
 * the WHERE predicate (including `status: { in: [...] }`), so dropping the
 * predicate really does mutate the fixture row here — that is what makes the
 * regression tests below fail against the pre-fix code instead of passing
 * vacuously against a mock that ignores its own WHERE clause.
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

describe('cancelTenantPlanGuarded — /organization/plan/cancel cannot launder a platform denial', () => {
  // ── REGRESSION ────────────────────────────────────────────────────────────
  // Fails against the pre-fix service, which updated on tenant_id alone.
  it.each([['suspended'], ['expired']])(
    'REGRESSION: a platform-imposed %s subscription is refused and left untouched',
    async (platformStatus) => {
      const { prisma, store } = fakeDb([
        { id: 'sub1', tenant_id: TENANT, status: platformStatus },
      ]);

      await expect(cancelTenantPlanGuarded(prisma, TENANT)).rejects.toThrow(
        ConflictException,
      );

      // The row still carries the platform's verdict…
      expect(store[0].status).toBe(platformStatus);
      expect(store[0].cancel_at_period_end).toBeUndefined();
      expect(store[0].cancelled_at).toBeUndefined();
      // …so the guard still denies it. The second assertion is the whole point:
      // the status the unpredicated write produced is access-GRANTING, so the
      // rewrite really was a privilege escalation, not a cosmetic relabel.
      expect(subscriptionGrantsAccess(store[0].status, FUTURE_PERIOD_END)).toBe(
        false,
      );
      expect(subscriptionGrantsAccess('cancelled', FUTURE_PERIOD_END)).toBe(
        true,
      );
    },
  );

  it('REGRESSION: the refusal names the blocking status and is not a 404', async () => {
    const { prisma } = fakeDb([{ tenant_id: TENANT, status: 'suspended' }]);
    await expect(cancelTenantPlanGuarded(prisma, TENANT)).rejects.toThrow(
      /suspended/,
    );
    await expect(cancelTenantPlanGuarded(prisma, TENANT)).rejects.not.toThrow(
      NotFoundException,
    );
  });

  it('REGRESSION: an already-cancelled row is not re-cancelled (no period laundering on repeat calls)', async () => {
    const { prisma, store } = fakeDb([
      { tenant_id: TENANT, status: 'cancelled', cancelled_at: null },
    ]);
    await expect(cancelTenantPlanGuarded(prisma, TENANT)).rejects.toThrow(
      ConflictException,
    );
    expect(store[0].cancelled_at).toBeNull();
  });

  // ── THE PREDICATE ITSELF ─────────────────────────────────────────────────
  // Pins the guard so a tidy-up that deletes it fails here, not in production.
  it('the guarded UPDATE carries the status predicate (check and write are ONE statement)', async () => {
    const { prisma, updateMany } = fakeDb([
      { tenant_id: TENANT, status: 'active' },
    ]);
    await cancelTenantPlanGuarded(prisma, TENANT);

    const where = updateMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(TENANT);
    expect(where.status?.in).toEqual(
      expect.arrayContaining(['active', 'trial', 'trialing', 'past_due']),
    );
    expect(where.status?.in).not.toContain('suspended');
    expect(where.status?.in).not.toContain('expired');
    expect(where.status?.in).not.toContain('cancelled');
  });

  it('shares the sibling route’s allowlist so the two cancel routes cannot drift apart', () => {
    expect(TENANT_CANCELLABLE_STATUSES.length).toBeGreaterThan(0);
    expect([...TENANT_CANCELLABLE_STATUSES].sort()).toEqual([
      'active',
      'past_due',
      'trial',
      'trialing',
    ]);
  });

  // ── PRESERVATION ──────────────────────────────────────────────────────────
  // Literal statuses, NOT derived from TENANT_CANCELLABLE_STATUSES: a table
  // driven by the constant under test silently shrinks when that constant is
  // narrowed, so it could never catch an over-strict allowlist.
  it.each([['active'], ['trial'], ['trialing'], ['past_due']])(
    'PRESERVATION: a tenant may still cancel from %s',
    async (status) => {
      const { prisma, store } = fakeDb([
        { id: 'sub1', tenant_id: TENANT, status },
      ]);

      await expect(cancelTenantPlanGuarded(prisma, TENANT)).resolves.toEqual(
        expect.objectContaining({ id: 'sub1', status: 'cancelled' }),
      );

      expect(store[0].status).toBe('cancelled');
      expect(store[0].cancel_at_period_end).toBe(true);
      expect(store[0].cancelled_at).toBeInstanceOf(Date);
      expect(store[0].updated_at).toBeInstanceOf(Date);
    },
  );

  it('PRESERVATION: an active cancellation keeps access until period end', async () => {
    const { prisma, store } = fakeDb([{ tenant_id: TENANT, status: 'active' }]);
    await cancelTenantPlanGuarded(prisma, TENANT);
    expect(subscriptionGrantsAccess(store[0].status, FUTURE_PERIOD_END)).toBe(
      true,
    );
  });

  it('PRESERVATION: the cancelled subscription row is returned to the route', async () => {
    const { prisma } = fakeDb([
      { id: 'sub-return', tenant_id: TENANT, status: 'active' },
    ]);
    const result = await cancelTenantPlanGuarded(prisma, TENANT);
    expect(result).not.toBeNull();
    expect(result).toEqual(
      expect.objectContaining({ id: 'sub-return', tenant_id: TENANT }),
    );
  });

  it('PRESERVATION: no subscription row still raises the unchanged 404 message', async () => {
    const { prisma, findUnique } = fakeDb([]);
    await expect(cancelTenantPlanGuarded(prisma, TENANT)).rejects.toThrow(
      NotFoundException,
    );
    await expect(cancelTenantPlanGuarded(prisma, TENANT)).rejects.toThrow(
      'No active subscription for this tenant',
    );
    expect(findUnique).toHaveBeenCalled();
  });

  it('PRESERVATION: another tenant’s active subscription is never touched', async () => {
    const { prisma, store, updateMany } = fakeDb([
      { tenant_id: TENANT, status: 'active' },
      { tenant_id: OTHER_TENANT, status: 'active' },
    ]);

    await cancelTenantPlanGuarded(prisma, TENANT);

    expect(store.find((r) => r.tenant_id === OTHER_TENANT)?.status).toBe(
      'active',
    );
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT }),
      }),
    );
  });
});

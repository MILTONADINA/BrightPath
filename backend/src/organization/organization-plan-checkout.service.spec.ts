import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { OrganizationPlanCheckoutService } from './organization-plan-checkout.service';

describe('OrganizationPlanCheckoutService', () => {
  const planWrite = { changePlan: jest.fn() };
  const prisma = {
    plan_catalog: { findUnique: jest.fn() },
    tenant_subscription: { findUnique: jest.fn() },
    subscription_invoices: { create: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  let service: OrganizationPlanCheckoutService;

  const target = {
    id: '22222222-2222-4222-8222-222222222222',
    is_active: true,
    monthly_price_cents: 1250,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: any) =>
      callback(prisma),
    );
    service = new OrganizationPlanCheckoutService(
      prisma as any,
      planWrite as any,
    );
  });

  function paidCurrent() {
    prisma.plan_catalog.findUnique.mockResolvedValue(target);
    prisma.tenant_subscription.findUnique.mockResolvedValue({
      plan_catalog: { monthly_price_cents: 0 },
    });
    prisma.$queryRaw
      .mockResolvedValueOnce([{ currency: 'kes' }])
      .mockResolvedValueOnce([]);
    prisma.subscription_invoices.create.mockResolvedValue({
      id: '33333333-3333-4333-8333-333333333333',
    });
  }

  it('delegates a free or non-increasing transition without creating checkout state', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue({
      ...target,
      monthly_price_cents: 0,
    });
    prisma.tenant_subscription.findUnique.mockResolvedValue(null);
    planWrite.changePlan.mockResolvedValue({ id: 'subscription-1' });

    await expect(
      service.requestUpgrade('tenant-1', target.id, 'monthly'),
    ).resolves.toEqual({
      kind: 'changed',
      subscription: { id: 'subscription-1' },
    });
    expect(planWrite.changePlan).toHaveBeenCalledWith(
      'tenant-1',
      target.id,
      'monthly',
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('serializes paid checkout creation behind a tenant database row lock', async () => {
    paidCurrent();

    await expect(
      service.requestUpgrade('tenant-1', target.id, 'yearly'),
    ).resolves.toEqual({
      kind: 'checkout',
      invoice_id: '33333333-3333-4333-8333-333333333333',
      amount: '150.00',
      currency: 'KES',
    });

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    const lockSql = prisma.$queryRaw.mock.calls[0][0];
    expect(lockSql.strings.join(' ')).toContain('FOR UPDATE');
    const created = prisma.subscription_invoices.create.mock.calls[0][0].data;
    expect(created.amount.toString()).toBe('150');
    expect(created.total_amount.toString()).toBe('150');
    expect(created.currency).toBe('KES');
    expect(created.line_items).toEqual([
      {
        checkout_kind: 'plan_upgrade_v1',
        target_plan_id: target.id,
        billing_cycle: 'yearly',
        quoted_amount_cents: 15000,
      },
    ]);
  });

  it('reuses the one matching open checkout after taking the tenant lock', async () => {
    paidCurrent();
    prisma.$queryRaw.mockReset();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ currency: 'KES' }])
      .mockResolvedValueOnce([
        {
          id: '44444444-4444-4444-8444-444444444444',
          total_amount: '12.50',
          currency: 'KES',
        },
      ]);

    await expect(
      service.requestUpgrade('tenant-1', target.id, 'monthly'),
    ).resolves.toEqual({
      kind: 'checkout',
      invoice_id: '44444444-4444-4444-8444-444444444444',
      amount: '12.50',
      currency: 'KES',
    });
    expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
  });

  it('quarantines ambiguous open checkout identity instead of choosing a row', async () => {
    paidCurrent();
    prisma.$queryRaw.mockReset();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ currency: 'KES' }])
      .mockResolvedValueOnce([
        { id: 'one', total_amount: '12.50', currency: 'KES' },
        { id: 'two', total_amount: '12.50', currency: 'KES' },
      ]);

    await expect(
      service.requestUpgrade('tenant-1', target.id, 'monthly'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
  });

  it('requires tenant context before reading either plan', async () => {
    await expect(service.requestUpgrade('', target.id)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.plan_catalog.findUnique).not.toHaveBeenCalled();
  });

  it('rejects an unknown plan before opening a checkout transaction', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue(null);
    prisma.tenant_subscription.findUnique.mockResolvedValue(null);

    await expect(
      service.requestUpgrade('tenant-1', target.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('fails closed when the locked tenant row no longer exists', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue(target);
    prisma.tenant_subscription.findUnique.mockResolvedValue({
      plan_catalog: { monthly_price_cents: 0 },
    });
    prisma.$queryRaw.mockResolvedValueOnce([]);

    await expect(
      service.requestUpgrade('tenant-1', target.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fails closed when the target plan disappears inside the lock', async () => {
    prisma.plan_catalog.findUnique
      .mockResolvedValueOnce(target)
      .mockResolvedValueOnce(null);
    prisma.tenant_subscription.findUnique.mockResolvedValue({
      plan_catalog: { monthly_price_cents: 0 },
    });
    prisma.$queryRaw.mockResolvedValueOnce([{ currency: 'KES' }]);

    await expect(
      service.requestUpgrade('tenant-1', target.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    { is_active: false, monthly_price_cents: 1250 },
    { is_active: true, monthly_price_cents: 0 },
  ])('rejects an unavailable paid plan under the lock: %j', async (locked) => {
    prisma.plan_catalog.findUnique
      .mockResolvedValueOnce(target)
      .mockResolvedValueOnce({ ...target, ...locked });
    prisma.tenant_subscription.findUnique.mockResolvedValue({
      plan_catalog: { monthly_price_cents: 0 },
    });
    prisma.$queryRaw.mockResolvedValueOnce([{ currency: 'KES' }]);

    await expect(
      service.requestUpgrade('tenant-1', target.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a checkout when the subscription price changes under the lock', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue(target);
    prisma.tenant_subscription.findUnique
      .mockResolvedValueOnce({ plan_catalog: { monthly_price_cents: 0 } })
      .mockResolvedValueOnce({
        plan_catalog: { monthly_price_cents: target.monthly_price_cents },
      });
    prisma.$queryRaw.mockResolvedValueOnce([{ currency: 'KES' }]);

    await expect(
      service.requestUpgrade('tenant-1', target.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
  });

  it('rejects a stale open checkout quote under the tenant lock', async () => {
    paidCurrent();
    prisma.$queryRaw.mockReset();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ currency: 'KES' }])
      .mockResolvedValueOnce([
        { id: 'stale', total_amount: '99.99', currency: 'KES' },
      ]);

    await expect(
      service.requestUpgrade('tenant-1', target.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
  });
});

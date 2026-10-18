import { Prisma } from '@prisma/client';
import { BadRequestException } from '@nestjs/common';
import {
  assertOverageLinesCoherent,
  existingPlanInvoiceWhere,
  existingOverageInvoiceWhere,
  listPlanInstances,
  runGenerateOverageInvoice,
} from './owner-invoice.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Regression: the overage-invoice idempotency key must discriminate the
 * invoice TYPE. Plan-subscription drafts (INV-…) share the same
 * (tenant, period, status:'draft') tuple, so the bare tuple matched a PLAN
 * draft first and runGenerateOverageInvoice returned it instead of creating
 * the overage invoice — overage revenue was silently never billed.
 */
describe('owner-invoice.helper — overage idempotency key', () => {
  const periodStart = new Date(2026, 6, 1);
  const periodEnd = new Date(2026, 7, 0);

  it('existingOverageInvoiceWhere carries the OVG- type discriminator plus tenant/period/draft', () => {
    const where = existingOverageInvoiceWhere({
      tenantId: 't1',
      periodStart,
      periodEnd,
    });
    expect(where).toEqual({
      tenant_id: 't1',
      billing_period_start: periodStart,
      billing_period_end: periodEnd,
      status: 'draft',
      invoice_number: { startsWith: 'OVG-' },
    });
  });

  it('rejects a line whose billed amount is not quantity times unit price', async () => {
    const prisma = {
      $transaction: jest.fn().mockResolvedValue({ id: 'should-not-exist' }),
    } as unknown as PrismaService;

    await expect(
      runGenerateOverageInvoice(prisma, 't1', [
        { description: 'Extra SMS', quantity: 100, unit_price: 10, amount: 1 },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rounds only the final fractional product and preserves zero lines', () => {
    expect(() =>
      assertOverageLinesCoherent([
        {
          description: 'Fractional',
          quantity: 0.3333,
          unit_price: 3,
          amount: 1,
        },
        { description: 'Zero', quantity: 0, unit_price: 10, amount: 0 },
      ]),
    ).not.toThrow();
  });

  it('runGenerateOverageInvoice dedups ONLY against OVG- invoices and mints a number matching its own key', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      subscription_invoices: {
        // No prior OVERAGE draft (a same-period PLAN draft must not match).
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'ovg-1', ...data }),
          ),
      },
    };
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
    } as unknown as PrismaService;

    const res = (await runGenerateOverageInvoice(prisma, 't1', [
      { description: 'Extra SMS', quantity: 2, unit_price: 5, amount: 10 },
    ])) as { invoice_number: string; amount: Prisma.Decimal };

    // The dedup lookup discriminates the invoice type…
    const where = tx.subscription_invoices.findFirst.mock.calls[0][0].where;
    expect(where.invoice_number).toEqual({ startsWith: 'OVG-' });
    expect(where.status).toBe('draft');
    expect(where.tenant_id).toBe('t1');
    // …and the minted number satisfies that same key (self-consistent retry).
    expect(res.invoice_number).toMatch(/^OVG-/);
    // Decimal money math: total is the Decimal sum of line amounts.
    expect(new Prisma.Decimal(res.amount).toNumber()).toBe(10);
  });

  it('runGenerateOverageInvoice returns an existing OVERAGE draft instead of duplicating it', async () => {
    const existing = { id: 'ovg-existing', invoice_number: 'OVG-202607-X' };
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create: jest.fn(),
      },
    };
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
    } as unknown as PrismaService;

    const res = await runGenerateOverageInvoice(prisma, 't1', [
      { description: 'Extra SMS', quantity: 1, unit_price: 5, amount: 5 },
    ]);
    expect(res).toBe(existing);
    expect(tx.subscription_invoices.create).not.toHaveBeenCalled();
  });

  it('dedups a Nairobi overage against the tenant-local September period at the UTC August tail', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-08-31T22:30:00.000Z'));
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }) => ({ id: 'ovg', ...data })),
      },
    };
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
    } as unknown as PrismaService;

    try {
      await runGenerateOverageInvoice(prisma, 't1', [
        { description: 'Extra SMS', quantity: 1, unit_price: 5, amount: 5 },
      ]);
      const where = tx.subscription_invoices.findFirst.mock.calls[0][0].where;
      expect(where.billing_period_start).toEqual(
        new Date('2026-09-01T00:00:00.000Z'),
      );
      expect(where.billing_period_end).toEqual(
        new Date('2026-09-30T00:00:00.000Z'),
      );
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('owner-invoice.helper — plan-period identity', () => {
  it('keeps two legitimate plan instances in the same period distinct', () => {
    const periodStart = new Date('2026-08-01');
    const periodEnd = new Date('2026-08-31');
    const first = existingPlanInvoiceWhere({
      tenantId: 'tenant-tagged',
      planInstanceId: 'plan-instance-alpha',
      periodStart,
      periodEnd,
    });
    const second = existingPlanInvoiceWhere({
      tenantId: 'tenant-tagged',
      planInstanceId: 'plan-instance-beta',
      periodStart,
      periodEnd,
    });

    expect(first.plan_instance_id).toBe('plan-instance-alpha');
    expect(second.plan_instance_id).toBe('plan-instance-beta');
    expect(first).not.toEqual(second);
  });
});

describe('owner-invoice.helper — plan-instance response contract', () => {
  it('maps tenant and plan-definition data without fabricated legacy fields', async () => {
    const instance = {
      id: 'pi-1',
      tenant_id: 'tenant-1',
      plan_definition_id: 'plan-1',
      status: 'active',
      started_at: new Date('2026-07-01T00:00:00Z'),
      expires_at: null,
      billing_cycle: 'monthly',
      next_billing_date: new Date('2026-08-01T00:00:00Z'),
      created_at: new Date('2026-07-01T00:00:00Z'),
      updated_at: new Date('2026-07-02T00:00:00Z'),
    };
    const prisma = {
      plan_instances: { findMany: jest.fn().mockResolvedValue([instance]) },
      tenants: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'tenant-1',
          name: 'Accra Learning Network',
          currency: 'GHS',
        }),
      },
      plan_definitions: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'plan-1',
            name: 'Growth',
            monthly_price: '125.50',
            yearly_price: '1250.00',
          },
        ]),
      },
    } as unknown as PrismaService;

    await expect(
      listPlanInstances(prisma, 'tenant-1', 'active', 20),
    ).resolves.toEqual([
      {
        ...instance,
        tenant: {
          id: 'tenant-1',
          name: 'Accra Learning Network',
          currency: 'GHS',
        },
        plan_definition: {
          id: 'plan-1',
          name: 'Growth',
          monthly_price: '125.50',
          yearly_price: '1250.00',
        },
      },
    ]);
    expect(prisma.plan_instances.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', status: 'active' },
      orderBy: { created_at: 'desc' },
      take: 20,
    });
    expect(prisma.plan_definitions.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['plan-1'] } },
      select: {
        id: true,
        name: true,
        monthly_price: true,
        yearly_price: true,
      },
      take: 1,
    });
  });

  it('does not query enrichment tables for an empty list', async () => {
    const prisma = {
      plan_instances: { findMany: jest.fn().mockResolvedValue([]) },
      tenants: { findFirst: jest.fn() },
      plan_definitions: { findMany: jest.fn() },
    } as unknown as PrismaService;

    await expect(listPlanInstances(prisma, 'tenant-1')).resolves.toEqual([]);
    expect(prisma.tenants.findFirst).not.toHaveBeenCalled();
    expect(prisma.plan_definitions.findMany).not.toHaveBeenCalled();
  });
});

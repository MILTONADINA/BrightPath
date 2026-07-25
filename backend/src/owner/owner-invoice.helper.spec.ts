import { Prisma } from '@prisma/client';
import {
  existingOverageInvoiceWhere,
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
      $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
    } as unknown as PrismaService;

    const res = await runGenerateOverageInvoice(prisma, 't1', [
      { description: 'Extra SMS', quantity: 1, unit_price: 5, amount: 5 },
    ]);
    expect(res).toBe(existing);
    expect(tx.subscription_invoices.create).not.toHaveBeenCalled();
  });
});

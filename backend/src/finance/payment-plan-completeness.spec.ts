import { Test } from '@nestjs/testing';
import { PaymentInstallmentsService } from './payment-installments.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';

/**
 * INV-TRUTH-004 — the portal's Payment Plans tab publishes
 *   Total Expected  = Σ total_amount over the returned array
 *   Total Collected = Σ paid instalments over the returned array
 * as the TENANT's finance totals. `take: 200` (plans, newest first) plus a
 * nested `take: 100` (instalments) meant both figures described a slice, and
 * the collected figure was under-counted twice over.
 */
describe('PaymentInstallmentsService.findDetailedPlans — completeness', () => {
  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const PLANS = 600;

  const plan = (i: number, installments = 4) => ({
    id: `plan-${String(i).padStart(5, '0')}`,
    total_amount: 1_000,
    currency: 'KES',
    status: 'active',
    students: { first_name: 'A', last_name: 'B', admission_number: `S-${i}` },
    payment_installments: Array.from({ length: installments }, (_, n) => ({
      id: `inst-${i}-${n}`,
      amount: 250,
      due_date: new Date('2026-01-01'),
      status: n === 0 ? 'paid' : 'pending',
      paid_date: n === 0 ? new Date('2026-01-01') : null,
    })),
  });

  function build(rows: ReturnType<typeof plan>[]) {
    const findMany = jest.fn(
      (args: { take: number; cursor?: { id: string }; skip?: number }) => {
        const from = args.cursor
          ? rows.findIndex((r) => r.id === args.cursor!.id) + (args.skip ?? 0)
          : 0;
        return Promise.resolve(rows.slice(from, from + args.take));
      },
    );
    return {
      findMany,
      prisma: {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
        },
        payment_plans: { findMany },
        $executeRaw: jest.fn().mockResolvedValue(0),
      },
    };
  }

  async function serviceFor(rows: ReturnType<typeof plan>[]) {
    const { prisma, findMany } = build(rows);
    const module = await Test.createTestingModule({
      providers: [
        PaymentInstallmentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    return {
      service: module.get(PaymentInstallmentsService),
      findMany,
    };
  }

  it('REGRESSION: the finance totals cover every plan in the tenant', async () => {
    const rows = Array.from({ length: PLANS }, (_, i) => plan(i));
    const { service, findMany } = await serviceFor(rows);

    const out = await service.findDetailedPlans(USER);

    expect(out).toHaveLength(PLANS);
    const expected = out.reduce((s, p) => s + p.total_amount, 0);
    const collected = out.reduce(
      (s, p) =>
        s +
        p.installments
          .filter((i) => i.status === 'paid')
          .reduce((n, i) => n + i.amount, 0),
      0,
    );
    expect(expected).toBe(PLANS * 1_000);
    expect(collected).toBe(PLANS * 250);
    // 3 keyset pages of 200, then the short one that ends the walk.
    expect(findMany.mock.calls.length).toBeGreaterThan(1);
    expect(findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: rows[199].id },
      skip: 1,
    });
  });

  it('keeps the tenant scope and the soft-delete filter on every page', async () => {
    const rows = Array.from({ length: 450 }, (_, i) => plan(i));
    const { service, findMany } = await serviceFor(rows);
    await service.findDetailedPlans(USER);
    expect(findMany).toHaveBeenCalledTimes(3);
    for (const [args] of findMany.mock.calls) {
      expect(args).toMatchObject({
        where: { tenant_id: TENANT, deleted_at: null },
        take: 200,
      });
    }
  });

  it('refuses a schedule long enough to have been truncated', async () => {
    // 501 rows come back only because the query asks for ceiling + 1 — the
    // signal that this plan's collected total cannot be summed completely.
    const rows = [plan(0, 501)];
    const { service } = await serviceFor(rows);
    await expect(service.findDetailedPlans(USER)).rejects.toBeInstanceOf(
      DomainException,
    );
  });

  it('asks for one instalment more than it will accept', async () => {
    const rows = [plan(0)];
    const { service, findMany } = await serviceFor(rows);
    await service.findDetailedPlans(USER);
    expect(findMany.mock.calls[0][0].include.payment_installments.take).toBe(
      501,
    );
  });
});

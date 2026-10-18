import { Test } from '@nestjs/testing';
import { PaymentInstallmentsService } from './payment-installments.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';

/**
 * INV-TRUTH-022 — a bounded Payment Plans page carries snapshot-consistent,
 * server-derived tenant totals/status counts plus a lossless continuation.
 * The portal must never infer tenant-wide truth from the currently loaded rows.
 */
describe('PaymentInstallmentsService.findDetailedPlans — completeness', () => {
  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const PLANS = 600;

  const plan = (i: number, installments = 4) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    tenant_id: TENANT,
    created_at: new Date(2_000_000_000_000 - i * 1_000),
    total_amount: 1_000,
    currency: 'KES',
    installments_count: installments,
    frequency: 'monthly',
    status: 'active',
    student_id: `student-${i}`,
    invoice_id: null,
    invoices: null as { student_id: string; tenant_id: string } | null,
    students: {
      tenant_id: TENANT,
      first_name: 'A',
      last_name: 'B',
      admission_number: `S-${i}`,
    },
    payment_installments: Array.from({ length: installments }, (_, n) => ({
      id: `inst-${i}-${n}`,
      tenant_id: TENANT,
      payment_plan_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      installment_number: n + 1,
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
    const count = jest.fn().mockResolvedValue(rows.length);
    const groupBy = jest
      .fn()
      .mockResolvedValue([{ status: 'active', _count: { _all: rows.length } }]);
    const findFirst = jest.fn(({ where }: { where: { id: string } }) =>
      Promise.resolve(rows.find(({ id }) => id === where.id) ?? null),
    );
    const $queryRaw = jest.fn((query: { strings?: readonly string[] }) => {
      const sql = query.strings?.join(' ') ?? '';
      const poisoned = rows.some(
        (row) =>
          row.students.tenant_id !== TENANT ||
          (row.invoice_id !== null &&
            (row.invoices === null ||
              row.invoices.tenant_id !== TENANT ||
              row.invoices.student_id !== row.student_id)),
      );
      const hasWholeRelationPredicate =
        sql.includes('NOT EXISTS') &&
        sql.includes('integrity_plan_student') &&
        sql.includes('AND NOT EXISTS') &&
        sql.includes('FROM invoices i');
      const poisonedSchedule = rows.some((row) => {
        const schedule = row.payment_installments;
        const total = schedule.reduce(
          (sum, installment) => sum + Number(installment.amount),
          0,
        );
        return (
          row.installments_count < 1 ||
          row.installments_count > 60 ||
          schedule.length !== row.installments_count ||
          new Set(schedule.map(({ id }) => id)).size !== schedule.length ||
          schedule.some(
            (installment, index) =>
              installment.tenant_id !== TENANT ||
              installment.payment_plan_id !== row.id ||
              installment.installment_number !== index + 1 ||
              Number(installment.amount) <= 0 ||
              !['pending', 'paid', 'overdue'].includes(installment.status) ||
              (installment.status === 'paid'
                ? installment.paid_date === null
                : installment.paid_date !== null),
          ) ||
          total !== Number(row.total_amount) ||
          !['active', 'completed', 'cancelled'].includes(row.status) ||
          (row.status === 'completed' &&
            schedule.some(({ status }) => status !== 'paid')) ||
          !['monthly', 'weekly', 'termly'].includes(row.frequency)
        );
      });
      const hasWholeSchedulePredicate =
        sql.includes('AS poisoned_schedule') &&
        sql.includes("p.status = 'completed'") &&
        sql.includes("integrity_installment.status IS DISTINCT FROM 'paid'") &&
        sql.includes(
          'COUNT(DISTINCT integrity_installment.installment_number)',
        ) &&
        sql.includes('SUM(integrity_installment.amount)');
      return Promise.resolve([
        {
          generation: '0123456789abcdef0123456789abcdef',
          poisoned_invoice_relation: hasWholeRelationPredicate && poisoned,
          poisoned_schedule: hasWholeSchedulePredicate && poisonedSchedule,
        },
      ]);
    });
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      payment_plans: { findMany, findFirst, count, groupBy },
      $queryRaw,
      $executeRaw: jest.fn().mockResolvedValue(0),
      $transaction: jest.fn(
        (
          work: Array<Promise<unknown>> | ((tx: unknown) => Promise<unknown>),
        ) => (Array.isArray(work) ? Promise.all(work) : work(prisma)),
      ),
    };
    return {
      findMany,
      findFirst,
      count,
      groupBy,
      $queryRaw,
      $executeRaw: prisma.$executeRaw,
      prisma,
    };
  }

  async function serviceFor(rows: ReturnType<typeof plan>[]) {
    const {
      prisma,
      findMany,
      findFirst,
      count,
      groupBy,
      $queryRaw,
      $executeRaw,
    } = build(rows);
    const module = await Test.createTestingModule({
      providers: [
        PaymentInstallmentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    return {
      service: module.get(PaymentInstallmentsService),
      findMany,
      findFirst,
      count,
      groupBy,
      $queryRaw,
      $executeRaw,
    };
  }

  it('returns a bounded page with exact tenant totals and a lossless continuation', async () => {
    const rows = Array.from({ length: PLANS }, (_, i) => plan(i));
    const { service, findMany } = await serviceFor(rows);

    const first = await service.findDetailedPlans(USER);

    expect(first.data).toHaveLength(20);
    expect(first.meta).toMatchObject({
      total: PLANS,
      limit: 20,
      hasMore: true,
      statusCounts: { active: PLANS },
      generation: '0123456789abcdef0123456789abcdef',
    });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 21 }),
    );

    const second = await service.findDetailedPlans(USER, undefined, {
      after: first.meta.nextCursor!,
    });
    expect(second.data[0].id).toBe(rows[20].id);
    expect(findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: rows[20].id },
      skip: 0,
    });
  });

  it('rejects a continuation when the first-unseen row or emitted values changed', async () => {
    const rows = Array.from({ length: 25 }, (_, i) => plan(i));
    const { service, $queryRaw } = await serviceFor(rows);
    const first = await service.findDetailedPlans(USER);
    $queryRaw
      .mockResolvedValueOnce([
        {
          poisoned_invoice_relation: false,
          poisoned_schedule: false,
        },
      ])
      .mockResolvedValueOnce([
        {
          generation: 'abcdef0123456789abcdef0123456789',
          poisoned_invoice_relation: false,
          poisoned_schedule: false,
        },
      ]);

    await expect(
      service.findDetailedPlans(USER, undefined, {
        after: first.meta.nextCursor!,
      }),
    ).rejects.toThrow('changed while its pages were being read');
  });

  it('rejects a same-generation cursor whose anchor is outside the scoped cohort', async () => {
    const rows = Array.from({ length: 25 }, (_, i) => plan(i));
    const { service, findFirst } = await serviceFor(rows);
    const first = await service.findDetailedPlans(USER);
    const decoded = JSON.parse(
      Buffer.from(first.meta.nextCursor!, 'base64url').toString('utf8'),
    );
    decoded.id = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    const forged = Buffer.from(JSON.stringify(decoded)).toString('base64url');

    await expect(
      service.findDetailedPlans(USER, undefined, { after: forged }),
    ).rejects.toThrow('Invalid payment-plan pagination cursor');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          tenant_id: TENANT,
        }),
      }),
    );
  });

  it('keeps tenant and soft-delete scope on every snapshot query', async () => {
    const rows = Array.from({ length: 450 }, (_, i) => plan(i));
    const { service, findMany, count, groupBy } = await serviceFor(rows);
    await service.findDetailedPlans(USER);
    for (const operation of [findMany, count, groupBy]) {
      expect(operation).toHaveBeenCalledTimes(1);
      const [args] = operation.mock.calls[0];
      expect(args).toMatchObject({
        where: expect.objectContaining({
          tenant_id: TENANT,
          deleted_at: null,
        }),
      });
    }
    expect(findMany.mock.calls[0][0].take).toBe(21);
  });

  it('fails before page/count metadata when a later cohort plan links another student invoice', async () => {
    const rows = Array.from({ length: 25 }, (_, i) => plan(i));
    rows[24].invoice_id = 'invoice-beyond-page';
    rows[24].invoices = {
      student_id: 'different-student',
      tenant_id: TENANT,
    };
    const { service, findMany, count, groupBy, $queryRaw, $executeRaw } =
      await serviceFor(rows);

    await expect(service.findDetailedPlans(USER)).rejects.toThrow(
      'Payment invoice relation ownership could not be established',
    );
    expect($queryRaw).toHaveBeenCalledTimes(1);
    expect(findMany).not.toHaveBeenCalled();
    expect(count).not.toHaveBeenCalled();
    expect(groupBy).not.toHaveBeenCalled();
    expect($executeRaw).not.toHaveBeenCalled();
  });

  it.each([
    [
      'missing invoice',
      (row: ReturnType<typeof plan>) => {
        row.invoice_id = 'missing-invoice';
        row.invoices = null;
      },
    ],
    [
      'cross-tenant invoice',
      (row: ReturnType<typeof plan>) => {
        row.invoice_id = 'cross-tenant-invoice';
        row.invoices = {
          student_id: row.student_id,
          tenant_id: 'another-tenant',
        };
      },
    ],
    [
      'cross-tenant student',
      (row: ReturnType<typeof plan>) => {
        row.students.tenant_id = 'another-tenant';
      },
    ],
  ])(
    'fails before metadata when a beyond-limit plan has a %s relation',
    async (_label, poison) => {
      const rows = Array.from({ length: 25 }, (_, i) => plan(i));
      poison(rows[24]);
      const { service, findMany, count, groupBy, $queryRaw, $executeRaw } =
        await serviceFor(rows);

      await expect(service.findDetailedPlans(USER)).rejects.toThrow(
        'Payment invoice relation ownership could not be established',
      );
      expect($queryRaw).toHaveBeenCalledTimes(1);
      expect(findMany).not.toHaveBeenCalled();
      expect(count).not.toHaveBeenCalled();
      expect(groupBy).not.toHaveBeenCalled();
      expect($executeRaw).not.toHaveBeenCalled();
    },
  );

  it.each([
    [
      'cross-tenant child',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[0].tenant_id = 'another-tenant';
      },
    ],
    [
      'incomplete total',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[0].amount = 249;
      },
    ],
    [
      'invalid status/date vocabulary',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[0].status = 'mystery';
      },
    ],
    [
      'paid-date/status mismatch',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[1].paid_date = new Date('2026-01-02');
      },
    ],
    [
      'false completed parent status',
      (row: ReturnType<typeof plan>) => {
        row.status = 'completed';
      },
    ],
  ])(
    'fails before metadata when a beyond-limit schedule has a %s',
    async (_label, poison) => {
      const rows = Array.from({ length: 25 }, (_, i) => plan(i));
      poison(rows[24]);
      const { service, findMany, count, groupBy, $executeRaw } =
        await serviceFor(rows);

      await expect(service.findDetailedPlans(USER)).rejects.toThrow(
        'schedule or vocabulary is inconsistent',
      );
      expect(findMany).not.toHaveBeenCalled();
      expect(count).not.toHaveBeenCalled();
      expect(groupBy).not.toHaveBeenCalled();
      expect($executeRaw).not.toHaveBeenCalled();
    },
  );

  it.each(['active', 'cancelled'])(
    'preserves a valid partial schedule on a %s plan',
    async (status) => {
      const rows = [plan(0)];
      rows[0].status = status;
      const { service } = await serviceFor(rows);

      await expect(service.findDetailedPlans(USER)).resolves.toMatchObject({
        data: [expect.objectContaining({ status })],
      });
    },
  );

  it.each([
    [
      'declared count',
      (row: ReturnType<typeof plan>) => {
        row.installments_count = 3;
      },
    ],
    [
      'child tenant',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[0].tenant_id = 'another-tenant';
      },
    ],
    [
      'child plan',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[0].payment_plan_id = 'another-plan';
      },
    ],
    [
      'unique ids',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[1].id = row.payment_installments[0].id;
      },
    ],
    [
      'sequential ordinals',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[1].installment_number = 3;
      },
    ],
    [
      'positive amount',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[0].amount = 0;
      },
    ],
    [
      'exact schedule total',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[0].amount = 249;
      },
    ],
    [
      'plan status vocabulary',
      (row: ReturnType<typeof plan>) => {
        row.status = 'mystery';
      },
    ],
    [
      'installment status vocabulary',
      (row: ReturnType<typeof plan>) => {
        row.payment_installments[0].status = 'mystery';
      },
    ],
    [
      'currency vocabulary',
      (row: ReturnType<typeof plan>) => {
        row.currency = 'ZZZ';
      },
    ],
  ])('fails closed on poisoned detailed-plan %s', async (_label, poison) => {
    const rows = [plan(0)];
    poison(rows[0]);
    const { service } = await serviceFor(rows);

    await expect(service.findDetailedPlans(USER)).rejects.toThrow(
      'schedule or vocabulary is inconsistent',
    );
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

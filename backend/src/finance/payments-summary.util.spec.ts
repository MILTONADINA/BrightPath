import { sumCompletedPaymentsForStudent } from './payments-summary.util';

// R45: the financial-summary balance overstated debt because totalPaid reduced
// over a 100-row-capped list while totalInvoiced was an unbounded aggregate.
describe('sumCompletedPaymentsForStudent (R45 — unbounded completed total)', () => {
  it('returns 0 when the caller has no tenant (no aggregate issued)', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn(),
    } as never;
    expect(await sumCompletedPaymentsForStudent(prisma, 'u1', 's1')).toBe(
      '0.00',
    );
    expect((prisma as any).$queryRaw).not.toHaveBeenCalled();
  });

  it('sums COMPLETED payments, unbounded + tenant/student-scoped', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'NGN' }) },
      $queryRaw: jest.fn().mockResolvedValue([{ amount: 150000 }]),
    } as never;
    const total = await sumCompletedPaymentsForStudent(prisma, 'u1', 's1');
    expect(total).toBe('150000.00');
    // No take cap: it's an aggregate, not the 100-row findAll display list.
    const aggregateCall = (prisma as any).$queryRaw.mock.calls.find(
      ([query]: any[]) =>
        query.strings.join('?').includes('SELECT COALESCE(SUM('),
    );
    expect(aggregateCall).toBeDefined();
    const sql = aggregateCall[0].strings.join('?');
    expect(sql).toContain('p.tenant_id');
    expect(sql).toContain('p.student_id');
    expect(sql).toContain("p.status = 'completed'");
    expect(sql).toContain('p.currency');
    expect(aggregateCall[0].values).toContain('NGN');
  });

  it('coerces a null aggregate (no completed payments) to 0', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      $queryRaw: jest.fn().mockResolvedValue([{ amount: null }]),
    } as never;
    expect(await sumCompletedPaymentsForStudent(prisma, 'u1', 's1')).toBe(
      '0.00',
    );
  });

  it('rejects malformed aggregate money instead of coercing it to zero', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      $queryRaw: jest.fn().mockResolvedValue([{ amount: { bad: true } }]),
    } as never;
    await expect(
      sumCompletedPaymentsForStudent(prisma, 'u1', 's1'),
    ).rejects.toThrow('malformed stored money');
  });
});

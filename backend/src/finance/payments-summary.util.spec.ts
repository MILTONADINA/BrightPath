import { sumCompletedPaymentsForStudent } from './payments-summary.util';

// R45: the financial-summary balance overstated debt because totalPaid reduced
// over a 100-row-capped list while totalInvoiced was an unbounded aggregate.
describe('sumCompletedPaymentsForStudent (R45 — unbounded completed total)', () => {
  it('returns 0 when the caller has no tenant (no aggregate issued)', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn(),
    } as never;
    expect(await sumCompletedPaymentsForStudent(prisma, 'u1', 's1')).toBe(0);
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
    expect(total).toBe(150000);
    // No take cap: it's an aggregate, not the 100-row findAll display list.
    const sql = (prisma as any).$queryRaw.mock.calls[0][0].strings.join('?');
    expect(sql).toContain('p.tenant_id');
    expect(sql).toContain('p.student_id');
    expect(sql).toContain("p.status = 'completed'");
    expect(sql).toContain('p.currency');
    expect((prisma as any).$queryRaw.mock.calls[0][0].values).toContain('NGN');
  });

  it('coerces a null aggregate (no completed payments) to 0', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      $queryRaw: jest.fn().mockResolvedValue([{ amount: null }]),
    } as never;
    expect(await sumCompletedPaymentsForStudent(prisma, 'u1', 's1')).toBe(0);
  });
});

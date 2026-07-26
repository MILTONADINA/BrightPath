import { sumCompletedPaymentsForStudent } from './payments-summary.util';

// R45: the financial-summary balance overstated debt because totalPaid reduced
// over a 100-row-capped list while totalInvoiced was an unbounded aggregate.
describe('sumCompletedPaymentsForStudent (R45 — unbounded completed total)', () => {
  it('returns 0 when the caller has no tenant (no aggregate issued)', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      payments: { aggregate: jest.fn() },
    } as never;
    expect(await sumCompletedPaymentsForStudent(prisma, 'u1', 's1')).toBe(0);
    expect((prisma as any).payments.aggregate).not.toHaveBeenCalled();
  });

  it('sums COMPLETED payments, unbounded + tenant/student-scoped', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      payments: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 150000 } }),
      },
    } as never;
    const total = await sumCompletedPaymentsForStudent(prisma, 'u1', 's1');
    expect(total).toBe(150000);
    // No take cap: it's an aggregate, not the 100-row findAll display list.
    const where = (prisma as any).payments.aggregate.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: 't1',
      student_id: 's1',
      status: 'completed',
      deleted_at: null,
    });
  });

  it('coerces a null aggregate (no completed payments) to 0', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      payments: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
    } as never;
    expect(await sumCompletedPaymentsForStudent(prisma, 'u1', 's1')).toBe(0);
  });
});

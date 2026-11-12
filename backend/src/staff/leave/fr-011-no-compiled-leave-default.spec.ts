import { LeaveBalanceService } from './leave-balance.service';
import { LeaveBalanceTxHelper } from './leave-balance-tx.helper';
import type { LeaveEntitlementSource } from './leave-entitlement-source.helper';
import { StaffBoundaryException } from '../staff-boundary-errors';

/**
 * FR-011 (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001, BLUEPRINT.md ch.8 preamble):
 * leave entitlements come only from an employer/jurisdiction/contract profile.
 * With no such source the request is denied and no balance is seeded.
 */
function makePrisma(existing: unknown = null) {
  return {
    staff_leave_balances: {
      findUnique: jest.fn().mockResolvedValue(existing),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn((args: { data: unknown }) => Promise.resolve({ id: 'bal-1', ...(args.data as object) })),
      upsert: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
}

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error instanceof StaffBoundaryException
      ? { code: error.code, status: error.getStatus() }
      : { code: 'other', status: 0 };
  }
  return undefined;
}

describe('FR-011 no compiled leave default', () => {
  it('denies the first use of a leave type when no profile source exists', async () => {
    const prisma = makePrisma();
    const service = new LeaveBalanceService(prisma as never);

    expect(await codeOf(service.getOrCreateBalance('staff-1', 'annual', 'tenant-1', 2026))).toEqual({
      code: 'LEAVE.ENTITLEMENT.SOURCE_MISSING',
      status: 422,
    });
    expect(prisma.staff_leave_balances.create).not.toHaveBeenCalled();
  });

  it('reading balances never seeds rows', async () => {
    const prisma = makePrisma();
    const service = new LeaveBalanceService(prisma as never);

    await expect(service.getBalance('staff-1', 'tenant-1', 2026)).resolves.toEqual([]);
    expect(prisma.staff_leave_balances.create).not.toHaveBeenCalled();
    expect(prisma.staff_leave_balances.findMany.mock.calls[0][0].take).toBeLessThanOrEqual(100);
  });

  it('materialises exactly the value an approved profile source supplies', async () => {
    const prisma = makePrisma();
    const source: LeaveEntitlementSource = {
      resolve: jest.fn().mockResolvedValue({ totalDays: 17, sourceKind: 'contract', sourceRef: 'contract-v3' }),
    };
    const service = new LeaveBalanceService(prisma as never, source);

    const balance = await service.getOrCreateBalance('staff-1', 'annual', 'tenant-1', 2026);

    expect(balance).toMatchObject({ total_days: 17, remaining_days: 17, used_days: 0 });
  });

  it('the transactional adjust never upserts a default row', async () => {
    const prisma = makePrisma();
    const helper = new LeaveBalanceTxHelper();

    expect(
      await codeOf(helper.adjust(prisma as never, 'staff-1', 'annual', 3, 'tenant-1', 1, 2026)),
    ).toEqual({ code: 'LEAVE.ENTITLEMENT.SOURCE_MISSING', status: 422 });
    expect(prisma.staff_leave_balances.upsert).not.toHaveBeenCalled();
    expect(prisma.staff_leave_balances.create).not.toHaveBeenCalled();
  });

  it('adjusts an existing, profile-sourced row in place', async () => {
    const prisma = makePrisma();
    prisma.staff_leave_balances.updateMany.mockResolvedValue({ count: 1 });
    const helper = new LeaveBalanceTxHelper();

    await helper.adjust(prisma as never, 'staff-1', 'annual', 3, 'tenant-1', -1, 2026);

    expect(prisma.staff_leave_balances.updateMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', staff_id: 'staff-1', leave_type: 'annual', year: 2026 },
      data: { used_days: { increment: 3 }, remaining_days: { decrement: 3 } },
    });
  });
});

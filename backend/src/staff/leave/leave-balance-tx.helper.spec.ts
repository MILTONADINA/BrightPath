import { Test, TestingModule } from '@nestjs/testing';
import { LeaveBalanceTxHelper } from './leave-balance-tx.helper';

/**
 * Direct branch coverage for LeaveBalanceTxHelper.adjust — drives the tx
 * upsert with every combination of the three branchy expressions:
 *   - line 31: DEFAULT_DAYS[leaveType] || 0  (known type vs unknown → 0)
 *   - line 32: sign === -1 ? days : 0        (debit on approve vs refund)
 *   - lines 54-63: update ternary             (debit arm vs refund arm)
 */
describe('LeaveBalanceTxHelper', () => {
  let helper: LeaveBalanceTxHelper;
  let tx: { staff_leave_balances: { upsert: jest.Mock } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LeaveBalanceTxHelper],
    }).compile();

    helper = module.get<LeaveBalanceTxHelper>(LeaveBalanceTxHelper);
    tx = { staff_leave_balances: { upsert: jest.fn().mockResolvedValue({}) } };
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(helper).toBeDefined();
  });

  it('debits a KNOWN leave type on approve (sign=-1): base from DEFAULT_DAYS, used+days, remaining base-days', async () => {
    await helper.adjust(tx as any, 'staff-1', 'annual', 5, 'tenant-1', -1);

    const arg = tx.staff_leave_balances.upsert.mock.calls[0][0];
    const year = new Date().getFullYear();

    // line 31: 'annual' resolves to 21 (truthy lookup arm, not the || 0 arm)
    // line 32: sign === -1 → debit = days = 5
    expect(arg.where.tenant_id_staff_id_leave_type_year).toEqual({
      tenant_id: 'tenant-1',
      staff_id: 'staff-1',
      leave_type: 'annual',
      year,
    });
    expect(arg.create).toEqual({
      staff_id: 'staff-1',
      leave_type: 'annual',
      tenant_id: 'tenant-1',
      year,
      total_days: 21,
      used_days: 5,
      remaining_days: 16,
    });
    // lines 54-63: sign === -1 → the debit arm of the update ternary
    expect(arg.update).toEqual({
      used_days: { increment: 5 },
      remaining_days: { decrement: 5 },
    });
  });

  it('falls back to base 0 for an UNKNOWN leave type (line 31 || 0 arm)', async () => {
    await helper.adjust(tx as any, 'staff-1', 'sabbatical', 3, 'tenant-1', -1);

    const arg = tx.staff_leave_balances.upsert.mock.calls[0][0];
    // line 31: unknown type → DEFAULT_DAYS lookup is undefined → || 0
    expect(arg.create.total_days).toBe(0);
    expect(arg.create.used_days).toBe(3);
    expect(arg.create.remaining_days).toBe(-3);
  });

  it('refunds on cancel (sign=+1): debit=0 on create and the refund arm of the update ternary', async () => {
    await helper.adjust(tx as any, 'staff-2', 'sick', 4, 'tenant-2', 1);

    const arg = tx.staff_leave_balances.upsert.mock.calls[0][0];
    // line 32: sign !== -1 → debit = 0 (the else arm)
    expect(arg.create.total_days).toBe(14); // 'sick' → 14
    expect(arg.create.used_days).toBe(0);
    expect(arg.create.remaining_days).toBe(14);
    // lines 54-63: sign === +1 → the refund arm of the update ternary
    expect(arg.update).toEqual({
      used_days: { decrement: 4 },
      remaining_days: { increment: 4 },
    });
  });

  it('refunds an UNKNOWN leave type (sign=+1 with base 0) — combined fallback arms', async () => {
    await helper.adjust(tx as any, 'staff-3', 'jury_duty', 2, 'tenant-3', 1);

    const arg = tx.staff_leave_balances.upsert.mock.calls[0][0];
    expect(arg.create.total_days).toBe(0);
    expect(arg.create.used_days).toBe(0);
    expect(arg.create.remaining_days).toBe(0);
    expect(arg.update).toEqual({
      used_days: { decrement: 2 },
      remaining_days: { increment: 2 },
    });
  });
});

import { Prisma } from '@prisma/client';
import {
  foldBalances,
  readLedgerBalance,
} from '../work-leave/work-leave-leave-policy.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  TENANT,
  uuid,
} from '../work-leave/work-leave-fixture.spec-helper';

/**
 * Feature 43 (FR-012, O-43-1(a)): GET /staff/leave/balance/:staffId is the
 * exact SUM of the append-only ledger. The legacy LeaveBalanceService (mutable
 * remaining_days, getOrCreateBalance with defaults) is retired; migrated
 * legacy balances arrive as LEGACY_OPENING entries and are reported as not
 * confirmed by policy.
 */
const D = (v: string) => new Prisma.Decimal(v);

describe('ledger balance (replaces the legacy LeaveBalanceService)', () => {
  it('sums every entry type exactly per leave type', () => {
    expect(
      foldBalances([
        {
          leave_type_code: 'ANNUAL',
          entry_type: 'ACCRUAL',
          _sum: { days: D('1.75') },
        },
        {
          leave_type_code: 'ANNUAL',
          entry_type: 'DEBIT',
          _sum: { days: D('-0.5') },
        },
        {
          leave_type_code: 'ANNUAL',
          entry_type: 'REFUND',
          _sum: { days: D('0.5') },
        },
      ]),
    ).toEqual([
      { leave_type_code: 'ANNUAL', days: '1.75', confirmed_by_policy: true },
    ]);
  });

  it('a type with a LEGACY_OPENING entry is flagged not confirmed by policy', () => {
    expect(
      foldBalances([
        {
          leave_type_code: 'ANNUAL',
          entry_type: 'LEGACY_OPENING',
          _sum: { days: D('12') },
        },
        {
          leave_type_code: 'SICK',
          entry_type: 'ACCRUAL',
          _sum: { days: D('3') },
        },
      ]),
    ).toEqual([
      { leave_type_code: 'ANNUAL', days: '12.00', confirmed_by_policy: false },
      { leave_type_code: 'SICK', days: '3.00', confirmed_by_policy: true },
    ]);
  });

  it('a staff member with no ledger entries has no balance (no default allowance)', async () => {
    const f = fakeDeps();
    const out = await readLedgerBalance(f.deps, actor, STAFF_ID);
    expect(out.balances).toEqual([]);
  });

  it('reads with explicit tenant, leaf school and staff predicates, bounded', async () => {
    const f = fakeDeps();
    await readLedgerBalance(f.deps, actor, STAFF_ID);
    const args = f.prisma.leave_balance_ledger.groupBy.mock.calls[0][0];
    expect(args.where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
    expect(args.take).toBeLessThanOrEqual(100);
  });

  it('another staff member needs employment.leave.read', async () => {
    const f = fakeDeps({ granted: false });
    f.prisma.staff.findFirst.mockResolvedValueOnce({
      id: uuid(77),
      organization_id: ORG,
      user_id: actor.actorUserId,
    });
    await expect(
      readLedgerBalance(f.deps, actor, STAFF_ID),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
  });
});

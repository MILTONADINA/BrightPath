import { randomUUID } from 'node:crypto';
import { LeaveBalanceService } from './leave-balance.service';
import { WorkAndLeaveController } from '../work-and-leave.controller';
import * as D from '../dto/work-and-leave.dto';
import {
  ADMIN,
  O1,
  S1,
  T,
  createWorld,
  intent,
  routesOf,
  validates,
  type World,
} from '../../../test/support/work-and-leave-memory-db';

/**
 * LeaveBalanceService reads the balance as the SUM of the append-only ledger
 * and fronts the policy, ledger-posting and outage-record operations.
 */
const accrue = (w: World, days: string, type = 'annual') =>
  w.balance.postEntry(T, S1, ADMIN, {
    leave_type: type,
    entry_type: 'ADJUSTMENT',
    days,
    effective_on: '2026-02-01',
    reason: 'grant',
    intent_id: intent(),
  });

describe('LeaveBalanceService', () => {
  it('has no balance for a staff member without ledger entries (no default entitlements)', async () => {
    const w = createWorld();

    await expect(w.balance.getBalance(S1, T)).resolves.toEqual([]);
  });

  it('reports exact decimal strings per leave type, never floats', async () => {
    const w = createWorld();
    await accrue(w, '21');
    await w.ledger.post(w.prisma as never, {
      tenantId: T,
      organizationId: O1,
      staffId: S1,
      leaveType: 'annual',
      entryType: 'DEBIT',
      days: '-4.50',
      provenance: 'MANUAL',
      requestVersionId: randomUUID(),
      effectiveOn: '2026-03-02',
      intentId: intent(),
      createdBy: ADMIN,
    });
    await accrue(w, '3.25', 'sick');

    await expect(w.balance.getBalance(S1, T)).resolves.toEqual([
      {
        staff_id: S1,
        leave_type: 'annual',
        total_days: '21.00',
        used_days: '4.50',
        remaining_days: '16.50',
        policy_confirmed: false,
      },
      {
        staff_id: S1,
        leave_type: 'sick',
        total_days: '3.25',
        used_days: '0.00',
        remaining_days: '3.25',
        policy_confirmed: false,
      },
    ]);
  });

  it('confirms a balance only when a policy version supplied it', async () => {
    const w = createWorld();
    await w.balance.publishPolicy(T, ADMIN, {
      organization_id: O1,
      expected_version: 0,
      effective_from: '2026-01-01',
      leave_types: [
        { code: 'annual', label: 'Annual', half_days_allowed: false },
      ],
      authority_ref: 'SIGNED-1',
      intent_id: intent(),
    } as D.LeavePolicyDto);
    await w.balance.postEntry(T, S1, ADMIN, {
      leave_type: 'annual',
      entry_type: 'ACCRUAL',
      days: '10',
      effective_on: '2026-02-01',
      reason: 'policy grant',
      intent_id: intent(),
    });

    await expect(w.balance.getBalance(S1, T)).resolves.toEqual([
      expect.objectContaining({
        remaining_days: '10.00',
        policy_confirmed: true,
      }),
    ]);
  });

  it('records the outage paper record and reconciles it exactly once', async () => {
    const w = createWorld();
    const record = (await w.balance.recordEmergency(T, ADMIN, {
      staff_id: S1,
      leave_type: 'annual',
      start_date: '2026-08-03',
      end_date: '2026-08-04',
      paper_ref: 'PAPER-9',
      intent_id: intent(),
    })) as { id: string };

    const first = await w.balance.reconcileEmergency(T, record.id, ADMIN);
    const second = await w.balance.reconcileEmergency(T, record.id, ADMIN);

    expect(second).toEqual({ request_id: first.request_id, replayed: true });
  });

  it('is constructed over the shared ledger helper', () => {
    const w = createWorld();
    expect(w.balance).toBeInstanceOf(LeaveBalanceService);
  });
});

describe('graph-work-and-leave D3 contract', () => {
  const input = () => ({
    cohort_id: randomUUID(),
    staff_id: randomUUID(),
    source_kind: 'LEAVE',
    source_id: randomUUID(),
    policy_ref: 'CALC-1',
    intent_id: randomUUID(),
  });

  it('BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort', async () => {
    // One payroll operation, payroll roles only.
    const route = routesOf(WorkAndLeaveController).find(
      (r) => r.handler === 'payroll',
    );
    expect(route).toMatchObject({
      verb: 'POST',
      path: 'payroll/time-inputs',
      roles: D.PAYROLL_ROLES,
    });

    // The body names an approved SOURCE VERSION (a timesheet version or a leave
    // decision) and the exact calculation policy; the quantity comes from the
    // source, so clock data, minutes and amounts cannot be supplied directly.
    await expect(
      validates(D.PayrollTimeInputDto, input()),
    ).resolves.toMatchObject({ source_kind: 'LEAVE' });
    await expect(
      validates(D.PayrollTimeInputDto, { ...input(), source_kind: 'CLOCK' }),
    ).rejects.toBeDefined();
    for (const forged of [
      { quantity: '480.00' },
      { observed_at: '2026-03-09T08:00:00Z' },
      { approved_minutes: 480 },
      { amount: '100.00' },
    ]) {
      await expect(
        validates(D.PayrollTimeInputDto, { ...input(), ...forged }),
      ).rejects.toBeDefined();
    }

    // Replay and cohort conflicts need a durable intent, and a later correction
    // names the input it adjusts.
    const { intent_id: _drop, ...noIntent } = input();
    void _drop;
    await expect(
      validates(D.PayrollTimeInputDto, noIntent),
    ).rejects.toBeDefined();
    await expect(
      validates(D.PayrollTimeInputDto, {
        ...input(),
        adjusts_id: randomUUID(),
      }),
    ).resolves.toBeDefined();
    await expect(
      validates(D.PayrollTimeInputDto, {
        ...input(),
        adjusts_id: 'not-a-uuid',
      }),
    ).rejects.toBeDefined();

    // The leave days payroll may read are the exact ledger SUM, as strings.
    const w = createWorld();
    await accrue(w, '2');
    const [balance] = await w.balance.getBalance(S1, T);
    expect(typeof balance.remaining_days).toBe('string');
    expect(balance.remaining_days).toBe('2.00');
  });
});

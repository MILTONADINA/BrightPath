import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { LeaveBalanceService } from './leave-balance.service';
import { WL_SIGNALS } from '../../common/graph-work-and-leave-policy-helper';
import { WorkAndLeaveController } from '../work-and-leave.controller';
import * as D from '../dto/work-and-leave.dto';
import {
  ADMIN,
  O1,
  S1,
  T,
  actor,
  U1,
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

  describe('reconciliation behind every balance read (FR-012)', () => {
    afterEach(() => jest.restoreAllMocks());

    /** A request approved for `days`, decided the way the pipeline writes it. */
    async function approved(w: World, days: string) {
      await w.leave.policy(
        {
          organization_id: O1,
          expected_version: 0,
          effective_from: '2026-01-01',
          leave_types: [
            { code: 'annual', label: 'Annual', half_days_allowed: false },
          ],
          authority_ref: 'SIGNED',
          intent_id: intent(),
        },
        actor(ADMIN),
      );
      await accrue(w, '5.00');
      const head = await w.leave.createRequest(
        {
          tenant_id: T,
          staff_id: S1,
          leave_type: 'annual',
          start_date: '2026-06-01',
          end_date: '2026-06-0' + days.charAt(0),
          total_days: Number(days),
          reason: 'Trip',
        } as never,
        actor(U1),
      );
      await w.leave.decide(
        String(head.id),
        { expected_version: 1, decision: 'APPROVED', intent_id: intent() },
        actor(ADMIN),
      );
    }

    it('emits the mismatch signal when a decision has no matching debit, and still returns the exact balance', async () => {
      const w = createWorld();
      await approved(w, '2');
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

      // consistent: the decision and its debit are one transaction
      await expect(w.balance.getBalance(S1, T)).resolves.toEqual([
        expect.objectContaining({ remaining_days: '3.00', used_days: '2.00' }),
      ]);
      expect(warn).not.toHaveBeenCalled();

      // something wrote around the pipeline: the debit goes missing
      const rows = w.rows('leave_balance_ledger');
      const at = rows.findIndex((e) => e.entry_type === 'DEBIT');
      rows.splice(at, 1);
      const after = await w.balance.getBalance(S1, T);

      expect(after).toEqual([
        expect.objectContaining({ remaining_days: '5.00' }),
      ]);
      expect(warn).toHaveBeenCalledTimes(1);
      const logged = JSON.parse(String(warn.mock.calls[0][0])) as {
        signal: string;
        staff_id: string;
      };
      expect(logged).toEqual({
        signal: WL_SIGNALS.LEAVE_MISMATCH,
        staff_id: S1,
      });
    });

    it('reads a cancelled approval as consistent: its debit stays and the refund is a separate entry', async () => {
      const w = createWorld();
      await approved(w, '2');
      const request = w.rows('staff_leave_requests')[0];
      await w.leave.cancel(String(request.id), {}, actor(U1));
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

      await expect(w.balance.getBalance(S1, T)).resolves.toEqual([
        expect.objectContaining({ remaining_days: '5.00' }),
      ]);
      expect(warn).not.toHaveBeenCalled();
    });

    it('reports exactly the request versions whose debit is missing or different', async () => {
      const w = createWorld();
      await approved(w, '2');
      expect(await w.ledger.divergence(w.prisma as never, T, S1)).toEqual([]);

      const debit = w
        .rows('leave_balance_ledger')
        .find((e) => e.entry_type === 'DEBIT')!;
      const version = String(debit.leave_request_version_id);
      debit.days = { n: -1, toFixed: (d: number) => (-1).toFixed(d) };
      expect(await w.ledger.divergence(w.prisma as never, T, S1)).toEqual([
        version,
      ]);
      // another employee, another tenant: nothing to reconcile
      expect(
        await w.ledger.divergence(w.prisma as never, T, randomUUID()),
      ).toEqual([]);
    });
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

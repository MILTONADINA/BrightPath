import { Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { LeaveBalanceService } from './leave-balance.service';
import { WL_SIGNALS } from '../../common/graph-work-and-leave-policy-helper';
import { WorkAndLeaveController } from '../work-and-leave.controller';
import * as D from '../dto/work-and-leave.dto';
import {
  ADMIN,
  O1,
  O2,
  S1,
  T,
  T2,
  actor,
  U1,
  createWorld,
  uniqueError,
  refused,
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

    await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([]);
  });

  it('reads only the ledger rows of the staff member leaf school', async () => {
    const w = createWorld();
    await accrue(w, '21');
    const otherLeaf = randomUUID();
    // the other school's own credit, so its debit passes the per-leaf guard
    await w.ledger.post(w.prisma as never, {
      tenantId: T,
      organizationId: otherLeaf,
      staffId: S1,
      leaveType: 'annual',
      entryType: 'ACCRUAL',
      days: '10.00',
      provenance: 'MANUAL',
      effectiveOn: '2026-03-01',
      intentId: intent(),
      createdBy: ADMIN,
    });
    await w.ledger.post(w.prisma as never, {
      tenantId: T,
      organizationId: otherLeaf,
      staffId: S1,
      leaveType: 'annual',
      entryType: 'DEBIT',
      days: '-5.00',
      provenance: 'MANUAL',
      requestVersionId: randomUUID(),
      effectiveOn: '2026-03-02',
      intentId: intent(),
      createdBy: ADMIN,
    });

    await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([
      expect.objectContaining({ used_days: '0.00', remaining_days: '21.00' }),
    ]);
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

    await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([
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

  describe('a caller-named policy_version_id is scope-checked before it is written', () => {
    const policyRow = (tenant_id: string, organization_id: string) => ({
      id: randomUUID(),
      tenant_id,
      organization_id,
      version: 1,
      effective_from: new Date('2026-01-01'),
      effective_to: null,
      rules: { leave_types: [] },
      authority_ref: 'SIGNED-1',
      created_by: ADMIN,
      intent_id: randomUUID(),
      request_digest: 'd',
    });
    const adjust = (w: World, policy_version_id: string) =>
      w.balance.postEntry(T, S1, ADMIN, {
        leave_type: 'annual',
        entry_type: 'ADJUSTMENT',
        days: '2',
        effective_on: '2026-02-01',
        policy_version_id,
        reason: 'grant',
        intent_id: intent(),
      });

    it.each([
      ['another tenant', T2, O1],
      ['a sibling school of the same tenant', T, O2],
    ])(
      'refuses a policy version of %s as not found and posts nothing',
      async (_name, tenant, org) => {
        const w = createWorld();
        const foreign = policyRow(tenant, org);
        w.rows('leave_policy_versions').push(foreign);

        await expect(adjust(w, foreign.id)).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(w.rows('leave_balance_ledger')).toEqual([]);
      },
    );

    it("refuses an unknown id and records the version of the staff member's own school", async () => {
      const w = createWorld();
      const own = policyRow(T, O1);
      w.rows('leave_policy_versions').push(own);

      await expect(adjust(w, randomUUID())).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await adjust(w, own.id);

      expect(w.rows('leave_balance_ledger')).toEqual([
        expect.objectContaining({ policy_version_id: own.id }),
      ]);
    });
  });

  it('refuses to plan a policy version from a truncated history', async () => {
    const w = createWorld();
    w.db.intercept = (call) =>
      call.table === 'leave_policy_versions' &&
      call.op === 'findMany' &&
      call.inTxn
        ? Array.from({ length: 101 }, (_, i) => ({
            id: randomUUID(),
            version: 101 - i,
            effective_from: new Date('2026-01-01'),
            effective_to: null,
          }))
        : undefined;

    await expect(
      w.balance.publishPolicy(T, ADMIN, {
        organization_id: O1,
        expected_version: 101,
        effective_from: '2027-01-01',
        leave_types: [
          { code: 'annual', label: 'Annual', half_days_allowed: false },
        ],
        authority_ref: 'SIGNED-1',
        intent_id: intent(),
      } as D.LeavePolicyDto),
    ).rejects.toThrow('Cannot answer this request completely');
    expect(w.rows('leave_policy_versions')).toEqual([]);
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

    await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([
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

    const reconcileIntent = intent();
    const first = await w.balance.reconcileEmergency(
      T,
      record.id,
      ADMIN,
      reconcileIntent,
    );
    const second = await w.balance.reconcileEmergency(
      T,
      record.id,
      ADMIN,
      reconcileIntent,
    );

    expect(second).toEqual({ request_id: first.request_id, replayed: true });
  });

  it('answers a record taken before a transfer like a missing one and writes no request', async () => {
    const w = createWorld();
    const record = (await w.balance.recordEmergency(T, ADMIN, {
      staff_id: S1,
      leave_type: 'annual',
      start_date: '2026-08-03',
      end_date: '2026-08-04',
      paper_ref: 'PAPER-10',
      intent_id: intent(),
    })) as { id: string };
    const staff = w.rows('staff').find((r) => r.id === S1);
    if (!staff) throw new Error('seeded staff member missing');
    staff.organization_id = O2;

    await expect(
      w.balance.reconcileEmergency(T, record.id, ADMIN, intent()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(w.rows('staff_leave_requests')).toHaveLength(0);
    expect(w.rows('manual_emergency_leave_records')[0]).toMatchObject({
      reconciled_request_id: null,
    });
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
          intent_id: intent(),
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
      await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([
        expect.objectContaining({ remaining_days: '3.00', used_days: '2.00' }),
      ]);
      expect(warn).not.toHaveBeenCalled();

      // something wrote around the pipeline: the debit goes missing
      const rows = w.rows('leave_balance_ledger');
      const at = rows.findIndex((e) => e.entry_type === 'DEBIT');
      rows.splice(at, 1);
      const after = await w.balance.getBalance(S1, T, O1);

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

      await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([
        expect.objectContaining({ remaining_days: '5.00' }),
      ]);
      expect(warn).not.toHaveBeenCalled();
    });

    it('reports exactly the request versions whose debit is missing or different', async () => {
      const w = createWorld();
      await approved(w, '2');
      expect(await w.ledger.divergence(w.prisma as never, T, O1, S1)).toEqual(
        [],
      );

      const debit = w
        .rows('leave_balance_ledger')
        .find((e) => e.entry_type === 'DEBIT')!;
      const version = String(debit.leave_request_version_id);
      debit.days = { n: -1, toFixed: (d: number) => (-1).toFixed(d) };
      expect(await w.ledger.divergence(w.prisma as never, T, O1, S1)).toEqual([
        version,
      ]);
      // another employee, another tenant: nothing to reconcile
      expect(
        await w.ledger.divergence(w.prisma as never, T, O1, randomUUID()),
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
    const [balance] = await w.balance.getBalance(S1, T, O1);
    expect(typeof balance.remaining_days).toBe('string');
    expect(balance.remaining_days).toBe('2.00');
  });
});

/**
 * r124 balance regressions on the admitted ledger path. Allocations are explicit
 * employer policy grants, never code defaults. Materialised-row/P2002 checks
 * now bind to the durable posting intent and its in-tenant replay lookup.
 */
describe('r124 LeaveBalanceService regressions on the ledger', () => {
  const entry = (extra: Partial<D.LedgerEntryDto> = {}): D.LedgerEntryDto => ({
    leave_type: 'annual',
    entry_type: 'ACCRUAL',
    days: '21',
    effective_on: '2026-02-01',
    reason: 'Policy grant',
    intent_id: intent(),
    ...extra,
  });
  async function policy(w: World, types = ['annual']) {
    await w.balance.publishPolicy(T, ADMIN, {
      organization_id: O1,
      expected_version: 0,
      effective_from: '2026-01-01',
      leave_types: types.map((code) => ({
        code,
        label: code,
        half_days_allowed: false,
      })),
      authority_ref: 'SIGNED-r124',
      intent_id: intent(),
    });
  }
  async function request(w: World) {
    return w.leaveService.createRequest(
      {
        tenant_id: T,
        staff_id: S1,
        leave_type: 'annual',
        start_date: '2026-06-01',
        end_date: '2026-06-03',
        total_days: 3,
        reason: 'Trip',
        intent_id: intent(),
      },
      actor(U1),
    );
  }

  it('materialises an explicit five-day bereavement allocation scoped to the caller tenant', async () => {
    const w = createWorld();
    await policy(w, ['bereavement']);
    await w.balance.postEntry(
      T,
      S1,
      ADMIN,
      entry({ leave_type: 'bereavement', days: '5' }),
    );
    const balance = await w.balance.getBalance(S1, T, O1);
    expect(balance).toEqual([
      expect.objectContaining({
        leave_type: 'bereavement',
        total_days: '5.00',
        remaining_days: '5.00',
        policy_confirmed: true,
      }),
    ]);
    expect(w.rows('leave_balance_ledger')).toEqual([
      expect.objectContaining({
        tenant_id: T,
        staff_id: S1,
        leave_type_ref: 'bereavement',
      }),
    ]);
    await expect(
      w.balance.getBalance(S1, 'another-tenant', O1),
    ).resolves.toEqual([]);
  });

  it('falls back to zero allocation for a leave type outside the policy, without inventing an entitlement', async () => {
    const w = createWorld();
    await policy(w);
    await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([]);
    await refused(
      () =>
        w.leaveService.postEntry(
          actor(ADMIN),
          S1,
          entry({ leave_type: 'sabbatical' }),
        ),
      422,
    );
    expect(w.rows('leave_balance_ledger')).toEqual([]);
  });

  it('honours an explicit effective year across a grant, debit and refund', async () => {
    const w = createWorld();
    await policy(w);
    await w.balance.postEntry(
      T,
      S1,
      ADMIN,
      entry({ effective_on: '2027-02-01' }),
    );
    const head = await w.leaveService.createRequest(
      {
        tenant_id: T,
        staff_id: S1,
        leave_type: 'annual',
        start_date: '2027-06-01',
        end_date: '2027-06-03',
        total_days: 3,
        reason: 'Trip',
        intent_id: intent(),
      },
      actor(U1),
    );
    await w.leaveService.approve(actor(ADMIN), String(head.id), intent());
    await w.leaveService.cancel(actor(U1), String(head.id));
    expect(w.rows('leave_balance_ledger')[0]).toMatchObject({
      tenant_id: T,
      effective_on: new Date('2027-02-01T00:00:00.000Z'),
    });
    await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([
      expect.objectContaining({ remaining_days: '21.00', used_days: '0.00' }),
    ]);
  });

  it('re-fetches the winning in-tenant entry when a durable posting intent loses the P2002 race', async () => {
    const w = createWorld();
    await policy(w);
    const dto = entry();
    const first = await w.balance.postEntry(T, S1, ADMIN, dto);
    const replay = await w.balance.postEntry(T, S1, ADMIN, dto);
    expect(replay).toEqual({ ...first, replayed: true });
    expect(w.rows('leave_balance_ledger')).toHaveLength(1);
    expect(w.rows('leave_balance_ledger')[0]).toMatchObject({
      tenant_id: T,
      staff_id: S1,
    });
  });

  it('propagates a NON-P2002 create failure instead of treating it as a race', async () => {
    const w = createWorld();
    await policy(w);
    const error = new Prisma.PrismaClientKnownRequestError('unreachable', {
      code: 'P1001',
      clientVersion: 'test',
    });
    w.db.intercept = (call) => {
      if (call.table === 'leave_balance_ledger' && call.op === 'create')
        throw error;
    };
    await expect(w.balance.postEntry(T, S1, ADMIN, entry())).rejects.toBe(
      error,
    );
    expect(w.rows('leave_balance_ledger')).toEqual([]);
  });

  it('propagates a plain non-Prisma create failure untouched', async () => {
    const w = createWorld();
    await policy(w);
    const error = new Error('boom');
    w.db.intercept = (call) => {
      if (call.table === 'leave_balance_ledger' && call.op === 'create')
        throw error;
    };
    await expect(w.balance.postEntry(T, S1, ADMIN, entry())).rejects.toBe(
      error,
    );
    expect(w.rows('leave_balance_ledger')).toEqual([]);
  });

  it('fails loudly when a P2002 re-fetch resolves nothing, never a silent zero-day balance', async () => {
    const w = createWorld();
    await policy(w);
    w.db.intercept = (call) => {
      if (call.table === 'leave_balance_ledger' && call.op === 'create')
        throw uniqueError(['intent_id']);
    };
    await refused(() => w.balance.postEntry(T, S1, ADMIN, entry()), 409);
    expect(w.rows('leave_balance_ledger')).toEqual([]);
    expect(
      w
        .rows('audit_logs')
        .filter((row) => row.action === 'leave.ledger.posted'),
    ).toEqual([]);
  });

  it('returns one row per policy-granted leave type, each resolved in-tenant', async () => {
    const w = createWorld();
    const types = [
      'annual',
      'sick',
      'maternity',
      'paternity',
      'unpaid',
      'bereavement',
      'study',
      'other',
    ];
    await policy(w, types);
    for (const leave_type of types)
      await w.balance.postEntry(T, S1, ADMIN, entry({ leave_type }));
    const balance = await w.balance.getBalance(S1, T, O1);
    expect(balance).toHaveLength(8);
    expect(balance.map((row) => row.leave_type).sort()).toEqual(types.sort());
    expect(balance.every((row) => row.total_days === '21.00')).toBe(true);
    await expect(
      w.balance.getBalance(S1, 'another-tenant', O1),
    ).resolves.toEqual([]);
  });

  it('approval spends days: used up, remaining down, on the in-tenant ledger', async () => {
    const w = createWorld();
    await policy(w);
    await w.balance.postEntry(T, S1, ADMIN, entry());
    const head = await request(w);
    await w.leaveService.approve(actor(ADMIN), String(head.id), intent());
    await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([
      expect.objectContaining({
        total_days: '21.00',
        used_days: '3.00',
        remaining_days: '18.00',
      }),
    ]);
    expect(
      w
        .rows('leave_balance_ledger')
        .filter((row) => row.entry_type === 'DEBIT'),
    ).toEqual([expect.objectContaining({ tenant_id: T, staff_id: S1 })]);
  });

  it('refund gives days back: used down, remaining up, the exact inverse', async () => {
    const w = createWorld();
    await policy(w);
    await w.balance.postEntry(T, S1, ADMIN, entry());
    const head = await request(w);
    await w.leaveService.approve(actor(ADMIN), String(head.id), intent());
    await w.leaveService.cancel(actor(U1), String(head.id));
    await expect(w.balance.getBalance(S1, T, O1)).resolves.toEqual([
      expect.objectContaining({
        total_days: '21.00',
        used_days: '0.00',
        remaining_days: '21.00',
      }),
    ]);
    expect(
      w
        .rows('leave_balance_ledger')
        .filter((row) => row.entry_type === 'REFUND'),
    ).toHaveLength(1);
  });

  it('requires an explicit grant before spending when staff have no balance yet', async () => {
    const w = createWorld();
    await policy(w);
    await refused(() => request(w), 409);
    expect(w.rows('staff_leave_requests')).toEqual([]);
    expect(w.rows('leave_balance_ledger')).toEqual([]);
    await w.balance.postEntry(T, S1, ADMIN, entry());
    await expect(request(w)).resolves.toMatchObject({ status: 'pending' });
  });

  it('does not write when the staff balance scope cannot be resolved', async () => {
    const w = createWorld();
    await expect(
      w.balance.postEntry(T, randomUUID(), ADMIN, entry()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(w.rows('leave_balance_ledger')).toEqual([]);
    expect(w.rows('audit_logs')).toEqual([]);
  });
});

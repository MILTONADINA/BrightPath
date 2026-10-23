import { NotFoundException } from '@nestjs/common';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  LeaveBalanceTxHelper,
  postLeaveEntry,
  publishLeavePolicy,
  reconcileEmergencyLeave,
  recordEmergencyLeave,
  type LeaveDeps,
} from './leave-balance-tx.helper';
import * as D from '../dto/work-and-leave.dto';
import { WL_CODES } from '../../common/graph-work-and-leave-policy-helper';
import {
  ADMIN,
  ADMIN_X,
  HOD,
  HQ,
  HRU,
  O1,
  O2,
  ROOT,
  S1,
  S4,
  S2,
  SX,
  T,
  U1,
  actor,
  createWorld,
  frozenCohort,
  intent,
  refused,
  uniqueError,
  type Row,
  type World,
} from '../../../test/support/work-and-leave-memory-db';

/**
 * The leave balance is the SUM of an append-only ledger (feature 43): no stored
 * remaining-days column and no code default entitlement. These specs run the
 * REAL helper against the in-memory Prisma double.
 */
const deps = (w: World): LeaveDeps => ({
  prisma: w.prisma as never,
  ledger: w.ledger,
  selfStaff: w.selfStaff,
});

const policyDto = (extra: Partial<D.LeavePolicyDto> = {}): D.LeavePolicyDto =>
  ({
    organization_id: O1,
    expected_version: 0,
    effective_from: '2026-01-01',
    leave_types: [
      { code: 'annual', label: 'Annual', half_days_allowed: false },
    ],
    authority_ref: 'SIGNED-1',
    intent_id: intent(),
    ...extra,
  }) as D.LeavePolicyDto;

const credit = (
  w: World,
  staffId: string,
  leaveType: string,
  days: string,
  provenance: 'POLICY' | 'LEGACY' | 'MANUAL' = 'POLICY',
  entryType:
    | 'ACCRUAL'
    | 'ADJUSTMENT'
    | 'DEBIT'
    | 'REFUND'
    | 'EXPIRY'
    | 'OPENING_LEGACY' = 'ACCRUAL',
) =>
  w.ledger.post(w.prisma as never, {
    tenantId: T,
    organizationId: O1,
    staffId,
    leaveType,
    entryType,
    days,
    provenance,
    effectiveOn: '2026-01-01',
    intentId: intent(),
    createdBy: ADMIN,
  });

describe('LeaveBalanceTxHelper', () => {
  it('keys the advisory lock by tenant, leaf, staff and leave type (the database guard uses the same key)', () => {
    expect(new LeaveBalanceTxHelper().lockKey('t', 'o', 's', 'annual')).toBe(
      't:o:s:annual',
    );
  });

  it('lowercases the uuid parts so a URL id in another case takes the guard\'s lock', () => {
    expect(
      new LeaveBalanceTxHelper().lockKey('T1', 'O1', 'AB-CD', 'Annual'),
    ).toBe('t1:o1:ab-cd:Annual');
  });

  it('takes the transaction-scoped lock before it appends the ledger entry', async () => {
    const order: string[] = [];
    const tx = {
      $executeRaw: jest.fn((strings: TemplateStringsArray, key: string) => {
        order.push(`lock ${strings.join('?').trim()} ${key}`);
        return Promise.resolve(1);
      }),
      leave_balance_ledger: {
        create: jest.fn(() => {
          order.push('insert');
          return Promise.resolve({});
        }),
      },
    };

    await new LeaveBalanceTxHelper().post(tx as never, {
      tenantId: T,
      organizationId: O1,
      staffId: S1,
      leaveType: 'annual',
      entryType: 'DEBIT',
      days: '-1.00',
      provenance: 'MANUAL',
      requestVersionId: 'rv-1',
      reason: 'approved',
      effectiveOn: '2026-05-04',
      intentId: 'i-1',
      createdBy: ADMIN,
    });

    expect(order[0]).toContain('pg_advisory_xact_lock');
    expect(order[0]).toContain(`${T}:${O1}:${S1}:annual`);
    expect(order[1]).toBe('insert');
    expect(tx.leave_balance_ledger.create.mock.calls[0]).toEqual([
      {
        data: expect.objectContaining({
          tenant_id: T,
          organization_id: O1,
          staff_id: S1,
          leave_type_ref: 'annual',
          entry_type: 'DEBIT',
          days: '-1.00',
          provenance: 'MANUAL',
          leave_request_version_id: 'rv-1',
          policy_version_id: null,
          reason: 'approved',
          intent_id: 'i-1',
          created_by: ADMIN,
        }),
      },
    ]);
  });

  it('has no code default entitlements anywhere in the leave module source', () => {
    const dir = __dirname;
    const sources = readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
      .map((f) => readFileSync(join(dir, f), 'utf8'));

    expect(sources.length).toBeGreaterThan(5);
    for (const source of sources) {
      expect(source).not.toMatch(/DEFAULT_DAYS|getDefaultDays/);
    }
  });

  it('writes and returns no URL in a generic field: the retired attachment channel is gone from the leave module source', () => {
    const dir = __dirname;
    const sources = [
      ...readdirSync(dir)
        .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
        .map((f) => readFileSync(join(dir, f), 'utf8')),
      ...readdirSync(join(dir, 'dto'))
        .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
        .map((f) => readFileSync(join(dir, 'dto', f), 'utf8')),
    ];

    expect(sources.length).toBeGreaterThan(8);
    for (const source of sources) {
      // evidence is a category plus a typed reference; the legacy column stays
      // in the table until the contract step but nothing here reads or writes it
      expect(source).not.toMatch(
        /attachment_url|attachmentUrl|supporting_document_url|IsUrl/,
      );
    }
  });

  describe('balance', () => {
    it('is zero for a type with no ledger entries: there are no code default entitlements', async () => {
      const w = createWorld();

      await expect(
        w.ledger.balance(w.prisma as never, T, O1, S1, 'annual'),
      ).resolves.toEqual({ hundredths: 0, days: '0.00' });
      expect(LeaveBalanceTxHelper).not.toHaveProperty('DEFAULT_DAYS');
    });

    it('is the exact SUM of the ledger for one tenant, staff member and type', async () => {
      const w = createWorld();
      await credit(w, S1, 'annual', '21.00');
      await credit(w, S1, 'annual', '-4.50', 'MANUAL', 'DEBIT');
      await credit(w, S1, 'sick', '14.00');
      await credit(w, S2, 'annual', '9.00');

      await expect(
        w.ledger.balance(w.prisma as never, T, O1, S1, 'annual'),
      ).resolves.toEqual({ hundredths: 1650, days: '16.50' });
      await expect(
        w.ledger.balance(w.prisma as never, 'other-tenant', O1, S1, 'annual'),
      ).resolves.toEqual({ hundredths: 0, days: '0.00' });
      await expect(
        w.ledger.balance(w.prisma as never, T, randomUUID(), S1, 'annual'),
      ).resolves.toEqual({ hundredths: 0, days: '0.00' });
    });

    it('sums only the entries of the given leaf, as the database ledger guard does, so another school ledger is never read', async () => {
      const w = createWorld();
      await credit(w, S1, 'annual', '21.00');
      const otherLeaf = randomUUID();
      await w.ledger.post(w.prisma as never, {
        tenantId: T,
        organizationId: otherLeaf,
        staffId: S1,
        leaveType: 'annual',
        entryType: 'ACCRUAL',
        days: '10.00',
        provenance: 'MANUAL',
        effectiveOn: '2026-03-01',
        intentId: randomUUID(),
        createdBy: randomUUID(),
      });
      await w.ledger.post(w.prisma as never, {
        tenantId: T,
        organizationId: otherLeaf,
        staffId: S1,
        leaveType: 'annual',
        entryType: 'DEBIT',
        days: '-5.00',
        provenance: 'MANUAL',
        effectiveOn: '2026-03-02',
        intentId: randomUUID(),
        createdBy: randomUUID(),
      });

      await expect(
        w.ledger.balance(w.prisma as never, T, O1, S1, 'annual'),
      ).resolves.toEqual({ hundredths: 2100, days: '21.00' });
      await expect(
        w.ledger.balance(w.prisma as never, T, otherLeaf, S1, 'annual'),
      ).resolves.toEqual({ hundredths: 500, days: '5.00' });
      await expect(
        w.ledger.balances(w.prisma as never, T, O1, S1),
      ).resolves.toEqual([
        expect.objectContaining({ remaining: 2100, used: 0 }),
      ]);
    });
  });

  describe('balances', () => {
    it('reports credited, used and remaining per type, and whether a policy confirms it', async () => {
      const w = createWorld();
      await credit(w, S1, 'annual', '10.00', 'POLICY');
      await credit(w, S1, 'annual', '-2.00', 'MANUAL', 'DEBIT');
      await credit(w, S1, 'annual', '-1.00', 'MANUAL', 'EXPIRY');
      await credit(w, S1, 'sick', '5.00', 'LEGACY', 'OPENING_LEGACY');

      const rows = await w.ledger.balances(w.prisma as never, T, O1, S1);

      expect(rows).toEqual([
        {
          leaveType: 'annual',
          remaining: 700,
          credited: 1000,
          used: 300,
          policyConfirmed: true,
        },
        {
          leaveType: 'sick',
          remaining: 500,
          credited: 500,
          used: 0,
          policyConfirmed: false,
        },
      ]);
    });

    it('counts a refund against consumption, so a cancelled leave leaves credited and used unchanged', async () => {
      const w = createWorld();
      await credit(w, S1, 'annual', '10.00', 'POLICY');
      await credit(w, S1, 'annual', '-3.00', 'MANUAL', 'DEBIT');
      await credit(w, S1, 'annual', '3.00', 'MANUAL', 'REFUND');

      await expect(
        w.ledger.balances(w.prisma as never, T, O1, S1),
      ).resolves.toEqual([
        {
          leaveType: 'annual',
          remaining: 1000,
          credited: 1000,
          used: 0,
          policyConfirmed: true,
        },
      ]);
    });

    it('is empty for a staff member with no entries', async () => {
      const w = createWorld();
      await expect(
        w.ledger.balances(w.prisma as never, T, O1, S1),
      ).resolves.toEqual([]);
    });
  });

  describe('effectivePolicy', () => {
    it('returns the policy version in force on the school-local day, or null', async () => {
      const w = createWorld();
      await publishLeavePolicy(deps(w), T, ADMIN, policyDto());
      await publishLeavePolicy(
        deps(w),
        T,
        ADMIN,
        policyDto({
          expected_version: 1,
          effective_from: '2026-07-01',
          leave_types: [
            { code: 'study', label: 'Study', half_days_allowed: true },
          ],
        }),
      );

      const at = (day: string) =>
        w.ledger.effectivePolicy(w.prisma as never, T, O1, day);

      await expect(at('2025-12-31')).resolves.toBeNull();
      await expect(at('2026-03-01')).resolves.toMatchObject({
        version: 1,
        leaveTypes: [{ code: 'annual' }],
      });
      await expect(at('2026-07-01')).resolves.toMatchObject({
        version: 2,
        leaveTypes: [{ code: 'study', half_days_allowed: true }],
      });
    });

    it('treats a policy row without rules as defining no leave types', async () => {
      const w = createWorld();
      w.db.rows('leave_policy_versions').push({
        id: 'p1',
        tenant_id: T,
        organization_id: O1,
        version: 1,
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: null,
        rules: null,
      });

      await expect(
        w.ledger.effectivePolicy(w.prisma as never, T, O1, '2026-02-01'),
      ).resolves.toMatchObject({ id: 'p1', leaveTypes: [] });
    });
  });
});

describe('publishLeavePolicy', () => {
  it('publishes version 1 and audits it; no policy means no leave types exist', async () => {
    const w = createWorld();

    const first = await publishLeavePolicy(deps(w), T, ADMIN, policyDto());

    expect(first).toMatchObject({ version: 1 });
    expect(w.rows('audit_logs')).toEqual([
      expect.objectContaining({
        action: 'leave.policy.published',
        user_id: ADMIN,
        changes: { version: 1, leave_types: 1 },
      }),
    ]);
  });

  it('closes the prior version the day before the next one starts (compare-and-swap)', async () => {
    const w = createWorld();
    await publishLeavePolicy(deps(w), T, ADMIN, policyDto());

    const second = await publishLeavePolicy(
      deps(w),
      T,
      ADMIN,
      policyDto({ expected_version: 1, effective_from: '2026-09-01' }),
    );

    expect(second).toMatchObject({ version: 2 });
    const prior = w.rows('leave_policy_versions')[0];
    expect((prior.effective_to as Date).toISOString().slice(0, 10)).toBe(
      '2026-08-31',
    );
  });

  it('rejects a stale base and an overlapping start with a conflict', async () => {
    const w = createWorld();
    await publishLeavePolicy(deps(w), T, ADMIN, policyDto());

    await expect(
      publishLeavePolicy(deps(w), T, ADMIN, policyDto({ expected_version: 0 })),
    ).rejects.toMatchObject({ code: 'LEAVE.POLICY.STALE_BASE' });
    await expect(
      publishLeavePolicy(
        deps(w),
        T,
        ADMIN,
        policyDto({ expected_version: 1, effective_from: '2026-01-01' }),
      ),
    ).rejects.toMatchObject({ code: 'LEAVE.POLICY.OVERLAP' });
  });

  it('replays the committed version for the same intent and refuses a changed payload', async () => {
    const w = createWorld();
    const dto = policyDto();
    await publishLeavePolicy(deps(w), T, ADMIN, dto);

    await expect(
      publishLeavePolicy(deps(w), T, ADMIN, dto),
    ).resolves.toMatchObject({ version: 1, replayed: true });
    await refused(
      () =>
        publishLeavePolicy(deps(w), T, ADMIN, {
          ...dto,
          authority_ref: 'OTHER',
        }),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
    expect(w.rows('leave_policy_versions')).toHaveLength(1);
  });

  it('answers an unknown school and a manager of another school with not found', async () => {
    const w = createWorld();

    await expect(
      publishLeavePolicy(
        deps(w),
        T,
        ADMIN,
        policyDto({ organization_id: randomUUID() }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      publishLeavePolicy(deps(w), T, ADMIN_X, policyDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    // a head of department runs line management, not HR policy
    await expect(
      publishLeavePolicy(deps(w), T, HOD, policyDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('publishLeavePolicy swap', () => {
  it('loses the compare-and-swap when the prior version closes under the publisher', async () => {
    const w = createWorld();
    await publishLeavePolicy(deps(w), T, ADMIN, policyDto());
    w.db.intercept = (call) =>
      call.table === 'leave_policy_versions' &&
      call.op === 'updateMany' &&
      call.inTxn
        ? { count: 0 }
        : undefined;

    await refused(
      () =>
        publishLeavePolicy(
          deps(w),
          T,
          ADMIN,
          policyDto({ expected_version: 1, effective_from: '2026-09-01' }),
        ),
      409,
      WL_CODES.POLICY_STALE_BASE,
    );
    expect(w.rows('leave_policy_versions')).toHaveLength(1);
  });
});

describe('postLeaveEntry', () => {
  const entry = (extra: Partial<D.LedgerEntryDto> = {}): D.LedgerEntryDto =>
    ({
      leave_type: 'annual',
      entry_type: 'ACCRUAL',
      days: '21',
      effective_on: '2026-02-01',
      reason: 'Annual grant',
      intent_id: intent(),
      ...extra,
    }) as D.LedgerEntryDto;

  it('posts an accrual with POLICY provenance only for a type the policy defines', async () => {
    const w = createWorld();
    await publishLeavePolicy(deps(w), T, ADMIN, policyDto());

    await expect(
      postLeaveEntry(deps(w), T, S1, ADMIN, entry()),
    ).resolves.toEqual({
      staff_id: S1,
      leave_type: 'annual',
      entry_type: 'ACCRUAL',
      days: '21.00',
    });

    expect(w.rows('leave_balance_ledger')[0]).toMatchObject({
      provenance: 'POLICY',
      entry_type: 'ACCRUAL',
    });
    await expect(
      postLeaveEntry(
        deps(w),
        T,
        S1,
        ADMIN,
        entry({ leave_type: 'sabbatical' }),
      ),
    ).rejects.toMatchObject({ code: WL_CODES.LEAVE_TYPE_UNKNOWN });
  });

  it('refuses an accrual before any policy exists: there is no default entitlement', async () => {
    const w = createWorld();

    await expect(
      postLeaveEntry(deps(w), T, S1, ADMIN, entry()),
    ).rejects.toMatchObject({ code: WL_CODES.LEAVE_TYPE_UNKNOWN });
    expect(w.rows('leave_balance_ledger')).toEqual([]);
  });

  it('records a manual adjustment and replays the same intent without a second entry', async () => {
    const w = createWorld();
    const adjust = entry({
      entry_type: 'ADJUSTMENT',
      days: '2.50',
      reason: 'Correction',
    });

    await postLeaveEntry(deps(w), T, S1, ADMIN, adjust);
    await expect(
      postLeaveEntry(deps(w), T, S1, ADMIN, adjust),
    ).resolves.toMatchObject({ days: '2.50', replayed: true });

    expect(w.rows('leave_balance_ledger')).toHaveLength(1);
    expect(w.rows('leave_balance_ledger')[0]).toMatchObject({
      provenance: 'MANUAL',
    });
    expect(w.rows('audit_logs')).toHaveLength(1);
  });

  it('binds the policy version reference to the intent: a changed reference is a conflict, the stored one is untouched', async () => {
    const w = createWorld();
    await publishLeavePolicy(deps(w), T, ADMIN, policyDto());
    const named = w.rows('leave_policy_versions')[0];
    const adjust = entry({
      entry_type: 'ADJUSTMENT',
      days: '2.50',
      reason: 'Correction',
      policy_version_id: String(named.id),
    });

    await postLeaveEntry(deps(w), T, S1, ADMIN, adjust);
    await expect(
      postLeaveEntry(deps(w), T, S1, ADMIN, adjust),
    ).resolves.toMatchObject({ replayed: true });
    await expect(
      postLeaveEntry(deps(w), T, S1, ADMIN, {
        ...adjust,
        policy_version_id: undefined,
      }),
    ).rejects.toMatchObject({ code: WL_CODES.INTENT_CONFLICT });

    expect(w.rows('leave_balance_ledger')).toHaveLength(1);
    expect(w.rows('leave_balance_ledger')[0]).toMatchObject({
      policy_version_id: named.id,
    });
  });

  it('answers a missing staff member and a manager of another school with not found', async () => {
    const w = createWorld();

    await expect(
      postLeaveEntry(deps(w), T, randomUUID(), ADMIN, entry()),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      postLeaveEntry(deps(w), T, S1, ADMIN_X, entry()),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      postLeaveEntry(deps(w), T, SX, ADMIN, entry()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('surfaces a database refusal that takes the balance below zero as 422', async () => {
    const w = createWorld();
    const check = Object.assign(new Error('check'), {
      meta: { driverAdapterError: { cause: { originalCode: '23514' } } },
    });
    const failing = {
      ...deps(w),
      prisma: {
        ...Object.create(null),
        staff: w.prisma.staff,
        user_roles: w.prisma.user_roles,
        leave_policy_versions: w.prisma.leave_policy_versions,
        leave_balance_ledger: w.prisma.leave_balance_ledger,
        $transaction: () => Promise.reject(check),
      } as never,
    };

    await expect(
      postLeaveEntry(
        failing,
        T,
        S1,
        ADMIN,
        entry({ entry_type: 'EXPIRY', days: '-3' }),
      ),
    ).rejects.toMatchObject({
      code: 'LEAVE.BALANCE.INSUFFICIENT',
    });
  });
});

describe('manual emergency leave (outage procedure)', () => {
  const record = (extra: Partial<D.EmergencyRecordDto> = {}) =>
    ({
      staff_id: S1,
      leave_type: 'annual',
      start_date: '2026-08-03',
      end_date: '2026-08-04',
      paper_ref: 'PAPER-9',
      intent_id: intent(),
      ...extra,
    }) as D.EmergencyRecordDto;

  it('keeps the paper record with minimum identity and replays the same intent', async () => {
    const w = createWorld();
    const dto = record();

    const first = await recordEmergencyLeave(deps(w), T, ADMIN, dto);
    const again = await recordEmergencyLeave(deps(w), T, ADMIN, dto);

    expect(again).toEqual({ id: (first as { id: string }).id, replayed: true });
    expect(w.rows('manual_emergency_leave_records')).toHaveLength(1);
    await expect(
      recordEmergencyLeave(deps(w), T, ADMIN, { ...dto, paper_ref: 'OTHER' }),
    ).rejects.toBeDefined();
  });

  it('turns a database refusal while recording into the explicit conflict answer', async () => {
    const w = createWorld();
    w.db.intercept = (call) =>
      call.table === 'manual_emergency_leave_records' && call.op === 'create'
        ? Promise.reject(uniqueError(['tenant_id', 'intent_id']))
        : undefined;

    await refused(
      () => recordEmergencyLeave(deps(w), T, ADMIN, record()),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
  });

  it('answers an unknown staff member or another school with not found', async () => {
    const w = createWorld();

    await expect(
      recordEmergencyLeave(
        deps(w),
        T,
        ADMIN,
        record({ staff_id: randomUUID() }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      recordEmergencyLeave(deps(w), T, ADMIN_X, record()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('reconciles into exactly one leave request and returns it on every later call', async () => {
    const w = createWorld();
    const { id } = (await recordEmergencyLeave(
      deps(w),
      T,
      ADMIN,
      record(),
    )) as { id: string };

    const first = await reconcileEmergencyLeave(
      deps(w),
      T,
      id,
      ADMIN,
      intent(),
    );
    const second = await reconcileEmergencyLeave(
      deps(w),
      T,
      id,
      ADMIN,
      intent(),
    );

    expect(second).toEqual({ request_id: first.request_id, replayed: true });
    const requests = w.rows('staff_leave_requests');
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      status: 'pending',
      reason: 'Reconciled from paper record PAPER-9',
      total_days: 2,
    });
    expect(w.rows('manual_emergency_leave_records')[0]).toMatchObject({
      reconciled_request_id: first.request_id,
      reconciled_by: ADMIN,
    });
  });

  it('answers an unknown record or another school with not found', async () => {
    const w = createWorld();
    const { id } = (await recordEmergencyLeave(
      deps(w),
      T,
      ADMIN,
      record(),
    )) as { id: string };

    await expect(
      reconcileEmergencyLeave(deps(w), T, randomUUID(), ADMIN, intent()),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      reconcileEmergencyLeave(deps(w), T, id, ADMIN_X, intent()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns the already-reconciled request when a concurrent reconcile wins the claim', async () => {
    const w = createWorld();
    const { id } = (await recordEmergencyLeave(
      deps(w),
      T,
      ADMIN,
      record(),
    )) as { id: string };
    const row = w.rows('manual_emergency_leave_records')[0] as Row;
    // the winner commits after we read the record and before we claim it
    jest.spyOn(w.selfStaff, 'assertScope').mockImplementation(() => {
      row.reconciled_request_id = 'winner-request';
      return Promise.resolve();
    });

    await expect(
      reconcileEmergencyLeave(deps(w), T, id, ADMIN, intent()),
    ).resolves.toEqual({ request_id: 'winner-request', replayed: true });
    // our own attempt rolled back: no second request exists
    expect(w.rows('staff_leave_requests')).toEqual([]);
  });

  it('claims the record only inside the school that took it', async () => {
    const w = createWorld();
    const { id } = (await recordEmergencyLeave(
      deps(w),
      T,
      ADMIN,
      record(),
    )) as { id: string };
    const row = w.rows('manual_emergency_leave_records')[0] as Row;
    // the record is re-homed after it was read and authorised
    jest.spyOn(w.selfStaff, 'assertScope').mockImplementation(() => {
      row.organization_id = O2;
      return Promise.resolve();
    });

    await refused(
      () => reconcileEmergencyLeave(deps(w), T, id, ADMIN, intent()),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
    expect(row.reconciled_request_id ?? null).toBeNull();
  });

  it("never returns another school's winner when the claim is lost", async () => {
    const w = createWorld();
    const { id } = (await recordEmergencyLeave(
      deps(w),
      T,
      ADMIN,
      record(),
    )) as { id: string };
    const row = w.rows('manual_emergency_leave_records')[0] as Row;
    jest.spyOn(w.selfStaff, 'assertScope').mockImplementation(() => {
      row.organization_id = O2;
      row.reconciled_request_id = 'winner-request';
      return Promise.resolve();
    });

    await refused(
      () => reconcileEmergencyLeave(deps(w), T, id, ADMIN, intent()),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
  });

  it('surfaces the failure when the claim is lost without a winner to return', async () => {
    const w = createWorld();
    const { id } = (await recordEmergencyLeave(
      deps(w),
      T,
      ADMIN,
      record(),
    )) as { id: string };
    const row = w.rows('manual_emergency_leave_records')[0] as Row;
    row.reconciled_request_id = null;
    jest.spyOn(w.selfStaff, 'assertScope').mockImplementation(() => {
      // claimed by someone, then released again: nothing to return
      row.reconciled_at = new Date();
      row.reconciled_request_id = '';
      return Promise.resolve();
    });

    await refused(
      () => reconcileEmergencyLeave(deps(w), T, id, ADMIN, intent()),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
  });
});

describe('graph-work-and-leave D4 behaviour', () => {
  it('BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort', async () => {
    const w = createWorld();
    await w.leave.policy(policyDto(), actor(ADMIN));
    await w.leave.entry(
      S1,
      {
        leave_type: 'annual',
        entry_type: 'ACCRUAL',
        days: '5',
        effective_on: '2026-01-01',
        reason: 'grant',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    const cohort = frozenCohort(w);
    const pending = await w.leave.createRequest(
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

    // A pending request is not payroll time: no decision exists and the
    // ledger (the only source of balance) has not moved.
    expect(w.rows('leave_decisions')).toEqual([]);
    expect(
      w.rows('leave_balance_ledger').filter((e) => e.entry_type === 'DEBIT'),
    ).toEqual([]);

    // A rejection is a versioned decision too, but it grants no days, so it
    // cannot enter a cohort.
    await w.leave.decide(
      String(pending.id),
      {
        decision: 'REJECTED',
        reason: 'Cover',
        expected_version: 1,
        intent_id: intent(),
      },
      actor(HOD),
    );
    const rejected = String(w.rows('leave_decisions')[0].id);
    await refused(
      () =>
        w.wl.payroll(
          {
            cohort_id: cohort,
            staff_id: S1,
            source_kind: 'LEAVE',
            source_id: rejected,
            policy_ref: 'CALC-1',
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      422,
      'PAYROLL.INPUT.UNAPPROVED_SOURCE',
    );

    // A partial approval writes exactly the approved portion to the ledger and
    // is admitted with that portion and its source version.
    const trip = await w.leave.createRequest(
      {
        tenant_id: T,
        staff_id: S1,
        leave_type: 'annual',
        start_date: '2026-07-01',
        end_date: '2026-07-03',
        total_days: 3,
        reason: 'Trip',
        intent_id: intent(),
      },
      actor(U1),
    );
    await w.leave.decide(
      String(trip.id),
      {
        decision: 'PARTIAL',
        approved_days: '2.00',
        reason: 'Cover',
        expected_version: 1,
        intent_id: intent(),
      },
      actor(HOD),
    );
    const partial = String(w.rows('leave_decisions')[1].id);
    expect(
      w.rows('leave_balance_ledger').filter((e) => e.entry_type === 'DEBIT'),
    ).toHaveLength(1);
    const admitted = await w.wl.payroll(
      {
        cohort_id: cohort,
        staff_id: S1,
        source_kind: 'LEAVE',
        source_id: partial,
        policy_ref: 'CALC-1',
        intent_id: intent(),
      },
      actor(ADMIN),
    );
    expect(admitted).toMatchObject({
      unit: 'DAYS',
      quantity: '2.00',
      source_id: partial,
    });
    expect(w.rows('payroll_time_inputs')).toHaveLength(1);

    // An approval that was later cancelled (and refunded) is superseded: the
    // request no longer stands where the decision left it, so its days cannot
    // enter payroll, while the cohort keeps exactly the one admitted input.
    const stay = await w.leave.createRequest(
      {
        tenant_id: T,
        staff_id: S1,
        leave_type: 'annual',
        start_date: '2026-08-03',
        end_date: '2026-08-03',
        total_days: 1,
        reason: 'Visit',
        intent_id: intent(),
      },
      actor(U1),
    );
    await w.leave.decide(
      String(stay.id),
      {
        decision: 'APPROVED',
        expected_version: 1,
        intent_id: intent(),
      },
      actor(HOD),
    );
    const approvedThenCancelled = String(w.rows('leave_decisions')[2].id);
    await w.leave.cancel(String(stay.id), { intent_id: intent() }, actor(U1));
    await refused(
      () =>
        w.wl.payroll(
          {
            cohort_id: frozenCohort(w),
            staff_id: S1,
            source_kind: 'LEAVE',
            source_id: approvedThenCancelled,
            policy_ref: 'CALC-1',
            intent_id: intent(),
          },
          actor(ADMIN),
        ),
      422,
      'PAYROLL.INPUT.CONFLICTING_VERSIONS',
    );
    expect(w.rows('payroll_time_inputs')).toHaveLength(1);
  });
});

describe('ledger writer scope', () => {
  it('is derived from the leaf grants of the caller, never from a role label alone', async () => {
    const w = createWorld();
    await expect(w.selfStaff.managedScope(T, U1)).resolves.toEqual({
      leaves: [],
    });
    await expect(w.selfStaff.managedScope(T, HOD)).resolves.toEqual({
      leaves: [O1],
    });
    // a NULL-scope admin row grants nothing; explicit grants on two leaves grant both
    await expect(w.selfStaff.managedScope(T, ROOT)).resolves.toEqual({
      leaves: [],
    });
    const hq = await w.selfStaff.managedScope(T, HQ);
    expect([...hq.leaves].sort()).toEqual([O1, O2].sort());
  });
});

describe('ledger posting duties and replay', () => {
  const post = (w: World, staff: string, who: string, extra = {}) =>
    w.leave.entry(
      staff,
      {
        leave_type: 'annual',
        entry_type: 'ADJUSTMENT',
        days: '2.00',
        effective_on: '2026-02-01',
        reason: 'goodwill',
        intent_id: intent(),
        ...extra,
      },
      actor(who),
    );

  it('refuses an HR officer who posts to their own balance, and lets a second principal do it', async () => {
    const w = createWorld();
    await refused(() => post(w, S4, HRU), 403, WL_CODES.LEDGER_SELF_POSTING);
    expect(w.rows('leave_balance_ledger')).toEqual([]);
    // the same officer may post to a colleague, and another administrator to them
    await expect(post(w, S1, HRU)).resolves.toMatchObject({ days: '2.00' });
    await expect(post(w, S4, ADMIN)).resolves.toMatchObject({
      staff_id: S4,
      days: '2.00',
    });
    expect(w.rows('leave_balance_ledger')).toHaveLength(2);
  });

  it('refuses a zero entry and a wrongly signed accrual or expiry before anything is posted', async () => {
    const w = createWorld();
    for (const change of [
      { days: '0.00' },
      { entry_type: 'ACCRUAL', days: '-1.00' },
      { entry_type: 'EXPIRY', days: '1.00' },
    ]) {
      await refused(
        () => post(w, S1, ADMIN, change),
        422,
        WL_CODES.LEAVE_DAYS_INVALID,
      );
    }
    expect(w.rows('leave_balance_ledger')).toEqual([]);
  });

  it('falls back to the database refusal when the entry a duplicate intent points at cannot be read back', async () => {
    const w = createWorld();
    const key = intent();
    await post(w, S1, ADMIN, { intent_id: key });
    w.db.intercept = (call) =>
      call.table === 'leave_balance_ledger' && call.op === 'findFirst'
        ? null
        : undefined;

    await refused(
      () => post(w, S1, ADMIN, { intent_id: key }),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
    expect(w.rows('leave_balance_ledger')).toHaveLength(1);
  });

  it('returns the committed result when a retry of a debit would now overdraw, instead of the balance refusal', async () => {
    const w = createWorld();
    await post(w, S1, ADMIN, { entry_type: 'ADJUSTMENT', days: '1.00' });
    const key = intent();
    const expire = () =>
      post(w, S1, ADMIN, {
        intent_id: key,
        entry_type: 'EXPIRY',
        days: '-1.00',
      });
    await expect(expire()).resolves.not.toHaveProperty('replayed');
    // the balance is now zero: posting again would be refused, a replay is not
    await expect(expire()).resolves.toMatchObject({
      entry_type: 'EXPIRY',
      days: '-1.00',
      replayed: true,
    });
    expect(w.rows('leave_balance_ledger')).toHaveLength(2);
  });

  it('returns the committed entry for a faithful retry and a conflict for a changed one', async () => {
    const w = createWorld();
    const key = intent();
    const first = await post(w, S1, ADMIN, { intent_id: key });
    expect(first).not.toHaveProperty('replayed');

    await expect(post(w, S1, ADMIN, { intent_id: key })).resolves.toMatchObject(
      {
        staff_id: S1,
        days: '2.00',
        entry_type: 'ADJUSTMENT',
        replayed: true,
      },
    );
    for (const change of [
      { days: '9.00' },
      { leave_type: 'sick' },
      { entry_type: 'EXPIRY', days: '-2.00' },
      { effective_on: '2026-03-01' },
      { reason: 'something else' },
    ]) {
      await refused(
        () => post(w, S1, ADMIN, { intent_id: key, ...change }),
        409,
        WL_CODES.INTENT_CONFLICT,
      );
    }
    // a changed retry never looks like success and never posts a second entry
    expect(w.rows('leave_balance_ledger')).toHaveLength(1);
  });

  it("reads the replay under tenant AND school, so a transferred employee's old entry is never echoed (ADR-006 AC-008)", async () => {
    const w = createWorld();
    const key = intent();
    await post(w, S1, ADMIN, { intent_id: key });
    const moved = w.rows('staff').find((r) => r.id === S1);
    if (!moved) throw new Error('seeded staff row missing');
    moved.organization_id = O2;
    const reads: Row[] = [];
    w.db.intercept = (call) => {
      if (call.table === 'leave_balance_ledger' && call.op === 'findFirst')
        reads.push(call.args);
      return undefined;
    };

    // the new school's admin gets no replay of school A's entry
    await refused(
      () => post(w, S1, ADMIN_X, { intent_id: key }),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
    expect(reads.length).toBeGreaterThan(0);
    for (const args of reads)
      expect(args).toMatchObject({
        where: { tenant_id: T, organization_id: O2, staff_id: S1 },
      });
    expect(w.rows('leave_balance_ledger')).toHaveLength(1);
  });
});

describe('a same-intent twin that wins a race on another constraint (round-8)', () => {
  afterEach(() => jest.restoreAllMocks());

  const loseToTwin = (w: World, twin: () => Promise<unknown>, error: unknown) =>
    jest
      .spyOn(w.prisma as never, '$transaction')
      .mockImplementationOnce((async () => {
        await twin();
        throw error;
      }) as never);

  it('publishLeavePolicy returns what the twin committed instead of a 409', async () => {
    for (const error of [
      uniqueError(['tenant_id', 'organization_id', 'version']),
      new D.WorkLeaveException(WL_CODES.POLICY_STALE_BASE, 409, 'stale'),
    ]) {
      const w = createWorld();
      const dto = policyDto();
      loseToTwin(w, () => publishLeavePolicy(deps(w), T, ADMIN, dto), error);

      await expect(
        publishLeavePolicy(deps(w), T, ADMIN, dto),
      ).resolves.toMatchObject({ version: 1, replayed: true });
      expect(w.rows('leave_policy_versions')).toHaveLength(1);
    }
  });

  it('publishLeavePolicy still refuses a changed retry that lost the race', async () => {
    const w = createWorld();
    const dto = policyDto();
    loseToTwin(
      w,
      () => publishLeavePolicy(deps(w), T, ADMIN, dto),
      uniqueError(['tenant_id', 'organization_id', 'version']),
    );

    await refused(
      () =>
        publishLeavePolicy(deps(w), T, ADMIN, {
          ...dto,
          authority_ref: 'OTHER-1',
        }),
      409,
      WL_CODES.INTENT_CONFLICT,
    );
  });

  it("closes the prior policy version only inside the publisher's school", async () => {
    const w = createWorld();
    await publishLeavePolicy(deps(w), T, ADMIN, policyDto());
    const closes: unknown[] = [];
    w.db.intercept = (call) => {
      if (call.table === 'leave_policy_versions' && call.op === 'updateMany') {
        closes.push(call.args.where);
      }
      return undefined;
    };

    await publishLeavePolicy(
      deps(w),
      T,
      ADMIN,
      policyDto({ expected_version: 1, effective_from: '2026-09-01' }),
    );

    expect(closes).toEqual([
      expect.objectContaining({ tenant_id: T, organization_id: O1 }),
    ]);
  });

  it("recordEmergencyLeave returns the twin's record when it loses on any unique constraint", async () => {
    const w = createWorld();
    const dto = {
      staff_id: S1,
      leave_type: 'annual',
      start_date: '2026-08-03',
      end_date: '2026-08-04',
      paper_ref: 'PAPER-9',
      intent_id: intent(),
    } as D.EmergencyRecordDto;
    // The twin commits after our replay lookup: first lookup misses, then it is there.
    let created = false;
    w.db.intercept = (call) => {
      if (
        call.table === 'manual_emergency_leave_records' &&
        call.op === 'create' &&
        !created
      ) {
        created = true;
        w.db.intercept = undefined;
        return recordEmergencyLeave(deps(w), T, ADMIN, dto).then(() =>
          Promise.reject(
            uniqueError(['tenant_id', 'staff_id', 'start_date', 'end_date']),
          ),
        );
      }
      return undefined;
    };

    await expect(
      recordEmergencyLeave(deps(w), T, ADMIN, dto),
    ).resolves.toMatchObject({ replayed: true });
    expect(w.rows('manual_emergency_leave_records')).toHaveLength(1);
  });

  it('reconcile authorises the school that STORED the record, never the one the employee moved to (ADR-006 AC-008)', async () => {
    const w = createWorld();
    const { id } = (await recordEmergencyLeave(deps(w), T, ADMIN, {
      staff_id: S1,
      leave_type: 'annual',
      start_date: '2026-08-03',
      end_date: '2026-08-04',
      paper_ref: 'PAPER-9',
      intent_id: intent(),
    } as D.EmergencyRecordDto)) as { id: string };
    const moved = w.rows('staff').find((r) => r.id === S1);
    if (!moved) throw new Error('seed row missing');
    moved.organization_id = O2;

    // the new school's admin cannot reach the old school's record
    await expect(
      reconcileEmergencyLeave(deps(w), T, id, ADMIN_X, intent()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(w.rows('staff_leave_requests')).toEqual([]);
    // the school that took it is authorised, but the database leaf guard
    // refuses a request under a school the employee has left, so the record is
    // answered like a missing one (never a failed write) and nothing is filed
    await expect(
      reconcileEmergencyLeave(deps(w), T, id, ADMIN, intent()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(w.rows('staff_leave_requests')).toEqual([]);
  });
});

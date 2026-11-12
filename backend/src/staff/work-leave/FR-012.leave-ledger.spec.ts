import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { LeaveController } from '../leave/leave.controller';
import type { WorkLeaveDepsProvider } from './work-leave-deps.provider';
import { decideLeave } from './work-leave-leave-decision.helper';
import { cancelLeaveRequest, listLeaveRequests, readLeaveEvidence } from './work-leave-leave-request.helper';
import { reconcileEmergencyLeave } from './work-leave-leave-emergency.helper';
import { actor, auditedTypes, fakeDeps, ORG, STAFF_ID, SUBJECT_USER, TENANT, uuid } from './work-leave-fixture.spec-helper';

const request = (over: Record<string, unknown> = {}) => ({
  id: uuid(9), tenant_id: TENANT, organization_id: ORG, staff_id: STAFF_ID, requester_user_id: SUBJECT_USER, policy_version_id: uuid(50),
  leave_type_code: 'ANNUAL', category: 'ANNUAL', start_date: new Date('2026-04-06'), end_date: new Date('2026-04-06'), days: new Prisma.Decimal(1),
  reason: 'family matter', state: 'REQUESTED', version: 1, created_at: new Date(), ...over,
});

function decider(balance: string) {
  const f = fakeDeps({ ports: { conflicts: { isConflicted: async () => false } } });
  f.prisma.leave_requests.findFirst.mockResolvedValue(request());
  f.prisma.leave_balance_ledger.aggregate.mockResolvedValue({ _sum: { days: new Prisma.Decimal(balance) } });
  return f;
}

describe('FR-012 one effective leave state and an exact ledger balance', () => {
  it('approves under the lock and appends one exact debit', async () => {
    const f = decider('1');
    const out = await decideLeave(f.deps, actor, uuid(9), { intent_id: uuid(2), expected_version: 1, outcome: 'APPROVED', reason: 'Approved' });
    expect(f.prisma.$executeRaw).toHaveBeenCalled();
    const debit = f.prisma.leave_balance_ledger.create.mock.calls[0][0].data;
    expect(debit).toMatchObject({ entry_type: 'DEBIT' });
    expect(debit.days.toFixed(2)).toBe('-1.00');
    expect(out.approved_days).toBe('1.00');
  });

  it('insufficient balance refuses with the available balance and writes nothing', async () => {
    const f = decider('0');
    await expect(decideLeave(f.deps, actor, uuid(9), { intent_id: uuid(2), expected_version: 1, outcome: 'APPROVED', reason: 'x' })).rejects.toMatchObject({ code: 'WORK_LEAVE.BALANCE.INSUFFICIENT' });
    expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
  });

  it('a partial approval debits only the approved portion', async () => {
    const f = decider('5');
    f.prisma.leave_requests.findFirst.mockResolvedValue(request({ days: new Prisma.Decimal(3) }));
    await decideLeave(f.deps, actor, uuid(9), { intent_id: uuid(2), expected_version: 1, outcome: 'PARTLY_APPROVED', approved_days: '1.5', reason: 'Payroll cutoff' });
    expect(f.prisma.leave_balance_ledger.create.mock.calls[0][0].data.days.toFixed(2)).toBe('-1.50');
  });

  it('a losing concurrent decision is reported stale (CAS on the request version)', async () => {
    const f = decider('1');
    f.prisma.leave_requests.updateMany.mockResolvedValue({ count: 0 });
    await expect(decideLeave(f.deps, actor, uuid(9), { intent_id: uuid(2), expected_version: 1, outcome: 'APPROVED', reason: 'x' })).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
  });

  it('cancelling an approved request refunds the net debit once', async () => {
    const f = fakeDeps();
    const self = { ...actor, actorUserId: SUBJECT_USER };
    f.prisma.leave_requests.findFirst.mockResolvedValue(request({ state: 'APPROVED', version: 2 }));
    f.prisma.leave_balance_ledger.aggregate.mockResolvedValue({ _sum: { days: new Prisma.Decimal(-1) } });
    await cancelLeaveRequest(f.deps, self, uuid(9), { intent_id: uuid(3), expected_version: 2 });
    const refund = f.prisma.leave_balance_ledger.create.mock.calls[0][0].data;
    expect(refund.entry_type).toBe('REFUND');
    expect(refund.days.toFixed(2)).toBe('1.00');
  });

  it('managers see category and dates only; evidence reads are decider-only and audited', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findMany.mockResolvedValue([request({ category: 'BEREAVEMENT' })]);
    const page = await listLeaveRequests(f.deps, actor, { scope: 'managed' });
    expect(page.items[0]).not.toHaveProperty('reason');
    f.prisma.leave_requests.findFirst.mockResolvedValue({ id: uuid(9), organization_id: ORG, requester_user_id: SUBJECT_USER });
    await readLeaveEvidence(f.deps, actor, uuid(9));
    expect(auditedTypes(f.audit)).toContain('leave.evidence.read');
  });

  it('the manual emergency record reconciles exactly once', async () => {
    const f = fakeDeps();
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue({ id: uuid(60), organization_id: ORG, staff_id: STAFF_ID, start_date: new Date('2026-04-06'), end_date: new Date('2026-04-06'), reconciled_request_id: uuid(8) });
    await expect(reconcileEmergencyLeave(f.deps, actor, uuid(60), { intent_id: uuid(4), leave_request_id: uuid(9) })).rejects.toMatchObject({ code: 'WORK_LEAVE.STATE.INVALID' });
  });

  describe('re-pointed balance route and the LEGACY backfill', () => {
    const req = { user: { tenant_id: TENANT, sub: actor.actorUserId } } as unknown as Request;
    const migrationsDir = join(__dirname, '..', '..', '..', '..', 'supabase', 'migrations');
    const backfill = () => {
      const name = readdirSync(migrationsDir).find((n) => /^\d{14}_43_work_and_leave_legacy_backfill\.sql$/.test(n));
      expect(name).toBeDefined();
      return readFileSync(join(migrationsDir, name as string), 'utf8');
    };

    it('GET /staff/leave/balance/:staffId is the ledger SUM; LEGACY_OPENING is not confirmed by policy', async () => {
      const f = fakeDeps();
      f.prisma.leave_balance_ledger.groupBy.mockResolvedValue([
        { leave_type_code: 'ANNUAL', entry_type: 'LEGACY_OPENING', _sum: { days: new Prisma.Decimal(10) } },
        { leave_type_code: 'ANNUAL', entry_type: 'DEBIT', _sum: { days: new Prisma.Decimal(-1) } },
      ]);
      const ctl = new LeaveController({ deps: f.deps } as unknown as WorkLeaveDepsProvider);
      const out = await ctl.getBalance(STAFF_ID, req);
      expect(out.balances).toEqual([{ leave_type_code: 'ANNUAL', days: '9.00', confirmed_by_policy: false }]);
    });

    it('the backfill copies requests with LEGACY provenance and balances as LEGACY_OPENING (policy NULL)', () => {
      const sql = backfill();
      expect(sql).toMatch(/INSERT INTO public\.leave_requests[\s\S]*'LEGACY'[\s\S]*FROM public\.staff_leave_requests/);
      expect(sql).toMatch(/INSERT INTO public\.leave_balance_ledger[\s\S]*'LEGACY_OPENING'[\s\S]*FROM public\.staff_leave_balances/);
      expect(sql).toMatch(/CHECK \(provenance = 'LEGACY' OR policy_version_id IS NOT NULL\)/);
    });

    it('the backfill is static, idempotent, tenant- and school-carrying, grants nothing and copies no document URL', () => {
      const sql = backfill();
      expect(sql.match(/ON CONFLICT/g)).toHaveLength(2);
      expect(sql).toMatch(/s\.tenant_id = r\.tenant_id/);
      expect(sql).toMatch(/s\.tenant_id = b\.tenant_id/);
      expect(sql).toMatch(/s\.organization_id/);
      const code = sql.replace(/--.*$/gm, '');
      expect(code).not.toMatch(/\bGRANT\b|\bEXECUTE\b|\bDO \$/);
      expect(code).not.toMatch(/supporting_document_url/);
      expect(code).not.toMatch(/\b(DELETE|DROP TABLE|TRUNCATE)\b/);
    });
  });
});

import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import { decideLeave } from '../work-leave/work-leave-leave-decision.helper';
import { recordAccrual } from '../work-leave/work-leave-leave-policy.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from '../work-leave/work-leave-fixture.spec-helper';

/**
 * Feature 43 (FR-011, O-43-1(a)): the legacy LeaveBalanceTxHelper and its
 * hard-coded DEFAULT_DAYS (annual 21, sick 14, ...) are retired. Accruals come
 * only from the school's signed policy version and the guarded debit is a
 * ledger entry written under the per-(staff, type) advisory lock.
 */

const LEAVE_DIR = __dirname;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sources(p);
    return p.endsWith('.ts') && !p.endsWith('.spec.ts') ? [p] : [];
  });
}

describe('LeaveBalanceTxHelper retirement (no universal leave defaults)', () => {
  it('the legacy helper with DEFAULT_DAYS no longer exists', () => {
    expect(existsSync(join(LEAVE_DIR, 'leave-balance-tx.helper.ts'))).toBe(
      false,
    );
  });

  it('no leave source file carries a default allowance table', () => {
    const offenders = [
      ...sources(LEAVE_DIR),
      ...sources(join(LEAVE_DIR, '..', 'work-leave')),
    ].filter((p) =>
      // Code only: a doc comment may cite the forbidden example ("annual: 21").
      /DEFAULT_DAYS|annual:\s*21|sick:\s*14/.test(
        readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''),
      ),
    );
    expect(offenders).toEqual([]);
  });

  it('no leave source file writes or returns supporting_document_url', () => {
    const offenders = [
      ...sources(LEAVE_DIR),
      ...sources(join(LEAVE_DIR, '..', 'work-leave')),
    ].filter((p) =>
      /supporting_document_url/.test(
        readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''),
      ),
    );
    expect(offenders).toEqual([]);
  });

  it('an accrual with no signed policy version refuses instead of using a default', async () => {
    const f = fakeDeps();
    await expect(
      recordAccrual(f.deps, actor, {
        intent_id: uuid(1),
        staff_id: STAFF_ID,
        leave_type_code: 'ANNUAL',
        days: '21',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
    expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
  });

  it('an accrual above the policy accrual_days refuses', async () => {
    const f = fakeDeps();
    f.prisma.leave_policy_versions.findFirst.mockResolvedValue({
      id: uuid(50),
      leave_types: [
        {
          code: 'ANNUAL',
          category: 'ANNUAL',
          accrual_days: '1.75',
          half_days_allowed: false,
          notice_days: 0,
        },
      ],
    });
    await expect(
      recordAccrual(f.deps, actor, {
        intent_id: uuid(1),
        staff_id: STAFF_ID,
        leave_type_code: 'ANNUAL',
        days: '21',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
  });

  it('the guarded debit locks, reads the ledger SUM and refuses an over-draw without writing', async () => {
    const f = fakeDeps({
      ports: { conflicts: { isConflicted: async () => false } },
    });
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      id: uuid(9),
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
      requester_user_id: SUBJECT_USER,
      policy_version_id: uuid(50),
      leave_type_code: 'ANNUAL',
      category: 'ANNUAL',
      days: new Prisma.Decimal(3),
      state: 'REQUESTED',
      version: 1,
    });
    f.prisma.leave_balance_ledger.aggregate.mockResolvedValue({
      _sum: { days: new Prisma.Decimal('2') },
    });
    await expect(
      decideLeave(f.deps, actor, uuid(9), {
        intent_id: uuid(2),
        expected_version: 1,
        outcome: 'APPROVED',
        reason: 'ok',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.BALANCE.INSUFFICIENT' });
    expect(f.prisma.$executeRaw).toHaveBeenCalled();
    expect(f.prisma.leave_requests.updateMany).not.toHaveBeenCalled();
    expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
  });
});

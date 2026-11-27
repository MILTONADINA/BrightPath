import { Prisma } from '@prisma/client';
import {
  countAttendanceEntries,
  projectAttendanceRate,
} from '../../attendance/attendance-projection-counts.helper';
import { labelAttendanceProjection } from '../../attendance/attendance-projection-labels.helper';
import { withPolicyBoundRead } from '../../attendance/attendance-projection-policy.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * FR-014 (BP-ATTENDANCE-PROJECTION-001): zero scheduled sessions return an
 * explicit denominator/completeness state, never division by zero or a
 * misleading 100 percent; weighted-credit and accommodation rules bind one
 * coherent version set (here: UNAVAILABLE, no approved source) and a stale
 * input returns a conflict.
 */
const V3 = { id: '00000000-0000-4000-8000-000000000303', version_no: 3 };
const V4 = { id: '00000000-0000-4000-8000-000000000304', version_no: 4 };

function policyDb(sequence: (typeof V3 | null)[]) {
  const findFirst = jest.fn();
  sequence.forEach((row) => findFirst.mockResolvedValueOnce(row));
  const db = {
    attendance_policy_versions: { findFirst },
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
    Promise.resolve(work(db)),
  );
  return db;
}

describe('FR-014 explicit denominator and policy-change conflict', () => {
  const ctx = {
    period: { from: '2026-09-01', to: '2026-09-30' },
    timezone: 'UTC',
    policy: { id: V3.id, versionNo: 3 },
    policyScopeResolved: true,
  };

  it('zero sessions: no denominator, null rate, never 100 percent', () => {
    const p = labelAttendanceProjection(
      projectAttendanceRate(countAttendanceEntries([])),
      ctx,
    );
    expect(p.denominator).toBe(0);
    expect(p.labelledRate).toBeNull();
    expect(p.rateState).toBe('NO_MARKED_ENTRIES');
    expect(p.completeness).toBe('INCOMPLETE');
    expect(p.incompleteReasons).toContain('NO_DENOMINATOR');
    expect(p.attendanceRate).not.toBe(100);
  });

  it('weighted-credit and accommodation rules are UNAVAILABLE, not computed', () => {
    const p = labelAttendanceProjection(
      projectAttendanceRate(
        countAttendanceEntries([{ status: 'present', _count: { status: 1 } }]),
      ),
      ctx,
    );
    expect(p.weightedCredit).toBe('UNAVAILABLE');
    expect(p.accommodation).toBe('UNAVAILABLE');
  });

  it('reads policy and counts in one RepeatableRead snapshot', async () => {
    const db = policyDb([V3, V3, V3]);
    const out = await withPolicyBoundRead(
      db as never,
      't1',
      'school-a',
      async () => 42,
    );
    expect(out).toEqual({ policy: { id: V3.id, versionNo: 3 }, result: 42 });
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
  });

  it.each([
    ['published before the snapshot', [V3, V4, V4]],
    ['published during the calculation', [V3, V3, V4]],
    ['first policy published mid-read', [null, null, V3]],
  ])(
    'returns a typed 409 conflict when a policy is %s',
    async (_label, sequence) => {
      const db = policyDb(sequence as (typeof V3 | null)[]);
      const err = await withPolicyBoundRead(
        db as never,
        't1',
        'school-a',
        async () => 1,
      ).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(DomainException);
      expect((err as DomainException).getStatus()).toBe(409);
      expect(JSON.stringify((err as DomainException).getResponse())).toContain(
        ErrorCode.ATTENDANCE_PROJECTION_POLICY_CHANGED,
      );
    },
  );

  it('a read spanning no single school binds no policy', async () => {
    const db = policyDb([]);
    const out = await withPolicyBoundRead(
      db as never,
      't1',
      null,
      async () => 'x',
    );
    expect(out.policy).toBeNull();
    expect(db.attendance_policy_versions.findFirst).not.toHaveBeenCalled();
  });
});

import {
  countAttendanceEntries,
  projectAttendanceRate,
} from '../../attendance/attendance-projection-counts.helper';
import { labelAttendanceProjection } from '../../attendance/attendance-projection-labels.helper';
import { labelledEntryProjection } from '../../attendance/attendance-stats-labelled.helper';

/**
 * FR-013 (BP-ATTENDANCE-PROJECTION-001): attendance views and reports use an
 * explicit numerator, denominator, exclusions, period, timezone and policy
 * version; unmarked/excused treatment and incomplete data are labelled; no
 * truancy, conduct, risk or progression decision is created; UNMARKED never
 * counts as absence.
 */
const POLICY = { id: '00000000-0000-4000-8000-000000000301', versionNo: 3 };

function counts(rows: [string | null, number][]) {
  return projectAttendanceRate(
    countAttendanceEntries(
      rows.map(([status, n]) => ({ status, _count: { status: n } })),
    ),
  );
}

describe('FR-013 labelled attendance projection', () => {
  const ctx = {
    period: { from: '2026-09-01', to: '2026-09-30' },
    timezone: 'Africa/Nairobi',
    policy: POLICY,
    policyScopeResolved: true,
  };

  it('names numerator, denominator, exclusions, period, timezone and policy version', () => {
    const p = labelAttendanceProjection(
      counts([
        ['present', 9],
        ['absent', 1],
      ]),
      ctx,
    );
    expect(p.numerator).toBe(9);
    expect(p.denominator).toBe(10);
    expect(p.exclusions).toBe(0);
    expect(p.period).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(p.timezone).toBe('Africa/Nairobi');
    expect(p.policyVersion).toEqual(POLICY);
    expect(p.policyState).toBe('BOUND');
    expect(p.labelledRate).toBe(90);
    expect(p.completeness).toBe('COMPLETE');
  });

  it('never counts UNMARKED as absence and labels the data incomplete', () => {
    const p = labelAttendanceProjection(
      counts([
        [null, 4],
        ['present', 6],
      ]),
      ctx,
    );
    expect(p.absent).toBe(0);
    expect(p.exclusions).toBe(4);
    expect(p.unmarkedTreatment).toBe('EXCLUDED_NOT_ABSENT');
    expect(p.completeness).toBe('INCOMPLETE');
    expect(p.incompleteReasons).toContain('UNMARKED_EXCLUDED');
  });

  it('labels excused treatment as policy-undefined and states the applied basis', () => {
    const p = labelAttendanceProjection(
      counts([
        ['present', 3],
        ['excused', 1],
      ]),
      ctx,
    );
    expect(p.excusedTreatment).toBe('POLICY_UNDEFINED');
    expect(p.excusedAppliedBasis).toBe('COUNTED_IN_DENOMINATOR_NOT_NUMERATOR');
    expect(p.excused).toBe(1);
    expect(p.denominator).toBe(4);
  });

  it('derives no truancy, conduct, risk or progression decision', () => {
    const p = labelAttendanceProjection(counts([['absent', 20]]), ctx);
    expect(p.decisionUse).toBe('NONE');
    for (const key of [
      'risk',
      'truancy',
      'conduct',
      'progression',
      'warnings',
    ]) {
      expect(p).not.toHaveProperty(key);
    }
  });

  it('with no published policy the rate is null and labelled POLICY_UNPUBLISHED', () => {
    const p = labelAttendanceProjection(counts([['present', 5]]), {
      ...ctx,
      policy: null,
    });
    expect(p.policyVersion).toBeNull();
    expect(p.rateState).toBe('POLICY_UNPUBLISHED');
    expect(p.labelledRate).toBeNull();
    expect(p.attendanceRate).toBe(100); // legacy numeric field kept for back-compat
    expect(p.incompleteReasons).toContain('POLICY_UNPUBLISHED');
  });

  it('legacy stats bind the school policy and the tenant timezone in one snapshot', async () => {
    const db = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Lagos' }),
      },
      attendance_policy_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: POLICY.id, version_no: 3 }),
      },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest
          .fn()
          .mockResolvedValue([{ status: 'present', _count: { status: 2 } }]),
      },
      students: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    db.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      Promise.resolve(work(db)),
    );
    const p = await labelledEntryProjection(db as never, {
      tenantId: 't1',
      organizationId: 'school-a',
      where: {},
      from: new Date('2026-09-01T00:00:00.000Z'),
      to: new Date('2026-09-05T00:00:00.000Z'),
    });
    expect(p.timezone).toBe('Africa/Lagos');
    expect(p.policyVersion).toEqual(POLICY);
    expect(p.period).toEqual({ from: '2026-09-01', to: '2026-09-05' });
    expect(db.attendance_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          organization_id: 'school-a',
          status: 'published',
        },
      }),
    );
  });
});

import { RecordBoundariesAttendanceProjectionsService } from './attendance-projections.service';
import { labelledEntryProjection } from '../../attendance/attendance-stats-labelled.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  LEARNER,
  LEARNER_USER,
  QUERY,
  TENANT,
  V1,
  V2,
  cid,
  projectionDb,
} from './attendance-projection-fixture.spec-helper';

const course = (prisma: unknown, query = QUERY) =>
  new RecordBoundariesAttendanceProjectionsService(
    prisma as never,
  ).learnerCourses(LEARNER_USER, TENANT, LEARNER, query);

describe('BP-ATTENDANCE-PROJECTION-001 FR-014 explicit denominator and completeness, never a misleading 100 percent', () => {
  it('BP-ATTENDANCE-PROJECTION-001 FR-014: zero scheduled sessions answer with an explicit no-denominator state, a null rate and no source version', async () => {
    const page = await course(projectionDb({ sessions: [] }));
    const item = page.items[0];
    expect(item.projection).toMatchObject({
      denominator: 0,
      numerator: 0,
      rateState: 'NO_MARKED_ENTRIES',
      labelledRate: null,
      completeness: 'INCOMPLETE',
    });
    expect(item.projection.incompleteReasons).toContain('NO_DENOMINATOR');
    expect(item.source_version).toBeNull();
    expect(Number.isNaN(item.projection.attendanceRate)).toBe(false);
    expect(item.projection.attendanceRate).not.toBe(100);
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-014: rostered sessions that were never committed are not a rate either', async () => {
    const page = await course(
      projectionDb({
        sessions: [
          { n: 1, status: null },
          { n: 2, status: null },
        ],
      }),
    );
    expect(page.items[0].projection).toMatchObject({
      denominator: 0,
      labelledRate: null,
      rateState: 'NO_MARKED_ENTRIES',
    });
    expect(page.items[0].projection.incompleteReasons).toEqual([
      'NO_DENOMINATOR',
      'UNCOMMITTED_SESSIONS',
    ]);
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-014: an excused correction appended over an absence is read as the latest version and the source version changes', async () => {
    const base = await course(
      projectionDb({ sessions: [{ n: 1, status: 'ABSENT' }] }),
    );
    const corrected = await course(
      projectionDb({
        sessions: [{ n: 1, status: 'ABSENT' }],
        corrections: [
          {
            id: 'corr-1',
            commit_id: cid(1),
            learner_id: LEARNER,
            status: 'EXCUSED',
            policy_version_id: V1.id,
          },
        ],
      }),
    );
    expect(base.items[0].projection).toMatchObject({ absent: 1, excused: 0 });
    expect(corrected.items[0].projection).toMatchObject({
      absent: 0,
      excused: 1,
      numerator: 0,
      denominator: 1,
      labelledRate: 0,
    });
    expect(corrected.items[0].source_version).not.toBe(
      base.items[0].source_version,
    );
  });

  it.each([
    ['the policy changed before the snapshot', [V1, V2, V2]],
    ['the policy changed after the snapshot', [V1, V1, V2]],
    ['the policy was withdrawn during the read', [V1, V1, null]],
  ])(
    'BP-ATTENDANCE-PROJECTION-001 FR-014: when %s the read is a typed conflict, not a figure under mixed versions',
    async (_label, policies) => {
      const err = await course(
        projectionDb({
          sessions: [{ n: 1, status: 'PRESENT' }],
          policies: policies as never,
        }),
      ).catch((e) => e);
      expect(err).toMatchObject({
        code: ErrorCode.ATTENDANCE_PROJECTION_POLICY_CHANGED,
      });
      expect(err.getStatus()).toBe(409);
    },
  );

  it('BP-ATTENDANCE-PROJECTION-001 FR-014: with no published policy no rate is claimed although marks exist', async () => {
    const page = await course(
      projectionDb({
        sessions: [{ n: 1, status: 'PRESENT' }],
        policies: [null, null, null],
      }),
    );
    expect(page.items[0].projection).toMatchObject({
      policyState: 'POLICY_UNPUBLISHED',
      rateState: 'POLICY_UNPUBLISHED',
      labelledRate: null,
      policyVersion: null,
    });
    expect(page.items[0].projection.incompleteReasons).toContain(
      'POLICY_UNPUBLISHED',
    );
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-014: weighted-credit and accommodation rules have no approved source and are never computed', async () => {
    const page = await course(
      projectionDb({
        sessions: [
          { n: 1, status: 'PRESENT' },
          { n: 2, status: 'ABSENT' },
        ],
      }),
    );
    expect(page.items[0].projection).toMatchObject({
      weightedCredit: 'UNAVAILABLE',
      accommodation: 'UNAVAILABLE',
      labelledRate: 50,
    });
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-014: an over-size or over-long read is refused with a typed error instead of a partial figure', async () => {
    const many = Array.from({ length: 2001 }, (_, i) => ({
      n: i,
      status: 'PRESENT',
    }));
    const prisma = projectionDb({ sessions: [] });
    prisma.attendance_sessions.findMany.mockResolvedValue(
      many.map((m) => ({ id: `s-${m.n}`, cohort_id: 'c' })),
    );
    await expect(course(prisma)).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED,
    });
    await expect(
      course(projectionDb({ sessions: [] }), {
        from: '2025-01-01',
        to: '2026-09-30',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_PROJECTION_PERIOD_INVALID,
    });
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-014: the register view of a school with no marked entries is also an explicit state', async () => {
    const prisma: Record<string, any> = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ id: V1.id, version_no: 1 }),
      },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest
          .fn()
          .mockResolvedValue([{ status: null, _count: { status: 4 } }]),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      Promise.resolve(work(prisma)),
    );
    const out = await labelledEntryProjection(prisma as never, {
      tenantId: TENANT,
      organizationId: 'school-1',
      where: {},
    });
    expect(out).toMatchObject({
      denominator: 0,
      exclusions: 4,
      rateState: 'NO_MARKED_ENTRIES',
      labelledRate: null,
      completeness: 'INCOMPLETE',
    });
    expect(out.incompleteReasons).toEqual([
      'NO_DENOMINATOR',
      'UNMARKED_EXCLUDED',
    ]);
  });
});

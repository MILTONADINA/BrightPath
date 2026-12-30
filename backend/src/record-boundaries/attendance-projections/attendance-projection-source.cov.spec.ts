import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  PROJECTION_MAX_MARKS,
  PROJECTION_MAX_SESSIONS,
  loadProjectionMarks,
  parseProjectionPeriod,
} from './attendance-projection-source.helper';

const scope = { tenantId: 't', organizationId: 'o' };
const period = {
  from: new Date('2026-01-01T00:00:00Z'),
  to: new Date('2026-01-31T00:00:00Z'),
};
const code = async (p: Promise<unknown> | (() => unknown)) => {
  try {
    if (typeof p === 'function') p();
    else await p;
  } catch (e) {
    return ((e as DomainException).getResponse() as { code: string }).code;
  }
  return null;
};
function mkTx(o: Record<string, unknown[]>) {
  const f = (k: string) => ({
    findMany: jest.fn().mockResolvedValue(o[k] ?? []),
  });
  return {
    attendance_sessions: f('sessions'),
    attendance_session_marks: f('rostered'),
    attendance_commits: f('commits'),
    attendance_commit_marks: f('committed'),
    attendance_corrections: f('corrections'),
  };
}
const big = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    session_id: `s${i}`,
    learner_id: `l${i}`,
  }));

describe('parseProjectionPeriod', () => {
  it('accepts a valid period and refuses invalid ones', async () => {
    expect(parseProjectionPeriod('2026-01-01', '2026-01-31')).toEqual(period);
    expect(
      await code(() => parseProjectionPeriod('2026-02-31', '2026-03-01')),
    ).toBe(ErrorCode.ATTENDANCE_PROJECTION_PERIOD_INVALID);
    expect(await code(() => parseProjectionPeriod('bad', '2026-03-01'))).toBe(
      ErrorCode.ATTENDANCE_PROJECTION_PERIOD_INVALID,
    );
    expect(
      await code(() => parseProjectionPeriod('2026-03-02', '2026-03-01')),
    ).toBe(ErrorCode.ATTENDANCE_PROJECTION_PERIOD_INVALID);
    expect(
      await code(() => parseProjectionPeriod('2025-01-01', '2026-01-02')),
    ).toBe(ErrorCode.ATTENDANCE_PROJECTION_PERIOD_INVALID);
  });
});

describe('loadProjectionMarks', () => {
  it('returns nothing for empty cohort or learner input, or no sessions', async () => {
    const tx = mkTx({});
    expect(
      await loadProjectionMarks(tx as never, scope, [], ['l'], period),
    ).toEqual([]);
    expect(
      await loadProjectionMarks(tx as never, scope, ['c'], [], period),
    ).toEqual([]);
    expect(tx.attendance_sessions.findMany).not.toHaveBeenCalled();
    expect(
      await loadProjectionMarks(tx as never, scope, ['c'], ['l'], period),
    ).toEqual([]);
    expect(
      tx.attendance_sessions.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: 't', organization_id: 'o' });
    expect(tx.attendance_session_marks.findMany).not.toHaveBeenCalled();
  });

  it('refuses oversize sessions, rostered, committed and correction sets', async () => {
    const sessions = [{ id: 's0', cohort_id: 'c' }];
    expect(
      await code(
        loadProjectionMarks(
          mkTx({
            sessions: Array.from(
              { length: PROJECTION_MAX_SESSIONS + 1 },
              (_, i) => ({ id: `s${i}`, cohort_id: 'c' }),
            ),
          }) as never,
          scope,
          ['c'],
          ['l'],
          period,
        ),
      ),
    ).toBe(ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED);
    expect(
      await code(
        loadProjectionMarks(
          mkTx({ sessions, rostered: big(PROJECTION_MAX_MARKS + 1) }) as never,
          scope,
          ['c'],
          ['l'],
          period,
        ),
      ),
    ).toBe(ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED);
    const commits = [
      { id: 'c0', session_id: 's0', effect_id: 'e0', policy_version_id: 'p' },
    ];
    expect(
      await code(
        loadProjectionMarks(
          mkTx({
            sessions,
            commits,
            committed: big(PROJECTION_MAX_MARKS + 1),
          }) as never,
          scope,
          ['c'],
          ['l'],
          period,
        ),
      ),
    ).toBe(ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED);
    expect(
      await code(
        loadProjectionMarks(
          mkTx({
            sessions,
            commits,
            corrections: big(PROJECTION_MAX_MARKS + 1),
          }) as never,
          scope,
          ['c'],
          ['l'],
          period,
        ),
      ),
    ).toBe(ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED);
  });

  it('assembles uncommitted, committed and corrected rows, dropping orphans', async () => {
    const tx = mkTx({
      sessions: [
        { id: 's1', cohort_id: 'c1' },
        { id: 's2', cohort_id: 'c1' },
      ],
      rostered: [
        { session_id: 's1', learner_id: 'a' },
        { session_id: 's1', learner_id: 'b' },
        { session_id: 's2', learner_id: 'a' },
        { session_id: 'orphan', learner_id: 'a' },
      ],
      commits: [
        {
          id: 'k1',
          session_id: 's1',
          effect_id: 'e1',
          policy_version_id: 'pol',
        },
      ],
      committed: [
        {
          commit_id: 'k1',
          session_id: 's1',
          learner_id: 'a',
          status: 'present',
        },
        {
          commit_id: 'k1',
          session_id: 's1',
          learner_id: 'b',
          status: 'absent',
        },
      ],
      corrections: [
        {
          id: 'x1',
          commit_id: 'k1',
          learner_id: 'b',
          status: 'excused',
          policy_version_id: 'pol2',
        },
      ],
    });
    const rows = await loadProjectionMarks(
      tx as never,
      scope,
      ['c1'],
      ['a', 'b'],
      period,
    );
    expect(rows).toEqual([
      {
        cohortId: 'c1',
        learnerId: 'a',
        status: 'present',
        versionIds: ['e1'],
        policyVersionId: 'pol',
      },
      {
        cohortId: 'c1',
        learnerId: 'b',
        status: 'excused',
        versionIds: ['e1', 'x1'],
        policyVersionId: 'pol2',
      },
      {
        cohortId: 'c1',
        learnerId: 'a',
        status: null,
        versionIds: [],
        policyVersionId: null,
      },
    ]);
    expect(
      tx.attendance_session_marks.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't',
      organization_id: 'o',
      learner_id: { in: ['a', 'b'] },
    });
  });

  it('skips commit lookups when no commit exists', async () => {
    const tx = mkTx({
      sessions: [{ id: 's1', cohort_id: 'c1' }],
      rostered: [{ session_id: 's1', learner_id: 'a' }],
    });
    const rows = await loadProjectionMarks(
      tx as never,
      scope,
      ['c1'],
      ['a'],
      period,
    );
    expect(rows).toEqual([
      {
        cohortId: 'c1',
        learnerId: 'a',
        status: null,
        versionIds: [],
        policyVersionId: null,
      },
    ]);
    expect(tx.attendance_commit_marks.findMany).not.toHaveBeenCalled();
    expect(tx.attendance_corrections.findMany).not.toHaveBeenCalled();
  });
});

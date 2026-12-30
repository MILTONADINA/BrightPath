import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { generateAttendanceExport } from './attendance-export-write.helper';
import {
  loadExportInput,
  parseExportPeriod,
} from './attendance-export-source.helper';
import {
  ATTENDANCE_EXPORT_MAX_MARKS,
  ATTENDANCE_EXPORT_MAX_PERIOD_DAYS,
  ATTENDANCE_EXPORT_MAX_SESSIONS,
} from './attendance-export-policy.helper';
import * as source from './attendance-export-source.helper';

const scope = { tenantId: 't', organizationId: 'o' };
const period = {
  from: new Date('2026-01-01T00:00:00Z'),
  to: new Date('2026-01-31T00:00:00Z'),
};
const codeOf = async (p: Promise<unknown> | (() => unknown)) => {
  try {
    if (typeof p === 'function') p();
    else await p;
  } catch (e) {
    return ((e as DomainException).getResponse() as { code: string }).code;
  }
  return null;
};

const session = (id: string, date = '2026-01-05', roster = 1) => ({
  id,
  session_date: new Date(`${date}T00:00:00Z`),
  configured_session_id: `cfg-${id}`,
  roster_version: roster,
  status: 'committed',
});
const commit = (
  id: string,
  session_id: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  session_id,
  effect_id: `e-${id}`,
  base_roster_version: 1,
  policy_version_id: 'pol1',
  entry_count: 1,
  ...over,
});
function mkTx(o: {
  sessions?: unknown[];
  commits?: unknown[];
  markCount?: number;
  marks?: unknown[];
  corrections?: unknown[];
}) {
  return {
    attendance_sessions: {
      findMany: jest.fn().mockResolvedValue(o.sessions ?? []),
    },
    attendance_commits: {
      findMany: jest.fn().mockResolvedValue(o.commits ?? []),
    },
    attendance_commit_marks: {
      count: jest.fn().mockResolvedValue(o.markCount ?? 0),
      findMany: jest.fn().mockResolvedValue(o.marks ?? []),
    },
    attendance_corrections: {
      findMany: jest.fn().mockResolvedValue(o.corrections ?? []),
    },
    attendance_exports: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
}

describe('parseExportPeriod', () => {
  it('accepts a real ordered period', () => {
    expect(parseExportPeriod('2026-01-01', '2026-01-31')).toEqual(period);
  });
  it('refuses invalid, reversed, impossible and over-long periods', async () => {
    for (const [f, t] of [
      ['2026-02-30', '2026-03-01'],
      ['nope', '2026-03-01'],
      ['2026-03-02', '2026-03-01'],
      [
        '2025-01-01',
        new Date(Date.UTC(2025, 0, 1 + ATTENDANCE_EXPORT_MAX_PERIOD_DAYS))
          .toISOString()
          .slice(0, 10),
      ],
    ]) {
      expect(await codeOf(() => parseExportPeriod(f, t))).toBe(
        ErrorCode.ATTENDANCE_EXPORT_PERIOD_INVALID,
      );
    }
  });
});

describe('loadExportInput', () => {
  it('builds a digest over complete sessions, applying corrections', async () => {
    const tx = mkTx({
      sessions: [session('s1')],
      commits: [commit('c1', 's1', { entry_count: 2 })],
      markCount: 2,
      marks: [
        { commit_id: 'c1', learner_id: 'b', status: 'present' },
        { commit_id: 'c1', learner_id: 'a', status: 'absent' },
      ],
      corrections: [
        {
          id: 'k1',
          commit_id: 'c1',
          learner_id: 'a',
          version_no: 2,
          status: 'present',
          policy_version_id: 'pol1',
        },
      ],
    });
    const res = await loadExportInput(tx as never, scope, 'coh', period);
    expect(res.policyVersionIds).toEqual(['pol1']);
    expect(res.sessions[0]).toMatchObject({
      session_date: '2026-01-05',
      correction_count: 1,
      marks: [
        { learner_id: 'a', status: 'present' },
        { learner_id: 'b', status: 'present' },
      ],
    });
    expect(res.sourceDigest).toHaveLength(64);
    expect(
      tx.attendance_sessions.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't',
      organization_id: 'o',
      cohort_id: 'coh',
    });
  });

  it('refuses oversize session sets', async () => {
    const tx = mkTx({
      sessions: Array.from(
        { length: ATTENDANCE_EXPORT_MAX_SESSIONS + 1 },
        (_, i) => session(`s${i}`),
      ),
    });
    expect(
      await codeOf(loadExportInput(tx as never, scope, 'coh', period)),
    ).toBe(ErrorCode.ATTENDANCE_EXPORT_SIZE_EXCEEDED);
  });

  it('refuses an uncommitted session and a roster changed after commit', async () => {
    expect(
      await codeOf(
        loadExportInput(
          mkTx({ sessions: [session('s1')] }) as never,
          scope,
          'c',
          period,
        ),
      ),
    ).toBe(ErrorCode.ATTENDANCE_EXPORT_INPUT_INCOMPLETE);
    const tx = mkTx({
      sessions: [session('s1', '2026-01-05', 2)],
      commits: [commit('c1', 's1')],
    });
    expect(await codeOf(loadExportInput(tx as never, scope, 'c', period))).toBe(
      ErrorCode.ATTENDANCE_EXPORT_INPUT_INCOMPLETE,
    );
  });

  it('refuses oversize marks and corrections', async () => {
    const base = { sessions: [session('s1')], commits: [commit('c1', 's1')] };
    expect(
      await codeOf(
        loadExportInput(
          mkTx({
            ...base,
            markCount: ATTENDANCE_EXPORT_MAX_MARKS + 1,
          }) as never,
          scope,
          'c',
          period,
        ),
      ),
    ).toBe(ErrorCode.ATTENDANCE_EXPORT_SIZE_EXCEEDED);
    const many = Array.from(
      { length: ATTENDANCE_EXPORT_MAX_MARKS },
      (_, i) => ({
        id: `k${i}`,
        commit_id: 'c1',
        learner_id: 'a',
        version_no: i,
        status: 'present',
        policy_version_id: 'pol1',
      }),
    );
    expect(
      await codeOf(
        loadExportInput(
          mkTx({ ...base, corrections: many }) as never,
          scope,
          'c',
          period,
        ),
      ),
    ).toBe(ErrorCode.ATTENDANCE_EXPORT_SIZE_EXCEEDED);
  });

  it('refuses mixed policy versions and missing marks', async () => {
    const base = {
      sessions: [session('s1')],
      commits: [commit('c1', 's1')],
      marks: [{ commit_id: 'c1', learner_id: 'a', status: 'present' }],
    };
    const mixed = mkTx({
      ...base,
      corrections: [
        {
          id: 'k',
          commit_id: 'c1',
          learner_id: 'a',
          version_no: 2,
          status: 'absent',
          policy_version_id: 'pol2',
        },
      ],
    });
    expect(
      await codeOf(loadExportInput(mixed as never, scope, 'c', period)),
    ).toBe(ErrorCode.ATTENDANCE_EXPORT_INPUT_INCOMPLETE);
    const missing = mkTx({
      ...base,
      commits: [commit('c1', 's1', { entry_count: 2 })],
    });
    expect(
      await codeOf(loadExportInput(missing as never, scope, 'c', period)),
    ).toBe(ErrorCode.ATTENDANCE_EXPORT_INPUT_INCOMPLETE);
  });
});

describe('generateAttendanceExport', () => {
  it('appends the export and its audit row inside the scope', async () => {
    const tx = mkTx({
      sessions: [session('s1')],
      commits: [commit('c1', 's1', { entry_count: 1 })],
      markCount: 1,
      marks: [{ commit_id: 'c1', learner_id: 'a', status: 'present' }],
    });
    const created = {
      id: 'x1',
      purpose: 'p',
      source_digest: 'sd',
      artifact_digest: 'ad',
      suppressed: true,
      session_count: 1,
    };
    tx.attendance_exports.create.mockResolvedValue(created);
    const dto = {
      cohort_id: 'coh',
      purpose: 'p',
      period_from: '2026-01-01',
      period_to: '2026-01-31',
      intent_id: 'i',
    };
    const row = await generateAttendanceExport(tx as never, {
      actorId: 'u',
      scope,
      dto: dto as never,
      intentDigest: 'dg',
      period,
    });
    expect(row).toBe(created);
    expect(tx.attendance_exports.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't',
      organization_id: 'o',
      cohort_id: 'coh',
      intent_digest: 'dg',
      generated_by: 'u',
      session_count: 1,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't',
      school_id: 'o',
      user_id: 'u',
      action: 'attendance_export.generate',
      resource_id: 'x1',
    });
  });

  it('propagates an input refusal without writing', async () => {
    const tx = mkTx({ sessions: [session('s1')] });
    await expect(
      generateAttendanceExport(tx as never, {
        actorId: 'u',
        scope,
        dto: { cohort_id: 'c' } as never,
        intentDigest: 'd',
        period,
      }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(tx.attendance_exports.create).not.toHaveBeenCalled();
    expect(source).toBeDefined();
  });
});

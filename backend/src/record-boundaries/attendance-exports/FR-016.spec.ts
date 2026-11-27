import {
  RECORD_BOUNDARY_GRANTS,
  RECORD_BOUNDARY_OPERATIONS as OPS,
} from '../../common/capabilities/record-boundaries.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { buildExportArtifact } from './attendance-export-build.helper';
import { isAttendanceExportGenerationApproved } from './attendance-export-policy.helper';
import {
  ExportInput,
  loadExportInput,
  parseExportPeriod,
} from './attendance-export-source.helper';
import { RecordBoundariesAttendanceExportsService } from './attendance-exports.service';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL_A = '00000000-0000-4000-8000-0000000000b1';
const SCHOOL_B = '00000000-0000-4000-8000-0000000000b2';
const COHORT = '00000000-0000-4000-8000-0000000000c1';
const POLICY = '00000000-0000-4000-8000-0000000000d1';
const SCOPE = { tenantId: TENANT, organizationId: SCHOOL_A };
const HEADER = {
  purpose: 'STAFF_INTERNAL_COHORT_REGISTER',
  cohortId: COHORT,
  periodFrom: '2026-11-02',
  periodTo: '2026-11-06',
  asOf: '2026-11-12T07:00:00.000Z',
};

async function code(work: () => unknown): Promise<string | undefined> {
  try {
    await work();
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  return undefined;
}

function learners(n: number) {
  return Array.from(
    { length: n },
    (_, i) => `00000000-0000-4000-8000-00000000${String(i).padStart(4, '0')}`,
  );
}

function input(
  learnerCount: number,
  statuses: string[] = ['PRESENT', 'ABSENT'],
): ExportInput {
  return {
    policyVersionIds: [POLICY],
    sourceDigest: 'f'.repeat(64),
    sessions: statuses.map((status, s) => ({
      session_id: `s${s}`,
      session_date: '2026-11-02',
      configured_session_id: `period_${s}`,
      commit_id: `c${s}`,
      effect_id: `e${s}`,
      correction_count: 0,
      marks: learners(learnerCount).map((learner_id) => ({
        learner_id,
        status,
      })),
    })),
  };
}

function exportDb(opts: {
  sessions?: unknown[];
  commits?: unknown[];
  marks?: unknown[];
  corrections?: unknown[];
}) {
  return {
    attendance_sessions: {
      findMany: jest.fn().mockResolvedValue(opts.sessions ?? []),
    },
    attendance_commits: {
      findMany: jest.fn().mockResolvedValue(opts.commits ?? []),
    },
    attendance_commit_marks: {
      count: jest.fn().mockResolvedValue((opts.marks ?? []).length),
      findMany: jest.fn().mockResolvedValue(opts.marks ?? []),
    },
    attendance_corrections: {
      findMany: jest.fn().mockResolvedValue(opts.corrections ?? []),
    },
  };
}

const PERIOD = parseExportPeriod('2026-11-02', '2026-11-06');
const SESSION = {
  id: 's1',
  session_date: new Date('2026-11-02T00:00:00.000Z'),
  configured_session_id: 'morning',
  roster_version: 1,
  status: 'committed',
};
const COMMIT = {
  id: 'c1',
  session_id: 's1',
  effect_id: 'e1',
  base_roster_version: 1,
  policy_version_id: POLICY,
  entry_count: 2,
};

/**
 * FR-016 (BP-ATTENDANCE-PROJECTION-001): exports come from one authorized as-of
 * cohort with exact denominator/source versions, approved suppression,
 * redaction, audit and size bounds; partial input never yields a complete
 * artifact; retrieval re-checks caller, purpose and object independently.
 */
describe('FR-016 attendance exports are complete, suppressed, bounded and re-authorized', () => {
  it('generation is profile-denied and both capabilities are ungranted', () => {
    expect(isAttendanceExportGenerationApproved()).toBe(false);
    expect(RECORD_BOUNDARY_GRANTS[OPS.ATTENDANCE_EXPORT_GENERATE]).toEqual([]);
    expect(RECORD_BOUNDARY_GRANTS[OPS.ATTENDANCE_EXPORT_RETRIEVE]).toEqual([]);
  });

  it('generation refuses with ATTENDANCE.EXPORT.NOT_APPROVED before any domain read', async () => {
    const trap = new Proxy(
      {},
      {
        get: () => {
          throw new Error('domain read before refusal');
        },
      },
    );
    const service = new RecordBoundariesAttendanceExportsService(trap as never);
    expect(
      await code(() =>
        service.generate(
          'actor',
          TENANT,
          { tenantWide: true, organizationIds: [] },
          {
            intent_id: '00000000-0000-4000-8000-000000000701',
            cohort_id: COHORT,
            period_from: '2026-11-02',
            period_to: '2026-11-06',
            purpose: 'STAFF_INTERNAL_COHORT_REGISTER',
          },
        ),
      ),
    ).toBe(ErrorCode.ATTENDANCE_EXPORT_NOT_APPROVED);
  });

  it('a cohort below 5 learners is suppressed: no rows and no counts', () => {
    const built = buildExportArtifact(HEADER, input(4));
    expect(built.suppressed).toBe(true);
    expect(built.numerator).toBeNull();
    expect(built.denominator).toBeNull();
    expect(built.learnerCount).toBeNull();
    expect(built.artifact).not.toHaveProperty('learners');
    expect(built.artifact).not.toHaveProperty('totals');
    expect(built.artifact).not.toHaveProperty('sessions');
  });

  it('an unsuppressed export states the exact numerator, denominator and versions, learners by id only', () => {
    const built = buildExportArtifact(HEADER, input(5));
    expect(built.suppressed).toBe(false);
    expect(built).toMatchObject({
      numerator: 5,
      denominator: 10,
      learnerCount: 5,
    });
    expect(built.artifact).toMatchObject({
      completeness: 'COMPLETE',
      policy_version_ids: [POLICY],
      source_digest: 'f'.repeat(64),
    });
    const rows = built.artifact.learners as Record<string, unknown>[];
    expect(Object.keys(rows[0]).sort()).toEqual([
      'by_status',
      'denominator',
      'learner_id',
      'numerator',
      'rate_state',
    ]);
  });

  it('an uncommitted session in the period refuses as INPUT_INCOMPLETE', async () => {
    const db = exportDb({
      sessions: [{ ...SESSION, status: 'open' }],
      commits: [],
    });
    expect(
      await code(() => loadExportInput(db as never, SCOPE, COHORT, PERIOD)),
    ).toBe(ErrorCode.ATTENDANCE_EXPORT_INPUT_INCOMPLETE);
  });

  it('a commit missing marks, a stale roster or mixed policy versions refuses as INPUT_INCOMPLETE', async () => {
    const missingMarks = exportDb({
      sessions: [SESSION],
      commits: [COMMIT],
      marks: [{ commit_id: 'c1', learner_id: 'l1', status: 'PRESENT' }],
    });
    const staleRoster = exportDb({
      sessions: [{ ...SESSION, roster_version: 2 }],
      commits: [COMMIT],
    });
    const mixedPolicy = exportDb({
      sessions: [SESSION],
      commits: [COMMIT],
      marks: [
        { commit_id: 'c1', learner_id: 'l1', status: 'PRESENT' },
        { commit_id: 'c1', learner_id: 'l2', status: 'ABSENT' },
      ],
      corrections: [
        {
          id: 'x1',
          commit_id: 'c1',
          learner_id: 'l2',
          version_no: 2,
          status: 'EXCUSED',
          policy_version_id: 'other-policy',
        },
      ],
    });
    for (const db of [missingMarks, staleRoster, mixedPolicy]) {
      expect(
        await code(() => loadExportInput(db as never, SCOPE, COHORT, PERIOD)),
      ).toBe(ErrorCode.ATTENDANCE_EXPORT_INPUT_INCOMPLETE);
    }
  });

  it('every source read carries the tenant and school predicates', async () => {
    const db = exportDb({ sessions: [] });
    await loadExportInput(db as never, SCOPE, COHORT, PERIOD);
    expect(
      db.attendance_sessions.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      cohort_id: COHORT,
    });
  });

  it('an appended correction is the effective mark (latest version wins)', async () => {
    const db = exportDb({
      sessions: [SESSION],
      commits: [COMMIT],
      marks: [
        { commit_id: 'c1', learner_id: 'l1', status: 'PRESENT' },
        { commit_id: 'c1', learner_id: 'l2', status: 'ABSENT' },
      ],
      corrections: [
        {
          id: 'x1',
          commit_id: 'c1',
          learner_id: 'l2',
          version_no: 2,
          status: 'EXCUSED',
          policy_version_id: POLICY,
        },
      ],
    });
    const result = await loadExportInput(db as never, SCOPE, COHORT, PERIOD);
    expect(result.sessions[0].marks).toEqual([
      { learner_id: 'l1', status: 'PRESENT' },
      { learner_id: 'l2', status: 'EXCUSED' },
    ]);
    expect(result.sessions[0].correction_count).toBe(1);
  });

  it('invalid or over-long periods refuse as PERIOD_INVALID', async () => {
    for (const [from, to] of [
      ['2026-11-06', '2026-11-02'],
      ['2026-02-30', '2026-03-01'],
      ['2025-01-01', '2026-06-01'],
    ]) {
      expect(await code(() => parseExportPeriod(from, to))).toBe(
        ErrorCode.ATTENDANCE_EXPORT_PERIOD_INVALID,
      );
    }
  });

  it('retrieval with another purpose, from another school or for a removed cohort is the same 404', async () => {
    const row = {
      id: 'x',
      organization_id: SCHOOL_A,
      cohort_id: COHORT,
      purpose: 'STAFF_INTERNAL_COHORT_REGISTER',
    };
    const prisma = {
      attendance_exports: { findFirst: jest.fn().mockResolvedValue(row) },
      classes: { findFirst: jest.fn().mockResolvedValue(null) },
      audit_logs: { create: jest.fn() },
    };
    const service = new RecordBoundariesAttendanceExportsService(
      prisma as never,
    );
    const own = { tenantWide: false, organizationIds: [SCHOOL_A] };
    const other = { tenantWide: false, organizationIds: [SCHOOL_B] };
    expect(
      await code(() =>
        service.retrieve('a', TENANT, own, 'x', 'OTHER_PURPOSE'),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(
      await code(() => service.retrieve('a', TENANT, other, 'x', row.purpose)),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(
      await code(() => service.retrieve('a', TENANT, own, 'x', row.purpose)),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });
});

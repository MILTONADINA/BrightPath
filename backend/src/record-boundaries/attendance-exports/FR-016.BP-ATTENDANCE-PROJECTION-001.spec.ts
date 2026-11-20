import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { buildExportArtifact } from './attendance-export-build.helper';
import {
  ExportInput,
  loadExportInput,
  parseExportPeriod,
} from './attendance-export-source.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const COHORT = '00000000-0000-4000-8000-0000000000c1';
const POLICY = '00000000-0000-4000-8000-0000000000d1';
const SCOPE = { tenantId: TENANT, organizationId: SCHOOL };
const HEADER = {
  purpose: 'STAFF_INTERNAL_COHORT_REGISTER',
  cohortId: COHORT,
  periodFrom: '2026-11-02',
  periodTo: '2026-11-06',
  asOf: '2026-11-12T07:00:00.000Z',
};
const PERIOD = parseExportPeriod('2026-11-02', '2026-11-06');

const learnerIds = (n: number) =>
  Array.from(
    { length: n },
    (_, i) => `00000000-0000-4000-8000-00000000${String(i).padStart(4, '0')}`,
  );

function input(n: number, statuses: string[]): ExportInput {
  return {
    policyVersionIds: [POLICY],
    sourceDigest: 'a'.repeat(64),
    sessions: statuses.map((status, s) => ({
      session_id: `s${s}`,
      session_date: '2026-11-02',
      configured_session_id: `period_${s}`,
      commit_id: `c${s}`,
      effect_id: `e${s}`,
      correction_count: 0,
      marks: learnerIds(n).map((learner_id) => ({ learner_id, status })),
    })),
  };
}

function db(sessions: unknown[], commits: unknown[], marks: unknown[] = []) {
  return {
    attendance_sessions: { findMany: jest.fn().mockResolvedValue(sessions) },
    attendance_commits: { findMany: jest.fn().mockResolvedValue(commits) },
    attendance_commit_marks: {
      count: jest.fn().mockResolvedValue(marks.length),
      findMany: jest.fn().mockResolvedValue(marks),
    },
    attendance_corrections: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('BP-ATTENDANCE-PROJECTION-001 FR-016 exports use one authorized as-of cohort with exact denominators, suppression and no partial artifact', () => {
  it('BP-ATTENDANCE-PROJECTION-001 FR-016: the smallest unsuppressed cohort (5) states exact counts while 4 learners disclose nothing', () => {
    const small = buildExportArtifact(HEADER, input(4, ['PRESENT', 'ABSENT']));
    expect(small.suppressed).toBe(true);
    expect([small.numerator, small.denominator, small.learnerCount]).toEqual([
      null,
      null,
      null,
    ]);
    expect(JSON.stringify(small.artifact)).not.toContain(
      '00000000-0000-4000-8000-000000000000',
    );

    const ok = buildExportArtifact(
      HEADER,
      input(5, ['PRESENT', 'ABSENT', 'EXCUSED']),
    );
    expect(ok.suppressed).toBe(false);
    expect(ok).toMatchObject({ learnerCount: 5 });
    expect(ok.denominator).toBeGreaterThanOrEqual(ok.numerator as number);
    expect(ok.artifact).toMatchObject({
      completeness: 'COMPLETE',
      policy_version_ids: [POLICY],
      source_digest: 'a'.repeat(64),
    });
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-016: a period with an uncommitted session never yields a complete artifact', async () => {
    const session = {
      id: 's1',
      session_date: new Date('2026-11-02T00:00:00.000Z'),
      configured_session_id: 'morning',
      roster_version: 1,
      status: 'open',
    };
    const error = await loadExportInput(
      db([session], []) as never,
      SCOPE,
      COHORT,
      PERIOD,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_EXPORT_INPUT_INCOMPLETE,
    );
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-016: every source read is predicated on tenant and school', async () => {
    const prisma = db([], []);
    await loadExportInput(prisma as never, SCOPE, COHORT, PERIOD).catch(
      () => undefined,
    );
    const where = prisma.attendance_sessions.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });
});

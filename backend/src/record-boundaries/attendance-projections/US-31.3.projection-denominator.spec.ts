import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RecordBoundariesAttendanceProjectionsService } from './attendance-projections.service';

/**
 * US-31.3 (BP-ATTENDANCE-PROJECTION-AC-001, BP-BLUEPRINT-0529-R02-AC-001,
 * BP-BLUEPRINT-0186-R03-AC-001): projections show their denominator. Zero
 * scheduled sessions give an explicit incomplete state (not 100 percent); a
 * policy changed mid-calculation is a conflict; a correction appends a version
 * the projection reads (and its source version changes) without rewriting the
 * committed mark; UNMARKED never counts as absence.
 */
const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const LEARNER = '00000000-0000-4000-8000-0000000000c1';
const USER = '00000000-0000-4000-8000-0000000000d1';
const COHORT = '00000000-0000-4000-8000-0000000000e1';
const SESSION = '00000000-0000-4000-8000-0000000000f1';
const COMMIT = '00000000-0000-4000-8000-000000000101';
const V1 = { id: '00000000-0000-4000-8000-000000000301', version_no: 1 };
const V2 = { id: '00000000-0000-4000-8000-000000000302', version_no: 2 };
const QUERY = { from: '2026-09-01', to: '2026-09-30' };

function db(
  opts: {
    sessions?: { id: string; cohort_id: string }[];
    status?: string;
    corrections?: unknown[];
    policies?: (typeof V1 | null)[];
  } = {},
) {
  const policy = jest.fn();
  if (opts.policies)
    opts.policies.forEach((p) => policy.mockResolvedValueOnce(p));
  else policy.mockResolvedValue(V1);
  const sessions = opts.sessions ?? [{ id: SESSION, cohort_id: COHORT }];
  const prisma: Record<string, any> = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Accra' }),
    },
    attendance_policy_versions: { findFirst: policy },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ organization_id: SCHOOL, profile_id: USER }),
    },
    student_guardians: { findFirst: jest.fn() },
    classes: {
      findMany: jest.fn().mockResolvedValue([{ id: COHORT, name: 'Form 1' }]),
    },
    attendance_sessions: { findMany: jest.fn().mockResolvedValue(sessions) },
    attendance_session_marks: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          sessions.map((s) => ({ session_id: s.id, learner_id: LEARNER })),
        ),
    },
    attendance_commits: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          sessions.map((s) => ({
            id: COMMIT,
            session_id: s.id,
            effect_id: 'effect-1',
            policy_version_id: V1.id,
          })),
        ),
    },
    attendance_commit_marks: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          sessions.map((s) => ({
            commit_id: COMMIT,
            session_id: s.id,
            learner_id: LEARNER,
            status: opts.status ?? 'ABSENT',
          })),
        ),
    },
    attendance_corrections: {
      findMany: jest.fn().mockResolvedValue(opts.corrections ?? []),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
    Promise.resolve(work(prisma)),
  );
  return prisma;
}

const read = (prisma: unknown) =>
  new RecordBoundariesAttendanceProjectionsService(
    prisma as never,
  ).learnerCourses(USER, TENANT, LEARNER, QUERY);

describe('US-31.3 projections show their denominator', () => {
  it('zero scheduled sessions: explicit incomplete state, null rate, not 100 percent', async () => {
    const page = await read(db({ sessions: [] }));
    const p = page.items[0].projection;
    expect(p.denominator).toBe(0);
    expect(p.labelledRate).toBeNull();
    expect(p.completeness).toBe('INCOMPLETE');
    expect(p.incompleteReasons).toContain('NO_DENOMINATOR');
    expect(page.items[0].source_version).toBeNull();
  });

  it('a policy changed mid-calculation returns a typed conflict', async () => {
    const err = await read(db({ policies: [V1, V1, V2] })).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.ATTENDANCE_PROJECTION_POLICY_CHANGED,
    );
    expect((err as DomainException).getStatus()).toBe(409);
  });

  it('marks committed under a superseded policy are labelled CHANGED_POLICY', async () => {
    const prisma = db();
    prisma.attendance_policy_versions.findFirst.mockResolvedValue(V2);
    const p = (await read(prisma)).items[0].projection;
    expect(p.policyVersion).toEqual({ id: V2.id, versionNo: 2 });
    expect(p.incompleteReasons).toContain('CHANGED_POLICY');
  });

  it('a correction appends a version: the projection reads it and the source version changes', async () => {
    const before = (await read(db())).items[0];
    const after = (
      await read(
        db({
          corrections: [
            {
              id: 'corr-1',
              commit_id: COMMIT,
              learner_id: LEARNER,
              status: 'PRESENT',
              policy_version_id: V1.id,
            },
          ],
        }),
      )
    ).items[0];
    expect(before.projection.absent).toBe(1);
    expect(after.projection.present).toBe(1);
    expect(after.projection.absent).toBe(0);
    expect(after.source_version).not.toBe(before.source_version);
  });

  it('a committed UNMARKED never counts as absence and labels no decision', async () => {
    const p = (await read(db({ status: 'UNMARKED' }))).items[0].projection;
    expect(p.absent).toBe(0);
    expect(p.exclusions).toBe(1);
    expect(p.denominator).toBe(0);
    expect(p.decisionUse).toBe('NONE');
    expect(p.timezone).toBe('Africa/Accra');
    expect(p.period).toEqual(QUERY);
  });
});

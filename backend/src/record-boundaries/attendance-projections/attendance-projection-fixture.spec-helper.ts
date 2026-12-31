import { staffedAt } from '../../teacher/teaching-assignee.spec-helper';
/** Shared fixture for the feature-31 attendance projection proofs (real service, doubled DB). */
export const TENANT = '00000000-0000-4000-8000-0000000000a1';
export const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
export const LEARNER = '00000000-0000-4000-8000-0000000000c1';
export const LEARNER_USER = '00000000-0000-4000-8000-0000000000d1';
export const COHORT = '00000000-0000-4000-8000-0000000000e1';
export const COHORT_2 = '00000000-0000-4000-8000-0000000000e2';
export const V1 = { id: '00000000-0000-4000-8000-000000000301', version_no: 1 };
export const V2 = { id: '00000000-0000-4000-8000-000000000302', version_no: 2 };
export const QUERY = { from: '2026-09-01', to: '2026-09-30' };

export const sid = (n: number) =>
  `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
export const cid = (n: number) =>
  `00000000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`;

export interface SessionSpec {
  n: number;
  cohort?: string;
  /** Committed status, or null when the session is rostered but not committed. */
  status: string | null;
  policy?: string;
}

/** A Prisma double shaped like the projection service's reads, built from session specs. */
export function projectionDb(opts: {
  sessions: SessionSpec[];
  corrections?: unknown[];
  policies?: ({ id: string; version_no: number } | null)[];
  cohorts?: { id: string; name: string }[];
  student?: Record<string, unknown>;
  guardianLink?: unknown;
  overrides?: Record<string, unknown>;
}) {
  const policy = jest.fn();
  if (opts.policies)
    opts.policies.forEach((p) => policy.mockResolvedValueOnce(p));
  else policy.mockResolvedValue(V1);
  const committed = opts.sessions.filter((s) => s.status !== null);
  const prisma = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Accra' }),
    },
    attendance_policy_versions: { findFirst: policy },
    students: {
      findFirst: jest.fn().mockResolvedValue({
        organization_id: SCHOOL,
        profile_id: LEARNER_USER,
        ...(opts.student ?? {}),
      }),
    },
    student_guardians: {
      findFirst: jest.fn().mockResolvedValue(opts.guardianLink ?? null),
    },
    classes: {
      findMany: jest
        .fn()
        .mockResolvedValue(opts.cohorts ?? [{ id: COHORT, name: 'Form 1' }]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
    class_sections: { findFirst: jest.fn().mockResolvedValue(null) },
    class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
    attendance_sessions: {
      findMany: jest.fn().mockResolvedValue(
        opts.sessions.map((s) => ({
          id: sid(s.n),
          cohort_id: s.cohort ?? COHORT,
        })),
      ),
    },
    attendance_session_marks: {
      findMany: jest.fn().mockResolvedValue(
        opts.sessions.map((s) => ({
          session_id: sid(s.n),
          learner_id: LEARNER,
        })),
      ),
    },
    attendance_commits: {
      findMany: jest.fn().mockResolvedValue(
        committed.map((s) => ({
          id: cid(s.n),
          session_id: sid(s.n),
          effect_id: `effect-${s.n}`,
          policy_version_id: s.policy ?? V1.id,
        })),
      ),
    },
    attendance_commit_marks: {
      findMany: jest.fn().mockResolvedValue(
        committed.map((s) => ({
          commit_id: cid(s.n),
          session_id: sid(s.n),
          learner_id: LEARNER,
          status: s.status,
        })),
      ),
    },
    attendance_corrections: {
      findMany: jest.fn().mockResolvedValue(opts.corrections ?? []),
    },
    $transaction: jest.fn(),
    ...(opts.overrides ?? {}),
  };
  prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
    Promise.resolve(work(prisma)),
  );
  return staffedAt(prisma, SCHOOL);
}

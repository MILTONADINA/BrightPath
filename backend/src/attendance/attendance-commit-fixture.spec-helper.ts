import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

/** Shared fixture for the feature-31 attendance commit proofs (real service, doubled DB). */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const ORG = '22222222-2222-4222-8222-222222222222';
export const COHORT = '33333333-3333-4333-8333-333333333333';
export const ACTOR = '44444444-4444-4444-8444-444444444444';
export const POLICY = '55555555-5555-4555-8555-555555555555';
export const INTENT = '66666666-6666-4666-8666-666666666666';
export const SESSION = '77777777-7777-4777-8777-777777777777';
export const COMMIT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const EFFECT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const LEARNER_A = '88888888-8888-4888-8888-888888888888';
export const LEARNER_B = '99999999-9999-4999-8999-999999999999';
export const LEARNER_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

export const MARKS = [
  { learner_id: LEARNER_A, status: 'PRESENT' },
  { learner_id: LEARNER_B, status: 'ABSENT' },
];

export const sessionRow = (overrides: Record<string, unknown> = {}) => ({
  id: SESSION,
  organization_id: ORG,
  cohort_id: COHORT,
  session_date: new Date('2026-11-10T00:00:00Z'),
  configured_session_id: 'morning',
  policy_version_id: POLICY,
  roster_version: 3,
  status: 'open',
  opened_at: new Date('2026-11-10T06:00:00Z'),
  open_intent_id: null,
  ...overrides,
});

export const commitRow = (overrides: Record<string, unknown> = {}) => ({
  id: COMMIT,
  organization_id: ORG,
  session_id: SESSION,
  intent_id: INTENT,
  effect_id: EFFECT,
  base_roster_version: 3,
  policy_version_id: POLICY,
  entry_count: 2,
  committed_at: new Date('2026-11-10T09:00:00Z'),
  ...overrides,
});

export const commitDto = (overrides: Record<string, unknown> = {}) =>
  plainToInstance(CommitConfiguredSessionDto, {
    intent_id: INTENT,
    base_roster_version: 3,
    policy_version_id: POLICY,
    marks: MARKS,
    ...overrides,
  });

export function commitHarness() {
  const prisma = {
    attendance_sessions: { findFirst: jest.fn() },
    attendance_policy_versions: { findFirst: jest.fn() },
    attendance_session_marks: { findMany: jest.fn() },
    attendance_commits: { findFirst: jest.fn() },
    attendance_commit_marks: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const tx = {
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsFake(),
    attendance_session_marks: { updateMany: jest.fn() },
    attendance_commits: { create: jest.fn() },
    attendance_commit_marks: { createMany: jest.fn() },
    // G5.4 roster drift: the commit unit re-reads the cohort's current enrolment.
    student_enrollments: { findMany: jest.fn() },
  };
  const reset = () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (fn: (client: typeof tx) => unknown) => Promise.resolve(fn(tx)),
    );
    prisma.attendance_sessions.findFirst.mockResolvedValue(sessionRow());
    prisma.attendance_commits.findFirst.mockResolvedValue(null);
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      configuration: {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
      },
    });
    prisma.attendance_session_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A },
      { learner_id: LEARNER_B },
    ]);
    prisma.attendance_commit_marks.findMany.mockResolvedValue(MARKS);
    tx.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_A },
      { student_id: LEARNER_B },
    ]);
    tx.attendance_commits.create.mockResolvedValue(commitRow());
  };
  const build = async () => {
    const module = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredCommitService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    return module.get(AttendanceConfiguredCommitService);
  };
  return { prisma, tx, reset, build };
}

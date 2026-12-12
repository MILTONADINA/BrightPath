// Shared Prisma-mock harness for the feature-01 attendance capture and bulk row
// specs (FR-002 / US-01.2, FR-003 / US-01.3). Test-only; never imported by src.
import { plainToInstance } from 'class-transformer';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { PrismaService } from '../prisma/prisma.service';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { OpenConfiguredSessionDto } from './dto/attendance-configured-session.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const ORG = '22222222-2222-4222-8222-222222222222';
export const COHORT = '33333333-3333-4333-8333-333333333333';
export const ACTOR = '44444444-4444-4444-8444-444444444444';
export const POLICY = '55555555-5555-4555-8555-555555555555';
export const INTENT = '66666666-6666-4666-8666-666666666666';
export const SESSION = '77777777-7777-4777-8777-777777777777';
export const LEARNER_A = '88888888-8888-4888-8888-888888888888';
export const LEARNER_B = '99999999-9999-4999-8999-999999999999';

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
  open_intent_id: INTENT,
  ...overrides,
});

export const commitDto = (overrides: Record<string, unknown> = {}) =>
  plainToInstance(CommitConfiguredSessionDto, {
    intent_id: INTENT,
    base_roster_version: 3,
    policy_version_id: POLICY,
    marks: [
      { learner_id: LEARNER_A, status: 'PRESENT' },
      { learner_id: LEARNER_B, status: 'ABSENT' },
    ],
    ...overrides,
  });

export const openDto = () =>
  Object.assign(new OpenConfiguredSessionDto(), {
    intent_id: INTENT,
    cohort_id: COHORT,
    session_date: '2026-11-10',
    configured_session_id: 'morning',
  });

/** One mock client whose transaction runs on itself, so every write is visible. */
export function configuredPrismaMock() {
  const prisma = {
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsFake(),
    attendance_sessions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findFirstOrThrow: jest.fn().mockResolvedValue(sessionRow()),
      create: jest.fn().mockResolvedValue({ id: SESSION }),
    },
    attendance_session_marks: {
      createMany: jest.fn(),
      updateMany: jest.fn(),
      findMany: jest
        .fn()
        .mockResolvedValue([
          { learner_id: LEARNER_A },
          { learner_id: LEARNER_B },
        ]),
    },
    attendance_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: POLICY,
        configuration: {
          sessions: [{ id: 'morning' }],
          statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
        },
      }),
    },
    attendance_commits: { findFirst: jest.fn(), create: jest.fn() },
    attendance_commit_marks: { findMany: jest.fn(), createMany: jest.fn() },
    student_enrollments: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { student_id: LEARNER_B },
          { student_id: LEARNER_A },
        ]),
    },
    $transaction: jest.fn(),
  };
  prisma.attendance_commits.findFirst.mockResolvedValue(null);
  prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) =>
    Promise.resolve(fn(prisma)),
  );
  return prisma;
}

export type ConfiguredPrismaMock = ReturnType<typeof configuredPrismaMock>;

export function configuredServices(prisma: ConfiguredPrismaMock) {
  const client = prisma as unknown as PrismaService;
  return {
    sessions: new AttendanceConfiguredSessionService(client),
    commits: new AttendanceConfiguredCommitService(client),
  };
}

/** No write of any kind reached the database. */
export function expectNoConfiguredWrite(prisma: ConfiguredPrismaMock): void {
  expect(prisma.attendance_commits.create).not.toHaveBeenCalled();
  expect(prisma.attendance_commit_marks.createMany).not.toHaveBeenCalled();
  expect(prisma.attendance_session_marks.updateMany).not.toHaveBeenCalled();
  expect(prisma.$transaction).not.toHaveBeenCalled();
}

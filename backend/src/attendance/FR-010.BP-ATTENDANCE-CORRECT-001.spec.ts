import 'reflect-metadata';
import { validationFields } from './validation-fields.spec-helper';
import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { AttendanceCorrectionController } from './attendance-correction.controller';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { loadEffectiveTeachingAssignments } from '../teacher/teacher-effective-assignment.helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  loadEffectiveTeachingAssignments: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const POLICY = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const SESSION = '77777777-7777-4777-8777-777777777777';
const COMMIT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const LEARNER = '88888888-8888-4888-8888-888888888888';
const DAY = 24 * 60 * 60 * 1000;
const grants = [
  {
    organizationId: ORG,
    role: 'teacher',
    capability: 'BP-ATTENDANCE-CORRECT-001',
  },
] as SchoolCapabilityGrant[];

const commitRow = {
  id: COMMIT,
  organization_id: ORG,
  session_id: SESSION,
  intent_id: '99999999-9999-4999-8999-999999999999',
  effect_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  base_roster_version: 3,
  policy_version_id: POLICY,
  entry_count: 1,
  committed_at: new Date(Date.now() - DAY),
};
const stored = (over: Record<string, unknown> = {}) => ({
  id: 'corr-1',
  commit_id: COMMIT,
  learner_id: LEARNER,
  intent_id: INTENT,
  version_no: 2,
  status: 'PRESENT',
  reason: 'Late arrival logged',
  policy_version_id: POLICY,
  corrected_by: ACTOR,
  corrected_at: new Date('2026-11-10T10:00:00Z'),
  ...over,
});
const dto = (over: Record<string, unknown> = {}) =>
  plainToInstance(CorrectAttendanceMarkDto, {
    intent_id: INTENT,
    learner_id: LEARNER,
    status: 'PRESENT',
    reason: '  Late arrival logged  ',
    base_version_no: 1,
    ...over,
  });
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

/**
 * Clause out of scope: FR-010's "notice/appeal" has no operation to test. The
 * correction service exposes only `correct` (asserted below) and LB-07 says no
 * appeal window or notice exists until the school supplies one, so no notice or
 * appeal outcome is implemented or proven here.
 */
describe('BP-ATTENDANCE-CORRECT-001 FR-010 a correction appends one reasoned version and never overwrites', () => {
  const prisma = {
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsFake(),
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
    $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
      work(prisma),
    ),
    attendance_commits: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    attendance_sessions: { findFirst: jest.fn() },
    attendance_policy_versions: { findFirst: jest.fn() },
    attendance_commit_marks: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    attendance_corrections: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    classes: { findFirst: jest.fn() },
    // The staff record must be live on the school day (feature 31 FR-041).
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    staff: { findFirst: jest.fn() },
    class_sections: { findFirst: jest.fn() },
  };
  let service: AttendanceCorrectionService;
  beforeEach(async () => {
    jest.clearAllMocks();
    service = (
      await Test.createTestingModule({
        providers: [
          AttendanceCorrectionService,
          { provide: PrismaService, useValue: prisma },
        ],
      }).compile()
    ).get(AttendanceCorrectionService);
    prisma.attendance_commits.findFirst.mockResolvedValue(commitRow);
    prisma.attendance_sessions.findFirst.mockResolvedValue({
      cohort_id: COHORT,
    });
    prisma.classes.findFirst.mockResolvedValue({
      organization_id: ORG,
      class_teacher_id: null,
    });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    prisma.class_sections.findFirst.mockResolvedValue(null);
    (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([
      { parentClassId: COHORT },
    ]);
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      configuration: {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT', 'ABSENT'],
        correction_window_days: 7,
      },
    });
    prisma.attendance_commit_marks.findFirst.mockResolvedValue({
      learner_id: LEARNER,
    });
    prisma.attendance_corrections.findFirst.mockResolvedValue(null);
    prisma.attendance_corrections.create.mockResolvedValue(stored());
  });

  it('BP-ATTENDANCE-CORRECT-001 FR-010: the correction is appended as the next version with its trimmed reason, actor and bound policy, and no stored row is changed', async () => {
    const view = await service.correct(ACTOR, TENANT, grants, COMMIT, dto());
    expect(prisma.attendance_corrections.create.mock.calls[0][0].data).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      commit_id: COMMIT,
      session_id: SESSION,
      learner_id: LEARNER,
      intent_id: INTENT,
      version_no: 2,
      status: 'PRESENT',
      reason: 'Late arrival logged',
      policy_version_id: POLICY,
      corrected_by: ACTOR,
    });
    expect(view).toMatchObject({
      version_no: 2,
      reason: 'Late arrival logged',
      corrected_by: ACTOR,
    });
    for (const table of [
      prisma.attendance_commits,
      prisma.attendance_commit_marks,
      prisma.attendance_corrections,
    ]) {
      expect(table.update).not.toHaveBeenCalled();
      expect(table.updateMany).not.toHaveBeenCalled();
      expect(table.delete).not.toHaveBeenCalled();
    }
  });

  it('BP-ATTENDANCE-CORRECT-001 FR-010: a teacher whose assignment was removed since the commit is refused by the real authority check and nothing is appended', async () => {
    (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([]);
    await expect(
      service.correct(ACTOR, TENANT, grants, COMMIT, dto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-CORRECT-001 FR-010: a correction reviewed against a version that is no longer the latest is a conflict, not a rebase', async () => {
    prisma.attendance_corrections.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 3 });
    await expect(
      service.correct(
        ACTOR,
        TENANT,
        grants,
        COMMIT,
        dto({ base_version_no: 1 }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-CORRECT-001 FR-010: two corrections racing for the same version leave one, and the loser is told to reload', async () => {
    prisma.attendance_corrections.create.mockRejectedValue(unique());
    await expect(
      service.correct(ACTOR, TENANT, grants, COMMIT, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    });
    expect(prisma.attendance_corrections.create).toHaveBeenCalledTimes(1);
  });

  it('BP-ATTENDANCE-CORRECT-001 FR-010: a lost response is reconciled to the one stored correction, and a different request on that intent conflicts', async () => {
    prisma.attendance_corrections.findFirst.mockResolvedValue(stored());
    await expect(
      service.correct(ACTOR, TENANT, grants, COMMIT, dto()),
    ).resolves.toMatchObject({ correction_id: 'corr-1', version_no: 2 });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
    await expect(
      service.correct(ACTOR, TENANT, grants, COMMIT, dto({ status: 'ABSENT' })),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_INTENT_CONFLICT,
    });
  });

  it('BP-ATTENDANCE-CORRECT-001 FR-010: the correction window is policy-owned, so one second past it is refused', async () => {
    prisma.attendance_commits.findFirst.mockResolvedValue({
      ...commitRow,
      committed_at: new Date(Date.now() - 7 * DAY - 1000),
    });
    await expect(
      service.correct(ACTOR, TENANT, grants, COMMIT, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_CORRECTION_WINDOW_CLOSED,
    });
    expect(prisma.attendance_corrections.create).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-CORRECT-001 FR-010: the only operation is a POST append, so there is no timed undo, edit or delete route', () => {
    const methods = Object.getOwnPropertyNames(
      AttendanceCorrectionController.prototype,
    ).filter((name) => name !== 'constructor');
    expect(methods).toEqual(['correct']);
    expect(
      Reflect.getMetadata(
        'method',
        AttendanceCorrectionController.prototype.correct,
      ),
    ).toBe(1); // RequestMethod.POST
    expect(
      Object.getOwnPropertyNames(AttendanceCorrectionService.prototype).filter(
        (name) => name !== 'constructor',
      ),
    ).toEqual(['correct']);
  });

  it('BP-ATTENDANCE-CORRECT-001 FR-010: a blank reason, a missing base version and an UNMARKED status are refused at the boundary', async () => {
    const pipe = new BrightPathValidationPipe();
    const meta = { type: 'body' as const, metatype: CorrectAttendanceMarkDto };
    const ok = {
      intent_id: INTENT,
      learner_id: LEARNER,
      status: 'ABSENT',
      reason: 'Gate log shows no entry',
      base_version_no: 1,
    };
    await expect(pipe.transform(ok, meta)).resolves.toBeInstanceOf(
      CorrectAttendanceMarkDto,
    );
    for (const [bad, expected] of [
      [{ ...ok, reason: '   ' }, ['reason:matches']],
      [
        { ...ok, base_version_no: undefined },
        ['base_version_no:min', 'base_version_no:isInt'],
      ],
      [{ ...ok, status: 'UNMARKED' }, ['status:isIn']],
      [{ ...ok, version_no: 5 }, ['version_no:whitelistValidation']],
    ] as const) {
      expect(await validationFields(pipe.transform(bad, meta))).toEqual(
        expected,
      );
    }
  });
});

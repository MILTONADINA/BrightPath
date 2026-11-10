import { ConflictException, ForbiddenException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityExamConflictsService } from './university-exam-conflicts.service';
import { UniversityExamResultsService } from './university-exam-results.service';

/**
 * FR-017 / FR-022 reviewer conflict: a self-declared "clear" is not enough. The
 * append-only declaration source and the structural candidate conflict refuse
 * the approval at decision time, and the refusal is audited.
 */
describe('FR-017 reviewer conflict source', () => {
  const TENANT = 'tenant-1';
  const SCHOOL = '00000000-0000-0000-0000-0000000000c1';
  const REG = '00000000-0000-0000-0000-0000000000a1';
  const MARK = '00000000-0000-0000-0000-0000000000a2';
  const STUDENT = '00000000-0000-0000-0000-0000000000a9';
  const INTENT_DECLARE = '00000000-0000-0000-0000-0000000000d1';
  const INTENT_MODERATE = '00000000-0000-0000-0000-0000000000d2';
  const REVIEWER = 'reviewer-1';

  const prisma = {
    $transaction: jest.fn(),
    security_audit_log: { create: jest.fn() },
    organizations: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    university_exam_registrations: { findFirst: jest.fn() },
    university_exam_conflict_declarations: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_exam_grading_policies: { findFirst: jest.fn() },
    university_exam_mark_entries: { findFirst: jest.fn() },
    university_exam_result_approvals: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };
  const asPrisma = () => prisma as unknown as PrismaService;
  const conflicts = () => new UniversityExamConflictsService(asPrisma());
  const results = () => new UniversityExamResultsService(asPrisma());
  const dto = {
    intent_id: INTENT_DECLARE,
    organization_id: SCHOOL,
    declared_user_id: REVIEWER,
    conflict_kind: 'supervisor' as const,
    reason: 'Supervised the candidate thesis',
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(prisma),
    );
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      student_id: STUDENT,
    });
    prisma.university_exam_conflict_declarations.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'decl-1',
        ...data,
      }),
    );
    prisma.university_exam_grading_policies.findFirst.mockResolvedValue({
      policy_version: 1,
      moderation_required: true,
      board_approval_required: true,
      separation_required: true,
    });
    prisma.university_exam_mark_entries.findFirst.mockResolvedValue({
      id: MARK,
      grader_user_id: 'grader-1',
      registration_id: REG,
    });
  });

  it('FR-017 records an append-only declaration under tenant and school with an in-transaction audit', async () => {
    const row = await conflicts().declareConflict(
      universityTestContext(TENANT, 'officer-1'),
      REG,
      dto,
    );
    expect(row).toMatchObject({ tenant_id: TENANT, registration_id: REG });
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: SCHOOL, tenant_id: TENANT },
      }),
    );
    expect(prisma.security_audit_log.create).toHaveBeenCalledTimes(1);
  });

  it('FR-017 an intent replay returns the first declaration and one reused with other content conflicts', async () => {
    const first = {
      registration_id: REG,
      organization_id: SCHOOL,
      declared_user_id: REVIEWER,
      conflict_kind: 'supervisor',
    };
    prisma.university_exam_conflict_declarations.findFirst.mockResolvedValue(
      first,
    );
    const context = universityTestContext(TENANT, 'officer-1');
    await expect(conflicts().declareConflict(context, REG, dto)).resolves.toBe(
      first,
    );
    await expect(
      conflicts().declareConflict(context, REG, {
        ...dto,
        declared_user_id: 'someone-else',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      prisma.university_exam_conflict_declarations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 a declaration for a school the officer is not scoped to is refused', async () => {
    const scoped = universityTestContext(
      TENANT,
      'officer-1',
      'admin',
      '00000000-0000-0000-0000-0000000000ff',
    );
    await expect(
      conflicts().declareConflict(scoped, REG, dto),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      prisma.university_exam_conflict_declarations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 a declared reviewer cannot approve even with a clear self-attestation, and the refusal is audited', async () => {
    prisma.university_exam_conflict_declarations.findFirst.mockResolvedValue({
      id: 'decl-1',
    });
    const error = await results()
      .approveMark(
        universityTestContext(TENANT, REVIEWER),
        MARK,
        'moderation',
        {
          intent_id: INTENT_MODERATE,
          conflict_check: 'clear',
        },
      )
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.AUTH_ROLE_INSUFFICIENT,
    );
    expect(
      prisma.university_exam_result_approvals.create,
    ).not.toHaveBeenCalled();
    expect(prisma.security_audit_log.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        event_type: 'university.exam_mark.conflict_refused',
      }),
    });
  });

  it('FR-017 the candidate cannot approve their own result (structural conflict)', async () => {
    prisma.university_exam_conflict_declarations.findFirst.mockResolvedValue(
      null,
    );
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    await expect(
      results().approveMark(
        universityTestContext(TENANT, REVIEWER),
        MARK,
        'board',
        { intent_id: INTENT_MODERATE, conflict_check: 'clear' },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_ROLE_INSUFFICIENT });
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: STUDENT, tenant_id: TENANT, profile_id: REVIEWER },
      }),
    );
  });
});

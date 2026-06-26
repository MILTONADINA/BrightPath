import { ForbiddenException } from '@nestjs/common';
import { TeacherGradesService } from './teacher-grades.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('TeacherGradesService.saveGrades — max_marks guard (R4-23)', () => {
  const assessment = {
    id: 'a1',
    tenant_id: 't1',
    term_id: 'term1',
    subject_id: 'subj1',
    class_section_id: 'cls1',
    max_marks: 100,
  };

  function makeService(txImpl: jest.Mock = jest.fn().mockResolvedValue([])) {
    const prisma = {
      assessments: { findFirst: jest.fn().mockResolvedValue(assessment) },
      grades: { upsert: jest.fn() },
      // R16-01 FK guard: saveGrades asserts every student is in-tenant first.
      // Default: all owned (echo the requested ids back).
      students: {
        findMany: jest.fn().mockImplementation(({ where }: any) => {
          const ids = where.id?.in ?? [];
          return Promise.resolve(ids.map((id: string) => ({ id })));
        }),
      },
      $transaction: txImpl,
    } as any;
    // Object-level authz helper (R88 parity with importGrades). Default: allow.
    const ownership = {
      assertCanImport: jest.fn().mockResolvedValue(undefined),
    } as any;
    return {
      service: new TeacherGradesService(prisma, ownership),
      prisma,
      ownership,
    };
  }

  it('rejects an entry whose marks exceed assessment.max_marks', async () => {
    const { service, prisma } = makeService();
    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 150 }],
        'teacher1',
        't1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_OUT_OF_RANGE });
    // Guard runs before any write is attempted.
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('throws a DomainException (HTTP 400 mapped) not a silent persist', async () => {
    const { service } = makeService();
    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 101 }],
        'teacher1',
        't1',
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('persists when all marks are within max_marks', async () => {
    const { service, prisma } = makeService();
    const result = await service.saveGrades(
      'a1',
      [
        { student_id: 's1', marks: 90 },
        { student_id: 's2', marks: 100 },
      ],
      'teacher1',
      't1',
    );
    expect(result).toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  // R16-01 (sweep): a teacher must not save a grade for a foreign-tenant
  // student_id (the assessment-grades include join would leak that PII). The
  // guard 403s before any upsert/transaction.
  it('R16-01: rejects a foreign-tenant student_id and never writes', async () => {
    const { service, prisma } = makeService();
    prisma.students.findMany.mockResolvedValue([]); // none owned

    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 'foreign-s', marks: 50 }],
        'teacher1',
        't1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_TENANT_MISMATCH });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.grades.upsert).not.toHaveBeenCalled();
  });

  // SECURITY (object-level authz, R88 parity with importGrades): a non-owner
  // teacher (not assigned to the class+subject) must get 403 and NEVER write.
  it('rejects a non-owner teacher (assertCanImport throws) with no write', async () => {
    const { service, prisma, ownership } = makeService();
    ownership.assertCanImport.mockRejectedValue(
      new ForbiddenException(
        'You can only import grades for a class/subject you are assigned to',
      ),
    );

    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 50 }],
        'other-teacher',
        't1',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(ownership.assertCanImport).toHaveBeenCalledWith(
      'cls1',
      'subj1',
      't1',
      'other-teacher',
      ['teacher'],
    );
    // 403 fires before the tenant FK guard and the transaction.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.grades.upsert).not.toHaveBeenCalled();
  });

  // Owner/privileged caller: assertCanImport resolves → the save proceeds.
  it('allows the assigned/privileged caller to persist', async () => {
    const { service, prisma, ownership } = makeService();
    const result = await service.saveGrades(
      'a1',
      [{ student_id: 's1', marks: 80 }],
      'owner-teacher',
      't1',
      ['admin'],
    );
    expect(result).toEqual({ success: true });
    expect(ownership.assertCanImport).toHaveBeenCalledWith(
      'cls1',
      'subj1',
      't1',
      'owner-teacher',
      ['admin'],
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});

// SECURITY (object-level authz, R88 parity with getClassGrades/saveGrades): the
// roster read exposes student names + admission numbers + per-student marks, so a
// plain teacher must only see the roster of a (class, subject) they teach — not
// any in-tenant assessment (cross-class / cross-subject IDOR).
describe('TeacherGradesService.getAssessmentRoster — object-level auth', () => {
  const assessment = { class_section_id: 'cls1', subject_id: 'subj1' };

  function makeRosterService() {
    const prisma = {
      assessments: { findFirst: jest.fn().mockResolvedValue(assessment) },
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      grades: { findMany: jest.fn().mockResolvedValue([]) },
    } as any;
    const ownership = {
      assertCanImport: jest.fn().mockResolvedValue(undefined),
    } as any;
    return {
      service: new TeacherGradesService(prisma, ownership),
      prisma,
      ownership,
    };
  }

  it('403s a teacher not assigned to the (class, subject) and reads no roster', async () => {
    const { service, prisma, ownership } = makeRosterService();
    ownership.assertCanImport.mockRejectedValue(
      new ForbiddenException(
        'You can only import grades for a class/subject you are assigned to',
      ),
    );

    await expect(
      service.getAssessmentRoster('a1', 't1', {
        userId: 'other-teacher',
        roles: ['teacher'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(ownership.assertCanImport).toHaveBeenCalledWith(
      'cls1',
      'subj1',
      't1',
      'other-teacher',
      ['teacher'],
    );
    // The 403 fires before any roster/grade read — no PII leaves the service.
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('lets an assigned/privileged caller read the roster', async () => {
    const { service, prisma, ownership } = makeRosterService();
    const result = await service.getAssessmentRoster('a1', 't1', {
      userId: 'owner',
      roles: ['admin'],
    });
    expect(result.students).toEqual([]);
    expect(ownership.assertCanImport).toHaveBeenCalledWith(
      'cls1',
      'subj1',
      't1',
      'owner',
      ['admin'],
    );
    expect(prisma.student_enrollments.findMany).toHaveBeenCalledTimes(1);
  });
});

import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GradesAssessmentsService } from './grades-assessments.service';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

// The BP-GRADE-DRAFT-001 grant is held here; it is proven against a
// predicate-applying fake in grades-write-authority.FR-004.spec.ts. This suite
// pins the import error text after it.
jest.mock('./grades-write-authority.helper', () => ({
  assertGradeDraftsAuthorable: jest.fn().mockResolvedValue(undefined),
}));

/**
 * INV-SEC-005 — the per-row messages of POST /grades/assessments/:id/import are
 * the body of a 201, so the global HttpExceptionFilter never sees them and
 * cannot redact. Echoing `e.message` handed the importing teacher raw Prisma
 * text: the failing query, the constraint name and the tenant_id.
 */
describe('GradesAssessmentsService.importGrades error text', () => {
  const upsert = jest.fn();
  const prisma = {
    assessments: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'a1',
        subject_id: 'sub1',
        class_section_id: 'cs1',
        term_id: 'term1',
        max_marks: 100,
      }),
    },
    classes: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-a' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: 'school-a' }]),
    },
    class_subjects: { findFirst: jest.fn() },
  } as unknown as PrismaService;
  const gradesCrud = {
    upsert,
    loadGradeRanges: jest.fn().mockResolvedValue([]),
    calculateLetterGrade: jest.fn().mockReturnValue('A'),
  } as unknown as GradesCrudService;
  const ownership = {
    assertCanImport: jest.fn().mockResolvedValue(undefined),
  } as unknown as GradesOwnershipService;

  const service = new GradesAssessmentsService(prisma, gradesCrud, ownership);
  const rows = [{ student_id: 's1', score: 80 }];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  it('does not echo a Prisma constraint error back to the importer', async () => {
    upsert.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError(
        "Invalid `prisma.grades.upsert()` invocation:\nUnique constraint failed on the fields: (`tenant_id`,`student_id`,`assessment_id`) WHERE tenant_id = 'tenant-1'",
        {
          code: 'P2002',
          clientVersion: '5.0.0',
          meta: { target: ['tenant_id', 'student_id', 'assessment_id'] },
        },
      ),
    );

    const result = await service.importGrades(
      'a1',
      rows,
      'tenant-1',
      'user-1',
      ['admin'],
    );

    expect(result.error_count).toBe(1);
    const message = result.errors[0].message;
    expect(message).not.toContain('tenant-1');
    expect(message).not.toContain('prisma.grades.upsert');
    expect(message).not.toContain('Unique constraint failed on the fields');
    // A friendly mapped line for a known client fault…
    expect(message).toMatch(/already exists/i);
    expect(result.success).toBe(false);
  });

  it('does not echo an unknown internal error either', async () => {
    upsert.mockRejectedValue(
      new Error('connect ECONNREFUSED 10.0.0.7:5432 (pooler-eu-central-1)'),
    );

    const result = await service.importGrades(
      'a1',
      rows,
      'tenant-1',
      'user-1',
      ['admin'],
    );

    expect(result.errors[0].message).toBe('Row 1 could not be imported');
    expect(result.errors[0].message).not.toContain('ECONNREFUSED');
  });

  it('still surfaces OUR domain validation text (authored to be client-safe)', async () => {
    upsert.mockRejectedValue(
      new DomainException(
        ErrorCode.GRADE_OUT_OF_RANGE,
        'Score 120 must be between 0 and 100',
      ),
    );

    const result = await service.importGrades(
      'a1',
      rows,
      'tenant-1',
      'user-1',
      ['admin'],
    );

    expect(result.errors[0].message).toBe(
      'Score 120 must be between 0 and 100',
    );
  });

  it('numbers the failing row so the importer can still fix their file', async () => {
    upsert
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(undefined);

    const result = await service.importGrades(
      'a1',
      [
        { student_id: 's1', score: 80 },
        { student_id: 's2', score: 70 },
        { student_id: 's3', score: 60 },
      ],
      'tenant-1',
      'user-1',
      ['admin'],
    );

    expect(result.imported_count).toBe(2);
    expect(result.errors).toEqual([
      { row: 2, message: 'Row 2 could not be imported' },
    ]);
  });
});

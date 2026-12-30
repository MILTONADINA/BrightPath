import { ForbiddenException } from '@nestjs/common';
import {
  assertScoreWithinBounds,
  buildImportResult,
  upsertImportedGrade,
  type ImportContext,
} from './grades-import.helper';
import { GradesCrudService } from './grades-crud.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesUpsertService } from './grades-upsert.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { assessments as Assessment } from '@prisma/client';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

// ---------------------------------------------------------------------------
// HIGH: assessment grade import silently imported 0 rows for privileged callers
// ---------------------------------------------------------------------------
// GradesAssessmentsService.importGrades authorizes ONCE with the caller's real
// roles, but the per-row write goes through GradesCrudService.upsert, which
// re-runs object-level authorization (scopeAndAuthorizeGradeWrites ->
// GradesOwnershipService.assertCanImportMany). The helper used to call
// `gradesCrud.upsert(dto, userId)` with NO roles, so every row authorized as
// `roles === undefined` -> not privileged(), not isHodDeptBound() -> fell
// through to `class_subjects.findFirst({ teacher_id: userId })` -> Forbidden for
// an ADMIN caller. The loop swallowed all N throws -> 201 { success: true,
// imported_count: 0 }.
//
// These tests wire the REAL GradesCrudService + REAL GradesOwnershipService
// (only Prisma / the terminal upsert writer are mocked) so the authorization
// chain that actually broke is exercised end to end.

const ASSESSMENT = {
  id: 'a1',
  tenant_id: 't1',
  subject_id: 'sub1',
  class_section_id: 'cs1',
  term_id: 'term1',
  max_marks: 100,
} as unknown as Assessment;

function buildHarness(opts: { teacherAssigned?: boolean } = {}) {
  const upsertWriter = jest.fn().mockResolvedValue({ id: 'g1' });

  const prisma = staffedAt(
    {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([{ id: 's1' }]),
      },
      subjects: {
        findMany: jest.fn().mockResolvedValue([{ id: 'sub1' }]),
      },
      assessments: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'a1',
            max_marks: 100,
            subject_id: 'sub1',
            term_id: 'term1',
            // Legacy name: this FK points to the parent classes.id.
            class_section_id: 'cs1',
          },
        ]),
      },
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue([
          {
            student_id: 's1',
            class_section_id: 'sec1',
            term_id: 'term1',
            class_sections: {
              classes: { organization_id: 'school-1' },
              class_id: 'cs1',
            },
          },
        ]),
      },
      class_sections: {
        findMany: jest.fn().mockResolvedValue([{ id: 'sec1' }]),
        findFirst: jest.fn().mockResolvedValue({
          id: 'sec1',
          class_id: 'cs1',
          classes: { organization_id: null },
          programs: null,
        }),
      },
      user_roles: {
        findMany: jest.fn().mockImplementation(({ where }: any) => {
          const userId = where.user_id;
          return [
            {
              role: userId === 'teacher-user' ? 'teacher' : 'admin',
              organization_id: null,
            },
            { role: 'principal', organization_id: null },
            { role: 'exam_officer', organization_id: null },
            { role: 'owner', organization_id: null },
            { role: 'school_admin', organization_id: null },
          ];
        }),
      },
      terms: {
        findMany: jest.fn().mockResolvedValue([{ id: 'term1' }]),
      },
      // The admin caller is NOT the assigned teacher of sec1/sub1 — this is the
      // lookup that produced the bogus Forbidden.
      class_subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue(opts.teacherAssigned ? { id: 'cs-sub-1' } : null),
        findMany: jest.fn().mockResolvedValue(
          opts.teacherAssigned
            ? [
                {
                  class_section_id: 'sec1',
                  subject_id: 'sub1',
                  class_sections: {
                    classes: { organization_id: 'school-1' },
                    id: 'sec1',
                    class_id: 'cs1',
                  },
                  subjects: { id: 'sub1' },
                },
              ]
            : [],
        ),
      },
      classes: { findFirst: jest.fn().mockResolvedValue(null) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      timetable_entries: { findMany: jest.fn().mockResolvedValue([]) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    },
    'school-1',
  ) as unknown as PrismaService;

  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const ownership = new GradesOwnershipService(
    prisma,
    audit as unknown as AuditService,
  );
  const crud = new GradesCrudService(
    prisma,
    audit as unknown as AuditService,
    { upsert: upsertWriter } as unknown as GradesUpsertService,
    ownership,
  );
  return { prisma, crud, upsertWriter };
}

function ctxFor(roles?: string[], userId = 'admin-user'): ImportContext {
  return {
    assessment: ASSESSMENT,
    tenantId: 't1',
    userId,
    gradeRanges: null,
    roles,
  };
}

describe('grades-import.helper', () => {
  describe('assertScoreWithinBounds', () => {
    it('accepts a score inside [0, maxMarks]', () => {
      expect(() => assertScoreWithinBounds(0, 100)).not.toThrow();
      expect(() => assertScoreWithinBounds(100, 100)).not.toThrow();
    });

    it('rejects a negative score and one above max_marks', () => {
      expect(() => assertScoreWithinBounds(-1, 100)).toThrow(
        'must be between 0 and 100',
      );
      expect(() => assertScoreWithinBounds(101, 100)).toThrow(
        'must be between 0 and 100',
      );
    });
  });

  describe('upsertImportedGrade role forwarding (HIGH: silent 0-row import)', () => {
    it('persists the row for an ADMIN caller (roles forwarded to the per-row upsert)', async () => {
      const { crud, upsertWriter, prisma } = buildHarness();

      await upsertImportedGrade(
        crud,
        { student_id: 's1', score: 80 },
        ctxFor(['admin']),
      );

      // Before the fix this rejected with ForbiddenException and nothing wrote.
      expect(upsertWriter).toHaveBeenCalledTimes(1);
      expect(upsertWriter).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 't1',
          student_id: 's1',
          subject_id: 'sub1',
          assessment_id: 'a1',
          class_id: 'sec1',
          term_id: 'term1',
          marks_obtained: 80,
          max_marks: 100,
        }),
        'admin-user',
      );
      // Privileged roles must short-circuit BEFORE the teacher-assignment probe.
      expect(
        (prisma as unknown as { class_subjects: { findMany: jest.Mock } })
          .class_subjects.findMany,
      ).not.toHaveBeenCalled();
    });

    it.each([['principal'], ['exam_officer'], ['owner'], ['school_admin']])(
      'persists the row for a %s caller',
      async (role) => {
        const { crud, upsertWriter } = buildHarness();
        await upsertImportedGrade(
          crud,
          { student_id: 's1', score: 55 },
          ctxFor([role]),
        );
        expect(upsertWriter).toHaveBeenCalledTimes(1);
      },
    );

    it('still refuses a plain teacher who is not assigned to the class/subject', async () => {
      const { crud, upsertWriter } = buildHarness({ teacherAssigned: false });

      await expect(
        upsertImportedGrade(
          crud,
          { student_id: 's1', score: 80 },
          ctxFor(['teacher'], 'teacher-user'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(upsertWriter).not.toHaveBeenCalled();
    });

    it('allows the assigned teacher', async () => {
      const { crud, upsertWriter } = buildHarness({ teacherAssigned: true });

      await upsertImportedGrade(
        crud,
        { student_id: 's1', score: 80 },
        ctxFor(['teacher'], 'teacher-user'),
      );
      expect(upsertWriter).toHaveBeenCalledTimes(1);
    });

    it('enforces the per-assessment ceiling before any write', async () => {
      const { crud, upsertWriter } = buildHarness();
      await expect(
        upsertImportedGrade(
          crud,
          { student_id: 's1', score: 150 },
          ctxFor(['admin']),
        ),
      ).rejects.toThrow('must be between 0 and 100');
      expect(upsertWriter).not.toHaveBeenCalled();
    });
  });

  describe('buildImportResult (HIGH: all-fail import must not report success)', () => {
    it('reports success only when every submitted row persisted', () => {
      expect(buildImportResult(2, [], 2)).toEqual({
        success: true,
        imported_count: 2,
        error_count: 0,
        errors: [],
      });
    });

    it('does NOT report success when every row failed', () => {
      const errors = [
        { row: 1, message: 'Forbidden' },
        { row: 2, message: 'Forbidden' },
      ];
      const res = buildImportResult(0, errors, 2);
      expect(res.success).toBe(false);
      expect(res.imported_count).toBe(0);
      expect(res.error_count).toBe(2);
      expect(res.errors).toBe(errors);
    });

    it('does NOT report success on a partial failure', () => {
      expect(
        buildImportResult(1, [{ row: 2, message: 'bad' }], 2).success,
      ).toBe(false);
    });

    it('an empty upload is a no-op success (nothing was submitted)', () => {
      expect(buildImportResult(0, [], 0).success).toBe(true);
    });
  });
});

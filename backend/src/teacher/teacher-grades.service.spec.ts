import { staffedAt } from './teaching-assignee.spec-helper';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TeacherGradesService } from './teacher-grades.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Assessment write-lock double: absent parents are now rejected, so every
 * requested assessment is reported live (Prisma.sql values: tenant, ...ids).
 */
async function liveAssessmentLock(sql: {
  sql?: string;
  values?: unknown[];
}): Promise<unknown[]> {
  return (sql?.sql ?? '').includes('FOR UPDATE')
    ? (sql.values ?? []).slice(1).map((id) => ({
        id,
        status: 'draft',
        max_marks: 100,
        max_marks_exact: '100',
      }))
    : [];
}

describe('TeacherGradesService.saveGrades — max_marks guard (R4-23)', () => {
  // assessment.class_section_id is a classes.id (assessments FK -> classes), NOT a
  // class_sections.id — grades/enrollments/class_subjects key off sections.
  const assessment = {
    id: 'a1',
    tenant_id: 't1',
    term_id: 'term1',
    subject_id: 'subj1',
    class_section_id: 'cls1',
    max_marks: 100,
  };

  function makeService(txImpl?: jest.Mock) {
    const prisma = staffedAt(
      {
        assessments: { findFirst: jest.fn().mockResolvedValue(assessment) },
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'cls1', organization_id: 'school-a' }),
        },
        class_sections: {
          // assessment.class_section_id is the parent classes.id (`cls1`), so
          // the section lookup must miss and the parent-class lookup must win.
          // A real section id answers with its class's school (BM-079).
          findFirst: jest
            .fn()
            .mockImplementation(({ where }: any) =>
              Promise.resolve(
                where?.id && where.id !== 'cls1'
                  ? { classes: { organization_id: 'school-a' }, programs: null }
                  : null,
              ),
            ),
        },
        user_roles: {
          findMany: jest.fn().mockResolvedValue([
            { role: 'teacher', organization_id: 'school-a' },
            { role: 'admin', organization_id: 'school-a' },
          ]),
        },
        grades: {
          upsert: jest.fn(),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        // R16-01 FK guard: saveGrades asserts every student is in-tenant first.
        // Default: all owned (echo the requested ids back).
        students: {
          findMany: jest.fn().mockImplementation(({ where }: any) => {
            const ids = where.id?.in ?? [];
            return Promise.resolve(ids.map((id: string) => ({ id })));
          }),
        },
        // Authz resolves the caller's taught section under the assessment's class.
        // Default: caller is assigned → resolves to sec1.
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ class_section_id: 'sec1' }),
          findMany: jest.fn().mockResolvedValue([
            {
              class_section_id: 'sec1',
              subject_id: 'subj1',
              class_sections: {
                id: 'sec1',
                class_id: 'cls1',
                classes: { organization_id: 'school-a' },
              },
              subjects: { id: 'subj1' },
            },
          ]),
        },
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        timetable_entries: { findMany: jest.fn().mockResolvedValue([]) },
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        // Section resolution: every requested student is enrolled in sec1 by default.
        student_enrollments: {
          findMany: jest.fn().mockImplementation(({ where }: any) => {
            const ids = where.student_id?.in ?? [];
            return Promise.resolve(
              ids.map((id: string) => ({
                student_id: id,
                class_section_id: 'sec1',
                term_id: 'term1',
                class_sections: {
                  class_id: 'cls1',
                  classes: { organization_id: 'school-a' },
                },
              })),
            );
          }),
        },
        $queryRaw: jest.fn().mockImplementation(liveAssessmentLock),
        $transaction:
          txImpl ??
          jest.fn(async (fn: any) =>
            typeof fn === 'function' ? fn(prisma) : Promise.all(fn),
          ),
      },
      'school-a',
    ) as any;
    // Object-level authz helper (R88 parity with importGrades). Default: allow.
    const ownership = {
      assertCanImport: jest.fn().mockResolvedValue(undefined),
    } as any;
    const audit = { log: jest.fn() };
    return {
      service: new TeacherGradesService(
        prisma,
        ownership,
        audit as unknown as AuditService,
      ),
      prisma,
      ownership,
      audit,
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
        ['teacher'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_OUT_OF_RANGE });
    // Guard runs before any write is attempted.
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects saving into an assessment already released to learners', async () => {
    const { service, prisma } = makeService();
    prisma.$queryRaw.mockResolvedValue([{ id: 'a1', status: 'released' }]);

    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 'student-release-tag', marks: 90 }],
        'teacher1',
        't1',
        ['teacher'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_LOCKED });
    expect(prisma.grades.upsert).not.toHaveBeenCalled();
  });

  it('throws a DomainException (HTTP 400 mapped) not a silent persist', async () => {
    const { service } = makeService();
    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 101 }],
        'teacher1',
        't1',
        ['teacher'],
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
      ['teacher'],
    );
    expect(result).toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  // SECURITY/audit (R43): the highest-frequency grade-write surface must leave a
  // tamper-evident audit entry (parity with every other grade write path). A
  // successful save logs one 'save' UPDATE naming the assessment + student count.
  it('writes a grade-save audit entry after a successful persist', async () => {
    const { service, audit } = makeService();
    await service.saveGrades(
      'a1',
      [
        { student_id: 's1', marks: 90 },
        { student_id: 's2', marks: 100 },
      ],
      'teacher1',
      't1',
      ['teacher'],
    );
    expect(audit.log).toHaveBeenCalledTimes(1);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't1',
        userId: 'teacher1',
        action: 'UPDATE',
        resourceType: 'Grade',
        changes: expect.objectContaining({
          operation: 'save',
          assessmentId: 'a1',
          count: 2,
        }),
      }),
    );
  });

  // A rejected save (marks out of range) must NOT write an audit entry — the
  // trail records real persists only, not attempts that never touched the DB.
  it('does not write an audit entry when the save is rejected', async () => {
    const { service, audit } = makeService();
    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 150 }],
        'teacher1',
        't1',
        ['teacher'],
      ),
    ).rejects.toBeTruthy();
    expect(audit.log).not.toHaveBeenCalled();
  });

  // The write must stamp grades.class_section_id with the class_sections.id the
  // student is enrolled in — NOT the assessment's classes.id ('cls1'), which
  // would violate the grades.class_section_id FK and never persist.
  it('stamps grades.class_section_id with the enrolled section, not the classes.id', async () => {
    const { service, prisma, ownership } = makeService();
    await service.saveGrades(
      'a1',
      [{ student_id: 's1', marks: 90 }],
      'teacher1',
      't1',
      ['teacher'],
    );
    // Canonical assessment ownership proves the parent class/subject relation;
    // the legacy section-id adapter is no longer part of this call chain.
    expect(ownership.assertCanImport).not.toHaveBeenCalled();
    const upsertArg = prisma.grades.upsert.mock.calls[0][0];
    expect(upsertArg.create.class_section_id).toBe('sec1');
  });

  it('uses the exact assessment-term section instead of a null-term fallback', async () => {
    const { service, prisma } = makeService();
    prisma.class_subjects.findMany.mockResolvedValue([
      {
        class_section_id: 'current-section',
        subject_id: 'subj1',
        class_sections: {
          id: 'current-section',
          class_id: 'cls1',
          classes: { organization_id: 'school-a' },
        },
        subjects: { id: 'subj1' },
      },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 's1',
        class_section_id: 'current-section',
        term_id: 'term1',
        class_sections: {
          class_id: 'cls1',
          classes: { organization_id: 'school-a' },
        },
      },
      {
        student_id: 's1',
        class_section_id: 'legacy-section',
        term_id: null,
        class_sections: {
          class_id: 'cls1',
          classes: { organization_id: 'school-a' },
        },
      },
    ]);

    await service.saveGrades(
      'a1',
      [{ student_id: 's1', marks: 90 }],
      'teacher1',
      't1',
      ['teacher'],
    );

    const upsertArg = prisma.grades.upsert.mock.calls[0][0];
    expect(upsertArg.create.class_section_id).toBe('current-section');
  });

  it('rejects a student outside the teacher exact assigned section before writing', async () => {
    const { service, prisma } = makeService();
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 's1',
        class_section_id: 'other-section',
        term_id: 'term1',
        class_sections: {
          class_id: 'cls1',
          classes: { organization_id: 'school-a' },
        },
      },
    ]);

    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 90 }],
        'teacher1',
        't1',
        ['teacher'],
      ),
    ).rejects.toThrow(
      new ForbiddenException(
        'One or more students are outside your assigned class section',
      ),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.grades.upsert).not.toHaveBeenCalled();
  });

  // A student with no live section under the class can't be graded: fail closed
  // with STUDENT_NOT_ENROLLED before any partial write.
  it('rejects a student with no live section under the class and never writes', async () => {
    const { service, prisma } = makeService();
    prisma.student_enrollments.findMany.mockResolvedValue([]);
    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 50 }],
        'teacher1',
        't1',
        ['teacher'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.STUDENT_NOT_ENROLLED });
    // The shared section resolver rejects before the Serializable transaction;
    // the invariant is that NO grade is written.
    expect(prisma.grades.upsert).not.toHaveBeenCalled();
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
        ['teacher'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_TENANT_MISMATCH });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.grades.upsert).not.toHaveBeenCalled();
  });

  // SECURITY (object-level authz, R88 parity with importGrades): a non-owner
  // teacher (not assigned to the class+subject) must get 403 and NEVER write.
  it('rejects a non-owner teacher (assertCanImport throws) with no write', async () => {
    const { service, prisma, ownership } = makeService();
    prisma.class_subjects.findFirst.mockResolvedValue(null); // teacher not assigned
    prisma.class_subjects.findMany.mockResolvedValue([]);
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
    // The canonical assessment relationship guard denies before the legacy
    // grade-ownership adapter can run.
    expect(ownership.assertCanImport).not.toHaveBeenCalled();
    // 403 fires before the tenant FK guard and the transaction.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.grades.upsert).not.toHaveBeenCalled();
  });

  // Privileged caller: bypasses class_subjects (may not be assigned) and persists.
  it('allows the privileged caller to persist despite no class_subjects row', async () => {
    const { service, prisma, ownership } = makeService();
    prisma.class_subjects.findFirst.mockResolvedValue(null);
    const result = await service.saveGrades(
      'a1',
      [{ student_id: 's1', marks: 80 }],
      'owner-teacher',
      't1',
      ['admin'],
    );
    expect(result).toEqual({ success: true });
    expect(ownership.assertCanImport).not.toHaveBeenCalled();
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});

// SECURITY (object-level authz, R88 parity with getClassGrades/saveGrades): the
// roster read exposes student names + admission numbers + per-student marks, so a
// plain teacher must only see the roster of a (class, subject) they teach — not
// any in-tenant assessment (cross-class / cross-subject IDOR).
describe('TeacherGradesService.getAssessmentRoster — object-level auth', () => {
  const assessment = {
    class_section_id: 'cls1',
    subject_id: 'subj1',
    term_id: 'term1',
  };

  function makeRosterService() {
    const prisma = staffedAt(
      {
        assessments: { findFirst: jest.fn().mockResolvedValue(assessment) },
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'cls1', organization_id: 'school-a' }),
        },
        class_sections: { findFirst: jest.fn().mockResolvedValue(null) },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'teacher', organization_id: 'school-a' },
            ]),
        },
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ class_section_id: 'sec1' }),
          findMany: jest.fn().mockResolvedValue([
            {
              class_section_id: 'sec1',
              subject_id: 'subj1',
              class_sections: {
                id: 'sec1',
                class_id: 'cls1',
                classes: { organization_id: 'school-a' },
              },
              subjects: { id: 'subj1' },
            },
          ]),
        },
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        timetable_entries: { findMany: jest.fn().mockResolvedValue([]) },
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
        grades: { findMany: jest.fn().mockResolvedValue([]) },
      },
      'school-a',
    ) as any;
    const ownership = {
      assertCanImport: jest.fn().mockResolvedValue(undefined),
    } as any;
    return {
      service: new TeacherGradesService(prisma, ownership, {
        log: jest.fn(),
      } as unknown as AuditService),
      prisma,
      ownership,
    };
  }

  it('403s a teacher not assigned to the (class, subject) and reads no roster', async () => {
    const { service, prisma, ownership } = makeRosterService();
    prisma.class_subjects.findFirst.mockResolvedValue(null); // not assigned
    prisma.class_subjects.findMany.mockResolvedValue([]);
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
    expect(ownership.assertCanImport).not.toHaveBeenCalled();
    // The 403 fires before any roster/grade read — no PII leaves the service.
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('skips the per-teacher class_subjects lookup for a caller-less (service) read', async () => {
    const { service, prisma, ownership } = makeRosterService();
    const result = await service.getAssessmentRoster('a1', 't1');
    // No userId → the canonical relationship guard short-circuits for this
    // internal read and never consults either relationship table.
    expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
    expect(ownership.assertCanImport).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.findMany).toHaveBeenCalledTimes(1);
    expect(result.students).toEqual([]);
  });

  it('lets an assigned teacher read the roster, querying enrollments by class relation', async () => {
    const { service, prisma, ownership } = makeRosterService();
    prisma.student_enrollments.findMany
      .mockResolvedValueOnce([{ id: 'e1', student_id: 's1', term_id: 'term1' }])
      .mockResolvedValueOnce([
        {
          id: 'e1',
          student_id: 's1',
          students: {
            admission_number: 'ADM1',
            profiles: { full_name: 'Ada' },
          },
        },
      ]);

    const result = await service.getAssessmentRoster('a1', 't1', {
      userId: 'teacher1',
      roles: ['teacher'],
    });

    expect(ownership.assertCanImport).not.toHaveBeenCalled();
    // Enrollments are filtered via the class relation and the exact section
    // assigned to this teacher, not every section under the parent class.
    const query = prisma.student_enrollments.findMany.mock.calls[0][0];
    const where = query.where;
    expect(where.class_sections).toEqual({
      tenant_id: 't1',
      class_id: 'cls1',
    });
    expect(where.class_section_id).toEqual({ in: ['sec1'] });
    expect(where.OR).toEqual([{ term_id: 'term1' }, { term_id: null }]);
    expect(query.take).toBe(100);
    expect(result.students).toEqual([
      {
        id: 'e1',
        student_id: 's1',
        name: 'Ada',
        admission_number: 'ADM1',
        marks: undefined,
        grade: undefined,
      },
    ]);
  });
});

// F1088: CreateTeacherAssessmentDto (dto/create-teacher-assessment.dto.ts:57-63)
// marks term_id @IsOptional, and TeacherAssessmentsService persists it as-is with
// no default. getAssessmentRoster used to answer such an assessment with
// `{ students: [], hasMore: false, nextCursor: null }` — indistinguishable from a
// class with nobody enrolled — while saveGrades rejected the identical row.
describe('TeacherGradesService.getAssessmentRoster — incomplete assessment (F1088)', () => {
  function makeService(assessment: unknown) {
    const prisma = staffedAt(
      {
        assessments: { findFirst: jest.fn().mockResolvedValue(assessment) },
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ class_section_id: 'sec1' }),
          findMany: jest.fn().mockResolvedValue([{ class_section_id: 'sec1' }]),
        },
        student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
        grades: { findMany: jest.fn().mockResolvedValue([]) },
      },
      'school-a',
    ) as any;
    const ownership = {
      assertCanImport: jest.fn().mockResolvedValue(undefined),
    } as any;
    return {
      service: new TeacherGradesService(prisma, ownership, {
        log: jest.fn(),
      } as unknown as AuditService),
      prisma,
    };
  }

  it('rejects a term-less assessment instead of returning an empty roster', async () => {
    const { service, prisma } = makeService({
      class_section_id: 'cls1',
      subject_id: 'subj1',
      term_id: null,
    });

    await expect(service.getAssessmentRoster('a1', 't1')).rejects.toThrow(
      new NotFoundException('Assessment missing required fields'),
    );
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('rejects a class-less assessment instead of returning an empty roster', async () => {
    const { service } = makeService({
      class_section_id: null,
      subject_id: 'subj1',
      term_id: 'term1',
    });

    await expect(service.getAssessmentRoster('a1', 't1')).rejects.toThrow(
      new NotFoundException('Assessment missing required fields'),
    );
  });

  it('404s an assessment that does not exist in this tenant', async () => {
    const { service } = makeService(null);

    await expect(service.getAssessmentRoster('a1', 't1')).rejects.toThrow(
      new NotFoundException('Assessment not found'),
    );
  });

  it('still returns an empty roster for a COMPLETE assessment whose class is empty', async () => {
    const { service, prisma } = makeService({
      class_section_id: 'cls1',
      subject_id: 'subj1',
      term_id: 'term1',
    });

    const result = await service.getAssessmentRoster('a1', 't1');

    expect(result).toEqual({ students: [], hasMore: false, nextCursor: null });
    // A genuinely empty class is a real read, not a short-circuit.
    expect(prisma.student_enrollments.findMany).toHaveBeenCalledTimes(1);
  });
});

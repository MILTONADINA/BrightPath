/**
 * C11 attack specs for the grade WRITE guard (grades-tenant-guard.ts
 * scopeAndAuthorizeGradeWrites -> GradesOwnershipService.assertCanImportMany).
 *
 *   AZ-033  a teacher writes grades for a class or subject they do not teach
 *           (same school, sibling school, expired assignment, mixed bulk).
 *   AZ-050  a NEW grade is written for a soft-deleted (withdrawn) learner.
 *
 * Real GradesCrudService + real GradesOwnershipService over a predicate-applying
 * fake Prisma. The write itself (GradesUpsertService / prisma.grades.create) is a
 * spy: the secure outcome is "refused AND nothing written". The assessment
 * canonicalization is a pass-through so each refusal is attributable to the
 * guard under test, not to a missing enrolment.
 */
import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { GradesCrudService } from './grades-crud.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesUpsertService } from './grades-upsert.service';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

jest.mock('./grades-assessment-context.helper', () => ({
  canonicalizeAssessmentGradeRefs: jest.fn(async () => undefined),
}));

const T = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const SEC_A1 = 'sec-a1';
const SEC_A2 = 'sec-a2';
const SEC_B1 = 'sec-b1';
const MATHS = 'subj-maths';
const PHYS = 'subj-phys';
const TEACHER = 'teacher-a@example.test';
const LEARNER = 'learner-live';
const WITHDRAWN = 'learner-withdrawn';

type Row = Record<string, unknown>;
type InWhere = { id?: { in: string[] } | string; tenant_id?: string };

interface Seed {
  roles: Row[];
  classSubjects: Row[];
}

function makeDb(seed: Seed) {
  const sections: Record<string, string> = {
    [SEC_A1]: SCHOOL_A,
    [SEC_A2]: SCHOOL_A,
    [SEC_B1]: SCHOOL_B,
  };
  const students: Row[] = [
    { id: LEARNER, tenant_id: T, deleted_at: null },
    { id: WITHDRAWN, tenant_id: T, deleted_at: new Date('2026-11-01') },
  ];
  const historicGrade = {
    id: 'g-history',
    student_id: WITHDRAWN,
    marks_obtained: 71,
    deleted_at: null,
  };
  const tenantIds = (ids: string[]) => ({
    findMany: jest.fn(async ({ where }: { where: InWhere }) => {
      const wanted = (where.id as { in: string[] }).in;
      return where.tenant_id === T
        ? wanted.filter((id) => ids.includes(id)).map((id) => ({ id }))
        : [];
    }),
  });
  const sectionScopeOk = (sectionId: string, scope: Row | undefined) => {
    const or = (scope?.OR ?? null) as
      { classes?: { organization_id: { in: string[] } } }[] | null;
    if (!or) return true;
    const allowed = or.flatMap((c) => c.classes?.organization_id.in ?? []);
    return allowed.includes(sections[sectionId]);
  };
  const db = {
    historicGrade,
    profiles: {
      findUnique: jest.fn(async () => ({ tenant_id: T })),
    },
    students: {
      findMany: jest.fn(
        async ({ where }: { where: InWhere & { deleted_at?: null } }) => {
          const wanted = (where.id as { in: string[] }).in;
          return students
            .filter(
              (s) =>
                wanted.includes(s.id as string) &&
                s.tenant_id === where.tenant_id &&
                // The guard's predicate is honoured, never assumed.
                (!('deleted_at' in where) || s.deleted_at === null),
            )
            .map((s) => ({ id: s.id }));
        },
      ),
    },
    subjects: tenantIds([MATHS, PHYS]),
    terms: tenantIds(['term-1']),
    assessments: {
      findMany: jest.fn(async ({ where }: { where: InWhere }) =>
        (where.id as { in: string[] }).in.map((id) => ({
          id,
          max_marks: 100,
        })),
      ),
    },
    class_sections: {
      ...tenantIds(Object.keys(sections)),
      findFirst: jest.fn(async ({ where }: { where: InWhere }) => {
        const id = where.id as string;
        return where.tenant_id === T && sections[id]
          ? {
              id,
              class_id: `class-of-${id}`,
              classes: { organization_id: sections[id] },
              programs: null,
            }
          : null;
      }),
    },
    classes: { findFirst: jest.fn(async () => null) },
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: { user_id: string } }) =>
        seed.roles.filter((r) => r.user_id === where.user_id),
      ),
    },
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
    },
    staff: { findFirst: jest.fn(async () => null) },
    timetable_entries: { findMany: jest.fn(async () => []) },
    hod_assignments: { findMany: jest.fn(async () => []) },
    class_subjects: {
      findMany: jest.fn(
        async ({
          where,
        }: {
          where: {
            tenant_id: string;
            teacher_id: string;
            class_sections?: Row;
            OR: Row[];
          };
        }) => {
          const today = (where.OR[1] as { effective_to: { gte: Date } })
            .effective_to.gte;
          return seed.classSubjects
            .filter(
              (cs) =>
                cs.tenant_id === where.tenant_id &&
                cs.teacher_id === where.teacher_id &&
                sectionScopeOk(
                  cs.class_section_id as string,
                  where.class_sections,
                ) &&
                (cs.effective_to === null ||
                  (cs.effective_to as Date) >= today),
            )
            .map((cs) => ({
              class_section_id: cs.class_section_id,
              subject_id: cs.subject_id,
              class_sections: {
                id: cs.class_section_id,
                class_id: `class-of-${String(cs.class_section_id)}`,
                classes: {
                  organization_id: sections[cs.class_section_id as string],
                },
                programs: null,
              },
              subjects: { id: cs.subject_id },
            }));
        },
      ),
    },
    grades: {
      create: jest.fn(),
      findFirst: jest.fn(async () => historicGrade),
    },
  };
  staffedAt(db, SCHOOL_A, SCHOOL_B);
  return db;
}

function dto(over: Partial<CreateGradeDto> = {}): CreateGradeDto {
  return Object.assign(new CreateGradeDto(), {
    tenant_id: T,
    student_id: LEARNER,
    subject_id: MATHS,
    assessment_id: 'assess-1',
    class_id: SEC_A1,
    term_id: 'term-1',
    marks_obtained: 60,
    max_marks: 100,
    ...over,
  });
}

const teacherAtA = {
  user_id: TEACHER,
  role: 'teacher',
  organization_id: SCHOOL_A,
};
const assignedMathsA1 = {
  tenant_id: T,
  teacher_id: TEACHER,
  class_section_id: SEC_A1,
  subject_id: MATHS,
  effective_to: null,
};

async function build(seed: Seed) {
  const db = makeDb(seed);
  const audit = { record: jest.fn(), log: jest.fn() };
  const upsertService = {
    upsert: jest.fn(async () => ({ id: 'g-new' })),
    bulkUpsert: jest.fn(async () => ({ created: 1 })),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      GradesCrudService,
      GradesOwnershipService,
      { provide: PrismaService, useValue: db },
      { provide: AuditService, useValue: audit },
      { provide: GradesUpsertService, useValue: upsertService },
    ],
  }).compile();
  return { db, crud: moduleRef.get(GradesCrudService), upsertService };
}

const nothingWritten = (
  db: ReturnType<typeof makeDb>,
  upsertService: { upsert: jest.Mock; bulkUpsert: jest.Mock },
) => {
  expect(upsertService.upsert).not.toHaveBeenCalled();
  expect(upsertService.bulkUpsert).not.toHaveBeenCalled();
  expect(db.grades.create).not.toHaveBeenCalled();
};

describe('C11 AZ-033: grade writes are bound to the live class+subject assignment', () => {
  it('AZ-033: the assigned teacher still writes (upsert and bulk-upsert)', async () => {
    const { crud, upsertService } = await build({
      roles: [teacherAtA],
      classSubjects: [assignedMathsA1],
    });
    await expect(crud.upsert(dto(), TEACHER, ['teacher'])).resolves.toEqual({
      id: 'g-new',
    });
    await crud.bulkUpsert([dto(), dto()], TEACHER, ['teacher']);
    expect(upsertService.upsert).toHaveBeenCalledTimes(1);
    expect(upsertService.bulkUpsert).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another class in the same school', { class_id: SEC_A2 }],
    ['another subject in the taught class', { subject_id: PHYS }],
  ])(
    'AZ-033: a teacher writing %s is refused 403 with no write (create, upsert, bulk-upsert)',
    async (_label, over) => {
      const { db, crud, upsertService } = await build({
        roles: [teacherAtA],
        classSubjects: [assignedMathsA1],
      });
      for (const write of [
        () => crud.create(dto(over), TEACHER, ['teacher']),
        () => crud.upsert(dto(over), TEACHER, ['teacher']),
        () => crud.bulkUpsert([dto(over)], TEACHER, ['teacher']),
      ]) {
        await expect(write()).rejects.toBeInstanceOf(ForbiddenException);
      }
      nothingWritten(db, upsertService);
    },
  );

  it('AZ-033: a teacher writing into a sibling school class is refused 403 with no write', async () => {
    const { db, crud, upsertService } = await build({
      roles: [teacherAtA],
      // Even a class_subjects row naming the sibling-school section does not
      // help: the teacher holds no role row in school B.
      classSubjects: [
        assignedMathsA1,
        { ...assignedMathsA1, class_section_id: SEC_B1 },
      ],
    });
    await expect(
      crud.upsert(dto({ class_id: SEC_B1 }), TEACHER, ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    nothingWritten(db, upsertService);
  });

  it('AZ-033: an expired assignment denies with the same role and tenant (FR-004)', async () => {
    const { db, crud, upsertService } = await build({
      roles: [teacherAtA],
      classSubjects: [
        { ...assignedMathsA1, effective_to: new Date('2020-01-01') },
      ],
    });
    await expect(
      crud.upsert(dto(), TEACHER, ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    nothingWritten(db, upsertService);
  });

  it('AZ-033: one foreign row refuses the whole bulk batch before any write', async () => {
    const { db, crud, upsertService } = await build({
      roles: [teacherAtA],
      classSubjects: [assignedMathsA1],
    });
    await expect(
      crud.bulkUpsert(
        [dto(), dto({ student_id: LEARNER, class_id: SEC_A2 })],
        TEACHER,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    nothingWritten(db, upsertService);
  });
});

describe('C11 AZ-050: no NEW grade for a soft-deleted learner', () => {
  it.each([
    ['create', 'create'],
    ['upsert', 'upsert'],
    ['bulk-upsert', 'bulkUpsert'],
  ] as const)(
    'AZ-050: %s for a withdrawn learner is refused (tenant mismatch, 403) with no write',
    async (_label, method) => {
      const { db, crud, upsertService } = await build({
        roles: [teacherAtA],
        classSubjects: [assignedMathsA1],
      });
      const row = dto({ student_id: WITHDRAWN });
      const call =
        method === 'bulkUpsert'
          ? crud.bulkUpsert([row], TEACHER, ['teacher'])
          : crud[method](row, TEACHER, ['teacher']);
      const refusal = await call.catch((e: unknown) => e);
      expect(refusal).toBeInstanceOf(DomainException);
      expect((refusal as DomainException).code).toBe(
        ErrorCode.AUTH_TENANT_MISMATCH,
      );
      nothingWritten(db, upsertService);
    },
  );

  it('AZ-050: a withdrawn learner hidden in a mixed bulk refuses the whole batch; history is untouched', async () => {
    const { db, crud, upsertService } = await build({
      roles: [teacherAtA],
      classSubjects: [assignedMathsA1],
    });
    await expect(
      crud.bulkUpsert([dto(), dto({ student_id: WITHDRAWN })], TEACHER, [
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(DomainException);
    nothingWritten(db, upsertService);
    // Academic history is retained by design: the refusal neither deletes nor
    // edits the withdrawn learner's existing grade.
    expect(db.historicGrade).toEqual({
      id: 'g-history',
      student_id: WITHDRAWN,
      marks_obtained: 71,
      deleted_at: null,
    });
  });

  it('AZ-050: the same live learner is still writable (the refusal is specific)', async () => {
    const { crud, upsertService } = await build({
      roles: [teacherAtA],
      classSubjects: [assignedMathsA1],
    });
    await crud.upsert(dto(), TEACHER, ['teacher']);
    expect(upsertService.upsert).toHaveBeenCalledTimes(1);
  });
});

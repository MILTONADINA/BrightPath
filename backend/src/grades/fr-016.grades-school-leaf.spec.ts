import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { upsertOneGrade } from './grade-upsert-one.helper';
import { resolveGradeRowOrganization } from './grades-row-organization.helper';
import { GradesCrudService } from './grades-crud.service';
import { GradesReadsService } from './grades-reads.service';

/**
 * FR-016 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): grade rows carry the school
 * leaf and every read/write predicates tenant AND leaf.
 *
 * Row status: grades + assessments are scoped in this slice; the legacy
 * attendance tables carry the leaf since 20261126130000 (proof:
 * src/attendance/FR-016.legacy-attendance-leaf.spec.ts).
 */
describe('INV-TENANCY-001 FR-016 (grades carry and enforce the school leaf; the legacy attendance tables do since 20261126130000) grade rows carry the school leaf', () => {
  const TENANT = 'tenant-1';
  const SCHOOL_A = 'school-a';
  const SCHOOL_B = 'school-b';
  const SECTION_A = 'section-a';
  const ASSESSMENT_A = 'assessment-a';
  const ADMIN_A = 'admin-a';

  interface GradeRow {
    id: string;
    tenant_id: string;
    organization_id: string | null;
    deleted_at: Date | null;
    verified_at: Date | null;
    assessment_id: string;
    students?: { deleted_at: Date | null };
    assessments?: { deleted_at: Date | null };
  }

  function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
  }

  function scalarMatch(
    value: string | Date | null,
    condition: unknown,
  ): boolean {
    if (condition === null) return value === null;
    if (typeof condition === 'string') return value === condition;
    if (condition instanceof Date) return value === condition;
    if (isRecord(condition) && Array.isArray(condition.in)) {
      return condition.in.includes(value);
    }
    return true;
  }

  /**
   * A minimal Postgres-faithful interpreter for the predicate shape the
   * service actually sends. Unknown keys are unconstrained; nothing here
   * assumes what the implementation "should" produce.
   */
  function matches(where: unknown, row: GradeRow): boolean {
    if (!isRecord(where)) return true;
    return Object.entries(where).every(([key, condition]) => {
      if (key === 'OR') {
        return (
          Array.isArray(condition) &&
          condition.some((branch) => matches(branch, row))
        );
      }
      if (key === 'AND') {
        return (
          Array.isArray(condition) &&
          condition.every((branch) => matches(branch, row))
        );
      }
      if (key === 'students' || key === 'assessments') {
        const relation = key === 'students' ? row.students : row.assessments;
        return isRecord(condition) && 'deleted_at' in condition
          ? (relation?.deleted_at ?? null) === condition.deleted_at
          : true;
      }
      switch (key) {
        case 'id':
          return scalarMatch(row.id, condition);
        case 'tenant_id':
          return scalarMatch(row.tenant_id, condition);
        case 'organization_id':
          return scalarMatch(row.organization_id, condition);
        case 'deleted_at':
          return scalarMatch(row.deleted_at, condition);
        case 'verified_at':
          return scalarMatch(row.verified_at, condition);
        default:
          return true;
      }
    });
  }

  it('records the school leaf on a new grade row', async () => {
    const created: Array<Record<string, unknown>> = [];
    const tx = {
      $queryRaw: jest.fn(async () => [
        {
          id: ASSESSMENT_A,
          status: 'draft',
          max_marks: 100,
          max_marks_exact: '100',
        },
      ]),
      class_sections: {
        findFirst: jest.fn(async () => ({
          classes: { organization_id: SCHOOL_A },
          programs: null,
        })),
      },
      grades: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          created.push(data);
          return { id: 'grade-new', ...data };
        }),
      },
    };
    const dto: CreateGradeDto = {
      tenant_id: TENANT,
      student_id: 'student-a',
      subject_id: 'subject-a',
      assessment_id: ASSESSMENT_A,
      class_id: SECTION_A,
      term_id: 'term-a',
      marks_obtained: 88,
      max_marks: 100,
      letter_grade: 'A',
    };

    const organizationId = await resolveGradeRowOrganization(
      tx,
      TENANT,
      SECTION_A,
    );
    await upsertOneGrade(tx as never, dto, ADMIN_A, 100, organizationId);

    expect(created).toHaveLength(1);
    expect(created[0].organization_id).toBe(SCHOOL_A);
    expect(tx.class_sections.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: SECTION_A, tenant_id: TENANT },
      }),
    );
  });

  it("never returns school B's grade to a school A reader in the same tenant", async () => {
    const rows: GradeRow[] = [
      {
        id: 'grade-a',
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        deleted_at: null,
        verified_at: null,
        assessment_id: ASSESSMENT_A,
        students: { deleted_at: null },
        assessments: { deleted_at: null },
      },
      {
        id: 'grade-b',
        tenant_id: TENANT,
        organization_id: SCHOOL_B,
        deleted_at: null,
        verified_at: null,
        assessment_id: 'assessment-b',
        students: { deleted_at: null },
        assessments: { deleted_at: null },
      },
    ];
    const prisma = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: 'admin', organization_id: SCHOOL_A },
        ]),
      },
      grades: {
        findMany: jest.fn(
          async (args: { where: Prisma.gradesWhereInput; take: number }) =>
            rows.filter((row) => matches(args.where, row)).slice(0, args.take),
        ),
        count: jest.fn(
          async (args: { where: Prisma.gradesWhereInput }) =>
            rows.filter((row) => matches(args.where, row)).length,
        ),
      },
    };
    const service = new GradesReadsService(prisma as never);

    const page = await service.findAll(
      TENANT,
      {},
      {
        userId: ADMIN_A,
        roles: ['admin'],
      },
    );

    expect(page.data.map((row) => row.id)).toEqual(['grade-a']);
    expect(page.meta.total).toBe(1);
    expect(prisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          OR: [{ organization_id: { in: [SCHOOL_A] } }],
        }),
      }),
    );
  });

  it('an update scoped to school A cannot touch a school B grade', async () => {
    const rows: GradeRow[] = [
      {
        id: 'grade-b',
        tenant_id: TENANT,
        organization_id: SCHOOL_B,
        deleted_at: null,
        verified_at: null,
        assessment_id: 'assessment-b',
      },
    ];
    const updateMany = jest.fn(async () => ({ count: 0 }));
    const prisma = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: 'admin', organization_id: SCHOOL_A },
        ]),
      },
      grades: {
        findFirst: jest.fn(
          async (args: { where: Prisma.gradesWhereInput }) =>
            rows.find((row) => matches(args.where, row)) ?? null,
        ),
        updateMany,
      },
    };
    const service = new GradesCrudService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const updateDto: UpdateGradeDto = { marks_obtained: 99 };

    const failure = service.update('grade-b', TENANT, updateDto, ADMIN_A);

    await expect(failure).rejects.toBeInstanceOf(DomainException);
    await expect(failure).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(updateMany).not.toHaveBeenCalled();
  });
});

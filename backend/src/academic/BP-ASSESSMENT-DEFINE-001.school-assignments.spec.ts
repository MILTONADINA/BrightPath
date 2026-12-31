import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { listSchoolAssignments } from './assessment-assignments-school.helper';
import { AcademicAssessmentAssignmentsController } from './academic-assessment-assignments.controller';
import {
  AcademicStructureAssignmentListQueryDto,
  AcademicStructureSchoolAssignmentPageDto,
} from './dto/academic-assessment-assignments.dto';
import {
  RESPONSE_DTO_KEY,
  projectResponse,
  undeclaredResponseKeys,
} from '../common/validation/response-projection';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * Row 29 (BP-ASSESSMENT-DEFINE-001, feature-02 FR-002; API table line 150 and the
 * authorization predicate at line 155): the administrator's school-scoped assignment read
 * behind the definition pickers. Every live assignment of the granted school, never a
 * sibling school's or another tenant's; tenant and school predicates are inside the query.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-0000000000ff';
const SCHOOL_A = '70000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '70000000-0000-4000-8000-00000000000b';
const YEAR = '80000000-0000-4000-8000-000000000002';
const TEACHER_1 = '40000000-0000-4000-8000-000000000001';
const TEACHER_2 = '40000000-0000-4000-8000-000000000002';

type Row = Record<string, unknown>;

function isNot(v: unknown): v is { not: unknown } {
  return (
    v !== null &&
    typeof v === 'object' &&
    Object.keys(v).length === 1 &&
    'not' in v
  );
}

/** Matches scalar equality, { in }, { gt }, { not } and nested relation filters. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const actual = row[key];
    if (isNot(cond)) return actual !== cond.not;
    if (cond !== null && typeof cond === 'object') {
      const c = cond as { in?: unknown[]; gt?: string };
      if (Array.isArray(c.in)) return c.in.includes(actual);
      if (typeof c.gt === 'string') return String(actual) > c.gt;
      return (
        actual !== null &&
        typeof actual === 'object' &&
        matches(actual as Row, cond as Row)
      );
    }
    return actual === cond;
  });
}

function assignment(
  id: string,
  over: {
    tenant?: string;
    school?: string;
    teacher?: string | null;
    active?: boolean;
  } = {},
): Row {
  const tenant = over.tenant ?? TENANT;
  return {
    id,
    tenant_id: tenant,
    subject_id: `s-${id}`,
    teacher_id: over.teacher === undefined ? TEACHER_1 : over.teacher,
    subjects: { name: `Subject ${id}` },
    class_sections: {
      class_id: `c-${id}`,
      tenant_id: tenant,
      is_active: over.active ?? true,
      classes: {
        name: `Cohort ${id}`,
        academic_year_id: YEAR,
        organization_id: over.school ?? SCHOOL_A,
        tenant_id: tenant,
      },
    },
  };
}

function prismaWith(rows: Row[]) {
  return staffedAt(
    {
      organizations: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            [
              { id: SCHOOL_A, tenant_id: TENANT },
              { id: SCHOOL_B, tenant_id: TENANT },
            ].find((r) => matches(r, where)) ?? null,
        ),
      },
      class_subjects: {
        findMany: jest.fn(
          async ({ where, take }: { where: Row; take: number }) =>
            rows
              .filter((r) => matches(r, where))
              .sort((a, b) => String(a.id).localeCompare(String(b.id)))
              .slice(0, take),
        ),
      },
      terms: {
        findMany: jest.fn(async () => [
          { id: 'term-1', name: 'Term 1', academic_year_id: YEAR },
        ]),
      },
    },
    SCHOOL_A,
    SCHOOL_B,
  );
}

const scopeA = { tenantWide: false, organizationIds: [SCHOOL_A] };

describe('BP-ASSESSMENT-DEFINE-001 administrator school assignment read', () => {
  const world = [
    assignment('a1', { teacher: TEACHER_1 }),
    assignment('a2', { teacher: TEACHER_2 }),
    assignment('a3', { school: SCHOOL_B }),
    assignment('a4', { tenant: OTHER_TENANT }),
    assignment('a5', { teacher: null }),
    assignment('a6', { active: false }),
  ];

  it('lists every live assignment of the granted school with its holder, whoever teaches it', async () => {
    const prisma = prismaWith(world);
    const page = await listSchoolAssignments(
      prisma as never,
      { organization_id: SCHOOL_A },
      scopeA,
      TENANT,
    );
    expect(page.items.map((i) => [i.assignment_id, i.holder_actor_id])).toEqual(
      [
        ['a1', TEACHER_1],
        ['a2', TEACHER_2],
      ],
    );
    expect(page.items[0]).toMatchObject({
      subject_id: 's-a1',
      cohort_id: 'c-a1',
      periods: [{ id: 'term-1', name: 'Term 1' }],
    });
    expect(prisma.class_subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          teacher_id: { not: null },
          class_sections: expect.objectContaining({
            is_active: true,
            tenant_id: TENANT,
            classes: { organization_id: SCHOOL_A, tenant_id: TENANT },
          }),
        }),
      }),
    );
  });

  it('projects the route response onto its page DTO without dropping a field (FR-006)', async () => {
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        AcademicAssessmentAssignmentsController.prototype.school,
      ),
    ).toBe(AcademicStructureSchoolAssignmentPageDto);
    const page = await listSchoolAssignments(
      prismaWith(world) as never,
      { organization_id: SCHOOL_A },
      scopeA,
      TENANT,
    );
    expect(page.items.length).toBeGreaterThan(0);
    expect(
      undeclaredResponseKeys(AcademicStructureSchoolAssignmentPageDto, page),
    ).toEqual([]);
    expect(
      projectResponse(AcademicStructureSchoolAssignmentPageDto, page),
    ).toEqual(page);
  });

  it('refuses a sibling school outside the grant with the identical not-found and reads no assignment', async () => {
    const prisma = prismaWith(world);
    await expect(
      listSchoolAssignments(
        prisma as never,
        { organization_id: SCHOOL_B },
        scopeA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
  });

  it('refuses a school of another tenant with the identical not-found', async () => {
    const prisma = prismaWith(world);
    await expect(
      listSchoolAssignments(
        prisma as never,
        { organization_id: SCHOOL_A },
        { tenantWide: false, organizationIds: [SCHOOL_A] },
        OTHER_TENANT,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
  });

  it('keyset-pages with a limit + 1 probe and returns the cursor of the last row', async () => {
    const prisma = prismaWith(world);
    const first = await listSchoolAssignments(
      prisma as never,
      { organization_id: SCHOOL_A, limit: 1 },
      scopeA,
      TENANT,
    );
    expect(first).toMatchObject({ has_more: true, next_cursor: 'a1' });
    expect(prisma.class_subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2 }),
    );
    const second = await listSchoolAssignments(
      prisma as never,
      { organization_id: SCHOOL_A, limit: 1, cursor: 'a1' },
      scopeA,
      TENANT,
    );
    expect(second.items.map((i) => i.assignment_id)).toEqual(['a2']);
  });

  it('rejects a page size above 100 at the DTO boundary', async () => {
    const errors = await validate(
      plainToInstance(AcademicStructureAssignmentListQueryDto, {
        organization_id: SCHOOL_A,
        limit: '101',
      }),
    );
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it('is admitted by the BP-ASSESSMENT-DEFINE-001 grant only, never a role label', () => {
    const handler = AcademicAssessmentAssignmentsController.prototype.school;
    expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handler)).toEqual([
      'BP-ASSESSMENT-DEFINE-001',
    ]);
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBe(true);
  });

  it('delegates with the server-derived tenant and the guard school scope', async () => {
    const service = { school: jest.fn().mockResolvedValue({ items: [] }) };
    const controller = new AcademicAssessmentAssignmentsController(
      service as never,
    );
    await controller.school(
      {
        user: { sub: TEACHER_1, tenant_id: TENANT },
        organizationScope: scopeA,
      } as never,
      { organization_id: SCHOOL_A },
    );
    expect(service.school).toHaveBeenCalledWith(
      { organization_id: SCHOOL_A },
      scopeA,
      TENANT,
    );
  });
});

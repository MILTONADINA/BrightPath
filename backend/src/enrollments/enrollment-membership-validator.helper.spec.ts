import {
  evaluateMembership,
  type MembershipTarget,
} from './enrollment-membership-validator.helper';

// BP-ENROLMENT-CREATE-001 prerequisite. The fake honours the WHERE predicates the
// validator sends (tenant, school, deleted_at, status sets and nested relations),
// so a row in another tenant or school is invisible exactly as in Postgres.

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row | undefined, where: Where): boolean {
  if (!row) return false;
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond === null) return (value ?? null) === null;
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const op = cond as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(value);
      if ('is' in op) {
        return matches(value as Row | undefined, op.is as Where);
      }
    }
    return value === cond;
  });
}

function table(rows: Row[]) {
  return {
    findFirst: jest.fn(
      async ({ where }: { where: Where }) =>
        rows.find((row) => matches(row, where)) ?? null,
    ),
    count: jest.fn(
      async ({ where }: { where: Where }) =>
        rows.filter((row) => matches(row, where)).length,
    ),
  };
}

const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
const SCHOOL = 'org-1';
const OTHER_SCHOOL = 'org-2';
const YEAR = 'year-1';
const SECTION = 'section-1';

function world(enrollments: Row[] = []) {
  const students: Row[] = [
    {
      id: 'student-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    },
    {
      id: 'student-enrolled',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'enrolled',
      deleted_at: null,
    },
    {
      id: 'student-inactive',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'inactive',
      deleted_at: null,
    },
    {
      id: 'student-suspended',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'suspended',
      deleted_at: null,
    },
    {
      id: 'student-withdrawn',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'withdrawn',
      deleted_at: null,
    },
    {
      id: 'student-graduated',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'graduated',
      deleted_at: null,
    },
    {
      id: 'student-transferred',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'transferred',
      deleted_at: null,
    },
    {
      id: 'student-deleted',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: new Date(),
    },
    {
      id: 'student-other-school',
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      current_status: 'active',
      deleted_at: null,
    },
    {
      id: 'student-other-tenant',
      tenant_id: OTHER_TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    },
  ];
  const academic_years: Row[] = [
    { id: YEAR, tenant_id: TENANT, status: 'active' },
    { id: 'year-closed', tenant_id: TENANT, status: 'archived' },
    { id: 'year-other-tenant', tenant_id: OTHER_TENANT, status: 'active' },
    { id: 'year-2', tenant_id: TENANT, status: 'active' },
  ];
  const section = (id: string, overrides: Row = {}): Row => ({
    id,
    tenant_id: TENANT,
    is_active: true,
    grade_level_id: 'grade-1',
    academic_year_id: YEAR,
    capacity: 40,
    classes: { organization_id: SCHOOL },
    ...overrides,
  });
  const class_sections: Row[] = [
    section(SECTION),
    section('section-other-school', {
      classes: { organization_id: OTHER_SCHOOL },
    }),
    section('section-other-tenant', { tenant_id: OTHER_TENANT }),
    section('section-other-year', { academic_year_id: 'year-2' }),
    section('section-no-class', { classes: null }),
    section('section-null-year', { academic_year_id: null }),
    section('section-full', { capacity: 1 }),
    section('section-inactive', { is_active: false }),
    section('section-no-grade', { grade_level_id: null }),
  ];
  const student_enrollments: Row[] = enrollments;
  const tx = {
    students: table(students),
    academic_years: table(academic_years),
    class_sections: table(class_sections),
    student_enrollments: table(student_enrollments),
  };
  return { tx, student_enrollments };
}

function target(overrides: Partial<MembershipTarget> = {}): MembershipTarget {
  return {
    tenantId: TENANT,
    organizationId: SCHOOL,
    studentId: 'student-1',
    classSectionId: SECTION,
    academicYearId: YEAR,
    ...overrides,
  };
}

describe('evaluateMembership (BP-ENROLMENT-CREATE-001 prerequisite)', () => {
  it('permits a live learner of this school in an open period and section', async () => {
    const { tx } = world();
    await expect(evaluateMembership(tx as never, target())).resolves.toEqual({
      kind: 'permitted',
      gradeLevelId: 'grade-1',
    });
  });

  it('uses the grade the request names over the section grade (single path)', async () => {
    const { tx } = world();
    await expect(
      evaluateMembership(tx as never, target({ gradeLevelId: 'grade-req' })),
    ).resolves.toEqual({ kind: 'permitted', gradeLevelId: 'grade-req' });
  });

  it('refuses a learner of another tenant as not found (no existence oracle)', async () => {
    const { tx } = world();
    await expect(
      evaluateMembership(
        tx as never,
        target({ studentId: 'student-other-tenant' }),
      ),
    ).resolves.toEqual({ kind: 'refused', reason: 'learner_not_found' });
  });

  it('refuses a learner of a sibling school as not found', async () => {
    const { tx } = world();
    await expect(
      evaluateMembership(
        tx as never,
        target({ studentId: 'student-other-school' }),
      ),
    ).resolves.toEqual({ kind: 'refused', reason: 'learner_not_found' });
  });

  it('refuses a soft-deleted learner as not found', async () => {
    const { tx } = world();
    await expect(
      evaluateMembership(tx as never, target({ studentId: 'student-deleted' })),
    ).resolves.toEqual({ kind: 'refused', reason: 'learner_not_found' });
  });

  it.each(['student-withdrawn', 'student-graduated', 'student-transferred'])(
    'refuses %s because the status leaves the school',
    async (studentId) => {
      const { tx } = world();
      await expect(
        evaluateMembership(tx as never, target({ studentId })),
      ).resolves.toEqual({
        kind: 'refused',
        reason: 'learner_status_not_permitted',
      });
    },
  );

  // Fail closed: only `active` is permitted (enrollment-membership-rules.ts).
  // inactive, suspended and the legacy `enrolled` spelling are refused until
  // the school decides otherwise (owner question, recorded in the commit).
  it.each(['student-enrolled', 'student-inactive', 'student-suspended'])(
    'refuses %s with a typed learner_status_not_permitted reason',
    async (studentId) => {
      const { tx } = world();
      await expect(
        evaluateMembership(tx as never, target({ studentId })),
      ).resolves.toEqual({
        kind: 'refused',
        reason: 'learner_status_not_permitted',
      });
    },
  );

  it('permits an active learner of this school', async () => {
    const { tx } = world();
    await expect(
      evaluateMembership(tx as never, target({ studentId: 'student-1' })),
    ).resolves.toMatchObject({ kind: 'permitted' });
  });

  it('refuses a closed period and a period of another tenant', async () => {
    const { tx } = world();
    await expect(
      evaluateMembership(
        tx as never,
        target({ academicYearId: 'year-closed' }),
      ),
    ).resolves.toEqual({ kind: 'refused', reason: 'period_closed' });
    await expect(
      evaluateMembership(
        tx as never,
        target({ academicYearId: 'year-other-tenant' }),
      ),
    ).resolves.toEqual({ kind: 'refused', reason: 'period_not_found' });
  });

  it('refuses a section of another school, another tenant, no class, or inactive', async () => {
    const { tx } = world();
    for (const classSectionId of [
      'section-other-school',
      'section-other-tenant',
      'section-no-class',
      'section-inactive',
    ]) {
      await expect(
        evaluateMembership(tx as never, target({ classSectionId })),
      ).resolves.toEqual({ kind: 'refused', reason: 'section_not_found' });
    }
  });

  it('refuses a section placed in another period; a null section period is no constraint', async () => {
    const { tx } = world();
    await expect(
      evaluateMembership(
        tx as never,
        target({ classSectionId: 'section-other-year' }),
      ),
    ).resolves.toEqual({ kind: 'refused', reason: 'section_not_in_period' });
    await expect(
      evaluateMembership(
        tx as never,
        target({ classSectionId: 'section-null-year' }),
      ),
    ).resolves.toMatchObject({ kind: 'permitted' });
  });

  it('refuses a section with no grade when the request names none (NOT NULL grade)', async () => {
    const { tx } = world();
    await expect(
      evaluateMembership(
        tx as never,
        target({ classSectionId: 'section-no-grade' }),
      ),
    ).resolves.toEqual({ kind: 'refused', reason: 'section_not_found' });
  });

  it('returns the live row when the learner is already a member of this section (replay)', async () => {
    const live = {
      id: 'enrol-live',
      tenant_id: TENANT,
      student_id: 'student-1',
      academic_year_id: YEAR,
      class_section_id: SECTION,
      status: 'enrolled',
      deleted_at: null,
    };
    const { tx } = world([live]);
    await expect(evaluateMembership(tx as never, target())).resolves.toEqual({
      kind: 'already_member',
      enrollment: live,
    });
  });

  it('refuses a second live membership for the period in another section', async () => {
    const live = {
      id: 'enrol-other',
      tenant_id: TENANT,
      student_id: 'student-1',
      academic_year_id: YEAR,
      class_section_id: 'section-elsewhere',
      status: 'enrolled',
      deleted_at: null,
    };
    const { tx } = world([live]);
    await expect(evaluateMembership(tx as never, target())).resolves.toEqual({
      kind: 'refused',
      reason: 'active_in_other_section',
    });
  });

  it('does not count a withdrawn membership in another section as live', async () => {
    const gone = {
      id: 'enrol-gone',
      tenant_id: TENANT,
      student_id: 'student-1',
      academic_year_id: YEAR,
      class_section_id: 'section-elsewhere',
      status: 'withdrawn',
      deleted_at: null,
    };
    const { tx } = world([gone]);
    await expect(
      evaluateMembership(tx as never, target()),
    ).resolves.toMatchObject({
      kind: 'permitted',
    });
  });

  it('refuses a section at capacity and permits one with a free seat', async () => {
    const seated = {
      id: 'enrol-seat',
      tenant_id: TENANT,
      student_id: 'student-enrolled',
      academic_year_id: YEAR,
      class_section_id: 'section-full',
      status: 'enrolled',
      deleted_at: null,
    };
    const { tx } = world([seated]);
    await expect(
      evaluateMembership(
        tx as never,
        target({ classSectionId: 'section-full' }),
      ),
    ).resolves.toEqual({ kind: 'refused', reason: 'section_full' });
    await expect(
      evaluateMembership(tx as never, target()),
    ).resolves.toMatchObject({ kind: 'permitted' });
  });
});

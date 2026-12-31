import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import type { AssessmentReadActor } from './assessment-read-actor.helper';
import type { PreviewAssessmentDto } from './dto/academic-structure.dto';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * PR #548 finding 3 (FR-004, US-02.2 Data Ownership & Isolation). Teacher reads of definitions
 * (list, version history, preview) are limited to the teacher's assigned subject/cohort pairs in
 * the school. Policy-publish roles (admin, principal, deputy principal) keep school-wide read of
 * their own school. A principal in a sibling school does not read school A school-wide.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG_A = '70000000-0000-4000-8000-000000000001';
const ORG_B = '70000000-0000-4000-8000-000000000002';
const PERIOD = '40000000-0000-4000-8000-000000000001';
const YEAR = '80000000-0000-4000-8000-000000000001';
const POLICY = '50000000-0000-4000-8000-0000000000a1';
const CLASS_1 = '20000000-0000-4000-8000-000000000001';
const CLASS_2 = '20000000-0000-4000-8000-000000000002';
const SUBJECT_1 = '30000000-0000-4000-8000-000000000001';
const SUBJECT_2 = '30000000-0000-4000-8000-000000000002';
const DEF_1 = '50000000-0000-4000-8000-0000000000d1';
const DEF_2 = '50000000-0000-4000-8000-0000000000d2';
const TEACHER = '60000000-0000-4000-8000-000000000001';

type Row = Record<string, unknown>;

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'AND') {
      return (expected as Row[]).every((part) => matches(row, part));
    }
    if (key === 'OR') {
      return (expected as Row[]).some((branch) => matches(row, branch));
    }
    const actual = row[key];
    const wanted = (expected as { in?: unknown[] } | null)?.in;
    if (wanted) return wanted.includes(actual);
    if (
      expected !== null &&
      typeof expected === 'object' &&
      !(expected instanceof Date) &&
      !(expected instanceof Prisma.Decimal)
    ) {
      return (
        actual !== null &&
        typeof actual === 'object' &&
        matches(actual as Row, expected as Row)
      );
    }
    return actual === expected;
  });
}

const definitions: Row[] = [
  {
    id: DEF_1,
    tenant_id: TENANT,
    organization_id: ORG_A,
    period_id: PERIOD,
    subject_id: SUBJECT_1,
    cohort_id: CLASS_1,
    component_key: 'test',
  },
  {
    id: DEF_2,
    tenant_id: TENANT,
    organization_id: ORG_A,
    period_id: PERIOD,
    subject_id: SUBJECT_2,
    cohort_id: CLASS_2,
    component_key: 'test',
  },
];

function versionOf(definitionId: string): Row {
  return {
    id: `version-of-${definitionId}`,
    definition_id: definitionId,
    tenant_id: TENANT,
    // latestDefinitionVersion predicates tenant and school (FR-002 / FR-004).
    organization_id: ORG_A,
    version: 1,
    supersedes_version: null,
    policy_version_id: POLICY,
    max_score: new Prisma.Decimal('20'),
    unit: 'marks',
    weight: new Prisma.Decimal('30'),
    assessment_date: new Date('2026-03-01T00:00:00.000Z'),
  };
}

const versions: Row[] = [versionOf(DEF_1), versionOf(DEF_2)];

/** The teacher is assigned to SUBJECT_1 in CLASS_1 only, in school A. */
const classSubjects: Row[] = [
  {
    id: 'cs-1',
    tenant_id: TENANT,
    subject_id: SUBJECT_1,
    teacher_id: TEACHER,
    class_sections: {
      id: 'sec-1',
      tenant_id: TENANT,
      class_id: CLASS_1,
      is_active: true,
      classes: {
        id: CLASS_1,
        tenant_id: TENANT,
        organization_id: ORG_A,
        academic_year_id: YEAR,
      },
    },
  },
];

const policy: Row = {
  id: POLICY,
  tenant_id: TENANT,
  organization_id: ORG_A,
  version: 1,
  effective_from: new Date('2026-01-01T00:00:00.000Z'),
  effective_to: null,
  rounding_policy: 'HALF_UP_2DP',
  required_total: new Prisma.Decimal('100'),
  weights: [
    { component_key: 'test', weight: '30' },
    { component_key: 'exam', weight: '70' },
  ],
  status_semantics: {},
  descriptor_profile_key: null,
};

function serviceWithStub() {
  const prisma = {
    organizations: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        matches({ id: ORG_A, tenant_id: TENANT }, where) ? { id: ORG_A } : null,
      ),
    },
    assessment_definitions: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        definitions.filter((r) => matches(r, where)),
      ),
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          definitions.find((r) => matches(r, where)) ?? null,
      ),
    },
    assessment_definition_versions: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          versions.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        versions.filter((r) => matches(r, where)),
      ),
    },
    assessment_policy_versions: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        matches(policy, where) ? policy : null,
      ),
    },
    // FR-002: reads include each version's responsible actors (none recorded here).
    assessment_definition_version_actors: { findMany: jest.fn(async () => []) },
    terms: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        matches(
          { id: PERIOD, tenant_id: TENANT, academic_year_id: YEAR },
          where,
        )
          ? { academic_year_id: YEAR }
          : null,
      ),
    },
    class_subjects: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          classSubjects.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        classSubjects.filter((r) => matches(r, where)),
      ),
    },
  };
  staffedAt(prisma, ORG_A, ORG_B);
  return {
    prisma,
    service: new AssessmentDefinitionBindingService(prisma as never),
  };
}

const scope = { tenantWide: false, organizationIds: [ORG_A] };

const teacher: AssessmentReadActor = {
  actorId: TEACHER,
  roleRows: [{ role: 'teacher', organization_id: ORG_A }],
};

const principal: AssessmentReadActor = {
  actorId: TEACHER,
  roleRows: [{ role: 'principal', organization_id: ORG_A }],
};

const principalOfSiblingSchool: AssessmentReadActor = {
  // A different user with no assignment in school A: school B authority grants nothing in A.
  actorId: '60000000-0000-4000-8000-000000000002',
  roleRows: [{ role: 'principal', organization_id: ORG_B }],
};

function listFor(
  service: AssessmentDefinitionBindingService,
  actor: AssessmentReadActor,
) {
  return service.list(
    { organization_id: ORG_A, period_id: PERIOD, limit: 25 } as never,
    scope,
    TENANT,
    actor,
  );
}

async function notFound(promise: Promise<unknown>): Promise<boolean> {
  try {
    await promise;
  } catch (error) {
    return error instanceof NotFoundException;
  }
  return false;
}

describe('FR-004 teacher reads of definitions are limited to assigned subject and cohort', () => {
  it('FR-004: a teacher listing a period sees only the definition of the assigned subject and cohort', async () => {
    const { service } = serviceWithStub();
    const page = await listFor(service, teacher);
    expect(page.items.map((item) => item.definition_id)).toEqual([DEF_1]);
  });

  it('FR-004: a teacher reads the version history of an assigned definition', async () => {
    const { service } = serviceWithStub();
    const page = await service.versions(DEF_1, {}, scope, TENANT, teacher);
    expect(page.items).toHaveLength(1);
  });

  it('FR-004: a teacher reading the version history of an unassigned definition gets the identical not-found', async () => {
    const { service } = serviceWithStub();
    expect(
      await notFound(service.versions(DEF_2, {}, scope, TENANT, teacher)),
    ).toBe(true);
  });

  it('FR-004: a teacher previewing an unassigned definition gets the identical not-found', async () => {
    const { service } = serviceWithStub();
    expect(
      await notFound(
        service.preview(
          DEF_2,
          { status: 'ENTERED', score: '17' } as PreviewAssessmentDto,
          scope,
          TENANT,
          teacher,
        ),
      ),
    ).toBe(true);
  });

  it('FR-004: a teacher previews an assigned definition', async () => {
    const { service } = serviceWithStub();
    await expect(
      service.preview(
        DEF_1,
        { status: 'ENTERED', score: '17' } as PreviewAssessmentDto,
        scope,
        TENANT,
        teacher,
      ),
    ).resolves.toMatchObject({ preview: true, contribution: '25.5' });
  });

  it('FR-004: a principal of school A keeps school-wide read of every definition of the school', async () => {
    const { service } = serviceWithStub();
    const page = await listFor(service, principal);
    expect(page.items.map((item) => item.definition_id).sort()).toEqual([
      DEF_1,
      DEF_2,
    ]);
    await expect(
      service.versions(DEF_2, {}, scope, TENANT, principal),
    ).resolves.toMatchObject({ items: expect.any(Array) });
  });

  it('FR-004: a principal of sibling school B does not read school A definitions school-wide', async () => {
    const { service } = serviceWithStub();
    const page = await listFor(service, principalOfSiblingSchool);
    expect(page.items.map((item) => item.definition_id)).toEqual([]);
  });
});

import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import { hasLiveSubjectCohortAssignment } from './academic-structure.helper';
import type { DefineAssessmentDto } from './dto/academic-structure.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * PR #548 finding 1 (FR-004, INV-TENANCY-001). A definer with a subject/cohort assignment in
 * sibling school B must not satisfy the assignment check for a definition written under school A.
 * The assignment lookup is bound to the target school and to the cohort's own school, so the
 * B assignment is not visible to A. Stub matches nested where clauses on the real column names.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG_A = '70000000-0000-4000-8000-000000000001';
const ORG_B = '70000000-0000-4000-8000-000000000002';
const CLASS_A = '20000000-0000-4000-8000-00000000000a';
const CLASS_B = '20000000-0000-4000-8000-00000000000b';
const SUBJECT = '30000000-0000-4000-8000-000000000001';
const PERIOD = '40000000-0000-4000-8000-000000000001';
const YEAR = '80000000-0000-4000-8000-000000000001';
const POLICY = '50000000-0000-4000-8000-0000000000a1';
const ACTOR = '60000000-0000-4000-8000-000000000001';

type Row = Record<string, unknown>;

function isInFilter(value: unknown): value is { in: unknown[] } {
  return (
    value !== null &&
    typeof value === 'object' &&
    Array.isArray((value as { in?: unknown }).in) &&
    Object.keys(value).length === 1
  );
}

/** Prisma `{ not: x }` scalar filter (e.g. teacher_id: { not: null }). */
function isNotFilter(value: unknown): value is { not: unknown } {
  return (
    value !== null &&
    typeof value === 'object' &&
    Object.keys(value).length === 1 &&
    'not' in value
  );
}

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
    if (isInFilter(expected)) return expected.in.includes(actual);
    if (isNotFilter(expected)) return actual !== expected.not;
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

/** Assignments of ACTOR: one in school A (CLASS_A) and one in sibling school B (CLASS_B). */
const classSubjects: Row[] = [
  {
    id: 'cs-a',
    tenant_id: TENANT,
    subject_id: SUBJECT,
    teacher_id: ACTOR,
    class_sections: {
      id: 'sec-a',
      tenant_id: TENANT,
      class_id: CLASS_A,
      is_active: true,
      classes: {
        id: CLASS_A,
        tenant_id: TENANT,
        organization_id: ORG_A,
        academic_year_id: YEAR,
      },
    },
  },
  {
    id: 'cs-b',
    tenant_id: TENANT,
    subject_id: SUBJECT,
    teacher_id: ACTOR,
    class_sections: {
      id: 'sec-b',
      tenant_id: TENANT,
      class_id: CLASS_B,
      is_active: true,
      classes: {
        id: CLASS_B,
        tenant_id: TENANT,
        organization_id: ORG_B,
        academic_year_id: YEAR,
      },
    },
  },
];

const classes: Row[] = [
  {
    id: CLASS_A,
    tenant_id: TENANT,
    organization_id: ORG_A,
    academic_year_id: YEAR,
  },
  {
    id: CLASS_B,
    tenant_id: TENANT,
    organization_id: ORG_B,
    academic_year_id: YEAR,
  },
];

function makeTx() {
  const creates = {
    definition: jest.fn(async ({ data }: { data: Row }) => ({ ...data })),
    actors: jest.fn(async ({ data }: { data: Row[] }) => ({
      count: data.length,
    })),
    version: jest.fn(async ({ data }: { data: Row }) => ({
      id: `version-${String(data.version)}`,
      version: data.version,
      supersedes_version: data.supersedes_version,
      policy_version_id: data.policy_version_id,
      max_score: new Prisma.Decimal(String(data.max_score)),
      unit: data.unit,
      weight: new Prisma.Decimal(String(data.weight)),
      assessment_date: data.assessment_date,
    })),
    intent: jest.fn(async () => ({})),
    audit: jest.fn(async () => ({})),
  };
  const tx = staffedAt(
    {
      $queryRaw: jest.fn(async () => [{ id: ORG_A }]),
      terms: {
        findFirst: jest.fn(async () => ({
          id: PERIOD,
          academic_year_id: YEAR,
        })),
      },
      classes: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            classes.find((r) => matches(r, where)) ?? null,
        ),
      },
      class_subjects: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            classSubjects.find((r) => matches(r, where)) ?? null,
        ),
        // FR-002: responsible actors are proved live with the same predicate.
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          classSubjects
            .filter((r) => matches(r, where))
            .map((r) => ({ teacher_id: r.teacher_id })),
        ),
      },
      assessment_definition_version_actors: {
        createMany: creates.actors,
        findMany: jest.fn(async () => []),
      },
      assessment_policy_versions: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            [
              {
                id: POLICY,
                organization_id: ORG_A,
                tenant_id: TENANT,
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
              },
            ].find((r) => matches(r, where)) ?? null,
        ),
      },
      assessment_definitions: {
        findMany: jest.fn(async () => []),
        create: creates.definition,
      },
      assessment_definition_versions: {
        findFirst: jest.fn(async () => null),
        create: creates.version,
      },
      academic_effect_intents: {
        findUnique: jest.fn(async () => null),
        create: creates.intent,
      },
      ...auditFactsFake(),
      audit_logs: { create: creates.audit },
    },
    ORG_A,
    ORG_B,
  );
  return { tx, creates };
}

function serviceWith(tx: ReturnType<typeof makeTx>['tx']) {
  const prisma = {
    $transaction: (fn: (t: unknown) => Promise<unknown>) => fn(tx),
  };
  staffedAt(prisma, ORG_A, ORG_B);
  return new AssessmentDefinitionBindingService(prisma as never);
}

const dto = (cohort: string): DefineAssessmentDto =>
  ({
    organization_id: ORG_A,
    period_id: PERIOD,
    subject_id: SUBJECT,
    cohort_id: cohort,
    component_key: 'test',
    policy_version_id: POLICY,
    max_score: '20',
    unit: 'marks',
    weight: '30',
    assessment_date: '2026-03-01',
    responsible_actor_ids: [ACTOR],
  }) as DefineAssessmentDto;

const scope = { tenantWide: false, organizationIds: [ORG_A] };

describe('FR-004 assignment lookup is bound to the definition school', () => {
  it('FR-004: a subject/cohort assignment in sibling school B does not satisfy a check for school A', async () => {
    const { tx } = makeTx();
    // Target school A, cohort of school B: the lookup must answer false.
    const live = await hasLiveSubjectCohortAssignment(
      tx as never,
      TENANT,
      ACTOR,
      CLASS_B,
      SUBJECT,
      ORG_A,
      PERIOD,
    );
    expect(live).toBe(false);
  });

  it('FR-004: a live assignment of school A still satisfies the check for school A', async () => {
    const { tx } = makeTx();
    const live = await hasLiveSubjectCohortAssignment(
      tx as never,
      TENANT,
      ACTOR,
      CLASS_A,
      SUBJECT,
      ORG_A,
      PERIOD,
    );
    expect(live).toBe(true);
  });

  it('FR-004: define under school A refuses a sibling-school cohort with the identical not-found and writes nothing', async () => {
    const { tx, creates } = makeTx();
    await expect(
      serviceWith(tx).define(ACTOR, dto(CLASS_B), scope, TENANT, 'key-b-00001'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(creates.definition).not.toHaveBeenCalled();
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('FR-004: define under school A with its own cohort and assignment still writes version 1', async () => {
    const { tx, creates } = makeTx();
    const created = await serviceWith(tx).define(
      ACTOR,
      dto(CLASS_A),
      scope,
      TENANT,
      'key-a-00001',
    );
    expect(created).toMatchObject({
      version: 1,
      responsible_actor_ids: [ACTOR],
    });
    expect(creates.version).toHaveBeenCalledTimes(1);
    // FR-002: the actor row is bound to the definition school leaf.
    expect(creates.actors).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          actor_id: ACTOR,
          organization_id: ORG_A,
          tenant_id: TENANT,
        }),
      ],
    });
  });
});

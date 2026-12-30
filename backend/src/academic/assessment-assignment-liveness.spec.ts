import { Prisma } from '@prisma/client';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import { AcademicStructureRefusalException } from './academic-structure.helper';
import type {
  ChangeAssessmentDto,
  DefineAssessmentDto,
} from './dto/academic-structure.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * PR #562 finding 2 (FR-004, US-02.2). A live assignment must be an ACTIVE class section whose
 * cohort belongs to the academic year of the requested period. An inactive section, or an
 * assignment in another academic year of the same tenant, must not authorize define or change.
 * Stub matches nested where clauses on the real column names.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SUBJECT = '30000000-0000-4000-8000-000000000001';
const YEAR_1 = '80000000-0000-4000-8000-000000000001';
const YEAR_2 = '80000000-0000-4000-8000-000000000002';
const PERIOD_Y1 = '40000000-0000-4000-8000-000000000001';
const CLASS_ACTIVE_Y1 = '20000000-0000-4000-8000-00000000000a';
const CLASS_INACTIVE_Y1 = '20000000-0000-4000-8000-00000000000c';
const CLASS_ACTIVE_Y2 = '20000000-0000-4000-8000-00000000000d';
const POLICY = '50000000-0000-4000-8000-0000000000a1';
const DEFINITION = '90000000-0000-4000-8000-000000000001';
const ACTOR = '60000000-0000-4000-8000-000000000001';
const SCOPE = { tenantWide: false, organizationIds: [ORG] };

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

const terms: Row[] = [
  { id: PERIOD_Y1, tenant_id: TENANT, academic_year_id: YEAR_1 },
];

const classes: Row[] = [
  {
    id: CLASS_ACTIVE_Y1,
    tenant_id: TENANT,
    organization_id: ORG,
    academic_year_id: YEAR_1,
  },
  {
    id: CLASS_INACTIVE_Y1,
    tenant_id: TENANT,
    organization_id: ORG,
    academic_year_id: YEAR_1,
  },
  {
    id: CLASS_ACTIVE_Y2,
    tenant_id: TENANT,
    organization_id: ORG,
    academic_year_id: YEAR_2,
  },
];

/** ACTOR teaches SUBJECT in three sections: active Y1 (live), inactive Y1, active Y2. */
const classSubjects: Row[] = [
  {
    id: 'cs-live',
    tenant_id: TENANT,
    subject_id: SUBJECT,
    teacher_id: ACTOR,
    class_sections: {
      id: 'sec-live',
      tenant_id: TENANT,
      class_id: CLASS_ACTIVE_Y1,
      is_active: true,
      classes: {
        id: CLASS_ACTIVE_Y1,
        tenant_id: TENANT,
        organization_id: ORG,
        academic_year_id: YEAR_1,
      },
    },
  },
  {
    id: 'cs-inactive',
    tenant_id: TENANT,
    subject_id: SUBJECT,
    teacher_id: ACTOR,
    class_sections: {
      id: 'sec-inactive',
      tenant_id: TENANT,
      class_id: CLASS_INACTIVE_Y1,
      is_active: false,
      classes: {
        id: CLASS_INACTIVE_Y1,
        tenant_id: TENANT,
        organization_id: ORG,
        academic_year_id: YEAR_1,
      },
    },
  },
  {
    id: 'cs-y2',
    tenant_id: TENANT,
    subject_id: SUBJECT,
    teacher_id: ACTOR,
    class_sections: {
      id: 'sec-y2',
      tenant_id: TENANT,
      class_id: CLASS_ACTIVE_Y2,
      is_active: true,
      classes: {
        id: CLASS_ACTIVE_Y2,
        tenant_id: TENANT,
        organization_id: ORG,
        academic_year_id: YEAR_2,
      },
    },
  },
];

const currentPolicy: Row = {
  id: POLICY,
  organization_id: ORG,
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
};

/** The definition under change: version 1 in PERIOD_Y1, taught by the live cohort. */
const definitionIdentity: Row = {
  id: DEFINITION,
  tenant_id: TENANT,
  organization_id: ORG,
  period_id: PERIOD_Y1,
  subject_id: SUBJECT,
  cohort_id: CLASS_ACTIVE_Y1,
  component_key: 'test',
};
const versionOne: Row = {
  id: 'version-1',
  version: 1,
  supersedes_version: null,
  policy_version_id: POLICY,
  max_score: new Prisma.Decimal('20'),
  unit: 'marks',
  weight: new Prisma.Decimal('30'),
  assessment_date: new Date('2026-03-01T00:00:00.000Z'),
};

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
  };
  const tx = staffedAt(
    {
      $queryRaw: jest.fn(async () => [{ id: ORG }]),
      terms: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            terms.find((r) => matches(r, where)) ?? null,
        ),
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
            [currentPolicy].find((r) => matches(r, where)) ?? null,
        ),
      },
      assessment_definitions: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            [definitionIdentity].find((r) => matches(r, where)) ?? null,
        ),
        findMany: jest.fn(async () => []),
        create: creates.definition,
      },
      assessment_definition_versions: {
        findFirst: jest.fn(async () => versionOne),
        create: creates.version,
      },
      academic_effect_intents: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(async () => ({})),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    },
    ORG,
  );
  return { tx, creates };
}

function serviceWith(tx: ReturnType<typeof makeTx>['tx']) {
  const prisma = {
    $transaction: (fn: (t: unknown) => Promise<unknown>) => fn(tx),
  };
  staffedAt(prisma, ORG);
  return new AssessmentDefinitionBindingService(prisma as never);
}

const defineDto = (cohort: string, period: string): DefineAssessmentDto =>
  ({
    organization_id: ORG,
    period_id: period,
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

const changeDto = (cohort: string, period: string): ChangeAssessmentDto =>
  ({
    ...defineDto(cohort, period),
    base_version: 1,
  }) as ChangeAssessmentDto;

async function refusalOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AcademicStructureRefusalException) {
      return error.refusal;
    }
    throw error;
  }
  throw new Error('expected a refusal, but the write was accepted');
}

describe('PR #562 finding 2: assignment liveness is checked against the section and the period', () => {
  it('finding-2: define refuses a subject/cohort whose class section is inactive', async () => {
    const { tx, creates } = makeTx();
    const refusal = await refusalOf(
      serviceWith(tx).define(
        ACTOR,
        defineDto(CLASS_INACTIVE_Y1, PERIOD_Y1),
        SCOPE,
        TENANT,
        'live-inactive-define',
      ),
    );
    expect(refusal).toBe('NO_ASSIGNMENT');
    expect(creates.definition).not.toHaveBeenCalled();
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('finding-2: define refuses an assignment in another academic year than the period', async () => {
    const { tx, creates } = makeTx();
    const refusal = await refusalOf(
      serviceWith(tx).define(
        ACTOR,
        defineDto(CLASS_ACTIVE_Y2, PERIOD_Y1),
        SCOPE,
        TENANT,
        'live-other-year-define',
      ),
    );
    expect(refusal).toBe('NO_ASSIGNMENT');
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('finding-2: define accepts the current active assignment for the period year', async () => {
    const { tx, creates } = makeTx();
    const created = await serviceWith(tx).define(
      ACTOR,
      defineDto(CLASS_ACTIVE_Y1, PERIOD_Y1),
      SCOPE,
      TENANT,
      'live-active-define',
    );
    expect(created).toMatchObject({
      version: 1,
      responsible_actor_ids: [ACTOR],
    });
    expect(creates.version).toHaveBeenCalledTimes(1);
    expect(creates.actors).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          actor_id: ACTOR,
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      ],
    });
  });

  it('finding-2: change refuses a subject/cohort whose class section is inactive', async () => {
    const { tx, creates } = makeTx();
    const refusal = await refusalOf(
      serviceWith(tx).change(
        ACTOR,
        DEFINITION,
        changeDto(CLASS_INACTIVE_Y1, PERIOD_Y1),
        SCOPE,
        TENANT,
        'live-inactive-change',
      ),
    );
    expect(refusal).toBe('NO_ASSIGNMENT');
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('finding-2: change refuses an assignment in another academic year than the period', async () => {
    const { tx, creates } = makeTx();
    const refusal = await refusalOf(
      serviceWith(tx).change(
        ACTOR,
        DEFINITION,
        changeDto(CLASS_ACTIVE_Y2, PERIOD_Y1),
        SCOPE,
        TENANT,
        'live-other-year-change',
      ),
    );
    expect(refusal).toBe('NO_ASSIGNMENT');
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('finding-2: change accepts the current active assignment for the period year', async () => {
    const { tx, creates } = makeTx();
    const changed = await serviceWith(tx).change(
      ACTOR,
      DEFINITION,
      changeDto(CLASS_ACTIVE_Y1, PERIOD_Y1),
      SCOPE,
      TENANT,
      'live-active-change',
    );
    expect(changed).toMatchObject({ version: 2, prior_version_retained: true });
    expect(creates.version).toHaveBeenCalledTimes(1);
  });
});

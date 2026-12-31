import { HttpException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AssessmentPolicyVersionsService } from './assessment-policy-versions.service';
import { defineDefinition } from './assessment-definition-define.helper';
import { changeDefinition } from './assessment-definition-change.helper';
import type {
  ChangeAssessmentDto,
  DefineAssessmentDto,
  PublishAssessmentPolicyDto,
  SupersedeAssessmentPolicyDto,
} from './dto/academic-structure.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * BPA-ACADEMIC-STRUCTURE (feature 02) wired behaviour specs. These run the real service
 * helpers (define, change, CAS, intents, audit) against an in-memory transaction stub
 * whose `where` clauses are matched on scalar columns, so a missing tenant or school
 * predicate in the code changes the outcome. Each describe is named by the spec row id.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SIBLING_ORG = '70000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';
const PERIOD = '80000000-0000-4000-8000-000000000001';
const YEAR = '80000000-0000-4000-8000-000000000002';
const SUBJECT = '90000000-0000-4000-8000-000000000001';
const COHORT = 'a0000000-0000-4000-8000-000000000001';
const SIBLING_COHORT = 'a0000000-0000-4000-8000-000000000002';
const POLICY = '50000000-0000-4000-8000-000000000001';
const IDEM = 'idem-key-wired-01';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Scalar-column match: relation objects in `where` are not evaluated by this stub. */
/** Prisma `{ not: x }` scalar filter (e.g. teacher_id: { not: null }). */
function isNotFilter(value: unknown): value is { not: unknown } {
  return (
    value !== null &&
    typeof value === 'object' &&
    Object.keys(value).length === 1 &&
    'not' in value
  );
}

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (
      value !== null &&
      typeof value === 'object' &&
      Array.isArray((value as { in?: unknown }).in)
    ) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    if (isNotFilter(value)) return row[key] !== value.not;
    if (value !== null && typeof value === 'object') {
      // A relation filter matches the nested row; a compound unique key matches its columns.
      const nested = row[key];
      if (nested !== null && typeof nested === 'object') {
        return matches(nested as Row, value as Where);
      }
      return matches(row, value as Where);
    }
    return row[key] === value;
  });
}

interface Seed {
  classes: Row[];
  terms: Row[];
  class_subjects: Row[];
  policies: Row[];
  definitions: Row[];
  versions: Row[];
  actors: Row[];
}

function seedWorld(): Seed {
  return staffedAt(
    {
      classes: [
        {
          id: COHORT,
          tenant_id: TENANT,
          organization_id: ORG,
          academic_year_id: YEAR,
        },
        {
          id: SIBLING_COHORT,
          tenant_id: TENANT,
          organization_id: SIBLING_ORG,
          academic_year_id: YEAR,
        },
      ],
      terms: [{ id: PERIOD, tenant_id: TENANT, academic_year_id: YEAR }],
      class_subjects: [
        {
          id: 'cs-1',
          tenant_id: TENANT,
          subject_id: SUBJECT,
          teacher_id: USER,
          class_sections: {
            class_id: COHORT,
            tenant_id: TENANT,
            is_active: true,
            classes: {
              id: COHORT,
              organization_id: ORG,
              tenant_id: TENANT,
              academic_year_id: YEAR,
            },
          },
        },
      ],
      policies: [
        {
          id: POLICY,
          tenant_id: TENANT,
          organization_id: ORG,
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
      ],
      definitions: [],
      versions: [],
      actors: [],
    },
    ORG,
    SIBLING_ORG,
  );
}

/** A transaction stub over the seed. Writes land in the seed arrays and are returned. */
function makeTx(seed: Seed) {
  const created = {
    intents: [] as Row[],
    audits: [] as Row[],
  };
  const table = (rows: Row[]) => ({
    findFirst: jest.fn(
      async ({ where }: { where?: Where }) =>
        rows.find((r) => matches(r, where)) ?? null,
    ),
    findMany: jest.fn(async ({ where }: { where?: Where }) =>
      rows.filter((r) => matches(r, where)),
    ),
  });
  const versionTable = {
    findFirst: jest.fn(
      async ({ where }: { where?: Where; orderBy?: unknown }) => {
        const matching = seed.versions
          .filter((v) => matches(v, where))
          .sort((a, b) => Number(b.version) - Number(a.version));
        return matching[0] ?? null;
      },
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      const row = {
        id: `version-${seed.versions.length + 1}`,
        ...data,
        max_score: new Prisma.Decimal(String(data.max_score)),
        weight: new Prisma.Decimal(String(data.weight)),
      };
      seed.versions.push(row);
      return {
        id: row.id,
        version: row.version,
        supersedes_version: row.supersedes_version,
        policy_version_id: row.policy_version_id,
        max_score: row.max_score,
        unit: row.unit,
        weight: row.weight,
        assessment_date: row.assessment_date,
      };
    }),
  };
  const definitionTable = {
    ...table(seed.definitions),
    create: jest.fn(async ({ data }: { data: Row }) => {
      const row = { ...data };
      seed.definitions.push(row);
      return {
        id: row.id,
        organization_id: row.organization_id,
        period_id: row.period_id,
        subject_id: row.subject_id,
        cohort_id: row.cohort_id,
        component_key: row.component_key,
      };
    }),
  };
  return staffedAt(
    {
      created,
      $queryRaw: jest.fn(async () => [{ id: ORG }]),
      terms: table(seed.terms),
      classes: table(seed.classes),
      class_subjects: table(seed.class_subjects),
      assessment_policy_versions: {
        ...table(seed.policies),
        create: jest.fn(async ({ data }: { data: Row }) => {
          const row = {
            ...data,
            required_total: new Prisma.Decimal(String(data.required_total)),
            descriptor_profile_key: data.descriptor_profile_key ?? null,
          };
          seed.policies.push(row);
          return row;
        }),
        update: jest.fn(
          async ({ where, data }: { where: Where; data: Row }) => {
            const row = seed.policies.find((r) => matches(r, where));
            if (!row) throw new Error('policy version not found in stub');
            Object.assign(row, data);
            return row;
          },
        ),
      },

      assessment_definitions: definitionTable,
      assessment_definition_versions: versionTable,
      // FR-002: responsible-actor rows of each version (append-only).
      assessment_definition_version_actors: {
        ...table(seed.actors),
        createMany: jest.fn(async ({ data }: { data: Row[] }) => {
          seed.actors.push(...data);
          return { count: data.length };
        }),
      },
      academic_effect_intents: {
        findUnique: jest.fn(
          async ({ where }: { where: Where }) =>
            created.intents.find((r) => matches(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Row }) => {
          created.intents.push(data);
          return data;
        }),
      },
      ...auditFactsFake(),
      audit_logs: {
        create: jest.fn(async ({ data }: { data: Row }) => {
          created.audits.push(data);
          return data;
        }),
      },
    },
    ORG,
    SIBLING_ORG,
  );
}

type Tx = ReturnType<typeof makeTx>;

const scope = { tenantWide: false, organizationIds: [ORG] };

function defineDto(overrides: Partial<DefineAssessmentDto> = {}) {
  return {
    organization_id: ORG,
    period_id: PERIOD,
    subject_id: SUBJECT,
    cohort_id: COHORT,
    component_key: 'test',
    policy_version_id: POLICY,
    max_score: '20',
    unit: 'marks',
    weight: '30',
    assessment_date: '2026-03-01',
    intent_id: '60000000-0000-4000-8000-000000000001',
    responsible_actor_ids: [USER],
    ...overrides,
  } as DefineAssessmentDto;
}

function defineWith(tx: Tx, dto: DefineAssessmentDto, key = IDEM) {
  return defineDefinition(tx as never, USER, dto, scope, TENANT, key);
}

function changeWith(tx: Tx, id: string, dto: ChangeAssessmentDto, key = IDEM) {
  return changeDefinition(tx as never, USER, id, dto, scope, TENANT, key);
}

async function notFoundBody(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(NotFoundException);
    return (error as NotFoundException).getResponse();
  }
  throw new Error('expected a not-found refusal');
}

/** The response body of a typed refusal (AcademicStructureRefusalException). */
async function notFoundOrRefusal(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    return (error as HttpException).getResponse();
  }
  throw new Error('expected a refusal');
}

describe('FR-004', () => {
  it('FR-004: a cohort of a sibling school in the same tenant is refused as not found and nothing is written', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    const siblingBody = await notFoundBody(
      defineWith(tx, defineDto({ cohort_id: SIBLING_COHORT })),
    );
    const unknownBody = await notFoundBody(
      defineWith(
        makeTx(seedWorld()),
        defineDto({ cohort_id: 'a0000000-0000-4000-8000-0000000000ff' }),
      ),
    );
    // The identical body for a sibling-leaf cohort and an unknown cohort (INV-AUTHZ-025).
    expect(siblingBody).toEqual(unknownBody);
    expect(tx.assessment_definitions.create).not.toHaveBeenCalled();
    expect(tx.assessment_definition_versions.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-004: a cohort of the school itself is accepted and the definition is bound to that leaf', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    const result = await defineWith(tx, defineDto());
    expect(result).toMatchObject({ version: 1, max_score: '20.0000' });
    expect(tx.assessment_definitions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organization_id: ORG,
          cohort_id: COHORT,
        }),
      }),
    );
  });

  it('FR-004: a change to a definition cannot move its cohort into a sibling school', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    const defined = await defineWith(tx, defineDto());
    const definitionId = (seed.definitions[0] as Row).id as string;
    expect(defined.version).toBe(1);
    const body = await notFoundBody(
      changeWith(tx, definitionId, {
        ...defineDto({ cohort_id: SIBLING_COHORT }),
        base_version: 1,
      } as ChangeAssessmentDto),
    );
    expect(body).toEqual(
      await notFoundBody(
        changeWith(tx, definitionId, {
          ...defineDto({
            cohort_id: 'a0000000-0000-4000-8000-0000000000ff',
          }),
          base_version: 1,
        } as ChangeAssessmentDto),
      ),
    );
    expect(seed.versions).toHaveLength(1);
  });
});

describe('FR-005', () => {
  it('FR-005: a change with a stale base_version is refused with STALE_BASE_VERSION and writes no version', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    await defineWith(tx, defineDto());
    const definitionId = (seed.definitions[0] as Row).id as string;
    const refusal = await changeWith(
      tx,
      definitionId,
      {
        ...defineDto({ max_score: '25' }),
        base_version: 7,
      } as ChangeAssessmentDto,
      'idem-key-wired-02',
    ).then(
      () => null,
      (error: unknown) => error,
    );
    expect(refusal).toMatchObject({ status: 409 });
    expect(seed.versions).toHaveLength(1);
    expect(tx.assessment_definition_versions.create).toHaveBeenCalledTimes(1);
  });

  it('FR-005: a definition bound to a policy version that is no longer current fails before commit with POLICY_STALE', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    const staleBody = await notFoundOrRefusal(
      defineWith(
        tx,
        defineDto({
          policy_version_id: '50000000-0000-4000-8000-0000000000ee',
        }),
      ),
    );
    // FR-005: the refusal retains the authored intent and the current authorized policy.
    expect(staleBody).toEqual({
      code: 'POLICY_STALE',
      message: expect.any(String),
      details: {
        authored_intent: expect.objectContaining({
          operation: 'ASSESSMENT_DEFINE',
          target_id: null,
          effect_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
          fields: expect.objectContaining({
            policy_version_id: '50000000-0000-4000-8000-0000000000ee',
          }),
        }),
        current_version: {
          kind: 'ASSESSMENT_POLICY_VERSION',
          value: expect.objectContaining({
            id: POLICY,
            organization_id: ORG,
            version: 1,
          }),
        },
        written: false,
      },
    });
    expect(tx.assessment_definitions.create).not.toHaveBeenCalled();
    expect(seed.versions).toHaveLength(0);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-005: the same Idempotency-Key with the same body replays the first response and writes no second version', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    const first = await defineWith(tx, defineDto());
    const replay = await defineWith(tx, defineDto());
    expect(replay).toEqual(first);
    expect(tx.assessment_definitions.create).toHaveBeenCalledTimes(1);
    expect(seed.versions).toHaveLength(1);
  });

  it('FR-005: the same Idempotency-Key with a different body is refused as IDEMPOTENCY_KEY_REUSED and runs no effect', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    await defineWith(tx, defineDto());
    const reused = await notFoundOrRefusal(
      defineWith(tx, defineDto({ max_score: '25' })),
    );
    expect(reused).toEqual({
      code: 'IDEMPOTENCY_KEY_REUSED',
      message: expect.any(String),
    });
    expect(tx.assessment_definitions.create).toHaveBeenCalledTimes(1);
    expect(seed.versions).toHaveLength(1);
  });
});

describe('US-02.2', () => {
  it('US-02.2: a zero or negative maximum, an out-of-range weight and an invalid date are each refused with a typed error and nothing is written', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    await expect(
      notFoundOrRefusal(defineWith(tx, defineDto({ max_score: '0' }))),
    ).resolves.toMatchObject({ code: 'MAX_NOT_POSITIVE' });
    await expect(
      notFoundOrRefusal(defineWith(tx, defineDto({ max_score: '-5' }))),
    ).resolves.toMatchObject({ code: 'MAX_NOT_POSITIVE' });
    await expect(
      notFoundOrRefusal(defineWith(tx, defineDto({ weight: '150' }))),
    ).resolves.toMatchObject({ code: 'WEIGHT_INVALID' });
    await expect(
      notFoundOrRefusal(
        defineWith(tx, defineDto({ assessment_date: '2031-02-30' })),
      ),
    ).resolves.toMatchObject({ code: 'DATE_INVALID' });
    expect(tx.assessment_definitions.create).not.toHaveBeenCalled();
    expect(seed.versions).toHaveLength(0);
  });

  it('US-02.2: a second definition with the same subject, cohort, period and component is a typed COLLISION and the first one stands', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    await defineWith(tx, defineDto());
    const collision = await notFoundOrRefusal(
      defineWith(
        tx,
        defineDto({ intent_id: '60000000-0000-4000-8000-000000000002' }),
        'idem-key-wired-08',
      ),
    );
    expect(collision).toMatchObject({ code: 'COLLISION' });
    expect(seed.definitions).toHaveLength(1);
    expect(seed.versions).toHaveLength(1);
  });

  it('US-02.2: editing a defined assessment creates version 2 that supersedes version 1, and version 1 keeps its maximum', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    await defineWith(tx, defineDto());
    const definitionId = (seed.definitions[0] as Row).id as string;
    const changed = await changeWith(
      tx,
      definitionId,
      {
        ...defineDto({ max_score: '25' }),
        base_version: 1,
      } as ChangeAssessmentDto,
      'idem-key-wired-03',
    );
    expect(changed).toMatchObject({
      version: 2,
      supersedes_version: 1,
      max_score: '25.0000',
      prior_version_retained: true,
    });
    const v1 = seed.versions.find((v) => v.version === 1);
    expect((v1?.max_score as Prisma.Decimal).toFixed(4)).toBe('20.0000');
    expect(seed.versions).toHaveLength(2);
  });
});

describe('US-02.1', () => {
  const POLICY_PUBLISH_INTENT = 'intent-policy-publish-01';

  function policyService(tx: Tx) {
    const prisma = {
      $transaction: (fn: (t: Tx) => Promise<unknown>) => fn(tx),
    };
    return new AssessmentPolicyVersionsService(prisma as never);
  }

  function publishBody(
    overrides: Partial<PublishAssessmentPolicyDto> = {},
  ): PublishAssessmentPolicyDto {
    return {
      organization_id: ORG,
      effective_from: '2026-01-01',
      rounding_policy: 'HALF_UP_2DP',
      required_total: '100',
      weights: [
        { component_key: 'test', weight: '30' },
        { component_key: 'exam', weight: '70' },
      ],
      intent_id: '60000000-0000-4000-8000-0000000000a1',
      ...overrides,
    } as PublishAssessmentPolicyDto;
  }

  it('US-02.1: a weight set that overlaps or leaves a gap is refused with a typed error and no version is written', async () => {
    const seed = seedWorld();
    seed.policies.splice(0);
    const tx = makeTx(seed);
    const service = policyService(tx);
    await expect(
      notFoundOrRefusal(
        service.publish(
          USER,
          publishBody({
            weights: [
              { component_key: 'test', weight: '30' },
              { component_key: 'test', weight: '70' },
            ],
          }),
          scope,
          TENANT,
          POLICY_PUBLISH_INTENT,
        ),
      ),
    ).resolves.toMatchObject({ code: 'WEIGHTS_OVERLAP' });
    await expect(
      notFoundOrRefusal(
        service.publish(
          USER,
          publishBody({
            weights: [
              { component_key: 'test', weight: '30' },
              { component_key: 'exam', weight: '60' },
            ],
          }),
          scope,
          TENANT,
          'idem-key-policy-02',
        ),
      ),
    ).resolves.toMatchObject({ code: 'WEIGHTS_INCOMPLETE' });
    expect(seed.policies).toHaveLength(0);
  });

  it('US-02.1: a valid publish is version 1; publishing again while it is current is refused and nothing is written', async () => {
    const seed = seedWorld();
    seed.policies.splice(0);
    const tx = makeTx(seed);
    const service = policyService(tx);
    const first = await service.publish(
      USER,
      publishBody(),
      scope,
      TENANT,
      POLICY_PUBLISH_INTENT,
    );
    expect(first).toMatchObject({
      version: 1,
      effective_to: null,
      required_total: '100.0000',
    });
    await expect(
      notFoundOrRefusal(
        service.publish(
          USER,
          publishBody({ effective_from: '2026-02-01' }),
          scope,
          TENANT,
          'idem-key-policy-03',
        ),
      ),
    ).resolves.toMatchObject({ code: 'STALE_BASE_VERSION' });
    expect(seed.policies).toHaveLength(1);
  });

  it('US-02.1: superseding the current version with its base closes version 1, creates version 2, and version 1 keeps its weights', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    const service = policyService(tx);
    const superseded = await service.supersede(
      USER,
      POLICY,
      {
        organization_id: ORG,
        effective_from: '2026-07-01',
        rounding_policy: 'HALF_UP_2DP',
        required_total: '100',
        weights: [
          { component_key: 'test', weight: '40' },
          { component_key: 'exam', weight: '60' },
        ],
        base_version: 1,
        intent_id: '60000000-0000-4000-8000-0000000000a2',
      } as SupersedeAssessmentPolicyDto,
      scope,
      TENANT,
      'idem-key-policy-04',
    );
    expect(superseded).toMatchObject({ version: 2 });
    const v1 = seed.policies.find((p) => p.version === 1) as Row;
    const v2 = seed.policies.find((p) => p.version === 2) as Row;
    // Half-open ranges (INV-TIME-006): version 1 ends exactly where version 2 starts, no gap.
    expect(v1.effective_to).toEqual(new Date('2026-07-01T00:00:00.000Z'));
    expect(v2.effective_from).toEqual(new Date('2026-07-01T00:00:00.000Z'));
    expect(v1.weights).toEqual([
      { component_key: 'test', weight: '30' },
      { component_key: 'exam', weight: '70' },
    ]);
    expect(seed.policies).toHaveLength(2);
  });

  it('US-02.1: a supersede with a stale base is refused with STALE_BASE_VERSION and the current version stays in force', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    const service = policyService(tx);
    await expect(
      notFoundOrRefusal(
        service.supersede(
          USER,
          POLICY,
          {
            organization_id: ORG,
            effective_from: '2026-07-01',
            rounding_policy: 'HALF_UP_2DP',
            required_total: '100',
            weights: [
              { component_key: 'test', weight: '40' },
              { component_key: 'exam', weight: '60' },
            ],
            base_version: 9,
            intent_id: '60000000-0000-4000-8000-0000000000a3',
          } as SupersedeAssessmentPolicyDto,
          scope,
          TENANT,
          'idem-key-policy-05',
        ),
      ),
    ).resolves.toMatchObject({ code: 'STALE_BASE_VERSION' });
    expect(seed.policies).toHaveLength(1);
    expect((seed.policies[0] as Row).effective_to).toBeNull();
  });
});

describe('FR-001 legacy schools without a published policy (migration steps 3-6)', () => {
  it('FR-001: a legacy school with no published policy refuses define with ASSESSMENT_POLICY_NOT_CONFIGURED (409) and writes nothing', async () => {
    const seed = seedWorld();
    seed.policies = [];
    const tx = makeTx(seed);
    let caught: unknown;
    try {
      await defineWith(tx, defineDto());
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HttpException);
    expect((caught as HttpException).getStatus()).toBe(409);
    expect((caught as HttpException).getResponse()).toEqual({
      code: 'ASSESSMENT_POLICY_NOT_CONFIGURED',
      message: expect.any(String),
    });
    expect(tx.assessment_definitions.create).not.toHaveBeenCalled();
    expect(seed.versions).toHaveLength(0);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-001: no policy is copied from legacy grading_systems: publishing is the only way a school gets a policy', async () => {
    const seed = seedWorld();
    seed.policies = [];
    const tx = makeTx(seed);
    const body = await notFoundOrRefusal(defineWith(tx, defineDto()));
    expect(body).toEqual({
      code: 'ASSESSMENT_POLICY_NOT_CONFIGURED',
      message: expect.any(String),
    });
    expect(seed.policies).toHaveLength(0);
  });
});

/**
 * Row 29 (BP-ASSESSMENT-DEFINE-001, feature-02 FR-002 and the line-155 predicate): the
 * define/change routes admit only the BP-ASSESSMENT-DEFINE-001 grant, which the closed
 * catalogue gives to the school administrator alone. The administrator teaches nothing,
 * so the commit checks that the subject/cohort/period itself has a live holder in the
 * school, never that the definer teaches it.
 */
describe('BP-ASSESSMENT-DEFINE-001 administrator definer', () => {
  const ADMIN = '40000000-0000-4000-8000-0000000000ad';

  it('an administrator who holds no teaching assignment defines for a live school pair', async () => {
    const seed = seedWorld();
    const tx = makeTx(seed);
    const result = await defineDefinition(
      tx as never,
      ADMIN,
      defineDto(),
      scope,
      TENANT,
      IDEM,
    );
    expect(result).toMatchObject({ version: 1 });
    expect(tx.assessment_definitions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      }),
    );
  });

  it('a pair with no live holder in the school is refused NO_ASSIGNMENT and nothing is written', async () => {
    const seed = seedWorld();
    seed.class_subjects = seed.class_subjects.map((row) => ({
      ...row,
      teacher_id: null,
    }));
    const tx = makeTx(seed);
    const body = await notFoundOrRefusal(
      defineDefinition(tx as never, ADMIN, defineDto(), scope, TENANT, IDEM),
    );
    expect(body).toMatchObject({ code: 'NO_ASSIGNMENT' });
    expect(tx.assessment_definitions.create).not.toHaveBeenCalled();
  });

  it('a holder of the pair in a sibling school never satisfies the definition school', async () => {
    const seed = seedWorld();
    seed.class_subjects = seed.class_subjects.map((row) => ({
      ...row,
      class_sections: {
        ...(row.class_sections as Row),
        classes: {
          ...((row.class_sections as Row).classes as Row),
          organization_id: SIBLING_ORG,
        },
      },
    }));
    const tx = makeTx(seed);
    const body = await notFoundOrRefusal(
      defineDefinition(tx as never, ADMIN, defineDto(), scope, TENANT, IDEM),
    );
    expect(body).toMatchObject({ code: 'NO_ASSIGNMENT' });
    expect(tx.assessment_definitions.create).not.toHaveBeenCalled();
  });

  it('a holder of the pair in another tenant never satisfies the definition tenant', async () => {
    const seed = seedWorld();
    seed.class_subjects = seed.class_subjects.map((row) => ({
      ...row,
      tenant_id: '10000000-0000-4000-8000-0000000000ff',
    }));
    const tx = makeTx(seed);
    const body = await notFoundOrRefusal(
      defineDefinition(tx as never, ADMIN, defineDto(), scope, TENANT, IDEM),
    );
    expect(body).toMatchObject({ code: 'NO_ASSIGNMENT' });
    expect(tx.assessment_definitions.create).not.toHaveBeenCalled();
  });
});

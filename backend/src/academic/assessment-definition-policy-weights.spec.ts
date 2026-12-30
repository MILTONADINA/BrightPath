import { Prisma } from '@prisma/client';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import { AcademicStructureRefusalException } from './academic-structure.helper';
import type {
  ChangeAssessmentDto,
  DefineAssessmentDto,
  PreviewAssessmentDto,
} from './dto/academic-structure.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * PR #548 finding 2 (FR-002, US-02.2). A definition's component is resolved against the bound
 * published policy: an unknown component and a weight that differs from the policy's weight are
 * refused on define and on supersession, and preview contributes the POLICY weight, never the
 * stored definition weight. Example: 17 of 20 under policy test=30 is 25.5, not 85.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const PERIOD = '40000000-0000-4000-8000-000000000001';
const SUBJECT = '30000000-0000-4000-8000-000000000001';
const COHORT = '20000000-0000-4000-8000-00000000000a';
const POLICY = '50000000-0000-4000-8000-0000000000a1';
const DEFINITION = '50000000-0000-4000-8000-0000000000d1';
const ACTOR = '60000000-0000-4000-8000-000000000001';

type Row = Record<string, unknown>;

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(
    ([key, expected]) => row[key] === expected,
  );
}

const policyRow: Row = {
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
};

/** A definition of component `test` whose stored version weight is `storedWeight`. */
function makeStub(
  storedWeight: string,
  policyWeights: Array<{ component_key: string; weight: string }> = [
    { component_key: 'test', weight: '30' },
    { component_key: 'exam', weight: '70' },
  ],
) {
  const policy: Row = { ...policyRow, weights: policyWeights };
  const definition: Row = {
    id: DEFINITION,
    tenant_id: TENANT,
    organization_id: ORG,
    period_id: PERIOD,
    subject_id: SUBJECT,
    cohort_id: COHORT,
    component_key: 'test',
  };
  const version: Row = {
    id: 'version-1',
    definition_id: DEFINITION,
    // latestDefinitionVersion predicates tenant and school (FR-002 / FR-004).
    tenant_id: TENANT,
    organization_id: ORG,
    version: 1,
    supersedes_version: null,
    policy_version_id: POLICY,
    max_score: new Prisma.Decimal('20'),
    unit: 'marks',
    weight: new Prisma.Decimal(storedWeight),
    assessment_date: new Date('2026-03-01T00:00:00.000Z'),
  };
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
      terms: { findFirst: jest.fn(async () => ({ id: PERIOD })) },
      classes: {
        findFirst: jest.fn(async () => ({ id: COHORT })),
      },
      class_subjects: {
        findFirst: jest.fn(async () => ({ id: 'cs-1' })),
        // FR-002: ACTOR holds the live subject/cohort/period assignment.
        findMany: jest.fn(async () => [{ teacher_id: ACTOR }]),
      },
      assessment_definition_version_actors: {
        createMany: creates.actors,
        findMany: jest.fn(async () => []),
      },
      assessment_policy_versions: {
        findFirst: jest.fn(async ({ where }: { where: Row }) =>
          matches(policy, where) ? policy : null,
        ),
      },
      assessment_definitions: {
        findFirst: jest.fn(async ({ where }: { where: Row }) =>
          matches(definition, where) ? definition : null,
        ),
        findMany: jest.fn(async () => []),
        create: creates.definition,
      },
      assessment_definition_versions: {
        findFirst: jest.fn(async ({ where }: { where: Row }) =>
          matches(version, where) ? version : null,
        ),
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
  const prisma = {
    ...tx,
    $transaction: (fn: (t: unknown) => Promise<unknown>) => fn(tx),
  };
  staffedAt(prisma, ORG);
  return { prisma, creates, tx };
}

const scope = { tenantWide: false, organizationIds: [ORG] };

function define(
  prisma: unknown,
  component: string,
  weight: string,
): Promise<unknown> {
  const dto = {
    organization_id: ORG,
    period_id: PERIOD,
    subject_id: SUBJECT,
    cohort_id: COHORT,
    component_key: component,
    policy_version_id: POLICY,
    max_score: '20',
    unit: 'marks',
    weight,
    assessment_date: '2026-03-01',
    responsible_actor_ids: [ACTOR],
  } as DefineAssessmentDto;
  return new AssessmentDefinitionBindingService(prisma as never).define(
    ACTOR,
    dto,
    scope,
    TENANT,
    'key-define-0001',
  );
}

function change(
  prisma: unknown,
  component: string,
  weight: string,
): Promise<unknown> {
  const dto = {
    organization_id: ORG,
    period_id: PERIOD,
    subject_id: SUBJECT,
    cohort_id: COHORT,
    component_key: component,
    policy_version_id: POLICY,
    max_score: '20',
    unit: 'marks',
    weight,
    assessment_date: '2026-03-01',
    responsible_actor_ids: [ACTOR],
    base_version: 1,
  } as ChangeAssessmentDto;
  return new AssessmentDefinitionBindingService(prisma as never).change(
    ACTOR,
    DEFINITION,
    dto,
    scope,
    TENANT,
    'key-change-0001',
  );
}

async function refusalCode(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AcademicStructureRefusalException);
    return (
      (error as AcademicStructureRefusalException).getResponse() as {
        code: string;
      }
    ).code;
  }
  throw new Error('expected a refusal');
}

describe('FR-002 definition weights resolve against the bound policy', () => {
  it('FR-002: preview of 17 of 20 contributes the policy weight 30 (25.5, rounded 25.50), not a stored weight of 100', async () => {
    const { prisma, creates } = makeStub('100');
    const preview = await new AssessmentDefinitionBindingService(
      prisma as never,
    ).preview(
      DEFINITION,
      { status: 'ENTERED', score: '17' } as PreviewAssessmentDto,
      scope,
      TENANT,
      {
        actorId: ACTOR,
        roleRows: [{ role: 'principal', organization_id: ORG }],
      },
    );
    expect(preview).toMatchObject({
      preview: true,
      outcome: 'ENTERED',
      contribution: '25.5',
      rounded_contribution: '25.50',
    });
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('FR-002: define refuses a weight of 100 for component test when the policy weight is 30 (WEIGHT_POLICY_MISMATCH)', async () => {
    const { prisma, creates } = makeStub('30');
    await expect(refusalCode(define(prisma, 'test', '100'))).resolves.toBe(
      'WEIGHT_POLICY_MISMATCH',
    );
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('FR-002: define refuses a component the bound policy does not configure (COMPONENT_UNKNOWN)', async () => {
    const { prisma, creates } = makeStub('30');
    await expect(refusalCode(define(prisma, 'bogus', '30'))).resolves.toBe(
      'COMPONENT_UNKNOWN',
    );
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('FR-002: define with the policy weight of its component writes version 1', async () => {
    const { prisma, creates } = makeStub('30');
    await expect(define(prisma, 'test', '30')).resolves.toMatchObject({
      version: 1,
    });
    expect(creates.version).toHaveBeenCalledTimes(1);
  });

  // Feature 15 FR-002/FR-003: the definition write appends one chained fact
  // in its transaction; a failed fact write fails the definition.
  it('define appends one chained MUTATION fact for academic.assessment_definition.define', async () => {
    const { prisma, tx } = makeStub('30');
    await define(prisma, 'test', '30');
    expect(tx.audit_facts.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_facts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      fact_class: 'MUTATION',
      catalogue_operation_id: 'academic.assessment_definition.define',
      principal_id: ACTOR,
      decision: 'ALLOWED',
    });
  });

  it('define fails with AUDIT_WRITE_FAILED when the chained fact write fails', async () => {
    const { prisma, tx } = makeStub('30');
    tx.audit_facts.create.mockRejectedValue(new Error('injected'));
    await expect(define(prisma, 'test', '30')).rejects.toMatchObject({
      code: 'AUDIT.WRITE.FAILED',
    });
  });

  it('FR-002: supersession refuses a weight of 100 for component test (WEIGHT_POLICY_MISMATCH) and keeps version 1', async () => {
    const { prisma, creates } = makeStub('30');
    await expect(refusalCode(change(prisma, 'test', '100'))).resolves.toBe(
      'WEIGHT_POLICY_MISMATCH',
    );
    expect(creates.version).not.toHaveBeenCalled();
  });

  it('FR-002: supersession refuses a component the current bound policy no longer configures (COMPONENT_UNKNOWN)', async () => {
    // The current policy version dropped `test`: the same key cannot be superseded under it.
    const { prisma, creates } = makeStub('30', [
      { component_key: 'exam', weight: '70' },
      { component_key: 'other', weight: '30' },
    ]);
    await expect(refusalCode(change(prisma, 'test', '30'))).resolves.toBe(
      'COMPONENT_UNKNOWN',
    );
    expect(creates.version).not.toHaveBeenCalled();
  });
});

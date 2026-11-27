import { HttpException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import { AcademicStructureRefusalException } from './academic-structure.helper';
import type { PreviewAssessmentDto } from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 / BP-ASSESSMENT-POLICY-001 wired preview behaviour (FR-002, FR-004).
 * Runs the real AssessmentDefinitionBindingService.preview (the controller's service call) against
 * an in-memory prisma stub whose where clauses are matched on scalar columns, so a missing tenant
 * or school predicate changes the outcome. Preview must write nothing and never default a status.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SIBLING_ORG = '70000000-0000-4000-8000-000000000002';
const DEFINITION = '50000000-0000-4000-8000-0000000000d1';
const POLICY = '50000000-0000-4000-8000-0000000000a1';
const SIBLING_POLICY = '50000000-0000-4000-8000-0000000000a2';
const FOREIGN_DEFINITION = '50000000-0000-4000-8000-0000000000d2';

type Row = Record<string, unknown>;

function matches(
  row: Row,
  where: Record<string, unknown> | undefined,
): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function policyRow(overrides: Row = {}): Row {
  return {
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
    ...overrides,
  };
}

function makeStub(options: {
  policies?: Row[];
  definitions?: Row[];
  versions?: Row[];
}) {
  const policies = options.policies ?? [policyRow()];
  const definitions = options.definitions ?? [
    {
      id: DEFINITION,
      tenant_id: TENANT,
      organization_id: ORG,
      period_id: 'p',
      subject_id: 's',
      cohort_id: 'c',
      component_key: 'test',
    },
  ];
  const versions = options.versions ?? [
    {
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
      weight: new Prisma.Decimal('30'),
      assessment_date: new Date('2026-03-01T00:00:00.000Z'),
    },
  ];
  const writes = jest.fn();
  const stub = {
    assessment_definitions: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          definitions.find((r) => matches(r, where)) ?? null,
      ),
      create: writes,
      update: writes,
    },
    assessment_definition_versions: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          versions.find((r) => matches(r, where)) ?? null,
      ),
      create: writes,
      update: writes,
    },
    assessment_policy_versions: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          policies.find((r) => matches(r, where)) ?? null,
      ),
      create: writes,
      update: writes,
    },
  };
  return { stub, writes };
}

function serviceWith(stub: unknown): AssessmentDefinitionBindingService {
  return new AssessmentDefinitionBindingService(stub as never);
}

const scope = { tenantWide: false, organizationIds: [ORG] };
// A policy-publish role of the school reads its definitions school-wide (FR-004 read scope).
const principal = {
  actorId: '60000000-0000-4000-8000-000000000001',
  roleRows: [{ role: 'principal', organization_id: ORG }],
};

function preview(
  service: AssessmentDefinitionBindingService,
  body: Partial<PreviewAssessmentDto>,
  id = DEFINITION,
) {
  return service.preview(
    id,
    { status: 'ENTERED', score: '17', ...body } as PreviewAssessmentDto,
    scope,
    TENANT,
    principal,
  );
}

async function refusalCode(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AcademicStructureRefusalException);
    return ((error as HttpException).getResponse() as { code: string }).code;
  }
  throw new Error('expected a refusal');
}

describe('FR-002 wired preview of an assessment definition', () => {
  it('FR-002: 17 of 20 at weight 30 previews as exactly 25.5 (rounded 25.50), labelled preview and written nowhere', async () => {
    const { stub, writes } = makeStub({});
    const result = await preview(serviceWith(stub), { score: '17' });
    expect(result).toEqual({
      preview: true,
      outcome: 'ENTERED',
      contribution: '25.5',
      rounded_contribution: '25.50',
      rounding_policy: 'HALF_UP_2DP',
    });
    expect(writes).not.toHaveBeenCalled();
  });

  it('FR-002: a BLANK score previews as NOT_ENTERED with no contribution, never zero', async () => {
    const { stub } = makeStub({});
    const result = await preview(serviceWith(stub), {
      status: 'BLANK',
      score: undefined,
    });
    expect(result).toEqual({
      preview: true,
      outcome: 'NOT_ENTERED',
      contribution: null,
      rounded_contribution: null,
      rounding_policy: 'HALF_UP_2DP',
    });
  });

  it('FR-002: an ABSENT score with no school status entry is refused STATUS_UNDEFINED, never defaulted to zero or a pass', async () => {
    const { stub } = makeStub({});
    await expect(
      refusalCode(
        preview(serviceWith(stub), { status: 'ABSENT', score: undefined }),
      ),
    ).resolves.toBe('STATUS_UNDEFINED');
  });

  it('FR-002: an ABSENT score whose school policy excludes it previews as NOT_COUNTED', async () => {
    const { stub } = makeStub({
      policies: [policyRow({ status_semantics: { ABSENT: 'EXCLUDED' } })],
    });
    const result = await preview(serviceWith(stub), {
      status: 'ABSENT',
      score: undefined,
    });
    expect(result).toMatchObject({
      outcome: 'NOT_COUNTED',
      contribution: null,
    });
  });

  it('FR-002: a score above the definition maximum is refused SCORE_OUT_OF_RANGE and nothing is previewed', async () => {
    const { stub } = makeStub({});
    await expect(
      refusalCode(preview(serviceWith(stub), { score: '21' })),
    ).resolves.toBe('SCORE_OUT_OF_RANGE');
  });

  it('FR-002: a foreign or unknown definition answers the identical not-found body', async () => {
    const { stub } = makeStub({});
    const body = async (id: string) => {
      try {
        await preview(serviceWith(stub), {}, id);
      } catch (error) {
        expect(error).toBeInstanceOf(NotFoundException);
        return (error as NotFoundException).getResponse();
      }
      throw new Error('expected not found');
    };
    expect(await body(FOREIGN_DEFINITION)).toEqual(await body('unknown-id'));
  });

  it('FR-004: a definition is previewed only under a policy of its own school; a same-tenant sibling policy is not found', async () => {
    const { stub } = makeStub({
      policies: [
        policyRow({ id: SIBLING_POLICY, organization_id: SIBLING_ORG }),
      ],
      versions: [
        {
          id: 'version-1',
          definition_id: DEFINITION,
          tenant_id: TENANT,
          organization_id: ORG,
          version: 1,
          supersedes_version: null,
          policy_version_id: SIBLING_POLICY,
          max_score: new Prisma.Decimal('20'),
          unit: 'marks',
          weight: new Prisma.Decimal('30'),
          assessment_date: new Date('2026-03-01T00:00:00.000Z'),
        },
      ],
    });
    await expect(
      preview(serviceWith(stub), { score: '17' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(stub.assessment_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: SIBLING_POLICY, tenant_id: TENANT, organization_id: ORG },
      }),
    );
  });
});

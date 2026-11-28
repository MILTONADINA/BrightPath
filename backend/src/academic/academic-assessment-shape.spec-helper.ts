import { Prisma } from '@prisma/client';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import type { AssessmentReadActor } from './assessment-read-actor.helper';

/**
 * Response-shape fixtures of the assessment policy and definition reads
 * (INV-CONTRACT-023): whole rows with every scalar column of the model in
 * schema.prisma, served through a double that honours `select` like the real
 * client, so each spec judges only the columns production returns.
 */
export const TENANT = '0a100000-0000-4000-8000-000000000001';
export const SCHOOL = '0a200000-0000-4000-8000-000000000001';
export const ACTOR = '0a300000-0000-4000-8000-000000000001';
export const PERIOD = '0a400000-0000-4000-8000-000000000001';
export const POLICY = '0a500000-0000-4000-8000-000000000001';
const CREATED_AT = new Date('2027-01-04T08:00:00.000Z');
export const id = (prefix: string, n: number) =>
  `${prefix}${String(n).padStart(6, '0')}-0000-4000-8000-000000000000`;

/** A school-wide reader (capability granted at the school): no teacher scoping. */
export const SCHOOL_READER: AssessmentReadActor = {
  actorId: ACTOR,
  roleRows: [],
  grantedSchools: [SCHOOL],
};

export function policyRow(n: number, over: Record<string, unknown> = {}) {
  return {
    id: id('0b', n),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version: n,
    effective_from: new Date('2027-01-01T00:00:00Z'),
    effective_to: null,
    rounding_policy: 'HALF_UP_2DP',
    required_total: new Prisma.Decimal('100'),
    weights: [
      { component_key: 'cat', weight: '40.0000' },
      { component_key: 'exam', weight: '60.0000' },
    ],
    status_semantics: { EXEMPT: 'EXCLUDED' },
    descriptor_profile_key: null,
    created_by: ACTOR,
    created_at: CREATED_AT,
    ...over,
  };
}

export function definitionRow(n: number) {
  return {
    id: id('0c', n),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    period_id: PERIOD,
    subject_id: id('0d', n),
    cohort_id: id('0e', n),
    component_key: 'cat',
    created_by: ACTOR,
    created_at: CREATED_AT,
  };
}

export function definitionVersionRow(
  definitionId: string,
  version: number,
  over: Record<string, unknown> = {},
) {
  return {
    id: id('0f', version),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    definition_id: definitionId,
    version,
    supersedes_version: version > 1 ? version - 1 : null,
    policy_version_id: POLICY,
    max_score: new Prisma.Decimal('50'),
    unit: 'marks',
    weight: new Prisma.Decimal('40'),
    assessment_date: new Date('2027-03-15T00:00:00Z'),
    created_by: ACTOR,
    created_at: CREATED_AT,
    ...over,
  };
}

/** A select-honouring double over the given delegates; the school always exists. */
export function assessmentDouble(
  models: Record<string, Record<string, jest.Mock>>,
): never {
  const db = {
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: SCHOOL, tenant_id: TENANT }),
    },
    assessment_definition_version_actors: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    ...models,
  };
  return selectHonouringPrisma(db) as never;
}

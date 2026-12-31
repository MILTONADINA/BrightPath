/** In-memory world for the academic structure define path. */
import { Prisma } from '@prisma/client';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import type { DefineAssessmentDto } from './dto/academic-structure.dto';

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const ORG = '70000000-0000-4000-8000-000000000001';
export const SIBLING_ORG = '70000000-0000-4000-8000-000000000002';
export const USER = '40000000-0000-4000-8000-000000000001';
export const PERIOD = '80000000-0000-4000-8000-000000000001';
export const YEAR = '80000000-0000-4000-8000-000000000002';
export const SUBJECT = '90000000-0000-4000-8000-000000000001';
export const COHORT = 'a0000000-0000-4000-8000-000000000001';
export const SIBLING_COHORT = 'a0000000-0000-4000-8000-000000000002';
export const POLICY = '50000000-0000-4000-8000-000000000001';
export const IDEM = 'idem-key-wired-01';

export type Row = Record<string, unknown>;
export type Where = Record<string, unknown>;

/** Scalar-column match: relation objects in `where` are not evaluated by this stub. */
/** Prisma `{ not: x }` scalar filter (e.g. teacher_id: { not: null }). */
export function isNotFilter(value: unknown): value is { not: unknown } {
  return (
    value !== null &&
    typeof value === 'object' &&
    Object.keys(value).length === 1 &&
    'not' in value
  );
}

export function matches(row: Row, where: Where | undefined): boolean {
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

export interface Seed {
  classes: Row[];
  terms: Row[];
  class_subjects: Row[];
  policies: Row[];
  definitions: Row[];
  versions: Row[];
  actors: Row[];
}

export function seedWorld(): Seed {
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
export function makeTx(seed: Seed) {
  const created = {
    intents: [] as Row[],
    audits: [] as Row[],
  };
  const table = (rows: Row[]) => ({
    findFirst: jest.fn(({ where }: { where?: Where }) =>
      Promise.resolve(rows.find((r) => matches(r, where)) ?? null),
    ),
    findMany: jest.fn(({ where }: { where?: Where }) =>
      Promise.resolve(rows.filter((r) => matches(r, where))),
    ),
  });
  const versionTable = {
    findFirst: jest.fn(({ where }: { where?: Where; orderBy?: unknown }) => {
      const matching = seed.versions
        .filter((v) => matches(v, where))
        .sort((a, b) => Number(b.version) - Number(a.version));
      return Promise.resolve(matching[0] ?? null);
    }),
    create: jest.fn(({ data }: { data: Row }) => {
      const row: Row = {
        id: `version-${seed.versions.length + 1}`,
        ...data,
        max_score: new Prisma.Decimal(String(data.max_score)),
        weight: new Prisma.Decimal(String(data.weight)),
      };
      seed.versions.push(row);
      return Promise.resolve({
        id: row.id,
        version: row.version,
        supersedes_version: row.supersedes_version,
        policy_version_id: row.policy_version_id,
        max_score: row.max_score,
        unit: row.unit,
        weight: row.weight,
        assessment_date: row.assessment_date,
      });
    }),
  };
  const definitionTable = {
    ...table(seed.definitions),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { ...data };
      seed.definitions.push(row);
      return Promise.resolve({
        id: row.id,
        organization_id: row.organization_id,
        period_id: row.period_id,
        subject_id: row.subject_id,
        cohort_id: row.cohort_id,
        component_key: row.component_key,
      });
    }),
  };
  return staffedAt(
    {
      created,
      $queryRaw: jest.fn(() => Promise.resolve([{ id: ORG }])),
      terms: table(seed.terms),
      classes: table(seed.classes),
      class_subjects: table(seed.class_subjects),
      assessment_policy_versions: {
        ...table(seed.policies),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            ...data,
            required_total: new Prisma.Decimal(String(data.required_total)),
            descriptor_profile_key: data.descriptor_profile_key ?? null,
          };
          seed.policies.push(row);
          return Promise.resolve(row);
        }),
        update: jest.fn(({ where, data }: { where: Where; data: Row }) => {
          const row = seed.policies.find((r) => matches(r, where));
          if (!row) {
            return Promise.reject(
              new Error('policy version not found in stub'),
            );
          }
          Object.assign(row, data);
          return Promise.resolve(row);
        }),
      },

      assessment_definitions: definitionTable,
      assessment_definition_versions: versionTable,
      // FR-002: responsible-actor rows of each version (append-only).
      assessment_definition_version_actors: {
        ...table(seed.actors),
        createMany: jest.fn(({ data }: { data: Row[] }) => {
          seed.actors.push(...data);
          return Promise.resolve({ count: data.length });
        }),
      },
      academic_effect_intents: {
        findUnique: jest.fn(({ where }: { where: Where }) =>
          Promise.resolve(
            created.intents.find((r) => matches(r, where)) ?? null,
          ),
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          created.intents.push(data);
          return Promise.resolve(data);
        }),
      },
      ...auditFactsFake(),
      audit_logs: {
        create: jest.fn(({ data }: { data: Row }) => {
          created.audits.push(data);
          return Promise.resolve(data);
        }),
      },
    },
    ORG,
    SIBLING_ORG,
  );
}

export type Tx = ReturnType<typeof makeTx>;

export const scope = { tenantWide: false, organizationIds: [ORG] };

export function defineDto(overrides: Partial<DefineAssessmentDto> = {}) {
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
  };
}

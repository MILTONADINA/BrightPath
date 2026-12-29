import { selectHonouringPrisma } from '../../common/testing/prisma-select.spec-helper';
import {
  tvetActor,
  tvetRuleDefinition,
} from './tvet-competency-prisma-mock.spec-helper';
import {
  makeTvetCompetencyPrisma,
  type TvetCompetencyPrismaMock,
} from './tvet-competency-prisma.spec-helper';

/**
 * World for the feature-91 response-shape specs (INV-CONTRACT-023). The
 * written tables keep full rows (every column, database defaults included)
 * and the client honours `select` like the real one, so a response that
 * leaked a column (tenant_id, intent_id, request_digest...) would be caught.
 */

type Row = Record<string, unknown>;

export const TVET_SHAPE_NOW = new Date('2026-11-20T09:30:00.000Z');
export const TENANT = 't1';
export const ORG = 'b0000000-0000-4000-8000-000000000001';
export const STUDENT = 'b0000000-0000-4000-8000-000000000002';
export const UNIT_VERSION = 'b0000000-0000-4000-8000-000000000003';
export const RULE = 'b0000000-0000-4000-8000-000000000004';
export const STAFF = 'b0000000-0000-4000-8000-000000000005';
export const PROGRAM = 'b0000000-0000-4000-8000-000000000006';

export const shapeActor = tvetActor({
  scope: { tenantWide: false, organizationIds: [ORG] },
});

/** Database defaults per written table (`@default(now())` columns). */
const DEFAULTS: Record<string, Row> = {
  competency_attempts: { opened_at: TVET_SHAPE_NOW },
  competency_component_outcomes: { recorded_at: TVET_SHAPE_NOW },
  competency_accommodations: { created_at: TVET_SHAPE_NOW },
  competency_award_decisions: { created_at: TVET_SHAPE_NOW },
  programme_unit_references: { created_at: TVET_SHAPE_NOW },
  competency_unit_versions: {
    hours: null,
    base_version: null,
    supersedes: null,
    created_at: TVET_SHAPE_NOW,
  },
};

/** Equality on scalar predicates; relation and range filters are not modelled. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value !== null && typeof value === 'object') {
      const list = (value as { in?: unknown[] }).in;
      return list ? list.includes(row[key]) : true;
    }
    return row[key] === value;
  });
}

type StoredModel = Exclude<
  keyof TvetCompetencyPrismaMock,
  '$transaction' | '$executeRaw' | '$queryRaw' | 'audit_facts'
>;

export function tvetShapeWorld() {
  const prisma = makeTvetCompetencyPrisma();
  const tables: Record<string, Row[]> = {};
  let next = 0;
  const store = (model: StoredModel) => {
    const delegate = prisma[model];
    const rows = (tables[model] ??= []);
    delegate.create.mockImplementation(({ data }: { data: Row }) => {
      next += 1;
      const row = {
        id: `c0000000-0000-4000-8000-${String(next).padStart(12, '0')}`,
        ...DEFAULTS[model],
        ...data,
      };
      rows.push(row);
      return Promise.resolve({ ...row });
    });
    delegate.findFirst.mockImplementation(({ where }: { where?: Row }) =>
      Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
    );
    delegate.findMany.mockImplementation(({ where }: { where?: Row }) =>
      Promise.resolve(rows.filter((row) => matches(row, where))),
    );
    delegate.count.mockImplementation(({ where }: { where?: Row }) =>
      Promise.resolve(rows.filter((row) => matches(row, where)).length),
    );
    return rows;
  };
  prisma.organizations.findFirst.mockResolvedValue({ id: ORG });
  prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
  prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
  prisma.programs.findFirst.mockResolvedValue({
    id: PROGRAM,
    organization_id: ORG,
  });
  prisma.competency_rule_versions.findFirst.mockResolvedValue({
    id: RULE,
    version_no: 1,
    definition: tvetRuleDefinition(),
    organization_id: ORG,
  });
  prisma.competency_assessor_qualifications.findMany.mockResolvedValue([]);
  prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(null);
  prisma.competency_outcome_invalidations.findMany.mockResolvedValue([]);
  prisma.audit_logs.create.mockResolvedValue({});
  return {
    prisma,
    shaped: selectHonouringPrisma(prisma) as never,
    store,
    tables,
  };
}

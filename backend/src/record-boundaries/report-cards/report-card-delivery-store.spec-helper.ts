/**
 * In-memory delivery stores that honour each query's `where`, so a test can
 * seed another tenant's or school's row and see whether a predicate excludes it.
 */
import { DeliveryTestPrisma } from './report-card-delivery.spec-helper';
import type {
  DeliveryActor,
  DeliveryObservationInput,
  DeliveryPolicyInput,
} from './report-card-delivery-governance.helper';

export type Row = Record<string, unknown>;
type Order = Record<string, 'desc'>;
type Query = { where: Row; orderBy?: Order | Order[] };
type Page = { skip?: number; take?: number };

export const T = '10000000-0000-4000-8000-000000000001';
export const T2 = '10000000-0000-4000-8000-000000000002';
export const O = '20000000-0000-4000-8000-000000000001';
export const O2 = '20000000-0000-4000-8000-000000000002';
export const A = '30000000-0000-4000-8000-000000000001';
export const S = '30000000-0000-4000-8000-000000000002';
export const I = '40000000-0000-4000-8000-000000000001';
export const G = '40000000-0000-4000-8000-000000000002';
export const D = '50000000-0000-4000-8000-000000000001';
export const PREV = '50000000-0000-4000-8000-000000000002';
export const NOW = new Date('2026-12-22T12:00:00Z');

export const actor: DeliveryActor = {
  tenantId: T,
  organizationId: O,
  personId: A,
  scope: { tenantWide: false, organizationIds: [O] },
};
const evidence = {
  reason: 'Channel outcome reviewed',
  evidence: 'Observation one',
  provenance: 'School delivery desk',
  subjectId: S,
};
export const policyInput: DeliveryPolicyInput = {
  ...evidence,
  intentId: I,
  baseVersion: 0,
  channels: ['email'],
  recipientRelationships: ['guardian'],
  effectiveFrom: NOW,
  effectiveTo: null,
};
export const observation: DeliveryObservationInput = {
  ...evidence,
  intentId: D,
  issueId: I,
  recipientGuardianId: G,
  channel: 'email',
  state: 'FAILED',
  failureCode: 'PROVIDER_UNAVAILABLE',
  supersedesId: null,
};

const scope = { tenant_id: T, organization_id: O };
export const schoolRow: Row = { tenant_id: T, id: O, type: 'school' };
export const issueRow: Row = {
  ...scope,
  id: I,
  student_id: S,
  issued_by: S,
  publication_state: 'PUBLISHED',
  supersedes_id: null,
};
export const linkRow: Row = {
  tenant_id: T,
  student_id: S,
  guardian_id: G,
  relationship: 'guardian',
  guardians: { tenant_id: T, user_id: G },
};
export const policyRow: Row = {
  ...scope,
  id: 'policy-1',
  version_no: 1,
  intent_id: 'policy-intent-1',
  intent_digest: 'd',
  channels: ['email'],
  recipient_relationships: ['guardian'],
  published_by: A,
  effective_from: NOW,
  effective_to: null,
};
export const previousRow: Row = {
  ...scope,
  id: PREV,
  issue_id: I,
  channel: 'email',
};
export const auditRow: Row = {
  tenant_id: T,
  school_id: O,
  user_id: A,
  action: 'REPORT_CARD_DELIVERY_OBSERVATION',
  resource_type: 'ReportCardDelivery',
  resource_id: PREV,
  changes: { recipient_guardian_id: G },
};

function isRow(value: unknown): value is Row {
  return (
    value !== null && typeof value === 'object' && !(value instanceof Date)
  );
}

/** `lt` of a keyset predicate: dates by time, numbers by value, ids by text. */
function below(actual: unknown, bound: unknown): boolean {
  if (bound instanceof Date)
    return actual instanceof Date && actual.getTime() < bound.getTime();
  if (typeof bound === 'number')
    return typeof actual === 'number' && actual < bound;
  return typeof actual === 'string' && actual < String(bound);
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'string' && typeof b === 'string') return a.localeCompare(b);
  return Number(a) - Number(b);
}

/** Every `orderBy` term is descending, as every delivery read asks. */
function sorted(rows: Row[], orderBy: Query['orderBy']): Row[] {
  const fields = [orderBy ?? []].flat().flatMap((term) => Object.keys(term));
  return rows.sort((a, b) =>
    fields.reduce((order, f) => order || compare(b[f], a[f]), 0),
  );
}

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, wanted]) => {
    const actual = row[key];
    if (wanted === undefined) return true;
    if (key === 'OR' && Array.isArray(wanted))
      return wanted.some((one: Row) => matches(row, one));
    // Date equality is by time, as the database compares it.
    if (wanted instanceof Date)
      return actual instanceof Date && actual.getTime() === wanted.getTime();
    if (!isRow(wanted)) return actual === wanted;
    if ('lt' in wanted) return below(actual, wanted.lt);
    if (key === 'changes' && Array.isArray(wanted.path))
      return isRow(actual) && actual[String(wanted.path[0])] === wanted.equals;
    if (wanted.lte instanceof Date)
      return actual instanceof Date && actual <= wanted.lte;
    if (Array.isArray(wanted.in)) return wanted.in.includes(actual);
    if ('not' in wanted) return actual !== wanted.not;
    if (isRow(wanted.is)) return isRow(actual) && matches(actual, wanted.is);
    throw new Error(`The test store does not evaluate the filter on ${key}`);
  });
}

function table(delegate: object, rows: Row[]) {
  Reflect.set(delegate, 'findFirst', ({ where, orderBy }: Query) => {
    const found = rows.filter((row) => matches(row, where));
    return Promise.resolve(sorted(found, orderBy)[0] ?? null);
  });
  Reflect.set(
    delegate,
    'findMany',
    ({ where, orderBy, skip, take }: Query & Page) => {
      const found = sorted(
        rows.filter((row) => matches(row, where)),
        orderBy,
      );
      return Promise.resolve(found.slice(skip ?? 0, (skip ?? 0) + (take ?? 0)));
    },
  );
  Reflect.set(delegate, 'count', ({ where }: Query) =>
    Promise.resolve(rows.filter((row) => matches(row, where)).length),
  );
  Reflect.set(delegate, 'create', ({ data }: { data: Row }) => {
    const row = { id: `created-${rows.length + 1}`, ...data };
    rows.push(row);
    return Promise.resolve(row);
  });
  return rows;
}

export function deliveryStore(seed: Partial<Record<string, Row[]>> = {}) {
  const db = new DeliveryTestPrisma();
  const transaction = jest
    .spyOn(db, '$transaction')
    .mockImplementation(async (work) => {
      if (typeof work !== 'function')
        throw new Error('Expected callback transaction');
      return work(db);
    });
  return {
    db,
    transaction,
    issues: table(db.report_card_issues, [...(seed.issues ?? [issueRow])]),
    links: table(db.student_guardians, [...(seed.links ?? [linkRow])]),
    deliveries: table(db.report_card_issue_deliveries, [
      ...(seed.deliveries ?? []),
    ]),
    audits: table(db.audit_logs, [...(seed.audits ?? [])]),
    policies: table(db.report_card_delivery_policy_versions, [
      ...(seed.policies ?? [policyRow]),
    ]),
    drafts: table(db.report_card_delivery_policy_drafts, [
      ...(seed.drafts ?? []),
    ]),
    schools: table(db.organizations, [...(seed.schools ?? [schoolRow])]),
  };
}

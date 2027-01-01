import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import type { NominationInput } from './approver-grants.service';
import { approverOperation } from './approver-families';

type Row = Record<string, unknown>;
type Sql = { text: string; values: unknown[] };
export const TENANT = '10000000-0000-4000-8000-000000000001';
export const FOREIGN = '10000000-0000-4000-8000-000000000002';
export const SCHOOL = '20000000-0000-4000-8000-000000000001';
export const SIBLING = '20000000-0000-4000-8000-000000000002';
export const ADMIN = '30000000-0000-4000-8000-000000000001';
export const PERSON = '30000000-0000-4000-8000-000000000002';
export const OTHER = '30000000-0000-4000-8000-000000000003';
// No calendar date: a writer that reads the real clock must find these fixtures
// as current on any day the suite runs.
export const NOW = new Date(Math.floor(Date.now() / 1000) * 1000);
export const at = (days: number) => new Date(NOW.getTime() + days * 86_400_000);
export const END = at(1);
export const FAMILY = 'university.research_panels';
export const actor = (principalId = ADMIN): PrincipalActor => ({
  tenantId: TENANT,
  principalId,
  impersonated: false,
  mfaVerified: true,
});
export const input = (
  overrides: Partial<NominationInput> = {},
): NominationInput => ({
  organizationId: SCHOOL,
  family: FAMILY,
  personId: PERSON,
  intentId: randomUUID(),
  effectiveFrom: NOW,
  effectiveTo: END,
  reason: 'School appointment recorded',
  ...overrides,
});

function object(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
/** Independently evaluates precisely the filters sent to Prisma; unknown operators fail. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([name, condition]) => {
    if (condition === undefined) return true;
    if (name === 'NOT') {
      if (!object(condition)) throw new Error('invalid filter');
      return !matches(row, condition);
    }
    if (name === 'AND' || name === 'OR') {
      if (!Array.isArray(condition))
        throw new Error('logical filter must be an array');
      const answers = condition.map((part: unknown) => {
        if (!object(part)) throw new Error('invalid filter');
        return matches(row, part);
      });
      return name === 'AND' ? answers.every(Boolean) : answers.some(Boolean);
    }
    const value = row[name] ?? null;
    if (!object(condition) || condition instanceof Date)
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      if (operator === 'equals')
        return JSON.stringify(value) === JSON.stringify(bound);
      if (operator === 'in' && Array.isArray(bound))
        return bound.includes(value);
      if (operator === 'has')
        return Array.isArray(value) && value.includes(bound);
      if (operator === 'isEmpty')
        return Array.isArray(value) && (value.length === 0) === bound;
      if (operator === 'hasSome' && Array.isArray(bound))
        return (
          Array.isArray(value) && value.some((item) => bound.includes(item))
        );
      if (operator === 'has')
        return Array.isArray(value) && value.includes(bound);
      if (operator === 'has')
        return Array.isArray(value) && value.includes(bound);
      if (operator === 'isEmpty')
        return Array.isArray(value) && (value.length === 0) === bound;
      if (operator === 'not') return value !== bound;
      // A to-one relation filter: the related record rides on the row.
      if (operator === 'is' && object(bound))
        return object(value) && matches(value, bound);
      if (operator === 'lte' && value instanceof Date && bound instanceof Date)
        return value <= bound;
      if (operator === 'gt') {
        if (value instanceof Date && bound instanceof Date)
          return value > bound;
        if (typeof value === 'string' && typeof bound === 'string')
          return value > bound;
        return false;
      }
      throw new Error(`unmodelled operator: ${operator}`);
    });
  });
}
function table(rows: Row[] = []) {
  const read = (args: { where?: Row; take?: number; orderBy?: Row }) => {
    const found = rows.filter((row) => matches(row, args.where));
    // Keyset reads page on the id, so the double must order by it too.
    if (args.orderBy?.id === 'asc')
      found.sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1));
    return found.slice(0, args.take ?? rows.length);
  };
  return {
    rows,
    findMany: jest.fn((args: { where?: Row; take?: number }) =>
      Promise.resolve(read(args)),
    ),
    findFirst: jest.fn((args: { where?: Row }) =>
      Promise.resolve(read(args)[0] ?? null),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = {
        id: randomUUID(),
        created_at: NOW,
        role: null,
        updated_at: NOW,
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

export function world(labels = true) {
  /** What the database clock and isolation level answer; tests move them. */
  const clock = { now: NOW, isolation: 'read committed' };
  const db = {
    $queryRaw: jest.fn((query?: Sql) =>
      Promise.resolve(
        // A tagged template is a published-rule read: none is published here.
        Array.isArray(query)
          ? []
          : [{ epoch_ms: clock.now.getTime(), isolation: clock.isolation }],
      ),
    ),
    access_grants: table(),
    access_grant_revocations: table(),
    access_grant_events: table(),
    access_duty_conflicts: table(),
    platform_grant_revocations: table(),
    audit_logs: table(),
    profiles: table(
      [ADMIN, PERSON, OTHER].map((id) => ({
        id,
        tenant_id: TENANT,
        status: 'active',
      })),
    ),
    user_roles: table(
      (labels ? [ADMIN, PERSON, OTHER] : []).map((user_id) => ({
        id: randomUUID(),
        user_id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      })),
    ),
    organizations: table(
      [SCHOOL, SIBLING].map((id) => ({
        id,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
        parent_organization_id: null,
        schools: { tenant_id: TENANT, is_active: true },
      })),
    ),
    $executeRaw: jest.fn((_query?: Sql) => Promise.resolve(1)),
    $transaction: jest.fn(
      (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => run(fn),
    ),
  };
  let queue: Promise<unknown> = Promise.resolve();
  function run(
    fn: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ): Promise<unknown> {
    const result = queue.then(async () => {
      const tables = [
        db.access_grants,
        db.access_grant_revocations,
        db.access_grant_events,
        db.access_duty_conflicts,
        db.platform_grant_revocations,
        db.audit_logs,
        db.profiles,
        db.user_roles,
        db.organizations,
      ];
      const snapshots = tables.map((value) => [...value.rows]);
      try {
        return await fn(asTx(db));
      } catch (error) {
        tables.forEach((value, index) =>
          value.rows.splice(0, value.rows.length, ...snapshots[index]),
        );
        throw error;
      }
    });
    queue = result.catch(() => undefined);
    return result;
  }
  function seed(overrides: Row = {}) {
    const row: Row = {
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      scope_kind: 'SCHOOL',
      role: 'school_administrator',
      principal_id: ADMIN,
      operations: ['BP-GRANT-ISSUE-001'],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      version: 1,
      parent_grant_id: null,
      granted_by: OTHER,
      effective_from: at(-1),
      effective_to: null,
      intent_id: randomUUID(),
      request_digest: 'digest-0001',
      grant_key: 'test-key-1',
      created_at: NOW,
      updated_at: NOW,
      ...overrides,
    };
    db.access_grants.rows.push(row);
    return row;
  }
  seed();
  /** Row updates as the database answers them: a nomination is refused. */
  const updateMany = jest.fn(({ where, data }: { where: Row; data: Row }) => {
    const hit = db.access_grants.rows.filter((row) =>
      ['id', 'version', 'status'].every((name) => row[name] === where[name]),
    );
    for (const row of hit) {
      if (JSON.stringify(row.operations).includes('school.named_approver.'))
        throw new Error('school approver nominations are append-only');
      const { version, ...patch } = data;
      Object.assign(row, patch, object(version) ? {} : { version });
    }
    return Promise.resolve({ count: hit.length });
  });
  Object.assign(db.access_grants, { updateMany });
  const nominated = (overrides: Row = {}) =>
    seed({
      role: null,
      principal_id: PERSON,
      granted_by: ADMIN,
      operations: [approverOperation(FAMILY)],
      effective_to: END,
      ...overrides,
    });
  return {
    db,
    clock,
    prisma: asPrisma(db),
    tx: asTx(db),
    seed,
    nominated,
    updateMany,
  };
}

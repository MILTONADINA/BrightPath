/**
 * An in-memory tenant with two schools for the hire routes: it applies the
 * filters it is sent and fails on an operator it does not model.
 */
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

export type Row = Record<string, unknown>;

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
export const SCHOOL = '20000000-0000-4000-8000-000000000001';
export const SIBLING = '20000000-0000-4000-8000-000000000002';
export const ADMIN = '30000000-0000-4000-8000-000000000001';
export const MEMBER = '30000000-0000-4000-8000-000000000002';
export const STAFFED = '30000000-0000-4000-8000-000000000003';
export const LAPSED = '30000000-0000-4000-8000-000000000004';
export const AT_SIBLING = '30000000-0000-4000-8000-000000000005';
export const SIBLING_ADMIN = '30000000-0000-4000-8000-000000000006';
export const STAFFED_ELSEWHERE = '30000000-0000-4000-8000-000000000009';
const PAST = new Date('2020-01-01T00:00:00Z');

export function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return [condition as Row | Row[]].flat().every((c) => matches(row, c));
    if (key === 'OR') return (condition as Row[]).some((c) => matches(row, c));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    return Object.entries(condition as Row).every(([operator, bound]) => {
      if (operator === 'in') return (bound as unknown[]).includes(value);
      if (operator === 'isEmpty')
        return ((value as unknown[]).length === 0) === bound;
      if (operator === 'equals') return value === bound;
      if (operator === 'not') return value !== bound;
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt')
        return value !== null && (value as string) > (bound as string);
      if (operator === 'is')
        return value !== null && matches(value as Row, bound as Row);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });
}

interface Query {
  where?: Row;
  take?: number;
  distinct?: string[];
  orderBy?: Row;
}

function duplicate(column: string): Error {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target: [column] },
  });
}

export function table(rows: Row[] = [], uniques: string[] = []) {
  const found = ({ where, take, distinct, orderBy }: Query = {}) => {
    let hit = rows.filter((row) => matches(row, where));
    const [column] = Object.keys(orderBy ?? {});
    if (column)
      hit = [...hit].sort((a, b) =>
        String(a[column]) < String(b[column]) ? -1 : 1,
      );
    if (distinct) {
      const seen = new Set<unknown>();
      hit = hit.filter(
        (row) => !seen.has(row[distinct[0]]) && seen.add(row[distinct[0]]),
      );
    }
    return hit.slice(0, take);
  };
  const first = (query?: Query) => Promise.resolve(found(query)[0] ?? null);
  const change = ({ where, data }: { where: Row; data: Row }) => {
    const hit = found({ where });
    hit.forEach((row) => Object.assign(row, data));
    return hit;
  };
  return {
    rows,
    findMany: (query?: Query) => Promise.resolve(found(query)),
    findFirst: first,
    findUnique: (query: Query) =>
      first({
        where: (query.where?.tenant_id_intent_id as Row) ?? query.where,
      }),
    count: (query?: Query) => Promise.resolve(found(query).length),
    aggregate: () => Promise.resolve({ _sum: { units: 0 } }),
    create: ({ data }: { data: Row }) => {
      for (const column of uniques)
        if (rows.some((row) => row[column] === data[column]))
          return Promise.reject(duplicate(column));
      const row = { id: randomUUID(), created_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve({ ...row });
    },
    update: (args: { where: Row; data: Row }) =>
      Promise.resolve(change(args)[0]),
    updateMany: (args: { where: Row; data: Row }) =>
      Promise.resolve({ count: change(args).length }),
    deleteMany: ({ where }: { where: Row }) => {
      const hit = found({ where });
      for (const row of hit) rows.splice(rows.indexOf(row), 1);
      return Promise.resolve({ count: hit.length });
    },
  };
}

export function hireWorld() {
  const school = (id: string, tenant_id = TENANT): Row => ({
    id,
    tenant_id,
    type: 'school',
    is_active: true,
    archived_at: null,
    schools: { tenant_id, is_active: true },
    parent_organization_id: null,
    organizations: null,
  });
  const seats = { max: null as number | null };
  const tables = {
    organizations: table([school(SCHOOL), school(SIBLING)]),
    access_grants: table(),
    access_grant_revocations: table(),
    profiles: table(
      [
        [ADMIN, 'Ada Admin'],
        [MEMBER, 'Musa Member'],
        [STAFFED, 'Sia Staffed'],
        [LAPSED, 'Lulu Lapsed'],
        [AT_SIBLING, 'Sefu Sibling'],
        [SIBLING_ADMIN, 'Sara Sibling Admin'],
        [STAFFED_ELSEWHERE, 'Ema Elsewhere'],
      ].map(([id, full_name]) => ({
        id,
        full_name,
        email: `${id}@school.test`,
        phone: '+254700000000',
        tenant_id: TENANT,
        status: 'active',
        archived_at: null,
      })),
    ),
    staff: table([], ['user_id']),
    audit_logs: table(),
    quota_reservations: table(),
    idempotency_keys: table([], ['key']),
  };
  const grant = (principal_id: string, overrides: Row = {}) => {
    const row: Row = {
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      scope_kind: 'SCHOOL',
      principal_id,
      role: 'teacher',
      operations: [],
      purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      effective_from: PAST,
      effective_to: null,
      ...overrides,
    };
    tables.access_grants.rows.push(row);
    return row;
  };
  const staffRow = (user_id: string, organization_id: string) =>
    tables.staff.rows.push({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id,
      user_id,
      staff_number: `S-${user_id}`,
      deleted_at: null,
    });
  grant(ADMIN, { role: 'school_administrator' });
  grant(MEMBER);
  grant(STAFFED);
  staffRow(STAFFED, SCHOOL);
  grant(LAPSED, { effective_to: PAST });
  grant(AT_SIBLING, { organization_id: SIBLING });
  grant(SIBLING_ADMIN, {
    role: 'school_administrator',
    organization_id: SIBLING,
  });
  grant(STAFFED_ELSEWHERE);
  staffRow(STAFFED_ELSEWHERE, SIBLING);

  const db: Row = {
    ...tables,
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: () =>
      Promise.resolve([{ max_students: null, max_staff: seats.max }]),
    $transaction: async (work: (tx: unknown) => Promise<unknown>) => {
      const before = Object.values(tables).map((t) => [...t.rows]);
      try {
        return await work(db);
      } catch (error) {
        Object.values(tables).forEach((t, i) =>
          t.rows.splice(0, t.rows.length, ...before[i]),
        );
        throw error;
      }
    },
  };
  return { db, tables, seats, grant, staffRow };
}

export type HireWorld = ReturnType<typeof hireWorld>;

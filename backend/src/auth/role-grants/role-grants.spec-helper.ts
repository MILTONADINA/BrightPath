/* eslint-disable @typescript-eslint/require-await -- in-memory async stand-ins for Prisma calls */
import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import type { PrismaService } from '../../prisma/prisma.service';
import type { RoleGrantActor } from './role-grant-rules.helper';
import type { RoleGrantRoot } from './role-grant-issue.helper';

/**
 * In-memory grant store for the OWNER-GRANT-001 specs. It evaluates the same
 * where-clauses the helpers send to Prisma (equality, in, lte, gt, not, OR),
 * enforces the migration's unique keys with a P2002, and records every write
 * so a refusal can be shown to leave no row.
 */
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

export const NOW = new Date('2026-11-17T12:00:00.000Z');
export const TENANT_A = '0a000000-0000-4000-8000-00000000000a';
export const TENANT_B = '0b000000-0000-4000-8000-00000000000b';
export const SCHOOL_A = '1a000000-0000-4000-8000-00000000001a';
export const SCHOOL_A2 = '1c000000-0000-4000-8000-00000000001c';
export const SCHOOL_B = '1b000000-0000-4000-8000-00000000001b';
export const GROUP_A = '1d000000-0000-4000-8000-00000000001d';
export const OPERATOR = '2a000000-0000-4000-8000-00000000002a';
export const ADMIN = '2b000000-0000-4000-8000-00000000002b';
export const ADMIN_2 = '2c000000-0000-4000-8000-00000000002c';
export const STAFF = '2d000000-0000-4000-8000-00000000002d';
export const STAFF_2 = '2e000000-0000-4000-8000-00000000002e';
/** A principal that belongs to tenant B only. */
export const OUTSIDER = '2f000000-0000-4000-8000-00000000002f';

export function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    const value = row[key] ?? null;
    if (cond === null || typeof cond !== 'object' || cond instanceof Date) {
      return cond instanceof Date
        ? value instanceof Date && value.getTime() === cond.getTime()
        : value === cond;
    }
    const c = cond as Record<string, unknown>;
    if ('in' in c && !(c.in as unknown[]).includes(value)) return false;
    if ('not' in c && value === c.not) return false;
    // A Postgres array column: `has` is membership, as Prisma applies it.
    if ('has' in c && !(Array.isArray(value) && value.includes(c.has)))
      return false;
    if ('lte' in c && !(value instanceof Date && value <= (c.lte as Date)))
      return false;
    // `gt` is a time bound (Date) or the keyset cursor of a paged grant read
    // (`id > last`, a string): both are modelled, as Prisma applies them.
    if ('gt' in c) {
      const bound = c.gt;
      const above =
        value instanceof Date && bound instanceof Date
          ? value > bound
          : typeof value === 'string' &&
            typeof bound === 'string' &&
            value > bound;
      if (!above) return false;
    }
    return true;
  });
}

function project(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(
    Object.keys(select).map((k) => [k, row[k] ?? null]),
  );
}

function duplicate(): Error {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

export function table(rows: Row[], uniques: string[][]) {
  return {
    rows,
    findMany: jest.fn(
      async (a: {
        where?: Where;
        select?: Record<string, boolean>;
        take?: number;
        orderBy?: { id?: 'asc' };
      }) =>
        rows
          .filter((r) => matches(r, a.where))
          // A paged read orders by id; the fake honours it as Postgres does.
          .sort((x, y) =>
            a.orderBy?.id === 'asc'
              ? String(x.id).localeCompare(String(y.id))
              : 0,
          )
          .slice(0, a.take ?? 1000)
          .map((r) => project(r, a.select)),
    ),
    findFirst: jest.fn(
      async (a: { where?: Where; select?: Record<string, boolean> }) => {
        const hit = rows.find((r) => matches(r, a.where));
        return hit ? project(hit, a.select) : null;
      },
    ),
    findUnique: jest.fn(
      async (a: { where?: Where; select?: Record<string, boolean> }) => {
        const hit = rows.find((r) => matches(r, a.where));
        return hit ? project(hit, a.select) : null;
      },
    ),
    count: jest.fn(
      async (a: { where?: Where }) =>
        rows.filter((r) => matches(r, a.where)).length,
    ),
    create: jest.fn(
      async (a: { data: Row; select?: Record<string, boolean> }) => {
        const row: Row = {
          id: randomUUID(),
          created_at: new Date(),
          ...a.data,
        };
        for (const keys of uniques) {
          if (rows.some((r) => keys.every((k) => r[k] === row[k])))
            throw duplicate();
        }
        rows.push(row);
        return project(row, a.select);
      },
    ),
    // Postgres INSERT ... ON CONFLICT DO NOTHING when skipDuplicates is set: a
    // row clashing with any unique key is skipped (not counted), never thrown.
    createMany: jest.fn(
      async (a: { data: Row[]; skipDuplicates?: boolean }) => {
        let count = 0;
        for (const data of a.data) {
          const row: Row = {
            id: randomUUID(),
            created_at: new Date(),
            ...data,
          };
          const clash = uniques.some((keys) =>
            rows.some((r) => keys.every((k) => r[k] === row[k])),
          );
          if (clash) {
            if (a.skipDuplicates) continue;
            throw duplicate();
          }
          rows.push(row);
          count += 1;
        }
        return { count };
      },
    ),
  };
}

export function grantStoreFake() {
  const organizations: Row[] = [
    { id: SCHOOL_A, tenant_id: TENANT_A, type: 'school', is_active: true },
    { id: SCHOOL_A2, tenant_id: TENANT_A, type: 'school', is_active: true },
    { id: GROUP_A, tenant_id: TENANT_A, type: 'group', is_active: true },
    { id: SCHOOL_B, tenant_id: TENANT_B, type: 'school', is_active: true },
  ];
  // Feature 82 FR-017 duty-rule versions in force; none published by default.
  const dutyRules: {
    platform?: unknown;
    schools: Record<string, unknown>;
  } = { schools: {} };
  const db = {
    dutyRules,
    access_duty_conflicts: table([], []),
    access_grants: table([], [['tenant_id', 'intent_id']]),
    access_grant_revocations: table(
      [],
      [['grant_id'], ['tenant_id', 'intent_id']],
    ),
    access_grant_events: table([], [['tenant_id', 'intent_id']]),
    platform_grant_revocations: table([], [['grant_id'], ['intent_id']]),
    control_plane_audit_facts: table([], []),
    audit_logs: table([], []),
    organizations: table(organizations, []),
    profiles: table(
      [ADMIN, ADMIN_2, STAFF, STAFF_2]
        .map((id) => ({ id, tenant_id: TENANT_A, email: `${id}@example.test` }))
        .concat([
          {
            id: OUTSIDER,
            tenant_id: TENANT_B,
            email: `${OUTSIDER}@example.test`,
          },
        ]),
      [],
    ),
    // INV-AUTHZ-172: the users mirror a tenant-less platform grantee receives.
    public_users: table([], [['id'], ['email']]),
    // Provider subjects; empty unless a test makes one by hand.
    auth_users: table([], [['id']]),
    $executeRaw: jest.fn(async () => 1),
    $queryRaw: jest.fn(
      async (
        query: { sql?: string; values?: unknown[] },
        ...bound: unknown[]
      ): Promise<unknown[]> => {
        // The duty-rule reads are tagged templates; the rest send Prisma.sql.
        if (Array.isArray(query)) {
          const pairs = query.join('?').includes('platform_rule_publications')
            ? dutyRules.platform
            : dutyRules.schools[String(bound[1])];
          return pairs ? [{ pairs }] : [];
        }
        return db.profiles.rows
          .filter((row) => row.id === query.values?.[0])
          .map((row) => ({ id: row.id }));
      },
    ),
    $transaction: jest.fn(
      async (fn: (tx: unknown) => unknown): Promise<unknown> => fn(tables),
    ),
  };
  const tables: unknown = db;
  return db;
}

export type GrantStoreFake = ReturnType<typeof grantStoreFake>;

/** Typed Prisma surface backed by the same predicate-aware grant tables. */
export function grantPrisma(db: GrantStoreFake): PrismaService {
  const prisma = unitPrisma();
  const tables = [
    [prisma.access_grants, db.access_grants],
    [prisma.platform_grant_revocations, db.platform_grant_revocations],
    [prisma.profiles, db.profiles],
    [prisma.public_users, db.public_users],
    [prisma.control_plane_audit_facts, db.control_plane_audit_facts],
  ] as const;
  for (const [delegate, fake] of tables) {
    jest
      .spyOn(delegate, 'findMany')
      .mockImplementation(jest.fn().mockImplementation(fake.findMany));
    jest
      .spyOn(delegate, 'findFirst')
      .mockImplementation(jest.fn().mockImplementation(fake.findFirst));
    jest
      .spyOn(delegate, 'findUnique')
      .mockImplementation(jest.fn().mockImplementation(fake.findUnique));
    jest
      .spyOn(delegate, 'create')
      .mockImplementation(jest.fn().mockImplementation(fake.create));
    jest
      .spyOn(delegate, 'createMany')
      .mockImplementation(jest.fn().mockImplementation(fake.createMany));
  }
  jest
    .spyOn(prisma, '$executeRaw')
    .mockImplementation(jest.fn().mockImplementation(db.$executeRaw));
  jest
    .spyOn(prisma, '$queryRaw')
    .mockImplementation(jest.fn().mockImplementation(db.$queryRaw));
  jest.spyOn(prisma, '$transaction').mockImplementation(
    jest
      .fn()
      .mockImplementation(
        (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
          return db.$transaction(() => fn(prisma));
        },
      ),
  );
  return prisma;
}

/** No ambient credentials and no soft-delete transaction proxy around spies. */
export function unitPrisma(): PrismaService {
  return Object.assign(
    new PrismaClient({
      adapter: new PrismaPg({
        connectionString: 'postgresql://test@127.0.0.1:1/test',
      }),
    }),
    {
      onModuleInit: () => Promise.resolve(),
      onModuleDestroy: () => Promise.resolve(),
    },
  );
}

export function asRoot(db: GrantStoreFake): RoleGrantRoot {
  return db as unknown as RoleGrantRoot;
}

/** Seed one grant row directly (bootstrap facts the API never writes). */
export function seedGrant(db: GrantStoreFake, over: Row): Row {
  const row: Row = {
    id: randomUUID(),
    tenant_id: TENANT_A,
    scope_kind: 'SCHOOL',
    organization_id: SCHOOL_A,
    principal_id: ADMIN,
    role: 'school_administrator',
    granted_by: OPERATOR,
    effective_from: new Date(NOW.getTime() - 86_400_000),
    effective_to: null,
    status: 'ACTIVE',
    version: 1,
    intent_id: randomUUID(),
    request_digest: 'seed',
    created_at: NOW,
    ...over,
  };
  db.access_grants.rows.push(row);
  return row;
}

/**
 * Seed one PLATFORM operator grant. An operator grant counts only while its
 * principal has a live profile, so one (tenantless, active) is created when
 * the principal has none.
 */
export function seedOperator(db: GrantStoreFake, over: Row = {}): Row {
  const principal = (over.principal_id as string | undefined) ?? OPERATOR;
  if (!db.profiles.rows.some((p) => p.id === principal)) {
    db.profiles.rows.push({
      id: principal,
      tenant_id: null,
      status: 'active',
      email: `${principal}@example.test`,
    });
  }
  return seedGrant(db, {
    tenant_id: null,
    organization_id: null,
    scope_kind: 'PLATFORM',
    role: 'platform_operator',
    principal_id: OPERATOR,
    granted_by: ADMIN_2,
    ...over,
  });
}

export function actor(
  principalId: string,
  tenantId = TENANT_A,
): RoleGrantActor {
  return { principalId, tenantId, impersonated: false };
}

export function issueBody(over: Record<string, unknown> = {}) {
  return {
    intent_id: randomUUID(),
    principal_id: STAFF,
    role: 'teacher' as const,
    organization_id: SCHOOL_A,
    ...over,
  } as never;
}

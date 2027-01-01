/**
 * Feature 30 FR-073 test world for a bound module: an in-memory client that
 * applies the filters it is sent, one tenant with two schools, one staff
 * member, and the module under test with only the database and authentication
 * replaced.
 */
import type { ExecutionContext, ModuleMetadata } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptionService } from '../../common/encryption.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { SupabaseGuard } from '../supabase.guard';
import { ROLE_CAPABILITIES } from './first-school-role.catalogue';

export type Row = Record<string, unknown>;

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
export const SCHOOL = '20000000-0000-4000-8000-000000000001';
export const SIBLING = '20000000-0000-4000-8000-000000000002';
export const PERSON = '30000000-0000-4000-8000-000000000001';
const ADMIN = '30000000-0000-4000-8000-000000000002';

export const PAST = new Date('2020-01-01T00:00:00Z');

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  notIn: (value, bound) => !(bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  some: (value, bound) =>
    Array.isArray(value) &&
    value.some((row: Row) => matches(row, bound as Row)),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gte: (value, bound) => (value as Date) >= (bound as Date),
  lt: (value, bound) => (value as Date) < (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
  is: (value, bound) =>
    bound === null
      ? value === null
      : value !== null && matches(value as Row, bound as Row),
  // As in SQL: a null column is not "different from" anything.
  not: (value, bound) => value !== null && value !== bound,
  // Prisma compares a list column element by element.
  equals: (value, bound) =>
    Array.isArray(value) && Array.isArray(bound)
      ? value.length === bound.length && value.every((v, i) => v === bound[i])
      : value === bound,
};

export function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return [condition as Row | Row[]]
        .flat()
        .every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    const text = condition as { equals?: string; mode?: string } | null;
    // `mode: 'insensitive'` compares without case, as ILIKE does.
    if (text?.mode === 'insensitive' && typeof text.equals === 'string')
      return (
        typeof value === 'string' &&
        value.toLowerCase() ===
          text.equals.replace(/\\([\\%_])/g, '$1').toLowerCase()
      );
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    // A to-one relation filtered without `is`: match the joined row.
    // A relation the row does not have satisfies no filter on it.
    if (
      value === null &&
      typeof condition === 'object' &&
      !Object.keys(condition as Row).some((name) => name in operators)
    )
      return false;
    if (
      value !== null &&
      typeof value === 'object' &&
      !(value instanceof Date) &&
      !Array.isArray(value) &&
      !Object.keys(condition).some((name) => name in operators)
    )
      return matches(value as Row, condition as Row);
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

type Query = {
  where?: Row;
  take?: number;
  skip?: number;
  cursor?: Row;
  orderBy?: unknown;
};

export function table(rows: Row[] = []) {
  // An ordered or cursored read is by id, the only order a spec here reads.
  const found = ({ where, take, skip = 0, cursor, orderBy }: Query = {}) => {
    let hit = rows.filter((row) => matches(row, where));
    if (cursor || orderBy) {
      hit = [...hit].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    }
    if (cursor) {
      const at = hit.findIndex((row) => row.id === cursor.id);
      hit = at < 0 ? [] : hit.slice(at);
    }
    return hit.slice(skip, take === undefined ? undefined : skip + take);
  };
  const first = (query?: Query) => Promise.resolve(found(query)[0] ?? null);
  return {
    rows,
    findMany: (query?: Query) => Promise.resolve(found(query)),
    findFirst: first,
    findUnique: first,
    findFirstOrThrow: first,
    findUniqueOrThrow: first,
    count: (query?: Query) => Promise.resolve(found(query).length),
    create: ({ data }: { data: Row }) => {
      const row = { id: randomUUID(), created_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve(row);
    },
    update: ({ where, data }: { where: Row; data: Row }) => {
      const row = found({ where })[0];
      Object.assign(row, data);
      return Promise.resolve(row);
    },
    updateMany: ({ where, data }: { where: Row; data: Row }) => {
      const hit = found({ where });
      hit.forEach((row) => Object.assign(row, data));
      return Promise.resolve({ count: hit.length });
    },
    createMany: ({ data }: { data: Row[] }) => {
      rows.push(...data.map((row) => ({ id: randomUUID(), ...row })));
      return Promise.resolve({ count: data.length });
    },
  };
}

/** Names Nest asks a provider for; they are not tables. */
const NOT_TABLES = new Set([
  'then',
  'constructor',
  'onModuleInit',
  'onModuleDestroy',
  'onApplicationBootstrap',
  'beforeApplicationShutdown',
  'onApplicationShutdown',
]);

export function grantWorld(tables: Record<string, Row[]> = {}) {
  const school = (id: string, tenant_id: string): Row => ({
    id,
    tenant_id,
    type: 'school',
    is_active: true,
    archived_at: null,
    schools: { tenant_id, is_active: true },
    parent_organization_id: null,
    organizations: null,
  });
  const access = table();
  const grant = (overrides: Row = {}) => {
    const row: Row = {
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      scope_kind: 'SCHOOL',
      principal_id: PERSON,
      role: null,
      operations: [],
      purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      effective_from: PAST,
      effective_to: null,
      granted_by: ADMIN,
      ...overrides,
    };
    access.rows.push(row);
    return row;
  };
  /** The named grant a school administrator would issue. */
  const named = (capability: string, overrides: Row = {}) =>
    grant({ operations: [capability], ...overrides });
  grant({ role: 'teacher', operations: [...ROLE_CAPABILITIES.teacher] });

  const known: Record<string | symbol, unknown> = {
    access_grants: access,
    access_grant_revocations: table(),
    organizations: table([school(SCHOOL, TENANT), school(SIBLING, TENANT)]),
    profiles: table([
      { id: PERSON, tenant_id: TENANT, status: 'active', archived_at: null },
    ]),
    tenants: table([
      {
        id: TENANT,
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      },
    ]),
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: () => Promise.resolve([]),
    $transaction: (work: unknown) =>
      typeof work === 'function'
        ? (work as (tx: unknown) => Promise<unknown>)(db)
        : Promise.all(work as Promise<unknown>[]),
  };
  for (const [name, rows] of Object.entries(tables)) known[name] = table(rows);
  const db: Record<string | symbol, unknown> = new Proxy(known, {
    get: (target, key) => {
      if (key in target) return target[key];
      if (typeof key !== 'string' || NOT_TABLES.has(key) || key.startsWith('$'))
        return undefined;
      return (target[key] = table());
    },
  });

  const revoke = (row: Row) =>
    (db.access_grant_revocations as ReturnType<typeof table>).rows.push({
      tenant_id: row.tenant_id,
      grant_id: row.id,
    });
  return {
    db,
    rows: (name: string) => (db[name] as ReturnType<typeof table>).rows,
    grant,
    named,
    revoke,
  };
}

export type GrantWorld = ReturnType<typeof grantWorld>;

/**
 * The ways a person with a school role row does not hold `capability` at
 * SCHOOL. Each adds its own rows to a world that has no named grant.
 */
export function refusals(
  capability: string,
): [string, (world: GrantWorld) => unknown][] {
  return [
    ['no grant', () => undefined],
    [
      'an administrator of the school with no named grant',
      (world) =>
        world.grant({
          role: 'school_administrator',
          operations: [...ROLE_CAPABILITIES.school_administrator],
        }),
    ],
    [
      'a grant at a sibling school',
      (world) => world.named(capability, { organization_id: SIBLING }),
    ],
    [
      'a grant of another tenant',
      (world) => world.named(capability, { tenant_id: OTHER_TENANT }),
    ],
    [
      'an ended grant',
      (world) => world.named(capability, { effective_to: PAST }),
    ],
    ['a revoked grant', (world) => world.revoke(world.named(capability))],
  ];
}

/** The module over the world, the caller authenticated as the person. */
export async function moduleOver(
  world: GrantWorld,
  imports: NonNullable<ModuleMetadata['imports']>,
  user: Row = {},
  /** Ports no deployment has yet (a signing key), replaced for one spec. */
  ports: [symbol, unknown][] = [],
) {
  const builder = Test.createTestingModule({ imports })
    // Application-wide services the route does not use (queue, encryption,
    // configuration): an empty double, never the binding under test.
    // Only missing classes are doubled; an optional injection token stays
    // unset, so a runtime environment is read as the process has it.
    .useMocker((token) => {
      if (token === ConfigService) return { get: () => undefined };
      return typeof token === 'function' ? {} : undefined;
    })
    .overrideProvider(EncryptionService)
    .useValue({})
    .overrideProvider(PrismaService)
    .useValue(world.db)
    // No provider client is built: the routes under test send nothing.
    .overrideProvider(SupabaseService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...user,
        };
        return true;
      },
    });
  for (const [token, value] of ports)
    builder.overrideProvider(token).useValue(value);
  const module = await builder.compile();
  const app = module.createNestApplication();
  await app.init();
  return app;
}

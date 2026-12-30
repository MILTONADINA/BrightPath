import { randomUUID } from 'node:crypto';
import { PrincipalCapabilitiesService } from '../principal-capabilities.service';
import { PrincipalGrantTransitionsService } from '../principal-grant-transitions.service';
import { type GrantRecord } from '../principal-grant.store';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  actor,
  adminGrant,
  deliveryPrisma,
  grant,
  issueDto,
} from '../principal-capabilities.spec-helper';
import { type DutyPair } from './duty-rules.types';
import { injectedPrisma } from './injected-double.spec-helper';

/**
 * A database double for the REAL Prisma grant store: it applies exactly the
 * `where` it is sent, so a predicate removed from production code widens what
 * comes back.
 */

export const TENANT_OP = 'access.tenant_grant.revoke';
export const SCHOOL_OP = 'access.grant.revoke';
export const RULE: DutyPair = {
  operation_a: TENANT_OP,
  operation_b: SCHOOL_OP,
};

type Row = Record<string, unknown>;

export function matches(row: object, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND')
      return (want as Row[]).every((part) => matches(row, part));
    if (key === 'OR') return (want as Row[]).some((part) => matches(row, part));
    const have: unknown = Reflect.get(row, key);
    if (want === null || typeof want !== 'object' || want instanceof Date)
      return have === want;
    const test = want as { lte?: Date; gt?: Date | string; in?: unknown[] };
    if (test.in) return test.in.includes(have);
    if (test.lte) return (have as Date) <= test.lte;
    return have !== null && (have as string) > (test.gt as string);
  });
}

export const tenantGrant = (overrides: Partial<GrantRecord> = {}) =>
  grant({
    principal_id: TEACHER,
    scope_kind: 'TENANT',
    organization_id: null,
    operations: [TENANT_OP],
    ...overrides,
  });

export const schoolGrant = (overrides: Partial<GrantRecord> = {}) =>
  grant({ principal_id: TEACHER, operations: [SCHOOL_OP], ...overrides });

/** The grantor: school administrator of A and B and tenant-wide issuer. */
const grantors = () => [
  adminGrant(),
  adminGrant({ organization_id: SCHOOL_B }),
  adminGrant({
    scope_kind: 'TENANT',
    organization_id: null,
    operations: ['access.tenant_grant.issue', TENANT_OP],
  }),
];

export function database(
  input: {
    platform?: DutyPair[];
    schools?: Record<string, DutyPair[]>;
    held?: GrantRecord[];
    revoked?: { tenant_id: string; grant_id: string }[];
  } = {},
) {
  const grants: GrantRecord[] = [...grantors(), ...(input.held ?? [])];
  const events: Row[] = [];
  const calls: string[] = [];
  const find = <T extends object>(rows: T[], where: Row): T[] =>
    rows.filter((row) => matches(row, where));
  const db = {
    ...deliveryPrisma(),
    access_grants: {
      findMany: jest.fn(({ where, take }: { where: Row; take: number }) => {
        calls.push('grants');
        const hits = find(grants, where).sort((a, b) =>
          a.id.localeCompare(b.id),
        );
        return Promise.resolve(hits.slice(0, take));
      }),
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(find(grants, where)[0] ?? null),
      ),
      create: jest.fn(({ data }: { data: GrantRecord }) => {
        const row = { ...data, id: randomUUID(), created_at: new Date() };
        grants.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
        const hits = find(grants, where);
        hits.forEach((row) => Object.assign(row, data));
        return Promise.resolve({ count: hits.length });
      }),
    },
    access_grant_events: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(find(events, where)[0] ?? null),
      ),
      create: jest.fn(({ data }: { data: Row }) => {
        events.push(data);
        return Promise.resolve(data);
      }),
    },
    access_grant_revocations: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(find(input.revoked ?? [], where)),
      ),
    },
    organizations: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          where.tenant_id === T1 &&
            [SCHOOL_A, SCHOOL_B].includes(String(where.id))
            ? { id: where.id }
            : null,
        ),
      ),
    },
    access_duty_conflicts: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn((parts: TemplateStringsArray, ...values: unknown[]) => {
      const pairs = parts.join('?').includes('platform_rule_publications')
        ? input.platform
        : input.schools?.[String(values[1])];
      return Promise.resolve(pairs ? [{ pairs }] : []);
    }),
    $executeRaw: jest.fn(
      (
        query: TemplateStringsArray | { values: unknown[] },
        ...values: unknown[]
      ) => {
        // The person lock is sent as a Prisma.sql value, the held read's as a tag.
        const [key] = 'raw' in query ? values : query.values;
        calls.push(`lock:${String(key)}`);
        return Promise.resolve(0);
      },
    ),
  };
  return { db, grants, events, calls };
}

export type Database = ReturnType<typeof database>;

/** The real service and transitions over the real store and this database. */
export function services({ db }: Database) {
  const notifier = { channel: 'test', notifyGrantIssued: jest.fn() };
  const service = injectedPrisma(db).then(
    (prisma) => new PrincipalCapabilitiesService(prisma, notifier),
  );
  const stamp = async (organizationId: string | null) => {
    const kind = organizationId ? 'SCHOOL' : 'TENANT';
    return (await (await service).delegableSet(actor(), kind, organizationId))
      .authorityStamp;
  };
  const issue = async (
    organizationId: string | null,
    operations: string[],
    overrides: Record<string, unknown> = {},
  ) =>
    (await service).issue(actor(), {
      ...issueDto({
        principal_id: TEACHER,
        scope_kind: organizationId ? 'SCHOOL' : 'TENANT',
        organization_id: organizationId ?? undefined,
        operations,
        grantor_authority_stamp: await stamp(organizationId),
        ...overrides,
      }),
    });
  const reinstate = async (
    target: GrantRecord,
    expectedVersion = target.version,
  ) =>
    new PrincipalGrantTransitionsService(await service).reinstate(
      actor(),
      target.id,
      {
        intent_id: randomUUID(),
        expected_version: expectedVersion,
        grantor_authority_stamp: await stamp(target.organization_id),
      },
    );
  return { issue, reinstate };
}

export const CONFLICT = { code: 'ACCESS.GRANT.DUTY_CONFLICT' };
export const heldOps = ({ grants }: Database, principalId = TEACHER) =>
  grants.filter((g) => g.principal_id === principalId && g.status === 'ACTIVE')
    .length;
export { ADMIN, SCHOOL_A, SCHOOL_B, TEACHER };

import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  type DutyConflictRecord,
  type GrantEventRecord,
  type GrantRecord,
  type GrantStore,
  type NewGrant,
} from './principal-grant.store';
import { type PrincipalActor } from './principal-capabilities.guard';

/**
 * Independently constructed fixtures for FEATURE-30 specs (FR-006). The store
 * applies the same tenant, school, status and window predicates as the Prisma
 * adapter, but is written separately so a check removed from production code
 * is not silently re-applied here.
 */

export const T1 = '10000000-0000-4000-8000-000000000001';
export const T2 = '10000000-0000-4000-8000-000000000002';
export const SCHOOL_A = '20000000-0000-4000-8000-00000000000a';
export const SCHOOL_B = '20000000-0000-4000-8000-00000000000b';
export const ADMIN = '30000000-0000-4000-8000-000000000001';
export const TEACHER = '30000000-0000-4000-8000-000000000002';
export const OTHER = '30000000-0000-4000-8000-000000000003';
export const NOW = new Date('2026-11-10T12:00:00.000Z');
export const HOUR = 60 * 60 * 1000;

export function grant(overrides: Partial<GrantRecord> = {}): GrantRecord {
  return {
    id: randomUUID(),
    tenant_id: T1,
    scope_kind: 'SCHOOL',
    organization_id: SCHOOL_A,
    principal_id: ADMIN,
    operations: ['access.grant.read'],
    purposes: [],
    forbidden_purposes: [],
    delegable: false,
    mfa_condition: 'NONE',
    effective_from: new Date(NOW.getTime() - 24 * HOUR),
    effective_to: null,
    status: 'ACTIVE',
    version: 1,
    parent_grant_id: null,
    granted_by: OTHER,
    intent_id: randomUUID(),
    request_digest: 'a'.repeat(64),
    grant_key: randomUUID(),
    created_at: new Date(NOW.getTime() - 24 * HOUR),
    ...overrides,
  };
}

/** An administrator holding issue/revoke/read authority at SCHOOL_A, delegable. */
export function adminGrant(overrides: Partial<GrantRecord> = {}): GrantRecord {
  return grant({
    operations: [
      'access.grant.issue',
      'access.grant.revoke',
      'access.grant.reinstate',
      'access.grant.narrow',
      'access.grant.read',
      'access.exit.fence',
      'access.custom_role.compose',
    ],
    delegable: true,
    ...overrides,
  });
}

export function actor(overrides: Partial<PrincipalActor> = {}): PrincipalActor {
  return {
    tenantId: T1,
    principalId: ADMIN,
    impersonated: false,
    mfaVerified: true,
    ...overrides,
  };
}

export function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

export class MemoryGrantStore implements GrantStore {
  grants: GrantRecord[] = [];
  events: GrantEventRecord[] = [];
  conflicts: (DutyConflictRecord & {
    tenant_id: string;
    organization_id: string | null;
  })[] = [];
  orgs: { id: string; tenant_id: string }[] = [
    { id: SCHOOL_A, tenant_id: T1 },
    { id: SCHOOL_B, tenant_id: T1 },
  ];

  constructor(grants: GrantRecord[] = []) {
    this.grants = grants;
  }

  transaction<T>(fn: (store: GrantStore) => Promise<T>): Promise<T> {
    return fn(this);
  }

  findActiveGrantByKey(tenantId: string, principalId: string, key: string) {
    return Promise.resolve(
      this.grants.find(
        (g) =>
          g.tenant_id === tenantId &&
          g.principal_id === principalId &&
          g.grant_key === key &&
          g.status === 'ACTIVE',
      ) ?? null,
    );
  }

  findLiveGrants(input: {
    tenantId: string;
    principalId: string;
    organizationId: string | null;
    at: Date;
  }) {
    const at = input.at.getTime();
    return Promise.resolve(
      this.grants.filter(
        (g) =>
          g.tenant_id === input.tenantId &&
          g.principal_id === input.principalId &&
          g.status === 'ACTIVE' &&
          g.effective_from.getTime() <= at &&
          (g.effective_to === null || g.effective_to.getTime() > at) &&
          ((g.scope_kind === 'TENANT' && g.organization_id === null) ||
            (g.scope_kind === 'SCHOOL' &&
              input.organizationId !== null &&
              g.organization_id === input.organizationId)),
      ),
    );
  }

  /** Uncapped, so always complete (cap behaviour lives in the capped-read spec). */
  async findLiveGrantSet(input: Parameters<GrantStore['findLiveGrants']>[0]) {
    return { grants: await this.findLiveGrants(input), complete: true };
  }

  findGrant(tenantId: string, grantId: string) {
    return Promise.resolve(
      this.grants.find((g) => g.id === grantId && g.tenant_id === tenantId) ??
        null,
    );
  }

  findGrantByIntent(tenantId: string, intentId: string) {
    return Promise.resolve(
      this.grants.find(
        (g) => g.tenant_id === tenantId && g.intent_id === intentId,
      ) ?? null,
    );
  }

  findEventByIntent(tenantId: string, intentId: string) {
    return Promise.resolve(
      this.events.find(
        (e) => e.tenant_id === tenantId && e.intent_id === intentId,
      ) ?? null,
    );
  }

  listGrants(input: {
    tenantId: string;
    organizationId: string;
    principalId?: string;
    cursor?: string;
    take: number;
  }) {
    return Promise.resolve(
      this.grants
        .filter(
          (g) =>
            g.tenant_id === input.tenantId &&
            g.organization_id === input.organizationId &&
            (!input.principalId || g.principal_id === input.principalId) &&
            (!input.cursor || g.id > input.cursor),
        )
        .sort((a, b) => a.id.localeCompare(b.id))
        .slice(0, Math.min(input.take, 100)),
    );
  }

  organizationInTenant(tenantId: string, organizationId: string) {
    return Promise.resolve(
      this.orgs.some(
        (o) => o.id === organizationId && o.tenant_id === tenantId,
      ),
    );
  }

  /** One process, one test at a time: nothing to lock. */
  lockPerson(_tenantId: string, _principalId: string): Promise<void> {
    return Promise.resolve();
  }

  findHeldDuties(input: { tenantId: string; principalId: string; at: Date }) {
    return Promise.resolve(
      this.grants.filter(
        (g) =>
          g.tenant_id === input.tenantId &&
          g.principal_id === input.principalId &&
          g.status === 'ACTIVE' &&
          (g.effective_to === null || g.effective_to > input.at),
      ),
    );
  }

  dutyConflicts(tenantId: string, organizationId: string | null) {
    return Promise.resolve(
      this.conflicts.filter(
        (c) =>
          c.tenant_id === tenantId &&
          (c.organization_id === null || c.organization_id === organizationId),
      ),
    );
  }

  createGrant(input: NewGrant) {
    const duplicate = this.grants.some(
      (g) =>
        g.status === 'ACTIVE' &&
        input.status === 'ACTIVE' &&
        g.tenant_id === input.tenant_id &&
        g.principal_id === input.principal_id &&
        g.grant_key === input.grant_key,
    );
    if (duplicate) return Promise.reject(uniqueViolation());
    const row: GrantRecord = {
      ...input,
      id: randomUUID(),
      created_at: new Date(),
    };
    this.grants.push(row);
    return Promise.resolve(row);
  }

  transitionGrant(input: {
    tenantId: string;
    grantId: string;
    expectedVersion: number;
    expectedStatus: GrantRecord['status'];
    patch: Partial<GrantRecord>;
  }) {
    const row = this.grants.find(
      (g) =>
        g.id === input.grantId &&
        g.tenant_id === input.tenantId &&
        g.version === input.expectedVersion &&
        g.status === input.expectedStatus,
    );
    if (!row) return Promise.resolve(0);
    Object.assign(row, input.patch);
    return Promise.resolve(1);
  }

  appendEvent(event: GrantEventRecord) {
    if (
      this.events.some(
        (e) =>
          e.tenant_id === event.tenant_id && e.intent_id === event.intent_id,
      )
    ) {
      return Promise.reject(uniqueViolation());
    }
    this.events.push(event);
    return Promise.resolve();
  }
}

/** Live grants of one principal at `at` for quick assertions. */
export function liveFor(
  store: MemoryGrantStore,
  principalId: string,
  at = NOW,
) {
  return store.grants.filter(
    (g) =>
      g.principal_id === principalId &&
      g.status === 'ACTIVE' &&
      g.effective_from <= at &&
      (g.effective_to === null || g.effective_to > at),
  );
}

/** In-memory delivery delegate with the same tenant/school predicates as Prisma. */
export function deliveryPrisma() {
  const rows: Record<string, unknown>[] = [];
  return {
    rows,
    access_grant_deliveries: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: randomUUID(),
          failure_code: null,
          attempted_at: null,
          created_at: new Date(),
          ...data,
        };
        rows.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hits = rows.filter((r) =>
            Object.entries(where).every(([k, v]) => r[k] === v),
          );
          hits.forEach((r) => Object.assign(r, data));
          return Promise.resolve({ count: hits.length });
        },
      ),
      findMany: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          rows.filter((r) =>
            Object.entries(where).every(([k, v]) => r[k] === v),
          ),
        ),
      ),
    },
  };
}

export function issueDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: randomUUID(),
    principal_id: TEACHER,
    scope_kind: 'SCHOOL' as const,
    organization_id: SCHOOL_A,
    operations: ['access.grant.read'],
    mfa_condition: 'NONE' as const,
    grantor_authority_stamp: '',
    ...overrides,
  };
}

/**
 * The grant fixtures are dated relative to NOW while the service stamps
 * `effective_from`/`created_at` from the system clock. Pin only `Date` to NOW
 * (timers, microtasks and nextTick stay real) so "live at NOW" assertions do
 * not depend on the day the suite runs.
 */
export function pinClockToNow(): void {
  beforeEach(() => {
    jest.useFakeTimers({
      now: NOW,
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
  });
  afterEach(() => jest.useRealTimers());
}

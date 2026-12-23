/** INV-TENANCY-099: what every G3.3 row kind shares. */
import { HttpException, type Provider, type Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ADMIN_A,
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { DomainException } from '../errors/domain.exception';
import {
  routeGuards,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import { requestSnapshotPrisma } from '../testing/request-snapshot-prisma.spec-helper';

export interface RowResult {
  readonly actual: Record<string, string>;
  readonly expected: Record<string, string>;
}
export type Prover = (route: CompiledRoute) => Promise<RowResult>;

export const reflector = new Reflector();

/** The provider session every row's request carries. */
export const SESSION_ID = '00000000-0000-4000-8000-0000000000ee';

/**
 * requestSnapshotPrisma plus a live auth.sessions row: in production the
 * snapshot refuses a subject whose provider session it cannot read (SEC-059).
 */
export function liveSnapshotPrisma(
  tenantId: string,
  models: Record<string, unknown>,
): Record<string, unknown> {
  return requestSnapshotPrisma(tenantId, {
    $queryRaw: () => Promise.resolve([{ not_after: null }]),
    ...models,
  });
}

export function requireGuard(route: CompiledRoute, guard: Type<unknown>): void {
  if (!routeGuards(route).includes(guard))
    throw new Error(`${route.binding}: ${guard.name} is not declared`);
}

/** The route must still be served by this handler (in-handler rows). */
export function requireHandler<T>(
  route: CompiledRoute,
  controller: Type<T>,
  ...methods: (keyof T & string)[]
): void {
  if (
    route.controller !== controller ||
    !(methods as string[]).includes(route.handler.name)
  )
    throw new Error(`${route.binding}: the proven handler no longer serves it`);
}

/** Nest DI builds the class under test; the Prisma double is a useValue. */
export async function fromModule<T>(
  type: Type<T>,
  prisma: object,
  providers: Provider[] = [],
): Promise<T> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      Reflector,
      type,
      { provide: PrismaService, useValue: prisma },
      ...providers,
    ],
  }).compile();
  return moduleRef.get(type);
}

/** `admitted()` on success, else the refusal as '<status>[ <code>]'. */
export async function outcome(
  run: () => unknown,
  admitted: () => string = () => 'ADMIT',
): Promise<string> {
  try {
    if ((await run()) === false) return 'FALSE';
    return admitted();
  } catch (error) {
    if (error instanceof DomainException)
      return `${error.getStatus()} ${error.code}`;
    if (error instanceof HttpException) return `${error.getStatus()}`;
    throw error;
  }
}

export interface Extra {
  user?: Record<string, unknown>;
  headers?: Record<string, string>;
  params?: Record<string, string>;
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
}

export function sessionRequest(route: CompiledRoute, extra: Extra = {}) {
  return {
    method: route.binding.split(' ')[0],
    user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A, sessionId: SESSION_ID },
    headers: {},
    params: route.binding.includes(':organizationId')
      ? { organizationId: LEAF_A1 }
      : {},
    query: {},
    body: {},
    ...extra,
  };
}

export const IMPERSONATED: Extra = {
  user: {
    sub: PRINCIPAL_A1,
    tenant_id: TENANT_A,
    sessionId: SESSION_ID,
    actorSub: ADMIN_A,
    impersonationSessionId: 'imp-1',
  },
};

/** The sibling school named by query, body and header. */
export const NAMES_SIBLING: Readonly<Record<string, Extra>> = {
  siblingQuery: { query: { organization_id: LEAF_A2 } },
  siblingBody: { body: { organization_id: LEAF_A2 } },
  siblingHeader: { headers: { 'x-school-id': LEAF_A2 } },
};

export const same = (
  names: readonly string[],
  answer: string,
): Record<string, string> =>
  Object.fromEntries(names.map((name) => [name, answer]));

type Rec = Record<string, unknown>;

/** A grant store that applies the where the backend sends (service_role). */
export function grantWorld() {
  const grants: Rec[] = [];
  const revocations: Rec[] = [];
  const prisma = {
    access_grants: table(grants, []),
    access_grant_revocations: table(revocations, []),
    organizations: table(
      [LEAF_A1, LEAF_A2].map((id) => ({
        id,
        tenant_id: TENANT_A,
        type: 'school',
        is_active: true,
        archived_at: null,
      })),
      [],
    ),
    schools: table([], []),
  };
  let seq = 0;
  return {
    prisma,
    grant(tenant: string, school: string, role: string): string {
      seq += 1;
      const id = `grant-${seq}`;
      grants.push({
        id,
        tenant_id: tenant,
        scope_kind: 'SCHOOL',
        organization_id: school,
        principal_id: PRINCIPAL_A1,
        role,
        status: 'ACTIVE',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: null,
      });
      return id;
    },
    revoke(tenant: string, id: string): void {
      revocations.push({ tenant_id: tenant, grant_id: id });
    },
  };
}

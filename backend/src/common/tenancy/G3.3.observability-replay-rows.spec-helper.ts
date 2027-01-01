/**
 * INV-TENANCY-099: rows of the observability, callback receipt and replay routes
 * (features 55 and 56). The real guards decide them over a grant store that
 * applies the where the backend sends.
 */
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { ApiProviderObservabilityCapabilityGuard } from '../../audit/api-provider-observability-capability.guard';
import type { ProductionSignalService } from '../../audit/production-signal.service';
import { verifyOperatorRoster } from '../../auth/role-grants/authority-operator-roster.helper';
import { operatorGrantTables } from '../../auth/role-grants/authority-source.operator-grant.spec-helper';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { ActingSchoolNarrowGuard } from '../guards/acting-school-narrow.guard';
import {
  IMPERSONATED,
  outcome,
  requireGuard,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const contextOf = (handler: unknown, controller: unknown, req: object) =>
  ({
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

/** The capability each route declares, read from the compiled handler. */
function declared(key: string, handler: object): string {
  const value = Reflect.getMetadata(key, handler) as string | string[];
  return Array.isArray(value) ? value[0] : value;
}

export const proveStoredSchoolDuty: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, StoredSchoolCapabilityGuard);
  requireGuard(route, ActingSchoolNarrowGuard);
  const capability = declared('storedSchoolCapability', route.handler);
  const revocations: Record<string, unknown>[] = [];
  const row = (id: string, school: string, over: object) => ({
    id,
    tenant_id: TENANT_A,
    scope_kind: 'SCHOOL',
    organization_id: school,
    principal_id: PRINCIPAL_A1,
    status: 'ACTIVE',
    delegable: false,
    mfa_condition: 'NONE',
    purposes: [],
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
    ...over,
  });
  const prisma = {
    access_grants: table(
      [
        row('staff', LEAF_A1, { role: 'teacher', operations: [] }),
        row('named', LEAF_A1, { role: null, operations: [capability] }),
      ],
      [],
    ),
    access_grant_revocations: table(revocations, []),
    organizations: {
      findFirst: () => Promise.resolve({ id: LEAF_A1 }),
    },
    profiles: {
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    },
  };
  const held = new StoredSchoolCapabilityGuard(
    new Reflector(),
    prisma as never,
  );
  const acting = new ActingSchoolNarrowGuard(prisma as never);
  const decide = (extra: Extra = {}) => {
    const req = sessionRequest(route, {
      headers: { 'x-school-id': LEAF_A1 },
      ...extra,
    }) as { organizationScope?: { organizationIds: string[] } };
    const context = contextOf(route.handler, route.controller, req);
    return outcome(
      async () =>
        (await held.canActivate(context)) && acting.canActivate(context),
      () => `ADMIT ${req.organizationScope?.organizationIds.join()}`,
    );
  };
  const actual: Record<string, string> = {
    positive: await decide(),
    siblingSchool: await decide({ headers: { 'x-school-id': LEAF_A2 } }),
    foreignTenant: await decide({
      user: { sub: PRINCIPAL_A1, tenant_id: TENANT_B, sessionId: SESSION_ID },
    }),
    impersonated: await decide(IMPERSONATED),
  };
  revocations.push({ tenant_id: TENANT_A, grant_id: 'named' });
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      positive: `ADMIT ${LEAF_A1}`,
      siblingSchool: '403',
      foreignTenant: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};

export const proveObservabilitySignals: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ApiProviderObservabilityCapabilityGuard);
  const capability = declared(
    'apiProviderObservabilityCapability',
    route.handler,
  );
  const now = Date.now();
  const roster = rosterFixture({
    target: INSTALLED_TARGET,
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    rawEntries: [
      {
        person_id: PRINCIPAL_A1,
        capabilities: [capability].flat(),
        effective_from: new Date(now - 60_000).toISOString(),
        expires_at: new Date(now + 3_600_000).toISOString(),
        revoked: false,
      },
    ],
  }).current();
  const mark = verifyOperatorRoster(roster, new Date())!;
  let holders = [PRINCIPAL_A1];
  const tables = operatorGrantTables(() => holders);
  const guard = new ApiProviderObservabilityCapabilityGuard(
    new Reflector(),
    {
      ...tables,
      profiles: {
        ...tables.profiles,
        findFirst: () =>
          Promise.resolve({ status: 'active', archived_at: null }),
      },
    } as never,
    { record: () => undefined } as unknown as ProductionSignalService,
    { current: () => Promise.resolve(roster) },
    {
      read: () =>
        Promise.resolve({ sequence: mark.sequence, digest: mark.digest }),
    } as never,
  );
  // The workflow duties also ask for a proven second factor.
  const proves = [capability]
    .flat()
    .some((name) => String(name).startsWith('workflow.'));
  const decide = (user: object, extra: Extra = {}, proven = true) => {
    const req = sessionRequest(route, { user: user as never, ...extra });
    if (proves && proven) attachSnapshot(req, secondFactorSnapshot(req.user));
    return outcome(() =>
      guard.canActivate(contextOf(route.handler, route.controller, req)),
    );
  };
  const operator = {
    sub: PRINCIPAL_A1,
    tenant_id: null,
    sessionId: SESSION_ID,
  };
  const actual: Record<string, string> = {
    positive: await decide(operator),
    anotherPrincipal: await decide({ ...operator, sub: LEAF_A2 }),
    impersonated: await decide(IMPERSONATED.user as object),
  };
  if (proves) actual.noSecondFactor = await decide(operator, {}, false);
  holders = [];
  actual.afterRevocation = await decide(operator);
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      anotherPrincipal: '403 OPERATION.NOT_PERMITTED',
      impersonated: '403 OPERATION.NOT_PERMITTED',
      afterRevocation: '403 OPERATION.NOT_PERMITTED',
      ...(proves ? { noSecondFactor: '403 SECURITY.STEP_UP.REQUIRED' } : {}),
    },
  };
};

function secondFactorSnapshot(user: object) {
  return {
    kind: 'request' as const,
    subjectId: (user as { sub: string }).sub,
    tenantId: null,
    leafSchoolId: null,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    revoked: false,
    assurance: 'aal2' as const,
    capabilities: new Set<string>(),
    takenAt: new Date().toISOString(),
    mfa: { sessionProven: true },
  };
}

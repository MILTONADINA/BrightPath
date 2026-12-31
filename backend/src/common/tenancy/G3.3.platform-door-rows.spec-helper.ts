/**
 * INV-TENANCY-099 rows of the platform operator doors (PS-AC1..PS-AC4): every
 * guard the route declares after SupabaseGuard runs, the real class, over one
 * grant store whose grant can be revoked between two requests.
 */
import type { CanActivate, Type } from '@nestjs/common';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { TenantProvisioningOperatorGuard } from '../../domain-persistence/tenant-provisioning-operator.guard';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  routeContext,
  routeGuards,
} from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  liveSnapshotPrisma,
  outcome,
  requireGuard,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const GUARDS: readonly Type<CanActivate>[] = [
  RolesGuard,
  PlatformOperatorGrantGuard,
  TenantProvisioningOperatorGuard,
];

/** The school account holds the same PLATFORM grant (INV-AUTHZ-355). */
function world(subject: string, tenantId: string | null) {
  const grants: Record<string, unknown>[] = [
    {
      id: 'platform-grant',
      principal_id: subject,
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      status: 'ACTIVE',
      effective_from: new Date('2020-01-01T00:00:00.000Z'),
      effective_to: null,
    },
  ];
  const profile = {
    id: subject,
    tenant_id: tenantId,
    organization_id: null,
    status: 'active',
    archived_at: null,
    updated_at: null,
    must_change_password: false,
  };
  const prisma = liveSnapshotPrisma(TENANT_A, {
    user_roles: table([], []),
    profiles: {
      findUnique: () => Promise.resolve(profile),
      findMany: () => Promise.resolve([profile]),
    },
    organizations: {
      findFirst: () => Promise.resolve(null),
      findMany: () => Promise.resolve([]),
    },
    schools: table([], []),
    access_grants: table(grants, []),
    platform_grant_revocations: table([], []),
    access_grant_revocations: table([], []),
  });
  return { prisma, grants };
}

export const provePlatformDoor: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const declared = GUARDS.filter((guard) => routeGuards(route).includes(guard));
  if (declared.length === 0)
    throw new Error(`${route.binding}: no operator guard is declared`);

  const decide = async (
    db: ReturnType<typeof world>,
    extra: Extra,
  ): Promise<string> => {
    const req = sessionRequest(route, extra) as never;
    return outcome(async () => {
      for (const type of declared) {
        const guard = await fromModule(type, db.prisma);
        if (!(await guard.canActivate(routeContext(route, req)))) return false;
      }
      return true;
    });
  };
  const operator: Extra = {
    user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
  };
  const live = world(PRINCIPAL_A1, null);
  const none = world(PRINCIPAL_A1, null);
  none.grants.length = 0;
  const actual: Record<string, string> = {
    positive: await decide(live, operator),
    noGrant: await decide(none, operator),
    schoolAccountWithGrant: await decide(world(ADMIN_A, TENANT_A), {
      user: { sub: ADMIN_A, tenant_id: TENANT_A, sessionId: SESSION_ID },
    }),
    impersonated: await decide(world(PRINCIPAL_A1, TENANT_A), IMPERSONATED),
    beforeRevocation: await decide(live, operator),
  };
  live.grants.length = 0;
  actual.afterRevocation = await decide(live, operator);
  const refused = (value: string) => (value.startsWith('403') ? value : '403');
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      noGrant: refused(actual.noGrant),
      schoolAccountWithGrant: refused(actual.schoolAccountWithGrant),
      impersonated: refused(actual.impersonated),
      beforeRevocation: 'ADMIT',
      afterRevocation: refused(actual.afterRevocation),
    },
  };
};

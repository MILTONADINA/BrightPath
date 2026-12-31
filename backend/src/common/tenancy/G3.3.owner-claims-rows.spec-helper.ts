/**
 * INV-TENANCY-099: the owner's cancellation, address and domain routes (feature
 * 36 FR-017b, FR-018c) and the operators' cancellation terms (FR-018b). The
 * real guard, handler, lifecycle authority and authority-source resolver
 * decide; only the services, the stores and the step-up are doubles.
 */
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  memoryRosterMark,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import { operatorGrantTables } from '../../auth/role-grants/authority-source.operator-grant.spec-helper';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { PrismaTenantOwnerRecords } from '../../auth/role-grants/tenant-owner-records.store';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DomainClaimController } from '../../platform/tenant-lifecycle/domain-claim.controller';
import { SlugClaimController } from '../../platform/tenant-lifecycle/slug-claim.controller';
import type { PrismaService } from '../../prisma/prisma.service';
import { CancellationTermsController } from '../../tenancy-lifecycle/cancellation-terms.controller';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantCancellationController } from '../../tenancy-lifecycle/tenant-cancellation.controller';
import {
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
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
  requireHandler,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const CLAIM = '00000000-0000-4000-8000-0000000000c1';
const stepUps = (missing: boolean) => ({
  latestStepUp: (personId: string, tenantId: string, capability: string) =>
    Promise.resolve(
      missing
        ? null
        : {
            personId,
            tenantId,
            capability,
            factor: 'TOTP' as const,
            verifiedAt: new Date(Date.now() - 1000),
            expiresAt: new Date(Date.now() + 60_000),
          },
    ),
});

const counting = () => {
  const count = { served: 0 };
  const service = new Proxy(
    {},
    { get: () => () => Promise.resolve((count.served += 1)) },
  );
  return { count, service };
};

const OWNER_HANDLERS: Readonly<Record<string, readonly string[]>> = {
  TenantCancellationController: ['review', 'withdraw'],
  SlugClaimController: ['list', 'confirm', 'release'],
  DomainClaimController: ['list', 'verify', 'rotate', 'remove'],
};

interface OwnerAttempt {
  tenant?: string;
  impersonated?: boolean;
  ended?: boolean;
  noStepUp?: boolean;
}

export const proveOwnerClaims: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const controller = [
    TenantCancellationController,
    SlugClaimController,
    DomainClaimController,
  ].find((type) => type === (route.controller as unknown));
  if (!controller) throw new Error(`${route.binding}: no proven handler`);
  requireHandler(
    route,
    controller as typeof SlugClaimController,
    ...(OWNER_HANDLERS[controller.name] as ['list']),
  );
  const name = route.handler.name;

  const decide = async (attempt: OwnerAttempt = {}) => {
    const tenant = attempt.tenant ?? TENANT_A;
    const prisma = liveSnapshotPrisma(tenant, {
      user_roles: { findMany: () => Promise.resolve([]) },
      tenant_owner_records: {
        findFirst: (a: { where: { tenant_id: string } }) =>
          Promise.resolve(
            a.where.tenant_id === TENANT_A && !attempt.ended
              ? {
                  tenant_id: TENANT_A,
                  owner_person_id: PRINCIPAL_A1,
                  recorded_at: new Date(0),
                  ended_at: null,
                }
              : null,
          ),
      },
    }) as object as PrismaService;
    Object.assign((prisma as unknown as { profiles: object }).profiles, {
      findFirst: () =>
        Promise.resolve({
          tenant_id: tenant,
          status: 'active',
          archived_at: null,
        }),
    });
    const authority = new TenancyLifecycleAuthority(
      new RoleGrantTenancyLifecycleGrants(
        {} as never,
        new AuthoritySourceResolver(
          prisma,
          undefined,
          new PrismaTenantOwnerRecords(prisma),
          stepUps(attempt.noStepUp === true),
        ),
      ),
      { hasFreshElevation: () => Promise.resolve(!attempt.noStepUp) },
    );
    const { count, service } = counting();
    const request = sessionRequest(route, {
      user: { sub: PRINCIPAL_A1, tenant_id: tenant, sessionId: SESSION_ID },
      params: { tenantId: TENANT_A },
      ...(attempt.impersonated ? IMPERSONATED : {}),
    });
    const target = new (
      controller as unknown as new (...args: unknown[]) => object
    )(authority, service);
    const handler = route.handler as (...args: unknown[]) => Promise<unknown>;
    const args: unknown[] =
      name === 'list'
        ? [TENANT_A, {}, request]
        : name === 'review'
          ? [TENANT_A, request]
          : name === 'withdraw'
            ? [TENANT_A, CLAIM, request]
            : [TENANT_A, CLAIM, {}, request];
    const guard = routeGuards(route).includes(RolesGuard)
      ? await fromModule(RolesGuard, prisma)
      : undefined;
    const answer = await outcome(async () => {
      if (guard && !(await guard.canActivate(routeContext(route, request))))
        return false;
      await handler.apply(target, args);
      return true;
    });
    return `${answer} served=${count.served}`;
  };

  const guarded = routeGuards(route).includes(RolesGuard);
  return {
    actual: {
      positive: await decide(),
      foreignTenant: await decide({ tenant: TENANT_B }),
      impersonated: await decide({ impersonated: true }),
      afterRevocation: await decide({ ended: true }),
      withoutStepUp: await decide({ noStepUp: true }),
    },
    expected: {
      positive: 'ADMIT served=1',
      foreignTenant: guarded
        ? '403 served=0'
        : '403 LIFECYCLE.OPERATION.NOT_GRANTED served=0',
      impersonated: '403 served=0',
      afterRevocation: guarded
        ? '403 served=0'
        : '403 LIFECYCLE.OPERATION.NOT_GRANTED served=0',
      withoutStepUp: '403 LIFECYCLE.OPERATION.NOT_GRANTED served=0',
    },
  };
};

/** A roster signed now, naming this person with these duties. */
function rosterSource(duties: readonly string[]) {
  const from = new Date(Date.now() - 60_000);
  const to = new Date(Date.now() + 60_000);
  const fixture = rosterFixture({
    personId: PRINCIPAL_A1,
    capabilities: duties,
    issuedAt: from,
    expiresAt: to,
    entry: {
      effective_from: from.toISOString(),
      expires_at: to.toISOString(),
    },
  });
  return { current: () => Promise.resolve(fixture.current()) };
}

interface TermsAttempt {
  duties?: readonly string[];
  granted?: boolean;
  noStepUp?: boolean;
  impersonated?: boolean;
}

export const proveCancellationTerms: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, RolesGuard);
  requireHandler(
    route,
    CancellationTermsController,
    'organizations',
    'versions',
    'draft',
    'publish',
  );
  const name = route.handler.name;
  const write = name === 'draft' || name === 'publish';
  const duty = `saas.cancellation_terms.${name === 'publish' ? 'publish' : 'draft'}`;

  const decide = async (attempt: TermsAttempt = {}) => {
    const prisma = liveSnapshotPrisma(TENANT_A, {
      ...operatorGrantTables(() =>
        attempt.granted === false ? [] : [PRINCIPAL_A1],
      ),
      user_roles: {
        findMany: () => Promise.resolve([{ role: 'platform_admin' }]),
      },
    }) as object as PrismaService;
    // A write path reads the operator's live profile.
    Object.assign((prisma as unknown as { profiles: object }).profiles, {
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    });
    const resolver = new AuthoritySourceResolver(
      prisma,
      undefined,
      undefined,
      stepUps(false),
      rosterSource(attempt.duties ?? [duty]),
      memoryRosterMark(),
    );
    const authority = new TenancyLifecycleAuthority(
      new RoleGrantTenancyLifecycleGrants({} as never, resolver),
      { hasFreshElevation: () => Promise.resolve(!attempt.noStepUp) },
    );
    const { count, service } = counting();
    const extra: Extra = attempt.impersonated ? IMPERSONATED : {};
    const request = sessionRequest(route, {
      user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
      ...extra,
    });
    const target = new (
      CancellationTermsController as unknown as new (
        ...args: unknown[]
      ) => object
    )(authority, service);
    const handler = route.handler as (...args: unknown[]) => Promise<unknown>;
    const args: unknown[] =
      name === 'organizations'
        ? [{}, request]
        : name === 'versions'
          ? [TENANT_A, request]
          : name === 'draft'
            ? [TENANT_A, {}, request]
            : [TENANT_A, CLAIM, {}, request];
    const guard = await fromModule(RolesGuard, prisma);
    const answer = await outcome(async () => {
      if (!(await guard.canActivate(routeContext(route, request))))
        return false;
      await handler.apply(target, args);
      return true;
    });
    return `${answer} served=${count.served}`;
  };

  return {
    actual: {
      positive: await decide(),
      rosterWithoutTheDuty: await decide({
        duties: ['release.manifest.admit'],
      }),
      rosterWithoutLiveGrant: await decide({ granted: false }),
      impersonated: await decide({ impersonated: true }),
      withoutStepUp: await decide({ noStepUp: true }),
    },
    expected: {
      positive: 'ADMIT served=1',
      rosterWithoutTheDuty: '403 LIFECYCLE.OPERATION.NOT_GRANTED served=0',
      // The route guard refuses first: no live grant, no platform role.
      rosterWithoutLiveGrant: '403 served=0',
      impersonated: '403 served=0',
      withoutStepUp: write
        ? '403 LIFECYCLE.STEP_UP.REQUIRED served=0'
        : 'ADMIT served=1',
    },
  };
};

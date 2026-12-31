/**
 * INV-TENANCY-099: the owner's cancellation, address and domain routes (feature
 * 36 FR-017b, FR-018c) and the operators' cancellation terms (FR-018b). The
 * real guard, handler, lifecycle authority and authority-source resolver
 * decide; only the services, the stores and the step-up are doubles.
 */
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { PrismaTenantOwnerRecords } from '../../auth/role-grants/tenant-owner-records.store';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DomainClaimController } from '../../platform/tenant-lifecycle/domain-claim.controller';
import { SlugClaimController } from '../../platform/tenant-lifecycle/slug-claim.controller';
import { PrismaService } from '../../prisma/prisma.service';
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

export { proveCancellationTerms } from './G3.3.cancellation-terms.spec-helper';

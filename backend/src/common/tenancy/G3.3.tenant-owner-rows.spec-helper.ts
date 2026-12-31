/**
 * INV-TENANCY-099: the tenant owner's school and transfer rows (feature 36
 * FR-013 to FR-017a). The real RolesGuard, handler, lifecycle authority and
 * authority-source resolver decide. The owner's authority is tenant-wide, so a
 * sibling school is admitted; only the services and the step-up are doubles.
 */
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { PrismaTenantOwnerRecords } from '../../auth/role-grants/tenant-owner-records.store';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import { SchoolArchiveController } from '../../tenancy-lifecycle/school-archive.controller';
import { SchoolCreateController } from '../../tenancy-lifecycle/school-create.controller';
import { SchoolMoveController } from '../../tenancy-lifecycle/school-move.controller';
import { SchoolRenameController } from '../../tenancy-lifecycle/school-rename.controller';
import { StaffTransferController } from '../../tenancy-lifecycle/staff-transfer.controller';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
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

const CONTROLLERS = [
  [SchoolCreateController, 'create'],
  [SchoolRenameController, 'rename'],
  [SchoolArchiveController, 'archive'],
  [SchoolMoveController, 'topology'],
  [SchoolMoveController, 'move'],
  [StaffTransferController, 'transfer'],
  [StaffTransferController, 'candidates'],
] as const;

interface Attempt {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  ended?: boolean;
  noStepUp?: boolean;
}

export const proveTenantOwnerLifecycle: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, RolesGuard);
  const served = CONTROLLERS.find(
    ([controller, method]) =>
      route.controller === controller && route.handler.name === method,
  );
  if (!served) throw new Error(`${route.binding}: no proven handler`);
  const [controller, method] = served;
  requireHandler(
    route,
    controller as typeof SchoolMoveController,
    method as 'move',
  );

  const decide = async (attempt: Attempt = {}) => {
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
    // The resolver reads the caller's live tenant with findFirst.
    Object.assign((prisma as unknown as { profiles: object }).profiles, {
      findFirst: () =>
        Promise.resolve({
          tenant_id: tenant,
          status: 'active',
          archived_at: null,
        }),
    });
    const sources = new AuthoritySourceResolver(
      prisma,
      undefined,
      new PrismaTenantOwnerRecords(prisma),
      {
        latestStepUp: (personId, tenantId, capability) =>
          Promise.resolve(
            attempt.noStepUp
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
      },
    );
    const authority = new TenancyLifecycleAuthority(
      new RoleGrantTenancyLifecycleGrants({} as never, sources),
      { hasFreshElevation: () => Promise.resolve(!attempt.noStepUp) },
    );
    let served = 0;
    const service = new Proxy(
      {},
      { get: () => () => Promise.resolve((served += 1)) },
    );
    const extra: Extra = attempt.impersonated ? IMPERSONATED : {};
    const request = sessionRequest(route, {
      user: { sub: PRINCIPAL_A1, tenant_id: tenant, sessionId: SESSION_ID },
      params: { id: attempt.school ?? LEAF_A1 },
      ...extra,
    });
    const guard = await fromModule(RolesGuard, prisma);
    const target = new (controller as new (...args: unknown[]) => object)(
      authority,
      service,
    );
    const handler = route.handler as (...args: unknown[]) => Promise<unknown>;
    const args: unknown[] = ['rename', 'archive', 'move'].includes(method)
      ? [attempt.school ?? LEAF_A1, {}, request]
      : [{}, request];
    const answer = await outcome(async () => {
      if (!(await guard.canActivate(routeContext(route, request))))
        return false;
      await handler.apply(target, args);
      return true;
    });
    return `${answer} served=${served}`;
  };

  return {
    actual: {
      positive: await decide(),
      siblingSchool: await decide({ school: LEAF_A2 }),
      foreignTenant: await decide({ tenant: TENANT_B }),
      impersonated: await decide({ impersonated: true }),
      afterRevocation: await decide({ ended: true }),
      withoutStepUp: await decide({ noStepUp: true }),
    },
    expected: {
      positive: 'ADMIT served=1',
      siblingSchool: 'ADMIT served=1',
      foreignTenant: '403 served=0',
      impersonated: '403 served=0',
      afterRevocation: '403 served=0',
      withoutStepUp: '403 LIFECYCLE.OPERATION.NOT_GRANTED served=0',
    },
  };
};

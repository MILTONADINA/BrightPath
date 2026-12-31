/**
 * INV-TENANCY-099: rows of the two first-school operator reads (feature 36
 * rulings 2 and 3). The live platform-operator grant guard and the handler
 * decide; the real guard, authority, adapter and resolver run over the grant
 * store, so a revocation is seen on the next call.
 */
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import { PlatformOperatorCandidatesController } from '../../auth/role-grants/platform-operator-candidates.controller';
import {
  CALLER,
  platformAuthorityWorld,
  SCHOOL_TENANT,
} from '../../auth/platform-operator-authority.world.spec-helper';
import { OfflineBoundaryAdminController } from '../../offline/offline-boundary-admin.controller';
import { OfflineBoundaryAdminService } from '../../offline/offline-boundary-admin.service';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { TenantActivationSubjectController } from '../../tenancy-lifecycle/tenant-activation-subject.controller';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
  type RowResult,
} from './G3.3.row-kit.spec-helper';

const as = (sub: string, more: Record<string, unknown> = {}): Extra => ({
  user: { sub, tenant_id: null, sessionId: SESSION_ID, ...more },
});

async function decideRows(
  route: Parameters<Prover>[0],
  call: (
    prisma: object,
    req: ReturnType<typeof sessionRequest>,
  ) => Promise<unknown>,
): Promise<RowResult> {
  requireGuard(route, PlatformOperatorGrantGuard);
  const world = platformAuthorityWorld();
  const guard = await fromModule(PlatformOperatorGrantGuard, world.prisma);
  const decide = (extra: Extra) => {
    const req = sessionRequest(route, extra);
    return outcome(async () => {
      await guard.canActivate(routeContext(route, req));
      await call(world.prisma, req);
    });
  };
  const actual: Record<string, string> = {
    positive: await decide(as(CALLER.live)),
    labelWithoutGrant: await decide(as(CALLER.noGrant)),
    schoolUser: await decide(as(CALLER.tenantRow)),
    impersonated: await decide(as(CALLER.live, { actorSub: CALLER.noGrant })),
  };
  world.platform_grant_revocations.rows.push({
    id: 'revocation-row',
    grant_id: 'grant-live',
  });
  actual.afterRevocation = await decide(as(CALLER.live));
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      labelWithoutGrant: '403',
      schoolUser: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
}

export const proveActivationSubject: Prover = (route) => {
  requireHandler(route, TenantActivationSubjectController, 'read');
  return decideRows(route, async (prisma, req) => {
    const authority = await fromModule(TenancyLifecycleAuthority, prisma, [
      RoleGrantResolver,
      RoleGrantTenancyLifecycleGrants,
      {
        provide: TENANCY_LIFECYCLE_GRANTS,
        useExisting: RoleGrantTenancyLifecycleGrants,
      },
      {
        provide: TENANCY_LIFECYCLE_STEP_UP,
        useClass: UnverifiedTenancyLifecycleStepUp,
      },
    ]);
    const controller = await fromModule(
      TenantActivationSubjectController,
      prisma,
      [{ provide: TenancyLifecycleAuthority, useValue: authority }],
    );
    return controller.read(SCHOOL_TENANT, req as never);
  });
};

export const proveOperatorCandidates: Prover = (route) => {
  requireHandler(route, PlatformOperatorCandidatesController, 'candidates');
  return decideRows(route, async (prisma, req) => {
    const controller = await fromModule(
      PlatformOperatorCandidatesController,
      prisma,
    );
    return controller.candidates(req as never, {});
  });
};

/** Feature 27 FR-016: the four published-offline-version routes (J166). */
export const proveOfflineBoundary: Prover = (route) => {
  const handler = route.handler.name as
    'list' | 'options' | 'publish' | 'withdraw';
  requireHandler(route, OfflineBoundaryAdminController, handler);
  return decideRows(route, async (prisma, req) => {
    // The service holds no authority: the guard and the principal read decide.
    const served = () => Promise.resolve({});
    const controller = await fromModule(
      OfflineBoundaryAdminController,
      prisma,
      [
        {
          provide: OfflineBoundaryAdminService,
          useValue: {
            list: served,
            options: served,
            publish: served,
            withdraw: served,
          },
        },
      ],
    );
    if (handler === 'list') return controller.list({}, req as never);
    if (handler === 'options') return controller.options(req as never);
    if (handler === 'publish')
      return controller.publish({} as never, req as never);
    return controller.withdraw('version-1', req as never);
  });
};

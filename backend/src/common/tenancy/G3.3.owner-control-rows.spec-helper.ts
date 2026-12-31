import { DeletionPlanController } from '../../platform/tenant-lifecycle/deletion-plan.controller';
import { DeletionPlanService } from '../../platform/tenant-lifecycle/deletion-plan.service';
import { DomainClaimController } from '../../platform/tenant-lifecycle/domain-claim.controller';
import { DomainClaimService } from '../../platform/tenant-lifecycle/domain-claim.service';
import { LifecycleTimelineService } from '../../tenancy-lifecycle/lifecycle-timeline.service';
import { SlugClaimController } from '../../platform/tenant-lifecycle/slug-claim.controller';
import { SlugClaimService } from '../../platform/tenant-lifecycle/slug-claim.service';
import { LifecycleTimelineController } from '../../tenancy-lifecycle/lifecycle-timeline.controller';
import { TenantCancellationController } from '../../tenancy-lifecycle/tenant-cancellation.controller';
import { TenantCancellationService } from '../../tenancy-lifecycle/tenant-cancellation.service';
import { RolesGuard } from '../../auth/roles.guard';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import { PrismaTenantOwnerRecords } from '../../auth/role-grants/tenant-owner-records.store';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import {
  TENANT_A,
  TENANT_B,
  PRINCIPAL_A1,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import { admission, scenarios } from './G3.3.admission-http.spec-helper';
import {
  liveSnapshotPrisma,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const routes = [
  [
    TenantCancellationController,
    'cancel',
    TenantCancellationService,
    'cancel',
    'tenant.cancel',
  ],
  [
    LifecycleTimelineController,
    'list',
    LifecycleTimelineService,
    'page',
    'tenant.lifecycle.read',
  ],
  [
    DeletionPlanController,
    'create',
    DeletionPlanService,
    'createDryRun',
    'tenant.delete',
  ],
  [
    SlugClaimController,
    'reserve',
    SlugClaimService,
    'reserve',
    'tenant.slug.claim',
  ],
  [
    DomainClaimController,
    'request',
    DomainClaimService,
    'request',
    'tenant.domain.claim',
  ],
] as const;

/** Ownership is a live tenant record, not a role label. */
export const proveOwnerControl: Prover = async (route) => {
  const match = routes.find(
    ([controller, name]) =>
      route.controller === controller && route.handler.name === name,
  );
  if (!match) throw new Error(route.binding);
  const [controller, , provide, effect, capability] = match;
  if (
    controller === SlugClaimController ||
    controller === DomainClaimController
  )
    requireGuard(route, RolesGuard);
  return scenarios(async (attempt) => {
    const owner = {
      tenant_id: attempt === 'foreign' ? TENANT_B : TENANT_A,
      owner_person_id: PRINCIPAL_A1,
      recorded_at: new Date(0),
      ended_at: attempt === 'afterRevocation' ? new Date() : null,
    };
    const models = liveSnapshotPrisma(TENANT_A, {
      user_roles: table([], []),
      tenant_owner_records: table(attempt === 'noGrant' ? [] : [owner], []),
    });
    Object.assign(models.profiles ?? {}, {
      findFirst: table(
        [
          {
            id: PRINCIPAL_A1,
            tenant_id: TENANT_A,
            status: 'active',
            archived_at: null,
          },
        ],
        [],
      ).findFirst,
    });
    const prisma = asPrisma(models);
    const resolver = new AuthoritySourceResolver(
      prisma,
      undefined,
      new PrismaTenantOwnerRecords(prisma),
      {
        latestStepUp: () =>
          Promise.resolve({
            personId: PRINCIPAL_A1,
            tenantId: TENANT_A,
            capability,
            factor: 'TOTP',
            verifiedAt: new Date(Date.now() - 1000),
            expiresAt: new Date(Date.now() + 60000),
          }),
      },
    );
    const reached = jest.fn(() => Promise.resolve({ items: [] }));
    return admission(route, attempt, {
      controller,
      principal: PRINCIPAL_A1,
      tenant: TENANT_A,
      prisma,
      reached,
      providers: [
        TenancyLifecycleAuthority,
        RoleGrantResolver,
        { provide: AuthoritySourceResolver, useValue: resolver },
        {
          provide: TENANCY_LIFECYCLE_GRANTS,
          useClass: RoleGrantTenancyLifecycleGrants,
        },
        {
          provide: TENANCY_LIFECYCLE_STEP_UP,
          useValue: { hasFreshElevation: () => Promise.resolve(true) },
        },
        { provide, useValue: { [effect]: reached } },
      ],
    });
  });
};

import type { Request } from 'express';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import {
  RoleGrantTenancyLifecycleGrants,
  RoleGrantCohortProfilesGrants,
} from '../auth/role-grants/role-grant-module-adapters';
import {
  grantStoreFake,
  seedOperator,
  OPERATOR,
} from '../auth/role-grants/role-grants.spec-helper';
import { TenantRestrictionController } from '../tenancy-lifecycle/tenant-restriction.controller';
import { TenantRestrictionService } from '../tenancy-lifecycle/tenant-restriction.service';
import { TenancyLifecycleAuthority } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { OpsSignalsController } from '../cohort-profiles/ops-signals.controller';
import { OpsSignalsService } from '../cohort-profiles/ops-signals.service';
import { CohortProfilesAccessService } from '../cohort-profiles/cohort-profiles-access.service';
import { PlanEntitlementController } from '../platform/plan-entitlement.controller';
import { EntitlementOperationMapController } from '../platform/entitlement-operation-map.controller';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  requestContext,
  signedGate,
  snapshot,
  TARGET,
} from '../release-catalogue/catalogue-owner-pass1.spec-helper';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { resolveExecutionBoundary } from './release-authority-execution-boundary.helper';
import { firstSchoolPlatformEntry } from './first-school-platform-execution.helper';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';

const routes = [
  [
    TenantRestrictionController,
    TenantRestrictionController.prototype.restrict,
    'platform.tenant.restrict',
    'POST /api/v1/platform/tenants/:tenantId/restrictions',
  ],
  [
    TenantRestrictionController,
    TenantRestrictionController.prototype.lift,
    'platform.tenant.restriction_lift',
    'POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift',
  ],
  [
    OpsSignalsController,
    OpsSignalsController.prototype.read,
    'operations.signal.journey.read',
    'GET /api/v1/ops/signals/:journey',
  ],
  [
    PlanEntitlementController,
    PlanEntitlementController.prototype.list,
    'platform.plan_entitlements.list',
    'GET /api/v1/platform/plan-entitlements',
  ],
  [
    PlanEntitlementController,
    PlanEntitlementController.prototype.choices,
    'platform.plan_entitlements.choices',
    'GET /api/v1/platform/plan-entitlements/choices',
  ],
  [
    PlanEntitlementController,
    PlanEntitlementController.prototype.read,
    'platform.plan_entitlements.read',
    'GET /api/v1/platform/plan-entitlements/:id',
  ],
  [
    PlanEntitlementController,
    PlanEntitlementController.prototype.draft,
    'platform.plan_entitlements.draft',
    'POST /api/v1/platform/plan-entitlements',
  ],
  [
    PlanEntitlementController,
    PlanEntitlementController.prototype.publish,
    'platform.plan_entitlements.publish',
    'POST /api/v1/platform/plan-entitlements/:id/publish',
  ],
  [
    EntitlementOperationMapController,
    EntitlementOperationMapController.prototype.list,
    'platform.entitlement_maps.list',
    'GET /api/v1/platform/entitlement-operation-maps',
  ],
  [
    EntitlementOperationMapController,
    EntitlementOperationMapController.prototype.choices,
    'platform.entitlement_maps.choices',
    'GET /api/v1/platform/entitlement-operation-maps/choices',
  ],
  [
    EntitlementOperationMapController,
    EntitlementOperationMapController.prototype.read,
    'platform.entitlement_maps.read',
    'GET /api/v1/platform/entitlement-operation-maps/:version',
  ],
  [
    EntitlementOperationMapController,
    EntitlementOperationMapController.prototype.draft,
    'platform.entitlement_maps.draft',
    'POST /api/v1/platform/entitlement-operation-maps',
  ],
  [
    EntitlementOperationMapController,
    EntitlementOperationMapController.prototype.publish,
    'platform.entitlement_maps.publish',
    'POST /api/v1/platform/entitlement-operation-maps/:version/publish',
  ],
] as const;
const controllers = discoverReleaseControllers([
  TenantRestrictionController,
  OpsSignalsController,
  PlanEntitlementController,
  EntitlementOperationMapController,
]);
const scope = { kind: 'PUBLICATION', publication_id: TARGET } as const;
const operator = () =>
  snapshot(OPERATOR, {
    tenantId: null,
    leafSchoolId: null,
    tenantActive: false,
  });
const saved = process.env.VERCEL;
beforeAll(() => {
  process.env.VERCEL = '1';
});
afterAll(() => {
  if (saved === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = saved;
});

it.each(routes)(
  'installs only the exact row 2/46 tuple %#, never boot authority or a sibling',
  (controller, handler, id, binding) => {
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (candidate) => candidate.catalogue_operation_id === id,
    );
    expect(entry).toBeDefined();
    if (!entry) throw new Error(`missing ${id}`);
    expect(validateCatalogueEntry(entry)).toEqual([]);
    expect(firstSchoolPlatformEntry(entry)).toBe(true);
    expect(entry.binding).toBe(binding);
    expect(entry.boot_rule).toBeUndefined();
    expect(buildExecutionRegistry([entry], controllers).definitions.size).toBe(
      0,
    );
    expect(
      buildExecutionRegistry([entry], controllers, TARGET).definitions.get(
        handler,
      ),
    ).toMatchObject({
      scope_kind: 'PUBLICATION',
      authentication: 'USER',
      dependencies: [],
    });
    const changes: Partial<CatalogueEntry>[] = [
      { catalogue_operation_id: 'test.unlisted.operation' },
      { binding: binding.replace('/api/v1/', '/api/v2/') },
      { scope_kind: 'TENANT_SCHOOL' },
      { operation_class: 'AUTHENTICATION_BFF' },
      { authentication_class: 'USER' },
      { deny_only: true },
    ];
    for (const change of changes)
      expect(firstSchoolPlatformEntry({ ...entry, ...change })).toBe(false);
    expect(controller.prototype).toBeDefined();
  },
);

it.each(routes)(
  'release-restricted operator admission %# is exact-profile, BFF, principal-class and fence bound',
  async (controller, handler, _id, binding) => {
    const ctx = await requestContext(controller, handler, binding, operator());
    Object.assign(ctx.switchToHttp().getRequest<object>(), {
      params: { tenantId: 'foreign-target' },
      body: { tenant_id: 'spoof', school_id: 'spoof' },
    });
    const { gate, advanceFence } = signedGate(
      scope,
      RELEASE_CATALOGUE_ENTRIES,
      controllers,
    );
    await expect(gate.admitRestricted(ctx)).resolves.toBe(true);
    await expect(gate.completeAdmission(ctx)).resolves.toBeUndefined();
    await expect(
      gate.recheckBeforeFirstByte(ctx.switchToHttp().getRequest()),
    ).resolves.toBeUndefined();
    advanceFence();
    await expect(
      gate.recheckBeforeFirstByte(ctx.switchToHttp().getRequest()),
    ).rejects.toThrow();
    const omitted = signedGate(
      scope,
      RELEASE_CATALOGUE_ENTRIES,
      controllers,
      `backend:${binding}`,
    ).gate;
    await expect(omitted.admitRestricted(ctx)).rejects.toThrow();
    const registry = buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      controllers,
      TARGET,
    );
    for (const changes of [
      { revoked: true },
      { userActive: false },
      { tenantId: 'tenant-a' },
      { leafSchoolId: 'school-a' },
    ]) {
      const bad = await requestContext(controller, handler, binding, {
        ...operator(),
        ...changes,
      });
      await expect(
        resolveExecutionBoundary(
          registry,
          handler,
          bad.switchToHttp().getRequest(),
        ),
      ).rejects.toThrow();
    }
    const bearer = { user: { sub: OPERATOR } };
    const { attachSnapshot } =
      await import('../auth-ceremonies/authorization-snapshot.helper');
    attachSnapshot(bearer, operator());
    await expect(
      resolveExecutionBoundary(registry, handler, bearer),
    ).rejects.toThrow();
    const mismatch = await requestContext(
      controller,
      handler,
      binding,
      operator(),
    );
    Object.assign(
      mismatch.switchToHttp().getRequest<{ user: { sub: string } }>().user,
      { sub: 'another-principal' },
    );
    await expect(
      resolveExecutionBoundary(
        registry,
        handler,
        mismatch.switchToHttp().getRequest(),
      ),
    ).rejects.toThrow();
    const impersonated = await requestContext(
      controller,
      handler,
      binding,
      operator(),
    );
    Object.assign(
      impersonated.switchToHttp().getRequest<{ user: object }>().user,
      { actorSub: 'another-actor' },
    );
    await expect(
      resolveExecutionBoundary(
        registry,
        handler,
        impersonated.switchToHttp().getRequest(),
      ),
    ).rejects.toThrow();
    await expect(
      resolveExecutionBoundary(registry, handler, {}),
    ).rejects.toThrow();
  },
);

it('row 2 handlers retain live grant and purpose-bound elevation checks before either effect', async () => {
  const db = grantStoreFake();
  const grant = seedOperator(db);
  const resolver = new RoleGrantResolver(asPrisma(db));
  let elevated = true;
  const stepUp = jest.fn(() => Promise.resolve(elevated));
  const authority = new TenancyLifecycleAuthority(
    new RoleGrantTenancyLifecycleGrants(resolver),
    { hasFreshElevation: stepUp },
  );
  const restrict = jest.fn(() => Promise.resolve({ state: 'RESTRICTED' }));
  const lift = jest.fn(() => Promise.resolve({ state: 'LIFTED' }));
  const handler = new TenantRestrictionController(authority, {
    restrict,
    lift,
  } as TenantRestrictionService);
  const dto = {
    intent_id: '10000000-0000-4000-8000-000000000001',
    kind: 'restrict',
    reason: 'containment',
    effective_at: '2026-06-02T00:00:00Z',
  } as const;
  const liftDto = {
    intent_id: dto.intent_id,
    reason: dto.reason,
    effective_at: dto.effective_at,
  };
  const ctx = await requestContext(
    routes[0][0],
    routes[0][1],
    routes[0][3],
    operator(),
  );
  const req = ctx.switchToHttp().getRequest<Request>();
  await handler.restrict('tenant-resource', dto, req);
  await handler.lift('tenant-resource', 'restriction-1', liftDto, req);
  expect(stepUp).toHaveBeenNthCalledWith(1, OPERATOR, 'tenant.restrict', req);
  expect(stepUp).toHaveBeenNthCalledWith(
    2,
    OPERATOR,
    'tenant.restrict.lift',
    req,
  );
  elevated = false;
  await expect(handler.restrict('tenant-resource', dto, req)).rejects.toThrow();
  await expect(
    handler.lift('tenant-resource', 'restriction-1', liftDto, req),
  ).rejects.toThrow();
  expect(restrict).toHaveBeenCalledTimes(1);
  expect(lift).toHaveBeenCalledTimes(1);
  grant.status = 'REVOKED';
  elevated = true;
  await expect(handler.restrict('tenant-resource', dto, req)).rejects.toThrow();
  await expect(
    handler.lift('tenant-resource', 'restriction-1', liftDto, req),
  ).rejects.toThrow();
  expect(restrict).toHaveBeenCalledTimes(1);
  expect(lift).toHaveBeenCalledTimes(1);
});

it('row 46 rechecks the live platform capability and never approves an inventory', async () => {
  const db = grantStoreFake();
  const grant = seedOperator(db);
  const access = new CohortProfilesAccessService(
    new RoleGrantCohortProfilesGrants(new RoleGrantResolver(asPrisma(db))),
  );
  const readJourney = jest.fn(() =>
    Promise.resolve({ state: 'MISSING', counts: [] }),
  );
  const approveInventory = jest.fn();
  const handler = new OpsSignalsController(access, {
    readJourney,
    approveInventory,
  } as OpsSignalsService);
  await expect(
    handler.read({ user: { sub: OPERATOR } }, { journey: 'attendance' }),
  ).resolves.toEqual({ state: 'MISSING', counts: [] });
  grant.status = 'REVOKED';
  await expect(
    handler.read({ user: { sub: OPERATOR } }, { journey: 'attendance' }),
  ).rejects.toThrow();
  expect(readJourney).toHaveBeenCalledTimes(1);
  expect(approveInventory).not.toHaveBeenCalled();
});

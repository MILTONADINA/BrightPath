/**
 * Feature 30 FR-050 / AS-R2-AC2: the tenant-owner routes bind the path tenant
 * to the caller, carry no role-name gate and leave delete execution refused.
 */
import { Logger } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RolesGuard } from '../roles.guard';
import { ROLES_KEY } from '../roles.decorator';
import { SupabaseGuard } from '../supabase.guard';
import { DeletionPlanController } from '../../platform/tenant-lifecycle/deletion-plan.controller';
import { DeletionExecutionNotAdmitted } from '../../platform/tenant-lifecycle/deletion-plan.ports';
import { DeletionPlanService } from '../../platform/tenant-lifecycle/deletion-plan.service';
import { PlatformTenantLifecycleModule } from '../../platform/tenant-lifecycle/platform-tenant-lifecycle.module';
import { LifecycleTimelineController } from '../../tenancy-lifecycle/lifecycle-timeline.controller';
import { SessionElevationTenancyLifecycleStepUp } from '../../tenancy-lifecycle/session-elevation-step-up.adapter';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TENANCY_LIFECYCLE_STEP_UP } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantCancellationController } from '../../tenancy-lifecycle/tenant-cancellation.controller';
import {
  OTHER_TENANT,
  TENANT,
  elevationWorld,
} from './authority-source.route.spec-helper';
import { NOW } from './authority-source.spec-helper';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

type World = ReturnType<typeof elevationWorld>;
type Route = [
  route: string,
  capability: string,
  run: (w: World, tenant: string, req: never) => Promise<unknown>,
];

const ROUTES: Route[] = [
  [
    'cancellation',
    'tenant.cancel',
    (w, t, req) => w.controllers.cancellation.cancel(t, w.dto, req),
  ],
  [
    'deletion plan create',
    'tenant.delete',
    (w, t, req) => w.controllers.deletionPlan.create(t, w.dto, req),
  ],
  [
    'deletion plan read',
    'tenant.lifecycle.read',
    (w, t, req) => w.controllers.deletionPlan.read(t, w.id, req),
  ],
  [
    'deletion plan execute',
    'tenant.delete',
    (w, t, req) => w.controllers.deletionPlan.execute(t, w.id, w.dto, req),
  ],
  [
    'lifecycle timeline',
    'tenant.lifecycle.read',
    (w, t, req) => w.controllers.timeline.list(t, {} as never, req),
  ],
];

const notGranted = { code: 'LIFECYCLE.OPERATION.NOT_GRANTED' };

async function world(
  capability: string,
  options: Parameters<typeof elevationWorld>[2] = {},
) {
  const w = elevationWorld('owner', capability, options);
  await w.elevate('TENANT_LIFECYCLE');
  return w;
}

describe.each(ROUTES)('AS-R2-AC2 %s (%s)', (_route, capability, run) => {
  it('admits the recorded owner for their own tenant', async () => {
    const w = await world(capability);
    await expect(run(w, TENANT, w.request())).resolves.toBeDefined();
    expect(w.effects()).toBe(1);
  });

  it('refuses another tenant in the path, even one that records the caller as owner', async () => {
    const w = await world(capability);
    await expect(run(w, OTHER_TENANT, w.request())).rejects.toMatchObject(
      notGranted,
    );
    expect(w.effects()).toBe(0);
    // FR-050: refused before any read, not by a later comparison.
    expect(w.ownerOf).not.toHaveBeenCalled();
  });

  it('refuses a person the record does not name, whatever their role', async () => {
    const w = await world(capability, { ownerPersonId: 'someone-else' });
    const request = w.request() as { user: Record<string, unknown> };
    request.user.role = 'platform_admin';
    await expect(run(w, TENANT, request as never)).rejects.toMatchObject(
      notGranted,
    );
    expect(w.effects()).toBe(0);
  });

  it('refuses the owner without the step-up', async () => {
    const w = elevationWorld('owner', capability);
    await expect(run(w, TENANT, w.request())).rejects.toMatchObject(notGranted);
    expect(w.effects()).toBe(0);
  });
});

describe('AS-R2-AC2 no role-name gate, delete effect refused', () => {
  it.each([
    TenantCancellationController,
    DeletionPlanController,
    LifecycleTimelineController,
  ])('%p is authenticated and carries no role gate', (controller) => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      controller,
    ) as unknown[];
    expect(guards).toContain(SupabaseGuard);
    expect(guards).not.toContain(RolesGuard);
    expect(Reflect.getMetadata(ROLES_KEY, controller)).toBeUndefined();
  });

  it('the deletion-plan module reads the acting session for its step-up', () => {
    const providers = Reflect.getMetadata(
      'providers',
      PlatformTenantLifecycleModule,
    ) as Array<{ provide?: unknown; useClass?: unknown }>;
    expect(
      providers.find((p) => p.provide === TENANCY_LIFECYCLE_STEP_UP)?.useClass,
    ).toBe(SessionElevationTenancyLifecycleStepUp);
  });

  it('execution by a granted, stepped-up owner is still disabled', async () => {
    const w = await world('tenant.delete');
    const touched = jest.fn();
    const service = new DeletionPlanService(
      { $transaction: touched } as never,
      {} as never,
      {} as never,
      new DeletionExecutionNotAdmitted(),
      {} as never,
    );
    expect(w.authority).toBeInstanceOf(TenancyLifecycleAuthority);
    const controller = new DeletionPlanController(w.authority, service);
    await expect(
      controller.execute(TENANT, w.id, w.dto, w.request()),
    ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    expect(touched).not.toHaveBeenCalled();
  });
});

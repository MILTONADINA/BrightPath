/**
 * Feature 30 FR-049 / AS-R2-AC1: each route of the eight stepped-up
 * capabilities, driven through the real controller, lifecycle authority, grant
 * adapter, source resolver, step-up adapter and PurposeElevationVerifier.
 */
import { Logger } from '@nestjs/common';
import { elevationWorld } from './authority-source.route.spec-helper';
import { NOW } from './authority-source.spec-helper';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

type Route = [
  route: string,
  capability: string,
  holder: 'owner' | 'operator',
  run: (w: ReturnType<typeof elevationWorld>, req: never) => Promise<unknown>,
];

const ROUTES: Route[] = [
  [
    'POST organization/schools',
    'school.create',
    'owner',
    (w, req) => w.controllers.schoolCreate.create(w.dto, req),
  ],
  [
    'POST organization/schools/:id/archive',
    'school.archive',
    'owner',
    (w, req) => w.controllers.schoolArchive.archive(w.id, w.dto, req),
  ],
  [
    'POST platform/tenants/:tenantId/cancellations',
    'tenant.cancel',
    'owner',
    (w, req) => w.controllers.cancellation.cancel(w.tenant, w.dto, req),
  ],
  [
    'POST platform/tenants/:tenantId/deletion-plans',
    'tenant.delete',
    'owner',
    (w, req) => w.controllers.deletionPlan.create(w.tenant, w.dto, req),
  ],
  [
    'POST platform/tenants/:tenantId/deletion-plans/:planId/execute',
    'tenant.delete',
    'owner',
    (w, req) => w.controllers.deletionPlan.execute(w.tenant, w.id, w.dto, req),
  ],
  [
    'POST .../suspensions',
    'saas.suspend',
    'operator',
    (w, req) => w.controllers.suspension.suspend(w.tenant, w.id, w.dto, req),
  ],
  [
    'POST .../suspensions/:id/lift',
    'saas.suspend',
    'operator',
    (w, req) => w.controllers.suspension.lift(w.tenant, w.id, w.id, w.dto, req),
  ],
  [
    'POST .../trials',
    'saas.trial.start',
    'operator',
    (w, req) => w.controllers.terms.startTrial(w.tenant, w.dto, req),
  ],
  [
    'POST platform/commercial-offers',
    'saas.catalog.manage',
    'operator',
    (w, req) => w.controllers.offers.create(w.dto, req),
  ],
  [
    'POST platform/commercial-offers/:offerId/approve',
    'saas.catalog.approve',
    'operator',
    (w, req) => w.controllers.offers.approve(w.id, w.dto, req),
  ],
];

describe.each(ROUTES)(
  'AS-R2-AC1 %s (%s)',
  (_route, capability, holder, run) => {
    const purpose =
      holder === 'owner' ? 'TENANT_LIFECYCLE' : 'PLATFORM_TENANT_LIFECYCLE';
    const other =
      holder === 'owner' ? 'PLATFORM_TENANT_LIFECYCLE' : 'TENANT_LIFECYCLE';

    it('admits the granted holder with a fresh step-up', async () => {
      const w = elevationWorld(holder, capability);
      await w.elevate(purpose);
      await expect(run(w, w.request())).resolves.toBeDefined();
      expect(w.effects()).toBe(1);
    });

    it('refuses without an elevation and with the other purpose', async () => {
      const w = elevationWorld(holder, capability);
      await expect(run(w, w.request())).rejects.toMatchObject({
        code: expect.stringMatching(/^LIFECYCLE\./) as string,
      });
      await w.elevate(other);
      await expect(run(w, w.request())).rejects.toMatchObject({
        code: expect.stringMatching(/^LIFECYCLE\./) as string,
      });
      expect(w.effects()).toBe(0);
    });
  },
);

describe('AS-R2-AC1 removed request or ungranted holder', () => {
  it.each([
    ['school.create', 'owner'],
    ['tenant.cancel', 'owner'],
    ['saas.suspend', 'operator'],
  ] as const)(
    '%s is refused when the request is not passed',
    async (capability, holder) => {
      const w = elevationWorld(holder, capability);
      await w.elevate(
        holder === 'owner' ? 'TENANT_LIFECYCLE' : 'PLATFORM_TENANT_LIFECYCLE',
      );
      await expect(
        w.authority.assert(w.person, capability, undefined, w.tenant),
      ).rejects.toMatchObject({
        code: expect.stringMatching(/^LIFECYCLE\./) as string,
      });
    },
  );

  it('refuses a stepped-up operator that the roster does not name', async () => {
    const w = elevationWorld('operator', 'saas.suspend', { rostered: false });
    await w.elevate('PLATFORM_TENANT_LIFECYCLE');
    await expect(
      w.controllers.suspension.suspend(w.tenant, w.id, w.dto, w.request()),
    ).rejects.toMatchObject({ code: 'LIFECYCLE.OPERATION.NOT_GRANTED' });
    expect(w.effects()).toBe(0);
  });
});

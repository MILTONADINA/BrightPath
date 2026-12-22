/**
 * Feature 30 FR-055 / AS-R3-AC1: every handler of the school rename, school
 * move, staff transfer, slug-claim and domain-claim routes, driven through the
 * real controller, lifecycle authority, grant adapter, source resolver, owner
 * step-up adapter and PurposeElevationVerifier.
 */
import { Logger } from '@nestjs/common';
import { elevationWorld, OWNER } from './authority-source.route.spec-helper';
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

type World = ReturnType<typeof elevationWorld>;
type Route = [
  route: string,
  capability: string,
  run: (w: World, req: never) => Promise<unknown>,
];

const q = {} as never;
const ROUTES: Route[] = [
  [
    'POST organization/schools/:id/name-versions',
    'school.rename',
    (w, req) => w.controllers.schoolRename.rename(w.id, w.dto, req),
  ],
  [
    'GET organization/school-topology (move)',
    'school.move',
    (w, req) => w.controllers.schoolMove.topology(q, req),
  ],
  [
    'GET organization/school-topology (transfer)',
    'staff.school.transfer',
    (w, req) => w.controllers.schoolMove.topology(q, req),
  ],
  [
    'POST organization/schools/:id/move',
    'school.move',
    (w, req) => w.controllers.schoolMove.move(w.id, w.dto, req),
  ],
  [
    'POST organization/staff-transfers',
    'staff.school.transfer',
    (w, req) => w.controllers.staffTransfer.transfer(w.dto, req),
  ],
  [
    'POST .../slug-claims',
    'tenant.slug.claim',
    (w, req) => w.controllers.slug.reserve(w.tenant, w.dto, req),
  ],
  [
    'POST .../slug-claims/:claimId/confirm',
    'tenant.slug.claim',
    (w, req) => w.controllers.slug.confirm(w.tenant, w.id, w.dto, req),
  ],
  [
    'POST .../slug-claims/:claimId/release',
    'tenant.slug.claim',
    (w, req) => w.controllers.slug.release(w.tenant, w.id, w.dto, req),
  ],
  [
    'POST .../domain-claims',
    'tenant.domain.claim',
    (w, req) => w.controllers.domain.request(w.tenant, w.dto, req),
  ],
  [
    'POST .../domain-claims/:claimId/verify',
    'tenant.domain.claim',
    (w, req) => w.controllers.domain.verify(w.tenant, w.id, w.dto, req),
  ],
  [
    'POST .../domain-claims/:claimId/rotate',
    'tenant.domain.claim',
    (w, req) => w.controllers.domain.rotate(w.tenant, w.id, w.dto, req),
  ],
  [
    'POST .../domain-claims/:claimId/remove',
    'tenant.domain.claim',
    (w, req) => w.controllers.domain.remove(w.tenant, w.id, w.dto, req),
  ],
];

const REFUSED = { code: 'LIFECYCLE.OPERATION.NOT_GRANTED' };

describe.each(ROUTES)('AS-R3-AC1 %s (%s)', (_route, capability, run) => {
  it('admits the recorded owner after the owner step-up', async () => {
    const w = elevationWorld('owner', capability);
    await w.elevate('TENANT_LIFECYCLE');
    await expect(run(w, w.request())).resolves.toBeDefined();
    expect(w.effects()).toBe(1);
    expect(w.ownerOf).toHaveBeenCalledWith(w.tenant, expect.anything());
  });

  it('refuses with no elevation and with the operator purpose', async () => {
    const w = elevationWorld('owner', capability);
    await expect(run(w, w.request())).rejects.toMatchObject(REFUSED);
    await w.elevate('PLATFORM_TENANT_LIFECYCLE');
    await expect(run(w, w.request())).rejects.toMatchObject(REFUSED);
    expect(w.effects()).toBe(0);
  });

  it('refuses a stepped-up caller who is not the recorded owner', async () => {
    const w = elevationWorld('owner', capability, {
      ownerPersonId: `${OWNER}-other`,
    });
    await w.elevate('TENANT_LIFECYCLE');
    await expect(run(w, w.request())).rejects.toMatchObject(REFUSED);
    expect(w.effects()).toBe(0);
  });
});

/**
 * The owner holds both topology capabilities, so a request missing from one of
 * the two checks would be hidden by the other: pin each check on its own.
 */
describe('AS-R3-AC1 both topology checks', () => {
  it('admits on the move check alone', async () => {
    const w = elevationWorld('owner', 'school.move');
    await w.elevate('TENANT_LIFECYCLE');
    const asked = jest.spyOn(w.authority, 'assertGranted');
    await w.controllers.schoolMove.topology(q, w.request());
    expect(asked.mock.calls.map((c) => c[1])).toEqual(['school.move']);
  });

  it('admits on the transfer check when the move check refuses', async () => {
    const w = elevationWorld('owner', 'staff.school.transfer');
    await w.elevate('TENANT_LIFECYCLE');
    const real = w.authority.assertGranted.bind(w.authority);
    jest
      .spyOn(w.authority, 'assertGranted')
      .mockImplementation((...args) =>
        args[1] === 'school.move'
          ? Promise.reject(new Error('move refused'))
          : real(...args),
      );
    await expect(
      w.controllers.schoolMove.topology(q, w.request()),
    ).resolves.toBeDefined();
    expect(w.effects()).toBe(1);
  });
});

describe('AS-R3-AC1 the request-bound facts', () => {
  it.each([
    'school.rename',
    'school.move',
    'staff.school.transfer',
    'tenant.slug.claim',
    'tenant.domain.claim',
  ] as const)('%s is refused when the request is not passed', async (c) => {
    const w = elevationWorld('owner', c);
    await w.elevate('TENANT_LIFECYCLE');
    await expect(
      w.authority.assertGranted(w.person, c, undefined, w.tenant),
    ).rejects.toMatchObject(REFUSED);
    await expect(
      w.authority.assertGranted(w.person, c, w.request(), w.tenant),
    ).resolves.toBeUndefined();
  });
});

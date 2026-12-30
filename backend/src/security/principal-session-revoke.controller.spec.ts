import { NotFoundException } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { SecurityWriteService } from './security-write.service';
import {
  PrincipalSessionRevokeController,
  SESSION_REVOKE_CAPABILITY,
} from './principal-session-revoke.controller';

const revokeAllUserSessions = jest.fn();
jest.mock('../auth/session-tracking.helper', () => ({
  ...jest.requireActual('../auth/session-tracking.helper'),
  revokeAllUserSessions: (...args: unknown[]) =>
    revokeAllUserSessions(...args) as unknown,
}));

const TENANT = 't-1';
const SCHOOL = 's-1';
const SIBLING = 's-2';

/** The real service over a prisma stub: caller tenant and target profile come from the store. */
function controllerWith(targetSchool: string | null | undefined) {
  const prisma = {
    profiles: {
      // tenantOf: the caller's tenant comes from its own profile, never the request.
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      findFirst: jest.fn(
        ({ where }: { where: { id: string; tenant_id: string } }) =>
          Promise.resolve(
            targetSchool === undefined || where.tenant_id !== TENANT
              ? null
              : { organization_id: targetSchool },
          ),
      ),
    },
  };
  const service = new SecurityWriteService(prisma as never);
  return { controller: new PrincipalSessionRevokeController(service), prisma };
}

const req = (organizationIds: string[] | undefined) =>
  ({
    user: { sub: 'admin', tenant_id: TENANT },
    organizationScope: organizationIds
      ? { tenantWide: false, organizationIds }
      : undefined,
  }) as never;

describe('OWNER-GRANT-001 BP-SESSION-REVOKE-001 named-principal session revocation (grant store, never a role label)', () => {
  beforeEach(() =>
    revokeAllUserSessions.mockReset().mockResolvedValue({ count: 2 }),
  );

  it('OWNER-GRANT-001 BP-SESSION-REVOKE-001 the route admits only through SchoolCapabilityGuard for the capability, never RolesGuard', () => {
    const guards =
      (Reflect.getMetadata(
        '__guards__',
        PrincipalSessionRevokeController,
      ) as unknown[]) ?? [];
    expect(guards).toContain(SchoolCapabilityGuard);
    expect(guards).not.toContain(RolesGuard);
    expect(
      Reflect.getMetadata(
        'schoolGrantCapability',
        PrincipalSessionRevokeController,
      ),
    ).toEqual([SESSION_REVOKE_CAPABILITY]);
    expect(
      Reflect.getMetadata('roles', PrincipalSessionRevokeController),
    ).toBeUndefined();
  });

  it('OWNER-GRANT-001 BP-SESSION-REVOKE-001 a person at a granted school is signed out everywhere, in the caller tenant only', async () => {
    const { controller } = controllerWith(SCHOOL);
    await expect(
      controller.revokeAll(req([SCHOOL]), 'target'),
    ).resolves.toEqual({ count: 2 });
    expect(revokeAllUserSessions).toHaveBeenCalledWith(
      expect.anything(),
      'target',
      { tenantId: TENANT, custodyActor: 'TENANT_ADMINISTRATOR' },
    );
  });

  it('OWNER-GRANT-001 BP-SESSION-REVOKE-001 a person at a sibling school, or with no school, is refused with the same opaque not-found as a missing user and nothing is revoked', async () => {
    await expect(
      controllerWith(SIBLING).controller.revokeAll(req([SCHOOL]), 'target'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      controllerWith(null).controller.revokeAll(req([SCHOOL]), 'target'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });

  it('OWNER-GRANT-001 BP-SESSION-REVOKE-001 a request without a granted scope is refused (no scope never means tenant-wide)', async () => {
    await expect(
      controllerWith(SCHOOL).controller.revokeAll(req(undefined), 'target'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });

  it('OWNER-GRANT-001 BP-SESSION-REVOKE-001 an unknown person (or one in another tenant) answers 404', async () => {
    await expect(
      controllerWith(undefined).controller.revokeAll(req([SCHOOL]), 'target'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });
});

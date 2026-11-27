import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { PlatformTenantsController } from '../../platform/platform-tenants.controller';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { revokePlatformGrant } from './platform-grant-revoke.helper';
import {
  ADMIN,
  ADMIN_2,
  grantStoreFake,
  matches,
  OPERATOR,
  seedOperator,
  table,
  TENANT_A,
} from './role-grants.spec-helper';

/**
 * INV-AUTHZ-044: platform authority is the live platform-operator grant in the
 * grant store, never a label, and revoking it ends the operator's platform
 * elevations in the same transaction.
 */
const NOW = new Date('2026-11-17T12:00:00.000Z');
const INTENT = '88888888-8888-4888-8888-888888888888';

function world() {
  const db = grantStoreFake();
  const elevations = table([], []);
  const store = Object.assign(db, {
    session_elevations: Object.assign(elevations, {
      updateMany: jest.fn(
        async (a: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hits = elevations.rows.filter((r) => matches(r, a.where));
          hits.forEach((r) => Object.assign(r, a.data));
          return { count: hits.length };
        },
      ),
    }),
  });
  seedOperator(store, {}); // OPERATOR
  const second = seedOperator(store, {
    principal_id: ADMIN_2,
    granted_by: OPERATOR,
  });
  const elevation = (
    userId: string,
    tenantId: string | null,
    purpose: string,
  ) =>
    elevations.rows.push({
      tenant_id: tenantId,
      user_id: userId,
      session_id: 's',
      purpose,
      revoked_at: null,
    });
  return { store, second, elevations, elevation };
}

describe('INV-AUTHZ-044 platform operator authority from the grant store', () => {
  it('BP-GRANT-REVOKE-001 FR-009 / BP-SESSION-ELEVATE-001 FR-009: revoking an operator grant ends that operator platform elevation rows in the same transaction and no other rows', async () => {
    const w = world();
    w.elevation(ADMIN_2, null, 'PLATFORM_ROLE_GRANT');
    w.elevation(ADMIN_2, null, 'PLATFORM_TENANT_LIFECYCLE');
    w.elevation(ADMIN_2, TENANT_A, 'ROLE_GRANT'); // a tenant-scoped row is not a platform elevation
    w.elevation(OPERATOR, null, 'PLATFORM_ROLE_GRANT'); // the revoker keeps theirs
    await revokePlatformGrant(
      w.store as never,
      { principalId: OPERATOR, impersonated: false },
      w.second.id as string,
      { intent_id: INTENT, reason: 'left the team' } as never,
      NOW,
    );
    const rows = w.elevations.rows;
    expect(
      rows
        .filter((r) => r.user_id === ADMIN_2 && r.tenant_id === null)
        .every((r) => r.revoked_at instanceof Date),
    ).toBe(true);
    expect(
      rows.find((r) => r.user_id === ADMIN_2 && r.tenant_id === TENANT_A)
        ?.revoked_at,
    ).toBeNull();
    expect(rows.find((r) => r.user_id === OPERATOR)?.revoked_at).toBeNull();
  });

  it('BP-GRANT-REVOKE-001 FR-009: a refused revocation (last operator) leaves the elevation rows untouched', async () => {
    const w = world();
    w.elevation(OPERATOR, null, 'PLATFORM_ROLE_GRANT');
    const mine = w.store.access_grants.rows.find(
      (g) => g.principal_id === OPERATOR,
    )!;
    w.second.effective_to = new Date(NOW.getTime() - 1000);
    await expect(
      revokePlatformGrant(
        w.store as never,
        { principalId: OPERATOR, impersonated: false },
        mine.id as string,
        { intent_id: INTENT } as never,
        NOW,
      ),
    ).rejects.toBeDefined();
    expect(w.elevations.rows[0].revoked_at).toBeNull();
  });

  const ctx = (sub: string | undefined) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub, role: 'platform_admin' } }),
      }),
    }) as unknown as ExecutionContext;

  it('BP-TENANT-RESTRICT-001 FR-022: a platform_admin role label without a live operator grant is denied on the platform lifecycle guard; a live grant is admitted', async () => {
    const w = world();
    const guard = new PlatformOperatorGrantGuard(w.store as never);
    await expect(guard.canActivate(ctx(ADMIN))).rejects.toMatchObject({
      status: 403,
    }); // label only
    await expect(guard.canActivate(ctx(undefined))).rejects.toMatchObject({
      status: 403,
    });
    await expect(guard.canActivate(ctx(OPERATOR))).resolves.toBe(true);
    w.second.effective_to = new Date(Date.now() - 1000);
    await expect(guard.canActivate(ctx(ADMIN_2))).rejects.toMatchObject({
      status: 403,
    }); // expired grant
  });

  it.each(['createTenant', 'updateTenant', 'deleteTenant'])(
    'BP-TENANT-RESTRICT-001 FR-022: %s is guarded by the live operator grant guard',
    (handler) => {
      const proto = PlatformTenantsController.prototype as unknown as Record<
        string,
        unknown
      >;
      expect(
        Reflect.getMetadata(GUARDS_METADATA, proto[handler] as object),
      ).toContain(PlatformOperatorGrantGuard);
    },
  );
});

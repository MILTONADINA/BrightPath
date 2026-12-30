import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from './role-grant-module-adapters';
import { RoleGrantResolver } from './role-grant.resolver';
import {
  ADMIN,
  grantStoreFake,
  OPERATOR,
  seedGrant,
  seedOperator,
} from './role-grants.spec-helper';

/** Rebound list A grant sources answer from the role-grant store only. */
function adapters(withOperator: boolean) {
  const db = grantStoreFake();
  if (withOperator)
    seedOperator(db, { effective_from: new Date(Date.now() - 60_000) });
  seedGrant(db, { effective_from: new Date(Date.now() - 60_000) });
  const resolver = new RoleGrantResolver(db as never);
  return {
    tenancy: new RoleGrantTenancyLifecycleGrants(resolver),
    cohort: new RoleGrantCohortProfilesGrants(resolver),
  };
}

describe('rebound list A grant sources', () => {
  it('BP-TENANT-RESTRICT-001 / BP-SAAS-ACTIVATE-001: the operator holds restrict, lift and activate', async () => {
    const { tenancy } = adapters(true);
    for (const cap of [
      'tenant.restrict',
      'tenant.restrict.lift',
      'saas.activate',
    ] as const) {
      expect(await tenancy.isGranted(OPERATOR, cap)).toBe(true);
    }
  });

  it('non-list-A lifecycle capabilities stay denied even for the operator', async () => {
    const { tenancy } = adapters(true);
    for (const cap of [
      'tenant.cancel',
      'school.create',
      'saas.catalog.manage',
      'revocation.custody.purge',
    ] as const) {
      expect(await tenancy.isGranted(OPERATOR, cap)).toBe(false);
    }
  });

  it('a school administrator or a missing operator grant holds no lifecycle capability', async () => {
    expect(
      await adapters(true).tenancy.isGranted(ADMIN, 'tenant.restrict'),
    ).toBe(false);
    expect(
      await adapters(false).tenancy.isGranted(OPERATOR, 'tenant.restrict'),
    ).toBe(false);
  });

  it('BP-OPS-SIGNAL-001: only ops.signal.read is granted, platform-scope, to the operator', async () => {
    const { cohort } = adapters(true);
    expect(await cohort.platformGranted(OPERATOR, 'ops.signal.read')).toBe(
      true,
    );
    expect(
      await cohort.platformGranted(OPERATOR, 'release.manifest.admit'),
    ).toBe(false);
    expect(await cohort.platformGranted(ADMIN, 'ops.signal.read')).toBe(false);
    expect(await cohort.tenantGranted()).toBe(false);
  });
});

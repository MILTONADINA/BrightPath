import type { OperatorScreenAdmission } from './operator-screen-admission';
import {
  ROLE_CAPABILITIES,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';
import {
  OPERATOR,
  TENANT_A,
  asRoot,
  grantStoreFake,
  seedOperator,
  type GrantStoreFake,
} from '../auth/role-grants/role-grants.spec-helper';
import {
  openedRouteOperations,
  platformOperatorOperations,
  platformScopeOperations,
} from './platform-operator-operations.helper';
import { StagingUxOperationGrants } from './staging-release-catalogue.adapter';

/**
 * INV-AUTHZ-044 / INV-AUTHZ-046: a platform-operator grant is PLATFORM scope
 * (no tenant, no organization), so the school-grant read can never answer it.
 * Before this mapping existed, /me/capabilities was empty for the seeded
 * operator and /platform-admin/platform-grants refused the one principal that
 * holds BP-GRANT-ISSUE-001 in operator scope.
 */
const PROJECTION: ReadonlySet<RoleCapability> = Object.freeze(
  new Set<RoleCapability>([
    'BP-GRANT-ISSUE-001',
    'BP-GRANT-REVOKE-001',
    'BP-ATTENDANCE-POLICY-001',
  ]),
);
const PUBLISHED = new Set<string>(PROJECTION);

let db: GrantStoreFake;

beforeEach(() => {
  db = grantStoreFake();
});

describe('platform operator operations', () => {
  it('INV-AUTHZ-044 projects the published operations of a live platform-operator grant', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    await expect(
      platformOperatorOperations(asRoot(db), {
        principalId: OPERATOR,
        published: PUBLISHED,
      }),
    ).resolves.toEqual(new Set(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']));
  });

  it('INV-AUTHZ-044 a principal with no live platform-operator grant is refused every platform operation', async () => {
    await expect(
      platformOperatorOperations(asRoot(db), {
        principalId: OPERATOR,
        published: PUBLISHED,
      }),
    ).resolves.toEqual(new Set());
  });

  it('INV-AUTHZ-044 a revoked platform-operator grant projects nothing', async () => {
    const grant = seedOperator(db, { principal_id: OPERATOR });
    db.platform_grant_revocations.rows.push({ grant_id: grant.id });
    await expect(
      platformOperatorOperations(asRoot(db), {
        principalId: OPERATOR,
        published: PUBLISHED,
      }),
    ).resolves.toEqual(new Set());
  });

  it('INV-AUTHZ-044 an operation the surface does not publish is never projected', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    await expect(
      platformOperatorOperations(asRoot(db), {
        principalId: OPERATOR,
        published: new Set(['BP-ATTENDANCE-POLICY-001']),
      }),
    ).resolves.toEqual(new Set());
  });
});

describe('staging projection for a platform operator', () => {
  it('INV-AUTHZ-044 the operator projects its platform grant issue/revoke on the portal, in the platform scope and never a tenant scope', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    const grants = new StagingUxOperationGrants(asRoot(db), PROJECTION);
    await expect(
      grants.grantedPlatformOperations(OPERATOR, 'portal', PUBLISHED),
    ).resolves.toEqual(new Set(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']));
    await expect(
      grants.grantedOperations(TENANT_A, OPERATOR, 'portal'),
    ).resolves.toEqual(new Set());
  });

  it('INV-AUTHZ-044 no platform operation is projected on a non-portal surface', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    const grants = new StagingUxOperationGrants(asRoot(db), PROJECTION);
    await expect(
      grants.grantedOperations(TENANT_A, OPERATOR, 'native'),
    ).resolves.toEqual(new Set());
  });
});

/**
 * GET /me/capabilities for a principal with NO tenant (the seeded platform
 * operator has NULL tenant and organization). Before this branch existed the
 * reader refused 'Tenant context required' and the operator could never read
 * its own authority. The published set now comes from the installed release
 * profiles, never from the whole closed catalogue (ADR-007).
 */
describe('PLATFORM scope projection for a tenant-less principal', () => {
  const ALL_PLATFORM = new Set<string>(ROLE_CAPABILITIES.platform_operator);

  it('BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001 operator scope: exactly the published platform-operator operations of a live PLATFORM grant', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    await expect(
      platformOperatorOperations(asRoot(db), {
        principalId: OPERATOR,
        published: ALL_PLATFORM,
      }),
    ).resolves.toEqual(ALL_PLATFORM);
  });

  it('a profile that publishes a subset projects only that subset', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    await expect(
      platformOperatorOperations(asRoot(db), {
        principalId: OPERATOR,
        published: new Set(['BP-GRANT-ISSUE-001']),
      }),
    ).resolves.toEqual(new Set(['BP-GRANT-ISSUE-001']));
  });

  it('feature-30 LB-21: no school-content operation is ever in the platform projection', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    const ops = await platformOperatorOperations(asRoot(db), {
      principalId: OPERATOR,
      published: ALL_PLATFORM,
    });
    expect(ops.has('BP-ATTENDANCE-POLICY-001')).toBe(false);
    expect(ops.has('BP-GRADE-PUBLISH-001')).toBe(false);
    expect([...ops].every((id) => ALL_PLATFORM.has(id))).toBe(true);
  });

  it('a tenant-less principal with no live platform grant projects nothing', async () => {
    await expect(
      platformOperatorOperations(asRoot(db), {
        principalId: OPERATOR,
        published: ALL_PLATFORM,
      }),
    ).resolves.toEqual(new Set());
  });

  it('a revoked platform grant projects nothing', async () => {
    const grant = seedOperator(db, { principal_id: OPERATOR });
    db.platform_grant_revocations.rows.push({ grant_id: grant.id });
    await expect(
      platformOperatorOperations(asRoot(db), {
        principalId: OPERATOR,
        published: ALL_PLATFORM,
      }),
    ).resolves.toEqual(new Set());
  });

  it('the grants port publishes the platform scope on the portal only, bounded by the published set, and a role-ruled id only with its snapshot role row', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    const grants = new StagingUxOperationGrants(
      asRoot(db),
      new Set<RoleCapability>(),
    );
    const unruled = new Set(ALL_PLATFORM);
    unruled.delete('BP-TENANT-RESTRICT-001');
    await expect(
      grants.grantedPlatformOperations(OPERATOR, 'portal', ALL_PLATFORM),
    ).resolves.toEqual(unruled);
    await expect(
      grants.grantedPlatformOperations(OPERATOR, 'portal', ALL_PLATFORM, [
        { role: 'platform_admin', organization_id: null },
      ]),
    ).resolves.toEqual(ALL_PLATFORM);
    await expect(
      grants.grantedPlatformOperations(
        OPERATOR,
        'portal',
        new Set(['BP-GRANT-ISSUE-001']),
      ),
    ).resolves.toEqual(new Set(['BP-GRANT-ISSUE-001']));
    await expect(
      grants.grantedPlatformOperations(OPERATOR, 'native', ALL_PLATFORM),
    ).resolves.toEqual(new Set());
  });
});

const rostered: OperatorScreenAdmission = {
  wouldAdmit: (_person, capability) =>
    Promise.resolve(capability === 'saas.catalog.manage'),
};

describe('the Plan features menu entry (feature 36 J091)', () => {
  const LIST = 'platform.plan_entitlements.list';
  const opened = () =>
    openedRouteOperations((executionId) =>
      Promise.resolve(
        executionId === 'backend:GET /api/v1/platform/plan-entitlements',
      ),
    );
  const answered = (screens?: OperatorScreenAdmission) =>
    platformScopeOperations(
      asRoot(db),
      { principalId: OPERATOR, published: new Set([LIST]) },
      screens,
    );

  it('J091 is published only when the release opens its exact list route', async () => {
    await expect(opened()).resolves.toEqual([
      { operationId: LIST, surfaces: ['portal'] },
    ]);
    await expect(
      openedRouteOperations(() => Promise.resolve(false)),
    ).resolves.toEqual([]);
  });

  it('J091 is answered to a rostered live platform operator and to nobody else', async () => {
    await expect(answered(rostered)).resolves.toEqual(new Set());
    seedOperator(db, { principal_id: OPERATOR });
    await expect(answered(rostered)).resolves.toEqual(new Set([LIST]));
    // A live grant with no roster entry: the route refuses, so no entry.
    await expect(answered()).resolves.toEqual(new Set());
  });
});

describe('the Operation maps menu entry (feature 36 J135)', () => {
  const LIST = 'platform.entitlement_maps.list';
  const opened = () =>
    openedRouteOperations((executionId) =>
      Promise.resolve(
        executionId ===
          'backend:GET /api/v1/platform/entitlement-operation-maps',
      ),
    );
  const answered = (screens?: OperatorScreenAdmission) =>
    platformScopeOperations(
      asRoot(db),
      { principalId: OPERATOR, published: new Set([LIST]) },
      screens,
    );

  it('J135 is published only when the release opens its exact list route', async () => {
    await expect(opened()).resolves.toEqual([
      { operationId: LIST, surfaces: ['portal'] },
    ]);
    await expect(
      openedRouteOperations(() => Promise.resolve(false)),
    ).resolves.toEqual([]);
  });

  it('J135 is answered to a rostered live platform operator and to nobody else', async () => {
    await expect(answered(rostered)).resolves.toEqual(new Set());
    seedOperator(db, { principal_id: OPERATOR });
    await expect(answered(rostered)).resolves.toEqual(new Set([LIST]));
    // A live grant with no roster entry: the route refuses, so no entry.
    await expect(answered()).resolves.toEqual(new Set());
  });
});

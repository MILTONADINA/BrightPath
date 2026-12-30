/** P10: signed test authority and predicate-aware stores, never a live installation. */
import { BffSessionCrypto } from '../../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../../auth/bff-http-policy.helper';
import { BffSessionAuthenticator } from '../../auth/bff-session-authenticator';
import type { LivePrincipal } from '../../auth/web-ceremonies/ceremony-session.helper';
import type { BffSessionMaterial } from '../../auth/bff-session.store';
import {
  carrySnapshot,
  type RequestAuthorizationSnapshot,
} from '../../auth/request-authorization-snapshot.helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { provisioningElevationFixture } from '../../domain-persistence/tenant-provisioning-elevation.spec-helper';
import { discoverReleaseControllers } from '../../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { TenantPlatformLifecycleController } from '../../domain-persistence/tenant-platform-lifecycle.controller';
import { ReleaseAuthorityControlController } from '../release-authority-control.controller';
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_V2_OPERATIONS,
  CONTROL_PLANE_V2_ROUTES,
  CONTROL_PLANE_PREREQUISITE_ROUTES,
} from '../boot-policy-v2.helper';
import { sha256Digest } from '../release-authority-canonical.helper';
import { buildExecutionRegistry } from '../release-authority-execution-registry.helper';
import type { ReleaseAuthorityBootSource } from '../release-authority-gate.helper';
import { deploymentTargetKey } from '../release-authority.types';
import { selectionBaseline } from './receipted-selection.fixtures';
import {
  TEST_TARGET,
  TEST_CATALOGUE_DIGEST,
  testObservation,
  testPolicy,
  testSigner,
} from './release-authority.fixtures';

export const P10_ACTOR = '00000000-0000-4000-8000-000000000001';
export const P10_BODY = {
  intent_id: '00000000-0000-4000-8000-000000000002',
  country_code: 'KE',
  institution_type: 'secondary',
  institution_name: 'P10 school',
  owner_contact_email: 'owner@fixture.example',
  topology: 'STANDALONE' as const,
  legal_ack: true,
};
export const P10_CONTROLLERS = [
  TenantPlatformLifecycleController,
  ReleaseAuthorityControlController,
];

export function controlPlaneHttpAuthority() {
  const owner = testSigner('p10-owner');
  const v1 = testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]);
  const policy = {
    ...v1,
    schema: BOOT_POLICY_V2_SCHEMA,
    control_plane_operations: [...CONTROL_PLANE_V2_OPERATIONS],
    runtime: {
      profile_contract_digest: sha256Digest('p10-profile-contract'),
      bootstrap_baseline_digest: sha256Digest('p10-bootstrap-baseline'),
      bootstrap_contract_digest: sha256Digest('p10-bootstrap-contract'),
    },
  };
  const policyBytes = JSON.stringify(policy);
  const targetKey = deploymentTargetKey(TEST_TARGET);
  const ids = new Set([
    ...testObservation().catalogue_ids,
    ...[...CONTROL_PLANE_V2_ROUTES, ...CONTROL_PLANE_PREREQUISITE_ROUTES].map(
      ([method, path]) => `backend:${method} ${path}`,
    ),
  ]);
  const boot: ReleaseAuthorityBootSource = {
    policy_bytes: policyBytes,
    anchor_digest: sha256Digest(policyBytes),
    observation: testObservation({ catalogue_ids: ids }),
    catalogue: { digest: TEST_CATALOGUE_DIGEST, ids },
    target: TEST_TARGET,
    artifact_manifest_digest: sha256Digest('p10-artifact'),
    execution: buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      discoverReleaseControllers(P10_CONTROLLERS),
      targetKey,
    ),
  };
  let enabled = CONTROL_PLANE_V2_ROUTES.map(
    ([method, path]) => `backend:${method} ${path}`,
  );
  const store = {
    snapshot: () =>
      Promise.resolve({
        target_key: targetKey,
        generation: 0n,
        now: new Date('2026-06-02T00:00:00Z'),
        manifests: [
          selectionBaseline(
            boot.artifact_manifest_digest!,
            sha256Digest(boot.policy_bytes!),
            owner,
            {
              enabled_operations: enabled,
              credential_channels: Object.fromEntries(
                enabled.map((op) => [op, ['BFF_SESSION']]),
              ),
              stream_bounds: Object.fromEntries(
                enabled.map((op) => [
                  op,
                  { max_bytes: 4096, chunk_bytes: 1024 },
                ]),
              ),
            },
          ),
        ],
      }),
    generation: () => Promise.resolve(0n),
    cohortAssignments: () => Promise.resolve([]),
  };
  return {
    boot,
    store,
    v1,
    setEnabled: (operations: string[]) => {
      enabled = operations;
    },
  };
}

export function controlPlaneHttpSession() {
  const elevation = provisioningElevationFixture(P10_ACTOR);
  const access_grants = table(
    [
      {
        id: 'operator-grant',
        principal_id: P10_ACTOR,
        tenant_id: null,
        organization_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        status: 'ACTIVE',
        granted_by: P10_ACTOR,
        effective_from: new Date(0),
        effective_to: null,
      },
    ],
    [],
  );
  const tenants = { count: jest.fn(() => Promise.resolve(0)) };
  const db = asPrisma({
    ...elevation,
    access_grants,
    tenants,
    profiles: table(
      [{ id: P10_ACTOR, tenant_id: null, status: 'active', archived_at: null }],
      [],
    ),
    platform_grant_revocations: table([], []),
    control_plane_audit_facts: table([], []),
  });
  const crypto = new BffSessionCrypto('test', [
    {
      id: 'test',
      handleKey: Buffer.alloc(32, 1),
      encryptionKey: Buffer.alloc(32, 2),
    },
  ]);
  const policy = new BffHttpPolicy('https://portal.example.org', 3600, crypto);
  const handle = crypto.createHandle().handle;
  const material: BffSessionMaterial = {
    binding: {
      userId: P10_ACTOR,
      tenantId: null,
      scope: 'identity',
      sessionId: elevation.use.sessionId,
      generation: 1,
    },
    credentials: { accessToken: 'test-token-1', refreshToken: 'test-token-2' },
    idleExpiresAt: new Date(Date.now() + 3600_000),
    absoluteExpiresAt: new Date(Date.now() + 3600_000),
  };
  const store = { load: () => Promise.resolve(material) };
  const snapshot: RequestAuthorizationSnapshot = {
    kind: 'request',
    subjectId: P10_ACTOR,
    sessionId: elevation.use.sessionId,
    tenantId: null,
    leafSchoolId: null,
    userActive: true,
    tenantActive: false,
    subscriptionActive: false,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set(),
    takenAt: new Date().toISOString(),
    principalTenantId: null,
    profile: {
      found: true,
      status: 'active',
      tenantId: null,
      organizationId: null,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    tenantState: null,
    // INV-AUTHZ-173: the product bootstrap writes no user_roles row; the
    // operator's only authority is its PLATFORM access grant.
    roleRows: [],
    mfa: {
      requireMfa: true,
      factor: null,
      sessionProven: true,
      hasVerifiedFactor: true,
    },
    sessionRevoked: false,
  };
  const authenticator = new BffSessionAuthenticator(store, {
    validateProviderAccessToken: () => {
      const principal: LivePrincipal = {
        sub: P10_ACTOR,
        userId: P10_ACTOR,
        email: 'p10-operator@practice.invalid',
        role: 'authenticated',
        tenant_id: null,
        tenant_lifecycle: undefined,
        mustChangePassword: false,
        sessionId: elevation.use.sessionId,
        iat: undefined,
        exp: undefined,
        amr: undefined,
        appMetadata: {},
        userMetadata: {},
        actorSub: undefined,
        impersonationSessionId: undefined,
      };
      carrySnapshot(principal, snapshot);
      return Promise.resolve(principal);
    },
  });
  return {
    db,
    elevation,
    access_grants,
    tenants,
    policy,
    store,
    crypto,
    authenticator,
    snapshot,
    headers: {
      Origin: 'https://portal.example.org',
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
      Cookie: `${BFF_COOKIE}=${handle}`,
      'X-BP-CSRF': policy.csrfToken(handle),
    },
  };
}

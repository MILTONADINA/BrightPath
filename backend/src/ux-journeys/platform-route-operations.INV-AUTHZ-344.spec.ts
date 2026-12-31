/**
 * INV-AUTHZ-344: GET /me/capabilities publishes the operator's own invitation
 * route operation only from the signed PUBLICATION profile's admission of that
 * exact route, and only to a live platform grant. Real profile reader, real
 * trust path, real grant read; the store and the grant rows are the fakes.
 */
import { Test } from '@nestjs/testing';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import {
  immutableSet,
  type IdentityRequirementId,
} from '../identity/identity-requirement-gate';
import { PlatformAdministratorInvitationsController } from '../identity/platform-administrator-invitations.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { profileOpensOperation } from '../release-authority/release-authority-decision.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import { buildExecutionRegistry } from '../release-authority/release-authority-execution-registry.helper';
import { BUILD_CATALOGUE_PATH } from '../release-authority/production-boot-probe.helper';
import { readBuildCatalogue } from '../release-authority/build-artifact-identity.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
} from '../release-authority/release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  manifestDigest,
  signEnvelope,
  testObservation,
  testPolicy,
  testProfileBody,
  testPublicationScope,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import {
  ADMIN,
  OPERATOR,
  SCHOOL_A,
  TENANT_A,
  asRoot,
  grantStoreFake,
  seedGrant,
  seedOperator,
  type GrantStoreFake,
} from '../auth/role-grants/role-grants.spec-helper';
import { UxJourneysCapabilitiesService } from './ux-journeys-capabilities.service';
import {
  uxOperationGrantsFor,
  uxReleaseCatalogueFor,
} from './verified-release-catalogue.adapter';
import {
  StagingUxOperationGrants,
  StagingUxReleaseCatalogue,
} from './staging-release-catalogue.adapter';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidatedBff.has(input),
}));
const mockValidatedBff = new WeakSet<object>();

const OPERATION = 'identity.platform_administrator.invitation_issue';
const ROUTE =
  'backend:POST /api/v1/platform/tenants/:tenantId/administrator-invitations';
const SCHOOL_ROUTE = 'backend:POST /api/v1/identity/invitations';
const GRANTS_ROUTE = 'backend:POST /api/v1/access/role-grants/platform';
const REQUIREMENT: Record<string, string> = {
  [ROUTE]: 'BP-INVITATION-ISSUE-001',
  [SCHOOL_ROUTE]: 'BP-INVITATION-ISSUE-001',
  [GRANTS_ROUTE]: 'BP-GRANT-ISSUE-001',
};
const owner = testSigner('owner-online-1');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const ARTIFACT = sha256Digest('running-artifact-manifest');
const boot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: {
    digest: TEST_CATALOGUE_DIGEST,
    ids: new Set([ROUTE, SCHOOL_ROUTE, GRANTS_ROUTE]),
  },
  target: TEST_TARGET,
  artifact_manifest_digest: ARTIFACT,
};
const COHORT = { cohort_id: 'cohort-a', revision: 1 };

function signed(
  enabled: string[],
  overrides: Partial<ProfileManifestBody>,
  state: SelectableManifest['state'],
): SelectableManifest {
  const body = testProfileBody(ARTIFACT, {
    enabled_operations: enabled,
    dependencies: {},
    evidence_bindings: enabled.map((op) => ({
      catalogue_operation_id: op,
      requirement_id: REQUIREMENT[op],
      acceptance_id: `${REQUIREMENT[op]}-AC`,
      evidence_digest: sha256Digest('evidence'),
    })),
    surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    credential_channels: Object.fromEntries(
      enabled.map((op) => [op, ['BFF_SESSION']]),
    ),
    ...overrides,
  });
  return {
    manifest_digest: manifestDigest(body),
    target_key: deploymentTargetKey(TEST_TARGET),
    state,
    cohort: body.cohort,
    scope_kind: body.scope.kind,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: sha256Digest(policyBytes),
    artifact_manifest_digest: ARTIFACT,
    manifest_bytes: signEnvelope(body, [owner]),
  };
}

/** The deployment-wide profile, the tier that serves the operator's route. */
const publication = (
  enabled = [ROUTE],
  state: SelectableManifest['state'] = 'ENABLED',
  overrides: Partial<ProfileManifestBody> = {},
) =>
  signed(
    enabled,
    { scope: testPublicationScope(TEST_TARGET), cohort: null, ...overrides },
    state,
  );

/** A school profile, the only thing the requirement-id projection reads. */
const school = (enabled: string[]) =>
  signed(
    enabled,
    {
      scope: { kind: 'SCHOOL', tenant_id: TENANT_A, leaf_school_id: SCHOOL_A },
      cohort: COHORT,
      profile_manifest_id: 'school-profile',
    },
    'STAGED',
  );

const state = { manifests: [] as SelectableManifest[], failReads: false };
const store = {
  snapshot: (target_key: string) =>
    state.failReads
      ? Promise.reject(new Error('store down'))
      : Promise.resolve({
          target_key,
          generation: 4n,
          manifests: state.manifests,
          now: new Date('2026-06-02T00:00:00Z'),
        }),
  generation: () => Promise.resolve(4n),
  cohortAssignments: (_target: string, tenant_id: string) =>
    Promise.resolve([
      {
        tenant_id,
        school_id: null,
        ...COHORT,
        generation: 1,
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: new Date('2027-01-01T00:00:00Z'),
      },
    ]),
};

let db: GrantStoreFake;

function testModule() {
  return Test.createTestingModule({
    providers: [
      ReleaseAuthorityProfileReader,
      { provide: ReleaseAuthorityStore, useValue: store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
    ],
  }).compile();
}

/** Exactly what the module binds for an installed boot source. */
async function project(tenantId: string | null, actor: string) {
  const installed = (await testModule()).get(ReleaseAuthorityProfileReader);
  const service = new UxJourneysCapabilitiesService(
    uxReleaseCatalogueFor(installed),
    uxOperationGrantsFor(asRoot(db), installed),
  );
  return service.project(tenantId, actor, { surface: 'portal' });
}
const operatorIds = async () =>
  (await project(null, OPERATOR)).items.map((item) => item.operation_id);

/** The gate's own admission of the real route for a tenant-less BFF principal. */
async function gateAdmitsRoute() {
  const request = {
    method: 'POST',
    route: {
      path: '/api/v1/platform/tenants/:tenantId/administrator-invitations',
    },
    headers: {},
    user: { sub: OPERATOR },
  };
  attachSnapshot(request, {
    subjectId: OPERATOR,
    tenantId: null,
    leafSchoolId: null,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: '2026-06-02T00:00:00.000Z',
  });
  mockValidatedBff.add(request);
  const execution = buildExecutionRegistry(
    RELEASE_CATALOGUE_ENTRIES,
    discoverReleaseControllers([PlatformAdministratorInvitationsController]),
    deploymentTargetKey(TEST_TARGET),
  );
  return profileOpensOperation(
    {
      boot: { ...boot, execution },
      store: (await testModule()).get(ReleaseAuthorityStore),
    },
    ROUTE,
    {
      handler: PlatformAdministratorInvitationsController.prototype.issue,
      request,
    },
  );
}

beforeEach(() => {
  db = grantStoreFake();
  seedOperator(db);
  state.manifests = [publication()];
  state.failReads = false;
});

describe('INV-AUTHZ-344 operator route operation in the platform projection', () => {
  it('is published to a live platform grant when the publication profile opens the route, with no school or tenant profile installed', async () => {
    await expect(project(null, OPERATOR)).resolves.toMatchObject({
      release_state: 'ADMITTED',
      items: [{ operation_id: OPERATION }],
    });
  });

  it('is published beside the role operations that scoped profiles require', async () => {
    state.manifests = [publication(), school([GRANTS_ROUTE])];
    await expect(operatorIds()).resolves.toEqual([
      'BP-GRANT-ISSUE-001',
      OPERATION,
    ]);
  });

  it('is never derived from the school requirement BP-INVITATION-ISSUE-001', async () => {
    state.manifests = [
      publication([GRANTS_ROUTE]),
      school([SCHOOL_ROUTE, GRANTS_ROUTE]),
    ];
    await expect(operatorIds()).resolves.not.toContain(OPERATION);
  });

  it('never enters a tenant principal projection, whatever grants it holds', async () => {
    state.manifests = [publication(), school([SCHOOL_ROUTE])];
    seedGrant(db, { principal_id: ADMIN, role: 'school_administrator' });
    seedOperator(db, { principal_id: ADMIN });
    const projected = await project(TENANT_A, ADMIN);
    expect(projected.items.map((item) => item.operation_id)).toEqual([
      'BP-INVITATION-ISSUE-001',
    ]);
  });

  it('is not published to a tenant-less principal with no platform grant', async () => {
    db = grantStoreFake();
    await expect(operatorIds()).resolves.toEqual([]);
  });

  it('a withdrawn platform grant stops publication', async () => {
    const grant = db.access_grants.rows.find(
      (row) => row.principal_id === OPERATOR,
    );
    db.platform_grant_revocations.rows.push({ grant_id: grant?.id });
    await expect(operatorIds()).resolves.toEqual([]);
  });

  it('an expired platform grant stops publication', async () => {
    db = grantStoreFake();
    seedOperator(db, { effective_to: new Date('2020-01-01T00:00:00Z') });
    await expect(operatorIds()).resolves.toEqual([]);
  });

  it('an erroring grant source publishes nothing: the request fails', async () => {
    jest
      .spyOn(db.access_grants, 'findMany')
      .mockRejectedValue(new Error('grant store down'));
    await expect(project(null, OPERATOR)).rejects.toThrow('grant store down');
  });

  it.each([
    ['a STAGED publication profile', () => [publication([ROUTE], 'STAGED')]],
    [
      'an expired publication profile',
      () => [
        publication([ROUTE], 'ENABLED', {
          effective_from: '2025-01-01T00:00:00.000Z',
          effective_to: '2026-06-01T00:00:00.000Z',
        }),
      ],
    ],
    [
      'a publication profile that does not list the route',
      () => [publication([GRANTS_ROUTE])],
    ],
    ['only a school profile listing the route', () => [school([ROUTE])]],
  ])('is not published from %s', async (_name, manifests) => {
    state.manifests = manifests();
    await expect(operatorIds()).resolves.not.toContain(OPERATION);
  });

  it.each([
    ['ENABLED and listing', true, () => [publication()]],
    ['STAGED', false, () => [publication([ROUTE], 'STAGED')]],
    ['ENABLED without the route', false, () => [publication([GRANTS_ROUTE])]],
  ])(
    'is published exactly when the gate admits the route: %s',
    async (_name, admitted, manifests) => {
      state.manifests = manifests();
      await expect(gateAdmitsRoute()).resolves.toBe(admitted);
      expect((await operatorIds()).includes(OPERATION)).toBe(admitted);
    },
  );

  it('publishes nothing when the release store cannot be read', async () => {
    state.failReads = true;
    await expect(project(null, OPERATOR)).resolves.toMatchObject({
      release_state: 'AUTHORITY_UNAVAILABLE',
      items: [],
    });
  });

  it('INV-AUTHZ-344 the staging projection publishes the operator route operation only to a live platform grant, only when its route gate admits it, and never in a restricted runtime', async () => {
    const published = async (named: IdentityRequirementId[]) =>
      (
        await new StagingUxReleaseCatalogue(new Set(['BP-GRANT-ISSUE-001']), {
          admitted: immutableSet<IdentityRequirementId>(named),
          cellOverrides: {},
        }).currentPlatform()
      ).published.map((o) => o.operationId);

    const admitted = await published(['BP-INVITATION-ISSUE-001']);
    expect(admitted).toContain(OPERATION);
    await expect(published([])).resolves.not.toContain(OPERATION);

    const grants = new StagingUxOperationGrants(asRoot(db), new Set());
    const answered = (principal: string) =>
      grants.grantedPlatformOperations(principal, 'portal', new Set(admitted));
    await expect(answered(OPERATOR)).resolves.toContain(OPERATION);
    await expect(answered(ADMIN)).resolves.toEqual(new Set());

    const environment = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(published(['BP-INVITATION-ISSUE-001'])).resolves.toEqual([]);
    } finally {
      process.env.NODE_ENV = environment;
    }
  });

  it('keys on the execution id the build catalogue carries for this route', () => {
    const built = readBuildCatalogue(BUILD_CATALOGUE_PATH);
    if (!built.ok) throw new Error(built.findings.join(','));
    expect(built.catalogue.ids.has(ROUTE)).toBe(true);
  });
});

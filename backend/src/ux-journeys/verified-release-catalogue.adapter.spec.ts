/**
 * Feature 41 FR-009 / ADR-007 (Proposed, local disposable test keys only):
 * GET /me/capabilities reads the VERIFIED installed release profile through
 * the release-authority trust path and intersects it with the caller's live
 * OWNER-GRANT-001 school grants. Every failure is exactly today's
 * Unsigned/DenyAll answer.
 */
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  RELEASE_AUTHORITY_BOOT,
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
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
  testSigner,
  type TestSigner,
} from '../release-authority/testing/release-authority.fixtures';
import {
  ADMIN,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  TENANT_A,
  TENANT_B,
  asRoot,
  grantStoreFake,
  seedGrant,
  seedOperator,
  type GrantStoreFake,
} from '../auth/role-grants/role-grants.spec-helper';
import {
  DenyAllUxOperationGrants,
  UnsignedUxReleaseCatalogue,
  UX_OPERATION_GRANTS,
  UX_RELEASE_CATALOGUE,
} from './release-catalogue.port';
import { UxJourneysCapabilitiesService } from './ux-journeys-capabilities.service';
import { UxJourneysModule } from './ux-journeys.module';
import {
  LiveUxOperationGrants,
  VerifiedUxReleaseCatalogue,
} from './verified-release-catalogue.adapter';

const OPS = {
  revoke: 'backend:POST /api/v1/role-grants/:id/revoke',
  calendar: 'backend:POST /api/v1/academic/calendars',
  report: 'backend:GET /api/v1/reports',
  platformIssue: 'backend:POST /api/v1/access/role-grants/platform',
  platformRevoke:
    'backend:POST /api/v1/access/role-grants/platform/:id/revocations',
  uncatalogued: 'backend:GET /api/v1/not-in-this-build',
};
const BINDINGS: Record<string, string> = {
  [OPS.revoke]: 'BP-GRANT-REVOKE-001',
  [OPS.calendar]: 'BP-ACADEMIC-CALENDAR-001',
  [OPS.report]: 'BP-REPORT-VIEW-001',
  [OPS.platformIssue]: 'BP-GRANT-ISSUE-001',
  [OPS.platformRevoke]: 'BP-GRANT-REVOKE-001',
  [OPS.uncatalogued]: 'BP-ACADEMIC-LEVEL-001',
};
/**
 * ADR-007 section 6 (D10-3): "no cohort-free `ENABLED` manifest may serve a
 * `TENANT` or `SCHOOL` operation". A school or tenant profile is therefore
 * served only as the STAGED manifest of the cohort its tenant is assigned to.
 */
const COHORT = { cohort_id: 'cohort-a', revision: 1 };
const owner = testSigner('owner-online-1');
const rogue = testSigner('owner-online-1');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const ARTIFACT = sha256Digest('running-artifact-manifest');
const CATALOGUE = new Set([OPS.revoke, OPS.calendar, OPS.report]);
const installedBoot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: CATALOGUE },
  target: TEST_TARGET,
  artifact_manifest_digest: ARTIFACT,
};

/** The same installed boot source, with the operator-scope grant rows in its catalogue. */
const PLATFORM_BOOT: ReleaseAuthorityBootSource = {
  ...installedBoot,
  catalogue: {
    digest: TEST_CATALOGUE_DIGEST,
    ids: new Set([...CATALOGUE, OPS.platformIssue, OPS.platformRevoke]),
  },
};

/** A stored row exactly as ReleaseAuthorityStore returns it, from real signed bytes. */
function profile(
  body: Partial<ProfileManifestBody> = {},
  signer: TestSigner = owner,
): SelectableManifest {
  const enabled = body.enabled_operations ?? [OPS.revoke, OPS.calendar];
  const b = testProfileBody(ARTIFACT, {
    enabled_operations: enabled,
    dependencies: {},
    evidence_bindings: enabled.map((op) => ({
      catalogue_operation_id: op,
      requirement_id: BINDINGS[op],
      acceptance_id: `${BINDINGS[op]}-AC`,
      evidence_digest: sha256Digest('evidence'),
    })),
    cohort: COHORT,
    scope: { kind: 'SCHOOL', tenant_id: TENANT_A, leaf_school_id: SCHOOL_A },
    surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    credential_channels: Object.fromEntries(
      enabled.map((op) => [op, ['BFF_SESSION']]),
    ),
    ...body,
  });
  return {
    manifest_digest: manifestDigest(b),
    target_key: deploymentTargetKey(TEST_TARGET),
    state: 'STAGED',
    cohort: b.cohort,
    effective_from: new Date(b.effective_from),
    effective_to: new Date(b.effective_to),
    enabled_operations: b.enabled_operations,
    sequence: b.sequence,
    policy_digest: sha256Digest(policyBytes),
    artifact_manifest_digest: ARTIFACT,
    manifest_bytes: signEnvelope(b, [signer]),
  };
}

const state = {
  manifests: [] as SelectableManifest[],
  failReads: false,
  advance: false,
};
const fakeStore = {
  snapshot: (target_key: string) =>
    state.failReads
      ? Promise.reject(new Error('store down'))
      : Promise.resolve({
          target_key,
          generation: 4n,
          manifests: state.manifests,
          now: new Date('2026-06-02T00:00:00Z'),
        }),
  generation: () => Promise.resolve(state.advance ? 5n : 4n),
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

async function readerWith(boot: ReleaseAuthorityBootSource) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseAuthorityProfileReader,
      { provide: ReleaseAuthorityStore, useValue: fakeStore },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
    ],
  }).compile();
  return moduleRef.get(ReleaseAuthorityProfileReader);
}

let db: GrantStoreFake;
async function project(
  boot: ReleaseAuthorityBootSource,
  surface: 'portal' | 'native' = 'portal',
  actor = ADMIN,
  tenant = TENANT_A,
) {
  const reader = await readerWith(boot);
  const svc = new UxJourneysCapabilitiesService(
    new VerifiedUxReleaseCatalogue(reader),
    new LiveUxOperationGrants(asRoot(db), reader),
  );
  return svc.project(tenant, actor, { surface });
}
const ids = async (p: ReturnType<typeof project>) =>
  (await p).items.map((i) => i.operation_id);

const UNSIGNED = {
  release_state: 'AUTHORITY_UNAVAILABLE',
  reason_code: 'release_authority_unavailable',
  surface: 'portal',
  items: [],
  meta: { limit: 25, has_more: false, next_cursor: null, complete: true },
  pagination: 'LIVE_KEYSET',
};

beforeEach(() => {
  db = grantStoreFake();
  state.manifests = [profile()];
  state.failReads = false;
  state.advance = false;
});

describe('UX_RELEASE_CATALOGUE / UX_OPERATION_GRANTS binding', () => {
  async function bound(boot?: ReleaseAuthorityBootSource) {
    let builder = Test.createTestingModule({ imports: [UxJourneysModule] })
      .overrideProvider(PrismaService)
      .useValue({});
    if (boot)
      builder = builder.overrideProvider(RELEASE_AUTHORITY_BOOT).useValue(boot);
    const moduleRef = await builder.compile();
    const out = [
      moduleRef.get(UX_RELEASE_CATALOGUE),
      moduleRef.get(UX_OPERATION_GRANTS),
    ];
    await moduleRef.close();
    return out;
  }

  it('stays exactly Unsigned/DenyAll when no boot policy is installed', async () => {
    const [catalogue, grants] = await bound();
    expect(catalogue).toBeInstanceOf(UnsignedUxReleaseCatalogue);
    expect(grants).toBeInstanceOf(DenyAllUxOperationGrants);
    const [c2, g2] = await bound(uninstalledBootSource({}));
    expect(c2).toBeInstanceOf(UnsignedUxReleaseCatalogue);
    expect(g2).toBeInstanceOf(DenyAllUxOperationGrants);
  });

  it('selects the verified adapters only for an installed boot source', async () => {
    const [catalogue, grants] = await bound(installedBoot);
    expect(catalogue).toBeInstanceOf(VerifiedUxReleaseCatalogue);
    expect(grants).toBeInstanceOf(LiveUxOperationGrants);
  });
});

describe('verified release catalogue x live grants (FR-009)', () => {
  beforeEach(() => {
    seedGrant(db, { principal_id: ADMIN, role: 'school_administrator' });
  });

  it('a verified profile and a live grant admit only the granted, admitted operations', async () => {
    // BP-REPORT-VIEW-001 is granted to the administrator but not enabled.
    await expect(ids(project(installedBoot))).resolves.toEqual([
      'BP-ACADEMIC-CALENDAR-001',
      'BP-GRANT-REVOKE-001',
    ]);
    const res = await project(installedBoot);
    expect(res).toMatchObject({
      release_state: 'ADMITTED',
      reason_code: 'admitted',
    });
  });

  it('a profile on another surface admits nothing on this one', async () => {
    await expect(ids(project(installedBoot, 'native'))).resolves.toEqual([]);
  });

  it("this school's admission on another surface never reaches this surface", async () => {
    state.manifests = [
      profile({
        profile_manifest_id: 'school-a-native',
        enabled_operations: [OPS.revoke],
        surface_channel: { surface: 'NATIVE', channel: 'native-production' },
      }),
      profile({
        profile_manifest_id: 'school-a2-portal',
        enabled_operations: [OPS.revoke],
        scope: {
          kind: 'SCHOOL',
          tenant_id: TENANT_A,
          leaf_school_id: SCHOOL_A2,
        },
      }),
    ];
    await expect(ids(project(installedBoot))).resolves.toEqual([]);
    await expect(ids(project(installedBoot, 'native'))).resolves.toEqual([
      'BP-GRANT-REVOKE-001',
    ]);
  });

  it('an API profile is not a delivery surface and publishes nothing', async () => {
    state.manifests = [
      profile({
        surface_channel: { surface: 'API', channel: 'api-production' },
      }),
    ];
    const res = await project(installedBoot);
    expect(res).toMatchObject({ release_state: 'ADMITTED', items: [] });
  });

  it('an operation granted but not admitted is excluded', async () => {
    state.manifests = [profile({ enabled_operations: [OPS.calendar] })];
    await expect(ids(project(installedBoot))).resolves.toEqual([
      'BP-ACADEMIC-CALENDAR-001',
    ]);
  });

  it('an enabled operation missing from the installed build catalogue is excluded', async () => {
    seedGrant(db, { principal_id: ADMIN, role: 'school_administrator' });
    state.manifests = [
      profile({ enabled_operations: [OPS.calendar, OPS.uncatalogued] }),
    ];
    await expect(ids(project(installedBoot))).resolves.toEqual([
      'BP-ACADEMIC-CALENDAR-001',
    ]);
  });

  it('a tenant-scoped profile never admits a school grant', async () => {
    state.manifests = [
      profile({ scope: { kind: 'TENANT', tenant_id: TENANT_A } }),
    ];
    await expect(ids(project(installedBoot))).resolves.toEqual([]);
  });
});

describe('grants that are not live are excluded', () => {
  it('revoked (revocation fact)', async () => {
    const row = seedGrant(db, {
      principal_id: ADMIN,
      role: 'school_administrator',
    });
    db.access_grant_revocations.rows.push({
      tenant_id: TENANT_A,
      grant_id: row.id,
    });
    await expect(ids(project(installedBoot))).resolves.toEqual([]);
  });

  it('revoked (status fenced)', async () => {
    seedGrant(db, {
      principal_id: ADMIN,
      role: 'school_administrator',
      status: 'REVOKED',
    });
    await expect(ids(project(installedBoot))).resolves.toEqual([]);
  });

  it('expired and not yet effective', async () => {
    seedGrant(db, {
      principal_id: ADMIN,
      role: 'school_administrator',
      effective_to: new Date(Date.now() - 60_000),
    });
    seedGrant(db, {
      principal_id: ADMIN,
      role: 'school_administrator',
      effective_from: new Date(Date.now() + 86_400_000),
    });
    await expect(ids(project(installedBoot))).resolves.toEqual([]);
  });

  it('another tenant', async () => {
    seedGrant(db, {
      principal_id: ADMIN,
      role: 'school_administrator',
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
    });
    await expect(ids(project(installedBoot))).resolves.toEqual([]);
    // The caller's own tenant profile is never consulted for a foreign tenant.
    await expect(
      ids(project(installedBoot, 'portal', ADMIN, TENANT_B)),
    ).resolves.toEqual([]);
  });

  it('another school of the same tenant', async () => {
    seedGrant(db, {
      principal_id: ADMIN,
      role: 'school_administrator',
      organization_id: SCHOOL_A2,
    });
    await expect(ids(project(installedBoot))).resolves.toEqual([]);
  });
});

describe('INV-AUTHZ-044 platform-operator projection (BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001 operator scope)', () => {
  it('a live platform-operator grant admits the published operator-scope operations', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    state.manifests = [
      profile({ enabled_operations: [OPS.platformIssue, OPS.platformRevoke] }),
    ];
    await expect(
      ids(project(PLATFORM_BOOT, 'portal', OPERATOR)),
    ).resolves.toEqual(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']);
  });

  it('a tenant profile with no leaf school still projects the operator grant', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    state.manifests = [
      profile({
        scope: { kind: 'TENANT', tenant_id: TENANT_A },
        enabled_operations: [OPS.platformIssue],
      }),
    ];
    await expect(
      ids(project(PLATFORM_BOOT, 'portal', OPERATOR)),
    ).resolves.toEqual(['BP-GRANT-ISSUE-001']);
  });

  it('no live platform-operator grant projects nothing, and no school grant is invented', async () => {
    state.manifests = [
      profile({ enabled_operations: [OPS.platformIssue, OPS.platformRevoke] }),
    ];
    await expect(
      ids(project(PLATFORM_BOOT, 'portal', OPERATOR)),
    ).resolves.toEqual([]);
  });

  it('a published operation the operator role does not hold is excluded', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    state.manifests = [profile({ enabled_operations: [OPS.calendar] })];
    await expect(
      ids(project(installedBoot, 'portal', OPERATOR)),
    ).resolves.toEqual([]);
  });
});

/**
 * GET /me/capabilities for the tenant-less platform operator: no tenant
 * release profile can be selected for it (admittedProfiles refuses
 * TENANT_UNKNOWN), so the release authority it obeys is what the installed
 * profiles publish of the closed platform-operator vocabulary on the portal.
 */
describe('PLATFORM scope for a tenant-less principal (BP-GRANT-ISSUE-001 operator scope)', () => {
  async function platformProjection(actor = OPERATOR, boot = PLATFORM_BOOT) {
    const reader = await readerWith(boot);
    const svc = new UxJourneysCapabilitiesService(
      new VerifiedUxReleaseCatalogue(reader),
      new LiveUxOperationGrants(asRoot(db), reader),
    );
    return svc.project(null, actor, { surface: 'portal' });
  }

  it('answers only the platform-operator operations the installed profile publishes', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    state.manifests = [profile({ enabled_operations: [OPS.platformIssue] })];
    const projection = await platformProjection();
    expect(projection.release_state).toBe('ADMITTED');
    expect(projection.items.map((i) => i.operation_id)).toEqual([
      'BP-GRANT-ISSUE-001',
    ]);
  });

  it('an installed profile that publishes no platform operation publishes none of them', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    state.manifests = [profile({ enabled_operations: [OPS.calendar] })];
    const projection = await platformProjection();
    expect(projection.release_state).toBe('ADMITTED');
    expect(projection.items).toEqual([]);
  });

  it('ADR-007: with no installed profile the platform scope is unavailable, not ADMITTED', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    state.manifests = [];
    await expect(platformProjection()).resolves.toEqual({
      release_state: 'AUTHORITY_UNAVAILABLE',
      reason_code: 'release_authority_unavailable',
      surface: 'portal',
      items: [],
      meta: { limit: 25, has_more: false, next_cursor: null, complete: true },
      pagination: 'LIVE_KEYSET',
    });
  });

  it('a profile signed by a key outside the trust root is not an installed profile', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    state.manifests = [
      profile({ enabled_operations: [OPS.platformIssue] }, rogue),
    ];
    const projection = await platformProjection();
    expect(projection).toMatchObject({
      release_state: 'AUTHORITY_UNAVAILABLE',
      items: [],
    });
  });

  it('feature-30 LB-21: never a school-content operation the same profile publishes', async () => {
    seedOperator(db, { principal_id: OPERATOR });
    state.manifests = [
      profile({ enabled_operations: [OPS.calendar, OPS.platformIssue] }),
    ];
    const projection = await platformProjection();
    const ids = projection.items.map((i) => i.operation_id);
    expect(ids).toEqual(['BP-GRANT-ISSUE-001']);
    expect(ids).not.toContain('BP-ACADEMIC-CALENDAR-001');
    expect(ids).not.toContain('BP-REPORT-VIEW-001');
    expect(ids).not.toContain('BP-GRADE-PUBLISH-001');
  });

  it('a tenant-less principal with no live platform grant reads an empty, complete projection', async () => {
    state.manifests = [profile({ enabled_operations: [OPS.platformIssue] })];
    const projection = await platformProjection(ADMIN);
    expect(projection).toMatchObject({
      release_state: 'ADMITTED',
      items: [],
      meta: { has_more: false, complete: true },
    });
  });
});

describe('every verification failure is exactly the unsigned projection', () => {
  beforeEach(() => {
    seedGrant(db, { principal_id: ADMIN, role: 'school_administrator' });
  });

  it('no installed boot policy', async () => {
    await expect(project(uninstalledBootSource({}))).resolves.toEqual(UNSIGNED);
  });

  it('a boot policy that no longer matches its anchor', async () => {
    const tampered = { ...installedBoot, policy_bytes: `${policyBytes} ` };
    await expect(project(tampered)).resolves.toEqual(UNSIGNED);
  });

  it('a profile signed by a key outside the trust root is refused', async () => {
    // Same key id as the trusted signer, different key pair.
    state.manifests = [profile({}, rogue)];
    await expect(project(installedBoot)).resolves.toEqual(UNSIGNED);
  });

  it('no profile selected for the tenant', async () => {
    state.manifests = [];
    await expect(project(installedBoot)).resolves.toEqual(UNSIGNED);
  });

  it('an unreadable store or a fence advance during the read', async () => {
    state.failReads = true;
    await expect(project(installedBoot)).resolves.toEqual(UNSIGNED);
    state.failReads = false;
    state.advance = true;
    await expect(project(installedBoot)).resolves.toEqual(UNSIGNED);
  });

  it('a grant read that loses the authority after the catalogue admitted fails closed', async () => {
    const reader = await readerWith(installedBoot);
    state.failReads = true;
    await expect(
      new LiveUxOperationGrants(asRoot(db), reader).grantedOperations(
        TENANT_A,
        ADMIN,
        'portal',
      ),
    ).rejects.toMatchObject({ status: 503 });
  });
});

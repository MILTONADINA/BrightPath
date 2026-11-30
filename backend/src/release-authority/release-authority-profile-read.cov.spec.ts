import { Test } from '@nestjs/testing';
import {
  selectionAssignment,
  selectionBaseline,
  selectionProfileBody as testProfileBody,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import {
  admittedRequirements,
  isInstalledBootSource,
  tenantCandidates,
} from './release-authority-profile-read.helper';
import { ReleaseAuthorityProfileReader } from './release-authority-profile-read.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  deploymentTargetKey,
  type BootPolicy,
  type ProfileManifestBody,
  type SelectableManifest,
} from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_OPS,
  TEST_TARGET,
  manifestDigest,
  signEnvelope,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const TENANT = 'tenant-1';
const owner = testSigner('owner-online-1');
const policy: BootPolicy = testPolicy([
  {
    signer: owner,
    roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
  },
]);
const policyBytes = JSON.stringify(policy);
const ARTIFACT = sha256Digest('running-artifact-manifest');
const boot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set(TEST_OPS) },
  target: TEST_TARGET,
  artifact_manifest_digest: ARTIFACT,
};
const trust = {
  policy,
  policy_digest: sha256Digest(policyBytes),
  artifact_manifest_digest: ARTIFACT,
};

function row(
  body: Partial<ProfileManifestBody> = {},
  artifact = ARTIFACT,
): SelectableManifest {
  const b = testProfileBody(artifact, {
    cohort: TEST_SELECTION_COHORT,
    dependencies: {},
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
    policy_digest: trust.policy_digest,
    artifact_manifest_digest: artifact,
    manifest_bytes: signEnvelope(b, [owner]),
  };
}

let manifests: SelectableManifest[] = [];
async function reader(source: ReleaseAuthorityBootSource) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseAuthorityProfileReader,
      { provide: RELEASE_AUTHORITY_BOOT, useValue: source },
      {
        provide: ReleaseAuthorityStore,
        useValue: {
          snapshot: (target_key: string) =>
            Promise.resolve({
              target_key,
              generation: 1n,
              manifests: [
                selectionBaseline(ARTIFACT, trust.policy_digest, owner),
                ...manifests,
              ],
              now: new Date('2026-06-02T00:00:00Z'),
            }),
          generation: () => Promise.resolve(1n),
          cohortAssignments: () =>
            Promise.resolve([
              selectionAssignment({ kind: 'TENANT', tenant_id: TENANT }),
              selectionAssignment({ kind: 'TENANT', tenant_id: 'tenant-2' }),
            ]),
        },
      },
    ],
  }).compile();
  return moduleRef.get(ReleaseAuthorityProfileReader);
}

describe('ReleaseAuthorityProfileReader (ADR-007 read-only projection)', () => {
  beforeEach(() => {
    manifests = [row()];
  });

  it('reports the selected verified tenant profile and its catalogued requirement ids', async () => {
    await expect(
      (await reader(boot)).admittedProfiles(TENANT),
    ).resolves.toEqual({
      ok: true,
      profiles: [
        {
          scope: { kind: 'TENANT', tenant_id: TENANT },
          surface: 'PORTAL',
          requirements: ['BP-WIDGET-001', 'BP-WIDGET-002'],
        },
      ],
    });
  });

  it('refuses without a verified installation, deployment identity or tenant', async () => {
    const uninstalled = await reader(uninstalledBootSource({}));
    expect(uninstalled.installed()).toBe(false);
    await expect(uninstalled.admittedProfiles(TENANT)).resolves.toEqual({
      ok: false,
      reason: 'BOOT_POLICY_NOT_INSTALLED',
    });
    await expect(
      (await reader({ ...boot, catalogue: null })).admittedProfiles(TENANT),
    ).resolves.toEqual({
      ok: false,
      reason: 'DEPLOYMENT_IDENTITY_UNKNOWN',
    });
    const installed = await reader(boot);
    expect(installed.installed()).toBe(true);
    await expect(installed.admittedProfiles('')).resolves.toEqual({
      ok: false,
      reason: 'TENANT_UNKNOWN',
    });
  });

  it('reports every installed scope when no tenant is named', async () => {
    manifests = [
      row(),
      row({
        profile_manifest_id: 'tenant-2',
        scope: { kind: 'TENANT', tenant_id: 'tenant-2' },
      }),
      row({
        profile_manifest_id: 'pub',
        scope: { kind: 'PUBLICATION', publication_id: 'p' },
      }),
    ];
    await expect(
      (await reader(boot)).admittedInstalledProfiles(),
    ).resolves.toEqual({
      ok: true,
      profiles: [
        {
          scope: { kind: 'TENANT', tenant_id: TENANT },
          surface: 'PORTAL',
          requirements: ['BP-WIDGET-001', 'BP-WIDGET-002'],
        },
        {
          scope: { kind: 'TENANT', tenant_id: 'tenant-2' },
          surface: 'PORTAL',
          requirements: ['BP-WIDGET-001', 'BP-WIDGET-002'],
        },
      ],
    });
  });

  it('reports no installed profile, and refuses an uninstalled source, without a tenant', async () => {
    manifests = [];
    await expect(
      (await reader(boot)).admittedInstalledProfiles(),
    ).resolves.toEqual({ ok: true, profiles: [] });
    await expect(
      (await reader(uninstalledBootSource({}))).admittedInstalledProfiles(),
    ).resolves.toEqual({
      ok: false,
      reason: 'BOOT_POLICY_NOT_INSTALLED',
    });
  });

  it('skips publication, foreign-tenant and ambiguous profiles', async () => {
    manifests = [
      row({
        profile_manifest_id: 'pub',
        scope: { kind: 'PUBLICATION', publication_id: 'p' },
      }),
      row({
        profile_manifest_id: 'other',
        scope: { kind: 'TENANT', tenant_id: 'tenant-2' },
      }),
      row({ profile_manifest_id: 'a' }),
      row({ profile_manifest_id: 'b' }),
    ];
    await expect(
      (await reader(boot)).admittedProfiles(TENANT),
    ).resolves.toEqual({ ok: true, profiles: [] });
  });
});

describe('profile read helpers', () => {
  it('a boot source is installed only when every installation field is present', () => {
    expect(isInstalledBootSource(boot)).toBe(true);
    for (const key of [
      'policy_bytes',
      'anchor_digest',
      'observation',
      'catalogue',
      'target',
      'artifact_manifest_digest',
    ] as const) {
      expect(isInstalledBootSource({ ...boot, [key]: null })).toBe(false);
    }
  });

  it('bytes that no longer verify, or bind another artifact, admit nothing', () => {
    const altered = { ...row(), manifest_bytes: '{}' };
    expect(admittedRequirements(altered, trust, new Set(TEST_OPS))).toEqual([]);
    const foreign = row({}, sha256Digest('other-artifact'));
    expect(admittedRequirements(foreign, trust, new Set(TEST_OPS))).toEqual([]);
    expect(tenantCandidates([foreign], trust, TENANT)).toEqual([]);
  });
});

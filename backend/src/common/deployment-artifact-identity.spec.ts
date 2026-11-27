import {
  evaluateSbom,
  provenanceRecordComplete,
  summariseCycloneDx,
  verifyArtifactProvenance,
  verifyDeployment,
  type BuildProvenanceRecord,
} from './deployment-artifact-identity.helper';

const record = (): BuildProvenanceRecord => ({
  source_commit: 'a'.repeat(40),
  tree_hash: 'b'.repeat(40),
  catalogue_digest: 'c'.repeat(64),
  ancestry: { branch: 'dev', is_ancestor: true },
  lockfile_digests: { 'pnpm-lock.yaml': 'd'.repeat(64) },
  toolchain: { node: 'v22.11.0' },
  generated_client_digests: { 'backend/openapi.json': 'e'.repeat(64) },
  configuration_digest: 'f'.repeat(64),
  artifact_digests: { portal: '1'.repeat(64), backend: '3'.repeat(64) },
  sbom_digests: { portal: '2'.repeat(64), backend: '4'.repeat(64) },
});

const deployed = {
  surface: 'portal' as const,
  healthy: true,
  artifact_digest: '1'.repeat(64),
  tree_hash: 'b'.repeat(40),
  catalogue_digest: 'c'.repeat(64),
};

describe('deployment artifact identity (feature 80)', () => {
  it('rejects a healthy response from the wrong artifact', () => {
    expect(
      verifyDeployment(record(), {
        ...deployed,
        artifact_digest: '9'.repeat(64),
      }),
    ).toEqual({
      accepted: false,
      reason: 'ARTIFACT_DIGEST_MISMATCH',
    });
    expect(verifyDeployment(record(), deployed)).toEqual({ accepted: true });
  });

  it('FR-014 an unhealthy or identity-less deployment is not verified', () => {
    expect(
      verifyDeployment(record(), { ...deployed, healthy: false }).accepted,
    ).toBe(false);
    expect(
      verifyDeployment(record(), { ...deployed, catalogue_digest: null })
        .accepted,
    ).toBe(false);
  });

  it('FR-014 wrong-branch and unproven ancestry are rejected even with a matching digest', () => {
    const c = {
      surface: 'portal' as const,
      artifact_digest: '1'.repeat(64),
      tree_hash: 'b'.repeat(40),
      catalogue_digest: 'c'.repeat(64),
    };
    expect(
      verifyArtifactProvenance(
        { ...record(), ancestry: { branch: 'feature/p5', is_ancestor: true } },
        c,
      ),
    ).toEqual({
      accepted: false,
      reason: 'BRANCH_NOT_PROTECTED',
    });
    expect(
      verifyArtifactProvenance(
        { ...record(), ancestry: { branch: 'dev', is_ancestor: false } },
        c,
      ),
    ).toEqual({
      accepted: false,
      reason: 'ANCESTRY_UNPROVEN',
    });
  });

  it('FR-013 identity is tree hash plus catalogue digest; a mismatch in either is rejected', () => {
    const c = {
      surface: 'portal' as const,
      artifact_digest: '1'.repeat(64),
      tree_hash: 'b'.repeat(40),
      catalogue_digest: 'c'.repeat(64),
    };
    expect(
      verifyArtifactProvenance(record(), { ...c, tree_hash: '0'.repeat(40) })
        .accepted,
    ).toBe(false);
    expect(
      verifyArtifactProvenance(record(), {
        ...c,
        catalogue_digest: '0'.repeat(64),
      }).accepted,
    ).toBe(false);
    expect(
      verifyArtifactProvenance(record(), { ...c, surface: 'marketing' }),
    ).toEqual({ accepted: false, reason: 'SURFACE_NOT_RECORDED' });
  });

  it('US-80.4 an incomplete provenance record proves nothing', () => {
    expect(provenanceRecordComplete(record())).toBe(true);
    expect(
      provenanceRecordComplete({ ...record(), lockfile_digests: {} }),
    ).toBe(false);
    expect(provenanceRecordComplete({ ...record(), toolchain: {} })).toBe(
      false,
    );
    expect(
      provenanceRecordComplete({
        ...record(),
        generated_client_digests: { x: 'nothex' },
      }),
    ).toBe(false);
  });

  it('FR-022 the SBOM gate fails on missing, wrong format, zero components and lockfile mismatch', () => {
    const lock = 'd'.repeat(64);
    const doc = {
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      components: [{ name: 'a' }],
      metadata: {
        properties: [{ name: 'brightpath:lockfile_sha256', value: lock }],
      },
    };
    expect(evaluateSbom(summariseCycloneDx(doc), lock)).toEqual({ pass: true });
    expect(evaluateSbom(null, lock)).toEqual({
      pass: false,
      rule: 'SBOM_MISSING',
    });
    expect(
      evaluateSbom(summariseCycloneDx({ ...doc, specVersion: '1.6' }), lock),
    ).toEqual({ pass: false, rule: 'SBOM_FORMAT' });
    expect(
      evaluateSbom(summariseCycloneDx({ ...doc, components: [] }), lock),
    ).toEqual({ pass: false, rule: 'SBOM_EMPTY' });
    expect(evaluateSbom(summariseCycloneDx(doc), 'e'.repeat(64))).toEqual({
      pass: false,
      rule: 'SBOM_LOCKFILE_MISMATCH',
    });
  });
});

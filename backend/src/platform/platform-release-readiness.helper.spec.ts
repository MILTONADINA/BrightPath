/**
 * Feature 35 FR-013 / US-35.5 - operator release readiness helper.
 * Row tests: FR-013 (one manifest binds the complete set; absent surfaces are
 * explicit N/A:<receipt>) and US-35.5 (substituted member refused; previous
 * state never fabricated; output free of secrets and tenant identifiers).
 */
import {
  REQUIRED_MEMBER_KINDS,
  type ManifestMember,
  type ReleaseArtifactManifest,
  manifestDigest,
} from '../common/release-artifact-set.helper';
import {
  MAX_MANIFEST_BYTES,
  RELEASE_MANIFEST_PATH_ENV,
  RELEASE_MANIFEST_PIN_ENV,
  RELEASE_MANIFEST_SCHEMA,
  evaluateReleaseManifestBytes,
  fileManifestSource,
  isSafeReadinessValue,
  loadReleaseReadiness,
  toHealthIdentity,
} from './platform-release-readiness.helper';

const TREE = 'a'.repeat(40);
const CAT = `sha256:${'b'.repeat(64)}`;
const d = (c: string) => `sha256:${c.repeat(64)}`;

// Canary values are assembled at runtime so no literal credential shape
// appears in source; they only prove the output never echoes such values.
const CANARIES: readonly string[] = [
  ['postgresql:', '', 'canary:canary@db.internal:5432', 'app'].join('/'),
  ['123e4567', 'e89b', '12d3', 'a456', '426614174000'].join('-'),
  ['ey', 'JhbGciOiJIUzI1NiJ9', '.payload'].join(''),
  ['service', 'role', 'canary'].join('_'),
  ['sk', 'live', 'canary'].join('_'),
];

function manifest(
  overrides: Partial<ReleaseArtifactManifest> = {},
): ReleaseArtifactManifest {
  const members: ManifestMember[] = REQUIRED_MEMBER_KINDS.map((kind) =>
    kind === 'android_binary' || kind === 'ios_binary'
      ? { kind, naReceipt: 'N/A:FIRST_SCHOOL_PORTAL_V1-native' }
      : {
          kind,
          name: `${kind}-main`,
          mediaType: 'application/octet-stream',
          digest: d('c'),
          provenance: {
            sourceTreeHash: TREE,
            builder: 'ci-attested-builder',
            receiptRef: `receipts/${kind}.json`,
          },
          compatibility: { min: '1.0.0', max: '1.9.0' },
          environment: 'staging',
        },
  );
  return {
    environment: 'staging',
    treeHash: TREE,
    catalogueDigest: CAT,
    members,
    ...overrides,
  };
}

function envelope(
  m: unknown,
  digest = manifestDigest(m as ReleaseArtifactManifest),
): Buffer {
  return Buffer.from(
    JSON.stringify({
      schema: RELEASE_MANIFEST_SCHEMA,
      manifestDigest: digest,
      manifest: m,
    }),
  );
}

describe('FR-013 / US-35.5 platform release readiness helper', () => {
  it('FR-013: no manifest file is the typed empty state "no admitted set"', () => {
    const r = evaluateReleaseManifestBytes(null);
    expect(r.state).toBe('empty');
    expect(r.message).toBe('no admitted set');
    expect(r.members).toEqual([]);
    expect(r.releaseAuthority).toBe('down');
  });

  it('FR-013: a verified manifest yields the full member table with N/A receipts', () => {
    const m = manifest();
    const r = evaluateReleaseManifestBytes(envelope(m));
    expect(r.state).toBe('ready');
    if (r.state !== 'ready') return;
    expect(r.members).toHaveLength(REQUIRED_MEMBER_KINDS.length);
    expect(r.manifest).toEqual({
      environment: 'staging',
      treeHash: TREE,
      catalogueDigest: CAT,
      manifestDigest: manifestDigest(m),
      signatureState: 'unverified',
      admission: 'not_admitted',
    });
    expect(r.members.find((x) => x.kind === 'android_binary')).toMatchObject({
      status: 'not_applicable',
      naReceipt: 'N/A:FIRST_SCHOOL_PORTAL_V1-native',
      digest: null,
    });
    expect(r.members.find((x) => x.kind === 'backend_build')).toMatchObject({
      status: 'declared',
      digest: d('c'),
      environment: 'staging',
      compatibility: { min: '1.0.0', max: '1.9.0' },
    });
  });

  it('US-35.5: a substituted member digest under the old envelope digest is refused', () => {
    const original = manifest();
    const signedDigest = manifestDigest(original);
    const substituted = manifest({
      members: original.members.map((x) =>
        x.kind === 'backend_build' ? { ...x, digest: d('e') } : x,
      ),
    });
    const r = evaluateReleaseManifestBytes(envelope(substituted, signedDigest));
    expect(r.state).toBe('error');
    if (r.state !== 'error') return;
    expect(r.error.reason).toBe('artifact_member_substituted');
    expect(r.error.code).toBe('RELEASE.ARTIFACT.SUBSTITUTED');
    expect(r.members).toEqual([]);
    expect(r.manifest).toBeNull();
  });

  it('US-35.5: a re-digested envelope that differs from the operator pin is refused', () => {
    const r = evaluateReleaseManifestBytes(envelope(manifest()), d('f'));
    expect(r.state).toBe('error');
    if (r.state !== 'error') return;
    expect(r.error.findings).toContainEqual(
      expect.objectContaining({
        reason: 'artifact_member_substituted',
        subject: 'pinned_digest',
      }),
    );
  });

  it('FR-013: an omitted required member is refused (no silent partial table)', () => {
    const m = manifest();
    const omitted = manifest({
      members: m.members.filter((x) => x.kind !== 'sbom'),
    });
    const r = evaluateReleaseManifestBytes(envelope(omitted));
    expect(r.state).toBe('error');
    if (r.state !== 'error') return;
    expect(r.error.findings).toContainEqual(
      expect.objectContaining({
        reason: 'artifact_member_missing',
        subject: 'sbom',
      }),
    );
  });

  it('US-35.5: a mutable tag in place of a digest is refused', () => {
    const m = manifest();
    const tagged = manifest({
      members: m.members.map((x) =>
        x.kind === 'portal_assets' ? { ...x, digest: 'latest' } : x,
      ),
    });
    const r = evaluateReleaseManifestBytes(envelope(tagged));
    expect(r.state).toBe('error');
    if (r.state !== 'error') return;
    expect(r.error.findings.map((f) => f.reason)).toContain(
      'artifact_mutable_reference',
    );
  });

  it('a missing or malformed envelope digest is an identity error', () => {
    const r = evaluateReleaseManifestBytes(envelope(manifest(), 'v1.2.3'));
    expect(r.state).toBe('error');
    if (r.state !== 'error') return;
    expect(r.error.reason).toBe('artifact_identity_missing');
  });

  it.each([
    ['not json', Buffer.from('{not json')],
    [
      'wrong schema',
      Buffer.from(JSON.stringify({ schema: 'x', manifest: {} })),
    ],
    [
      'unknown member kind',
      envelope(
        manifest({ members: [{ kind: 'shell', naReceipt: 'N/A:x' } as never] }),
      ),
    ],
  ])('a %s manifest is the typed malformed error', (_label, bytes) => {
    const r = evaluateReleaseManifestBytes(bytes);
    expect(r.state).toBe('error');
    if (r.state !== 'error') return;
    expect(r.error.reason).toBe('manifest_malformed');
  });

  it('an oversized manifest is refused before parsing', () => {
    const r = evaluateReleaseManifestBytes(
      Buffer.alloc(MAX_MANIFEST_BYTES + 1),
    );
    expect(r.state).toBe('error');
    if (r.state !== 'error') return;
    expect(r.error.reason).toBe('manifest_too_large');
  });

  it.each(CANARIES.map((c, i) => [i, c]))(
    'US-35.5: refuses and never echoes unsafe canary #%s',
    (_i, unsafe) => {
      const m = manifest();
      const leaky = manifest({
        members: m.members.map((x) =>
          x.kind === 'backend_runtime_config' && 'provenance' in x
            ? { ...x, provenance: { ...x.provenance, receiptRef: unsafe } }
            : x,
        ),
      });
      const r = evaluateReleaseManifestBytes(envelope(leaky));
      expect(r.state).toBe('error');
      if (r.state !== 'error') return;
      expect(r.error.reason).toBe('manifest_unsafe_value');
      expect(JSON.stringify(r)).not.toContain(unsafe);
    },
  );

  it('isSafeReadinessValue admits digests, tree hashes and receipt refs', () => {
    expect(isSafeReadinessValue(d('a'))).toBe(true);
    expect(isSafeReadinessValue(TREE)).toBe(true);
    expect(isSafeReadinessValue('N/A:LB-10-D3')).toBe(true);
    expect(isSafeReadinessValue('')).toBe(false);
  });

  it('an unreadable file is an error, never the empty state (INV-TRUTH-001)', async () => {
    const r = await loadReleaseReadiness({
      readBytes: () => Promise.reject(new Error('EACCES /hidden/path.json')),
    });
    expect(r.state).toBe('error');
    if (r.state !== 'error') return;
    expect(r.error.reason).toBe('manifest_unreadable');
    expect(JSON.stringify(r)).not.toContain('/hidden/path.json');
  });

  describe('fileManifestSource', () => {
    it('no configured path is the empty state', async () => {
      await expect(
        loadReleaseReadiness(fileManifestSource({})),
      ).resolves.toMatchObject({ state: 'empty' });
    });

    it.each(['relative/manifest.json', '/abs/manifest.yaml'])(
      'a non-absolute or non-json path (%s) is the typed path error',
      async (path) => {
        const r = await loadReleaseReadiness(
          fileManifestSource({ [RELEASE_MANIFEST_PATH_ENV]: path }),
        );
        expect(r.state).toBe('error');
        if (r.state !== 'error') return;
        expect(r.error.reason).toBe('manifest_path_invalid');
        expect(JSON.stringify(r)).not.toContain(path);
      },
    );

    it('a configured but absent file is the empty state', async () => {
      const r = await loadReleaseReadiness(
        fileManifestSource({
          [RELEASE_MANIFEST_PATH_ENV]:
            '/nonexistent-brightpath-release/manifest.json',
        }),
      );
      expect(r.state).toBe('empty');
    });

    it('carries a trimmed pin from configuration', () => {
      const src = fileManifestSource({
        [RELEASE_MANIFEST_PIN_ENV]: ` ${d('a')} `,
      });
      expect(src).not.toBe('path_invalid');
      if (src === 'path_invalid') return;
      expect(src.pinnedDigest).toBe(d('a'));
    });
  });

  it('US-35.5: health identity reports tree hash, catalogue digest and authority "down"', () => {
    const m = manifest();
    expect(toHealthIdentity(evaluateReleaseManifestBytes(envelope(m)))).toEqual(
      {
        artifactTreeHash: TREE,
        catalogueDigest: CAT,
        manifestDigest: manifestDigest(m),
        readiness: 'ready',
        releaseAuthority: 'down',
      },
    );
    expect(toHealthIdentity(evaluateReleaseManifestBytes(null))).toEqual({
      artifactTreeHash: null,
      catalogueDigest: null,
      manifestDigest: null,
      readiness: 'empty',
      releaseAuthority: 'down',
    });
  });
});

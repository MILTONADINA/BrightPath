// Feature 35 rows US-35.5, FR-013, FR-014, FR-015 (release artifact set).
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  type ManifestMember,
  type ObservedMember,
  type PresentMember,
  type ReleaseArtifactManifest,
  REQUIRED_MEMBER_KINDS,
  evaluateArtifactAdmission,
  evaluateBuildEvidence,
  evaluateHostingReadiness,
  evaluateVerificationRun,
  isAbsentMember,
  manifestDigest,
  planAbortRollback,
  validateManifest,
} from './release-artifact-set.helper';
import { sha256Digest } from './graph-surface-contracts-policy-helper';

const TREE = 'e'.repeat(40);
const ABSENT = new Set([
  'android_binary',
  'ios_binary',
  'edge_functions',
  'cron',
  'queue',
]);

function buildManifest(
  seed: string,
  environment = 'staging',
): ReleaseArtifactManifest {
  const members: ManifestMember[] = REQUIRED_MEMBER_KINDS.map((kind) =>
    ABSENT.has(kind)
      ? { kind, naReceipt: `N/A:FIRST_SCHOOL_PORTAL_V1-${kind}` }
      : {
          kind,
          name: kind,
          mediaType: 'application/octet-stream',
          digest: sha256Digest(`${seed}:${kind}`),
          provenance: {
            sourceTreeHash: TREE,
            builder: 'ci-attested',
            receiptRef: `prov-${kind}`,
          },
          compatibility: { min: '1.0.0', max: '1.9.0' },
          environment,
        },
  );
  return {
    environment,
    treeHash: TREE,
    catalogueDigest: sha256Digest('catalogue'),
    members,
  };
}

const observe = (m: ReleaseArtifactManifest): ObservedMember[] =>
  m.members
    .filter((x): x is PresentMember => !isAbsentMember(x))
    .map((x) => ({ kind: x.kind, name: x.name, digest: x.digest }));

const PREVIOUS = buildManifest('r1');
const CANDIDATE = buildManifest('r2');

describe('BPA-SURFACE-CONTRACTS D3', () => {
  it('BP-RELEASE-AC-004: artifact substitution is refused before exposure', () => {
    const ok = evaluateArtifactAdmission({
      candidate: CANDIDATE,
      observed: observe(CANDIDATE),
      previousAdmitted: PREVIOUS,
      targetEnvironment: 'staging',
    });
    expect(ok.admitted).toBe(true);
    expect(ok.servingDigest).toBe(manifestDigest(CANDIDATE));

    const prevDigest = manifestDigest(PREVIOUS);
    const observed = observe(CANDIDATE);
    for (let i = 0; i < observed.length; i++) {
      const swapped = observed.map((o, j) =>
        j === i ? { ...o, digest: sha256Digest(`evil-${i}`) } : o,
      );
      const v = evaluateArtifactAdmission({
        candidate: CANDIDATE,
        observed: swapped,
        previousAdmitted: PREVIOUS,
        targetEnvironment: 'staging',
      });
      expect(v.admitted).toBe(false);
      expect(v.findings.map((f) => f.reason)).toContain(
        'artifact_member_substituted',
      );
      expect(v.servingDigest).toBe(prevDigest);
    }
    const omitted = evaluateArtifactAdmission({
      candidate: CANDIDATE,
      observed: observed.slice(1),
      previousAdmitted: PREVIOUS,
      targetEnvironment: 'staging',
    });
    expect(omitted.findings.map((f) => f.reason)).toContain(
      'artifact_member_missing',
    );
    const added = evaluateArtifactAdmission({
      candidate: CANDIDATE,
      observed: [
        ...observed,
        { kind: 'backend_build', name: 'extra.bin', digest: sha256Digest('x') },
      ],
      previousAdmitted: PREVIOUS,
      targetEnvironment: 'staging',
    });
    expect(added.findings.map((f) => f.reason)).toContain(
      'artifact_member_unlisted',
    );
    const tagged = evaluateArtifactAdmission({
      candidate: CANDIDATE,
      observed: observed.map((o, j) =>
        j === 0 ? { kind: o.kind, name: o.name, reference: 'latest' } : o,
      ),
      previousAdmitted: PREVIOUS,
      targetEnvironment: 'staging',
    });
    expect(tagged.findings.map((f) => f.reason)).toContain(
      'artifact_mutable_reference',
    );
    const versions = evaluateArtifactAdmission({
      candidate: CANDIDATE,
      observed,
      previousAdmitted: PREVIOUS,
      targetEnvironment: 'staging',
      versions: {
        openapiVersion: '1.2.0',
        sdkVersion: '1.1.0',
        schemaVersion: '20261110',
        nativeVersion: '1.0.0',
      },
      declaredVersions: { openapi: '2.0.0' },
    });
    expect(versions.findings.map((f) => f.subject)).toEqual(
      expect.arrayContaining([
        'openapi!=sdk',
        'native!=openapi',
        'openapi/openapi@2.0.0',
      ]),
    );
    for (const v of [omitted, added, tagged, versions])
      expect(v.serving).toBe(PREVIOUS);
    expect(manifestDigest(PREVIOUS)).toBe(prevDigest);
  });

  it('BP-BLUEPRINT-0005-R01-AC-001: substituted backend identity or binary fails admission before an availability claim', () => {
    const observed = observe(CANDIDATE).map((o) =>
      o.kind === 'backend_build'
        ? { ...o, digest: sha256Digest('rebuilt-elsewhere') }
        : o,
    );
    const v = evaluateArtifactAdmission({
      candidate: CANDIDATE,
      observed,
      previousAdmitted: null,
      targetEnvironment: 'staging',
    });
    expect(v.admitted).toBe(false);
    expect(v.serving).toBeNull();
    expect(v.findings).toContainEqual({
      reason: 'artifact_member_substituted',
      subject: 'backend_build/backend_build',
    });
  });

  it('BP-BLUEPRINT-0007-R01-AC-001: reproducible build from exact locks; changed lock invalidates evidence', () => {
    const recorded = {
      lockDigests: { 'pnpm-lock.yaml': sha256Digest('lock') },
      toolchainVersions: { node: '22.11.0', pnpm: '9.12.0' },
    };
    expect(evaluateBuildEvidence(recorded, recorded).valid).toBe(true);
    expect(
      evaluateBuildEvidence(recorded, {
        ...recorded,
        lockDigests: { 'pnpm-lock.yaml': sha256Digest('lock2') },
      }).findings,
    ).toEqual([
      {
        reason: 'artifact_evidence_invalidated',
        subject: 'lock:pnpm-lock.yaml',
      },
    ]);
    expect(
      evaluateBuildEvidence(recorded, {
        ...recorded,
        toolchainVersions: { node: '22.12.0', pnpm: '9.12.0' },
      }).findings,
    ).toEqual([
      { reason: 'artifact_evidence_invalidated', subject: 'toolchain:node' },
    ]);
  });

  it('BP-BLUEPRINT-0013-R01-AC-001: missing project, origin, region or cron-limit evidence rejects readiness', () => {
    const full = {
      project: 'brightpath-backend',
      team: 'team',
      plan: 'pro',
      region: 'iad1',
      cronLimit: 2,
      declaredOrigins: ['https://portal.example.test'],
      hostname: 'portal.example.test',
      originReceipts: { 'https://portal.example.test': 'tls-own-1' },
    };
    expect(evaluateHostingReadiness(full).ready).toBe(true);
    const bare = evaluateHostingReadiness({
      declaredOrigins: [],
      hostname: 'portal.example.test',
      originReceipts: {},
    });
    expect(bare.ready).toBe(false);
    expect(bare.findings.map((f) => f.subject)).toEqual([
      'project',
      'team',
      'plan',
      'region',
      'cron_limit',
      'origin',
      'hostname_undeclared:portal.example.test',
    ]);
    expect(
      evaluateHostingReadiness({ ...full, originReceipts: {} }).ready,
    ).toBe(false);
    expect(
      evaluateHostingReadiness({ ...full, hostname: 'preview-abc.vercel.app' })
        .ready,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0026-R01-AC-001: skipped, empty or masked check and substituted build invalidate verification', () => {
    const tested = sha256Digest('build-1');
    const pass = (id: string) => ({
      id,
      status: 'pass' as const,
      casesRun: 10,
      logDigest: sha256Digest(id),
      masked: false,
    });
    const base = {
      requiredChecks: ['jest', 'tsc', 'semgrep', 'e2e'],
      testedArtifactDigest: tested,
      deployedArtifactDigest: tested,
    };
    expect(
      evaluateVerificationRun({
        ...base,
        checks: base.requiredChecks.map(pass),
      }).valid,
    ).toBe(true);
    const bad = evaluateVerificationRun({
      ...base,
      deployedArtifactDigest: sha256Digest('build-2'),
      checks: [
        { ...pass('jest'), status: 'skipped' },
        { ...pass('tsc'), casesRun: 0 },
        { ...pass('semgrep'), masked: true },
      ],
    });
    expect(bad.findings.map((f) => f.subject)).toEqual([
      'jest:skipped',
      'tsc:empty',
      'semgrep:masked',
      'e2e:missing',
      'tested!=deployed',
    ]);
    expect(planAbortRollback(tested, PREVIOUS)).toEqual({
      action: 'rollback',
      targetDigest: manifestDigest(PREVIOUS),
      testedArtifactDigest: tested,
    });
    expect(planAbortRollback(tested, null).action).toBe('halt');
  });
});

describe('FR-013 one manifest binds the complete set; absent surfaces are explicit N/A', () => {
  it('fails a silently absent kind and a malformed N/A receipt', () => {
    expect(validateManifest(CANDIDATE)).toEqual([]);
    const silent = {
      ...CANDIDATE,
      members: CANDIDATE.members.filter((m) => m.kind !== 'ios_binary'),
    };
    expect(validateManifest(silent)).toEqual([
      { reason: 'artifact_member_missing', subject: 'ios_binary' },
    ]);
    const badNa = {
      ...CANDIDATE,
      members: CANDIDATE.members.map((m) =>
        m.kind === 'cron' ? { kind: m.kind, naReceipt: 'none' } : m,
      ),
    };
    expect(validateManifest(badNa)).toEqual([
      { reason: 'artifact_member_invalid', subject: 'cron:na' },
    ]);
  });
});

describe('FR-014 member identity is digest + provenance + bounds + environment', () => {
  it('rejects mutable digests, missing provenance, wrong environment and missing identity', () => {
    const tweak = (patch: Partial<PresentMember>) => ({
      ...CANDIDATE,
      members: CANDIDATE.members.map((m) =>
        m.kind === 'sbom' && !isAbsentMember(m) ? { ...m, ...patch } : m,
      ),
    });
    expect(validateManifest(tweak({ digest: 'v1.2.3' }))[0].reason).toBe(
      'artifact_mutable_reference',
    );
    expect(
      validateManifest(
        tweak({
          provenance: { sourceTreeHash: 'main', builder: 'x', receiptRef: 'r' },
        }),
      )[0].reason,
    ).toBe('artifact_member_invalid');
    expect(
      validateManifest(tweak({ environment: 'production' }))[0].reason,
    ).toBe('artifact_environment_mismatch');
    expect(validateManifest({ ...CANDIDATE, treeHash: 'main' })[0].reason).toBe(
      'artifact_identity_missing',
    );
  });
});

describe('FR-015 duplicate members and wrong target environment fail admission', () => {
  it('refuses a member present twice and an admission into another environment', () => {
    const sbom = CANDIDATE.members.find(
      (m) => m.kind === 'sbom',
    ) as PresentMember;
    const dup = {
      ...CANDIDATE,
      members: [
        ...CANDIDATE.members,
        { ...sbom, digest: sha256Digest('other') },
      ],
    };
    expect(validateManifest(dup)).toContainEqual({
      reason: 'artifact_member_duplicate',
      subject: 'sbom/sbom',
    });
    const v = evaluateArtifactAdmission({
      candidate: CANDIDATE,
      observed: observe(CANDIDATE),
      previousAdmitted: PREVIOUS,
      targetEnvironment: 'production',
    });
    expect(v.admitted).toBe(false);
    expect(v.serving).toBe(PREVIOUS);
  });
});

describe('US-35.5 a release is one complete, immutable artifact set', () => {
  it('a replaced digest, an omitted member and an unlisted binary are each refused; the previous set still serves', () => {
    const obs = observe(CANDIDATE);
    const attempts = [
      obs.map((o, i) =>
        i === 2 ? { ...o, digest: sha256Digest('replaced') } : o,
      ),
      obs.slice(0, -1),
      [
        ...obs,
        {
          kind: 'android_binary' as const,
          name: 'unlisted.apk',
          digest: sha256Digest('apk'),
        },
      ],
    ];
    for (const observed of attempts) {
      const v = evaluateArtifactAdmission({
        candidate: CANDIDATE,
        observed,
        previousAdmitted: PREVIOUS,
        targetEnvironment: 'staging',
      });
      expect(v.admitted).toBe(false);
      expect(v.serving).toBe(PREVIOUS);
    }
  });
});

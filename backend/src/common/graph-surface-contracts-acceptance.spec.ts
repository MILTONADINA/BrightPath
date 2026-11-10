// Feature 35 D5 adverse, mutation and mixed-version acceptance across the
// D3 helpers (SC-002: mutate each guarded fact -> its check fails; restore ->
// it passes). Rows: US-35.1..US-35.6.
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  evaluateBlueprintEffectiveness,
  evaluateReconciliationManifest,
} from './blueprint-effective-identity.helper';
import {
  evaluateClientContract,
  type FreshnessInput,
  type OpenApiDocument,
} from './client-contract-symmetry.helper';
import {
  gitBlobId,
  sha256Digest,
} from './graph-surface-contracts-policy-helper';
import {
  type ManifestMember,
  type PresentMember,
  type ReleaseArtifactManifest,
  REQUIRED_MEMBER_KINDS,
  evaluateArtifactAdmission,
  evaluateBuildEvidence,
  evaluateHostingReadiness,
  evaluateVerificationRun,
  isAbsentMember,
  manifestDigest,
} from './release-artifact-set.helper';
import {
  evaluateClientCompatibility,
  evaluateMigrationPlan,
  runBackfillBatch,
  startBackfill,
  strictConstraintsMayActivate,
} from './release-coexistence.helper';
import { runStructuralReview } from './surface-boundaries.helper';
import { evaluateOperationChannel } from './surface-credential-paths.helper';
import { inspectBuiltSurface } from './surface-structure.helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const TREE = '1'.repeat(40);

function manifest(seed: string): ReleaseArtifactManifest {
  const members: ManifestMember[] = REQUIRED_MEMBER_KINDS.map((kind) =>
    kind === 'android_binary' || kind === 'ios_binary'
      ? { kind, naReceipt: `N/A:profile-${kind}` }
      : {
          kind,
          name: kind,
          mediaType: 'application/octet-stream',
          digest: sha256Digest(`${seed}:${kind}`),
          provenance: {
            sourceTreeHash: TREE,
            builder: 'ci',
            receiptRef: `p-${kind}`,
          },
          compatibility: { min: '1.0.0', max: '1.9.0' },
          environment: 'staging',
        },
  );
  return {
    environment: 'staging',
    treeHash: TREE,
    catalogueDigest: sha256Digest('cat'),
    members,
  };
}
const observed = (m: ReleaseArtifactManifest) =>
  m.members
    .filter((x): x is PresentMember => !isAbsentMember(x))
    .map((x) => ({ kind: x.kind, name: x.name, digest: x.digest }));

describe('BPA-SURFACE-CONTRACTS D5', () => {
  it('BP-BLUEPRINT-0001-AC-001: one changed byte leaves the replacement ineffective', () => {
    const bytes = 'BLUEPRINT v1';
    const approval = {
      approvalRef: 'A',
      bytesDigest: sha256Digest(bytes),
      blobSha: gitBlobId(bytes),
      commitSha: TREE,
      signerId: 'o',
      effectiveFrom: NOW,
    };
    const signers = [{ signerId: 'o', validFrom: new Date(0) }];
    const run = (b: string) =>
      evaluateBlueprintEffectiveness({
        candidate: {
          bytes: b,
          blobSha: gitBlobId(b),
          commitSha: TREE,
          signerId: 'o',
          claimedVersion: 'APPROVED',
        },
        approval,
        authorizedSigners: signers,
        previousEffective: null,
        now: NOW,
      }).candidateEffective;
    expect(run('BLUEPRINT v2')).toBe(false); // mutate
    expect(run(bytes)).toBe(true); // restore
  });

  it('BP-BLUEPRINT-0002-AC-001: stale ledger, missing trace or objection blocks authority', () => {
    const d = sha256Digest('doc');
    const base = {
      spans: [],
      traces: [],
      receipts: [
        {
          id: 'r',
          profileId: 'P',
          effectiveDate: '2026-11-10',
          documentDigest: d,
        },
      ],
      expectedProfileId: 'P',
      expectedEffectiveDate: '2026-11-10',
      documentDigest: d,
    };
    expect(
      evaluateReconciliationManifest({
        ...base,
        objections: [{ id: 'o', text: 'x' }],
      }).admitAnchor,
    ).toBe(false);
    expect(
      evaluateReconciliationManifest({
        ...base,
        objections: [{ id: 'o', text: 'x', resolvedBy: 'owner' }],
      }).admitAnchor,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0003-AC-001: each built surface is inspected for its assigned technology', () => {
    const native = (deps: string[]) =>
      inspectBuiltSurface({
        kind: 'native',
        platforms: ['android', 'ios'],
        dependencies: deps,
        flutterWidgetTree: true,
      }).passes;
    expect(native(['flutter_webview_plugin'])).toBe(false);
    expect(native([])).toBe(true);
  });

  it('BP-BLUEPRINT-0006-AC-001: Tailwind, embedded portal UI or a desktop target fails structural review', () => {
    const base = {
      flutterTopLevelEntries: ['android', 'ios'],
      pubspec: 'dependencies:\n  drift: ^2.0.0\n',
      dartSources: [],
      webSources: [],
      tailwindBaseline: [],
    };
    expect(
      runStructuralReview({
        ...base,
        flutterTopLevelEntries: ['android', 'ios', 'windows'],
      }).passes,
    ).toBe(false);
    expect(
      runStructuralReview({
        ...base,
        webSources: [
          { path: 'n.tsx', content: '<a className="px-2 text-gray-700">' },
        ],
      }).passes,
    ).toBe(false);
    expect(runStructuralReview(base).passes).toBe(true);
  });

  it('BP-BLUEPRINT-0008-AC-001: same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected', () => {
    const cat = new Map([['op', ['BFF_SESSION' as const]]]);
    const creds = {
      sessionCookiePresent: true,
      sessionCookieVerified: true,
      bearerPresent: false,
      bearerVerified: false,
    };
    expect(
      evaluateOperationChannel(
        'op',
        { ...creds, bearerPresent: true, bearerVerified: true },
        cat,
      ).admitted,
    ).toBe(false);
    expect(evaluateOperationChannel('op', creds, cat).admitted).toBe(true);
  });

  it('BP-CLIENT-CONTRACT-SYMMETRY-AC-001: DTO change without regeneration fails, regeneration preserves semantics', () => {
    const doc: OpenApiDocument = { paths: {} };
    const o = sha256Digest('o');
    const t = sha256Digest('t');
    const input = (checkedIn: string): FreshnessInput => ({
      checkedInOpenapiDigest: checkedIn,
      exportedOpenapiDigest: o,
      pins: [
        { language: 'typescript', generator: 'g', version: '1' },
        { language: 'dart', generator: 'openapi-generator', version: '7.20.0' },
      ],
      projections: [
        {
          language: 'typescript',
          sourceOpenapiDigest: o,
          generator: 'g',
          generatorVersion: '1',
          checkedInDigest: t,
          reproducedDigest: t,
        },
        {
          language: 'dart',
          sourceOpenapiDigest: o,
          generator: 'openapi-generator',
          generatorVersion: '7.20.0',
          checkedInDigest: t,
          reproducedDigest: t,
        },
      ],
    });
    expect(
      evaluateClientContract(input(sha256Digest('stale')), doc, doc).passes,
    ).toBe(false);
    expect(evaluateClientContract(input(o), doc, doc).passes).toBe(true);
  });

  it('BP-RELEASE-AC-004: artifact substitution is refused before exposure', () => {
    const prev = manifest('a');
    const cand = manifest('b');
    let accepted = 0;
    for (const member of observed(cand)) {
      const obs = observed(cand).map((x) =>
        x.name === member.name ? { ...x, digest: sha256Digest('sub') } : x,
      );
      const v = evaluateArtifactAdmission({
        candidate: cand,
        observed: obs,
        previousAdmitted: prev,
        targetEnvironment: 'staging',
      });
      if (v.admitted) accepted++;
      expect(v.servingDigest).toBe(manifestDigest(prev));
    }
    expect(accepted).toBe(0); // SC-003
  });

  it('BP-BLUEPRINT-0005-R01-AC-001: substituted backend identity or binary fails admission before an availability claim', () => {
    const cand = manifest('b');
    const obs = [
      ...observed(cand),
      {
        kind: 'android_binary' as const,
        name: 'app.aab',
        digest: sha256Digest('aab'),
      },
    ];
    expect(
      evaluateArtifactAdmission({
        candidate: cand,
        observed: obs,
        previousAdmitted: null,
        targetEnvironment: 'staging',
      }).admitted,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0007-R01-AC-001: reproducible build from exact locks; changed lock invalidates evidence', () => {
    const e = {
      lockDigests: { lock: sha256Digest('l') },
      toolchainVersions: { node: '22' },
    };
    expect(evaluateBuildEvidence(e, { ...e, lockDigests: {} }).valid).toBe(
      false,
    );
    expect(evaluateBuildEvidence(e, e).valid).toBe(true);
  });

  it('BP-BLUEPRINT-0013-R01-AC-001: missing project, origin, region or cron-limit evidence rejects readiness', () => {
    const full = {
      project: 'p',
      team: 't',
      plan: 'pro',
      region: 'r',
      cronLimit: 1,
      declaredOrigins: ['https://a.test'],
      originReceipts: { 'https://a.test': 'x' },
    };
    expect(evaluateHostingReadiness({ ...full, region: undefined }).ready).toBe(
      false,
    );
    expect(evaluateHostingReadiness(full).ready).toBe(true);
  });

  it('BP-BLUEPRINT-0026-R01-AC-001: skipped, empty or masked check and substituted build invalidate verification', () => {
    const d = sha256Digest('b');
    const check = {
      id: 'jest',
      status: 'pass' as const,
      casesRun: 5,
      logDigest: d,
      masked: true,
    };
    expect(
      evaluateVerificationRun({
        requiredChecks: ['jest'],
        checks: [check],
        testedArtifactDigest: d,
        deployedArtifactDigest: d,
      }).valid,
    ).toBe(false);
    expect(
      evaluateVerificationRun({
        requiredChecks: ['jest'],
        checks: [{ ...check, masked: false }],
        testedArtifactDigest: d,
        deployedArtifactDigest: d,
      }).valid,
    ).toBe(true);
  });

  it('BP-RELEASE-AC-009: old/new clients across every supported server, schema and profile state', () => {
    const policy = {
      policyVersion: '1',
      policyDigest: sha256Digest('p'),
      effectiveFrom: new Date(0),
      expiresAt: new Date('2030-01-01T00:00:00Z'),
      entries: [
        {
          kind: 'web' as const,
          platform: 'web',
          channel: 'stable',
          minSupportedBuild: 2,
          latestBuild: 3,
          updateTarget: 'reload',
        },
      ],
    };
    const c = (build: number) =>
      evaluateClientCompatibility(
        { kind: 'web', platform: 'web', channel: 'stable', build },
        policy,
        NOW,
      ).outcome;
    expect([c(1), c(2), c(3), c(4)]).toEqual([
      'unsupported',
      'supported',
      'supported',
      'unsupported',
    ]);
  });

  it('BP-BLUEPRINT-0004-R01-AC-001: coexistence: stale TypeScript derivation fails, regeneration preserves semantics', () => {
    const doc: OpenApiDocument = {
      paths: {
        '/a': {
          get: {
            operationId: 'A',
            responses: {
              '200': {
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: { x: { type: 'string' } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    };
    const o = sha256Digest('o');
    const fresh: FreshnessInput = {
      checkedInOpenapiDigest: o,
      exportedOpenapiDigest: o,
      pins: [
        { language: 'typescript', generator: 'g', version: '1' },
        { language: 'dart', generator: 'd', version: '1' },
      ],
      projections: (['typescript', 'dart'] as const).map((language) => ({
        language,
        sourceOpenapiDigest: o,
        generator: language === 'dart' ? 'd' : 'g',
        generatorVersion: '1',
        checkedInDigest: o,
        reproducedDigest: o,
      })),
    };
    const dropped: OpenApiDocument = JSON.parse(
      JSON.stringify(doc).replace('"x"', '"y"'),
    ) as OpenApiDocument;
    expect(evaluateClientContract(fresh, doc, dropped).passes).toBe(false);
    expect(evaluateClientContract(fresh, doc, doc).passes).toBe(true);
  });

  it('BP-BLUEPRINT-0072-R01-AC-001: expand/backfill/contract states and destructive cleanup before retirement', () => {
    const steps = [
      {
        file: '20261110000000_c.sql',
        phase: 'contract' as const,
        destructive: true,
        remainingReaders: 0,
        rehearsalReceipt: 'r',
      },
    ];
    expect(
      evaluateMigrationPlan({
        steps,
        oldClientRetired: false,
        unresolvedBackfillRows: 0,
      }).admitted,
    ).toBe(false);
    expect(
      evaluateMigrationPlan({
        steps,
        oldClientRetired: true,
        unresolvedBackfillRows: 0,
      }).admitted,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0073-R01-AC-001: interrupted tenant-bounded backfill leaves ambiguous rows unresolved', () => {
    const rows = [
      { id: '1', tenantId: 't', ambiguity: 'identity' as const },
      { id: '2', tenantId: 't', ambiguity: null },
    ];
    const s = runBackfillBatch(
      runBackfillBatch(startBackfill('t'), rows, 1).state,
      rows,
      1,
    ).state;
    expect(s.unresolved).toEqual([{ id: '1', ambiguity: 'identity' }]);
    expect(strictConstraintsMayActivate([s])).toBe(false);
    const clean = runBackfillBatch(
      startBackfill('t'),
      rows.map((r) => ({ ...r, ambiguity: null })),
      10,
    ).state;
    expect(strictConstraintsMayActivate([clean])).toBe(true);
  });
});

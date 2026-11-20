// Feature 35 row proofs: FR-001..FR-015. Every it() title carries the
// requirement id and the row id; each asserts the spec behaviour through the
// real verdict helpers (pure, no mocks) and, for the structural rows, over the
// checked-in repository tree. Clause: INV-VERIFY-003 - each verdict can fail.
import {
  type BlueprintApprovalRecord,
  type BlueprintCandidate,
  evaluateAuthorityEvidence,
  evaluateAuthorityOverride,
  evaluateBlueprintEffectiveness,
  evaluateReconciliationManifest,
  routeMaterialConflict,
} from './blueprint-effective-identity.helper';
import {
  type FreshnessInput,
  type OpenApiDocument,
  compareWireSemantics,
  evaluateClientContract,
  evaluateContractFreshness,
} from './client-contract-symmetry.helper';
import {
  gitBlobId,
  sha256Digest,
} from './graph-surface-contracts-policy-helper';
import {
  type ManifestMember,
  type ObservedMember,
  type PresentMember,
  type ReleaseArtifactManifest,
  REQUIRED_MEMBER_KINDS,
  evaluateArtifactAdmission,
  isAbsentMember,
  manifestDigest,
  validateManifest,
} from './release-artifact-set.helper';
import {
  runStructuralReview,
  scanFlutterTargets,
  scanPubspecForWebView,
} from './surface-boundaries.helper';
import {
  type ClientRequestTarget,
  type CredentialChannel,
  type VerifiedCredentials,
  classifyClientRequest,
  evaluateOperationChannel,
} from './surface-credential-paths.helper';
import {
  checkContractSymmetry,
  checkCredentialPaths,
  checkStructuralBoundaries,
  checkSurfaceTechnology,
  collectRepoSnapshot,
  loadBaseline,
  locateRepositoryRoot,
} from './surface-repo-conformance.helper';
import {
  inspectBuiltSurface,
  inspectSurfaceSet,
  reportAccessibility,
} from './surface-structure.helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const BYTES = '# BLUEPRINT\neffective text\n';
const COMMIT = 'a'.repeat(40);
const SIGNERS = [
  { signerId: 'owner-key-1', validFrom: new Date('2026-01-01T00:00:00Z') },
];
const approvalFor = (
  bytes: string,
  over: Partial<BlueprintApprovalRecord> = {},
): BlueprintApprovalRecord => ({
  approvalRef: 'APPROVAL-N',
  bytesDigest: sha256Digest(bytes),
  blobSha: gitBlobId(bytes),
  commitSha: COMMIT,
  signerId: 'owner-key-1',
  effectiveFrom: new Date('2026-11-01T00:00:00Z'),
  ...over,
});
const PREVIOUS = approvalFor('# BLUEPRINT\nolder\n', {
  approvalRef: 'APPROVAL-PREV',
});
const cand = (
  bytes: string,
  over: Partial<BlueprintCandidate> = {},
): BlueprintCandidate => ({
  bytes,
  blobSha: gitBlobId(bytes),
  commitSha: COMMIT,
  signerId: 'owner-key-1',
  ...over,
});
const verdictFor = (
  c: BlueprintCandidate,
  approval = approvalFor(BYTES),
  previous: BlueprintApprovalRecord | null = PREVIOUS,
) =>
  evaluateBlueprintEffectiveness({
    candidate: c,
    approval,
    authorizedSigners: SIGNERS,
    previousEffective: previous,
    now: NOW,
  });

describe('BP-BLUEPRINT-0001-001 Blueprint effectiveness', () => {
  it('BP-BLUEPRINT-0001-001 FR-001: exact bytes, blob, commit and authorized signer make it effective; each single deviation leaves it ineffective and keeps the previous document', () => {
    const ok = verdictFor(cand(BYTES));
    expect(ok).toMatchObject({
      candidateEffective: true,
      supersessionRefused: false,
      reasons: [],
    });
    expect(ok.effective?.approvalRef).toBe('APPROVAL-N');

    // One byte flipped, approval digest/blob recorded for the original.
    const flipped = BYTES.replace('effective', 'effectivf');
    const byte = verdictFor(cand(flipped));
    expect(byte.candidateEffective).toBe(false);
    expect(byte.effective?.approvalRef).toBe('APPROVAL-PREV');
    expect(byte.reasons).toEqual(
      expect.arrayContaining(['blueprint_bytes_mismatch']),
    );

    // Bound blob replaced (bytes unchanged).
    const blob = verdictFor(cand(BYTES, { blobSha: 'd'.repeat(40) }));
    expect(blob.reasons).toEqual(['blueprint_blob_mismatch']);
    expect(blob.effective?.approvalRef).toBe('APPROVAL-PREV');

    // Bound commit replaced.
    const commit = verdictFor(cand(BYTES, { commitSha: 'f'.repeat(40) }));
    expect(commit.reasons).toEqual(['blueprint_commit_mismatch']);
    expect(commit.effective?.approvalRef).toBe('APPROVAL-PREV');

    // Signer replaced by one that is not an authorized approver.
    const signer = verdictFor(
      cand(BYTES, { signerId: 'engineer-key' }),
      approvalFor(BYTES),
    );
    expect(signer.reasons).toEqual(['blueprint_signer_unauthorized']);
    expect(signer.effective?.approvalRef).toBe('APPROVAL-PREV');

    // With no previous document the replacement leaves nothing effective.
    expect(verdictFor(cand(flipped), approvalFor(BYTES), null).effective).toBe(
      null,
    );
  });

  it('BP-BLUEPRINT-0001-001 FR-002: a mutable version string, header or date never supersedes prior authority or counts as effectiveness evidence', () => {
    // Changed bytes carrying a newer claimed version: still ineffective.
    const v = verdictFor(
      cand(`${BYTES}\nStatus: Approved v9\n`, { claimedVersion: 'v9' }),
    );
    expect(v.candidateEffective).toBe(false);
    expect(v.effective).toBe(PREVIOUS);

    // The claimed version is not an input to the verdict: same bytes, any
    // claimed value, identical outcome.
    const a = verdictFor(cand(BYTES, { claimedVersion: 'v1' }));
    const b = verdictFor(cand(BYTES, { claimedVersion: 'v999-final' }));
    expect(a.candidateEffective).toBe(true);
    expect(b).toEqual(a);

    for (const kind of ['version_string', 'header', 'date'] as const) {
      const only = evaluateAuthorityEvidence([{ kind, ref: 'x' }]);
      expect(only.accepted).toBe(false);
      expect(only.findings.map((f) => f.reason)).toEqual([
        'mutable_authority_evidence',
      ]);
      // Citing an immutable kind beside it does not launder it.
      const mixed = evaluateAuthorityEvidence([
        { kind, ref: 'x' },
        { kind: 'bytes_digest', ref: 'sha' },
      ]);
      expect(mixed.accepted).toBe(false);
    }
    expect(
      evaluateAuthorityEvidence([{ kind: 'git_commit', ref: COMMIT }]).accepted,
    ).toBe(true);
  });
});

const DIGEST = sha256Digest(BYTES);
const manifestBase = () => ({
  spans: [{ id: 'S1', reviewedDigest: DIGEST, currentDigest: DIGEST }],
  traces: [{ id: 'T1', target: 'FR-001', targetExists: true }],
  objections: [] as { id: string; text: string; resolvedBy?: string }[],
  receipts: [
    {
      id: 'R1',
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      effectiveDate: '2026-11-01',
      documentDigest: DIGEST,
    },
  ],
  expectedProfileId: 'FIRST_SCHOOL_PORTAL_V1',
  expectedEffectiveDate: '2026-11-01',
  documentDigest: DIGEST,
});

describe('BP-BLUEPRINT-0002-001 reconciliation manifest authority', () => {
  it('BP-BLUEPRINT-0002-001 FR-003: a stale span, missing trace target or unresolved objection is rejected, the objection is preserved and anchor admission is prevented', () => {
    expect(evaluateReconciliationManifest(manifestBase())).toMatchObject({
      admitAnchor: true,
      findings: [],
    });

    const stale = evaluateReconciliationManifest({
      ...manifestBase(),
      spans: [
        {
          id: 'S9',
          reviewedDigest: DIGEST,
          currentDigest: sha256Digest('moved'),
        },
      ],
    });
    expect(stale.admitAnchor).toBe(false);
    expect(stale.findings).toEqual([
      { reason: 'manifest_span_stale', subject: 'S9' },
    ]);

    const trace = evaluateReconciliationManifest({
      ...manifestBase(),
      traces: [{ id: 'T9', target: 'FR-404', targetExists: false }],
    });
    expect(trace.admitAnchor).toBe(false);
    expect(trace.findings).toEqual([
      { reason: 'manifest_trace_missing', subject: 'T9' },
    ]);

    const objection = { id: 'O9', text: 'privacy review not closed' };
    const open = evaluateReconciliationManifest({
      ...manifestBase(),
      objections: [objection],
    });
    expect(open.admitAnchor).toBe(false);
    expect(open.findings).toEqual([
      { reason: 'manifest_objection_unresolved', subject: 'O9' },
    ]);
    expect(open.preservedObjections).toEqual([objection]);

    // A resolved objection is still preserved verbatim and does not block.
    const resolved = { ...objection, resolvedBy: 'owner' };
    const done = evaluateReconciliationManifest({
      ...manifestBase(),
      objections: [resolved],
    });
    expect(done.admitAnchor).toBe(true);
    expect(done.preservedObjections).toEqual([resolved]);

    // A receipt for the wrong effective profile, date or document does not
    // authorize: it is treated as absent.
    const wrong = evaluateReconciliationManifest({
      ...manifestBase(),
      receipts: [
        { ...manifestBase().receipts[0], id: 'RP', profileId: 'OTHER' },
        {
          ...manifestBase().receipts[0],
          id: 'RD',
          effectiveDate: '2026-10-31',
        },
        {
          ...manifestBase().receipts[0],
          id: 'RX',
          documentDigest: sha256Digest('different'),
        },
      ],
    });
    expect(wrong.authorizingReceipt).toBeNull();
    expect(wrong.admitAnchor).toBe(false);
    expect(wrong.findings.map((f) => f.reason)).toEqual([
      'receipt_wrong_profile',
      'receipt_wrong_date',
      'receipt_wrong_document',
      'receipt_missing',
    ]);
  });

  it('BP-BLUEPRINT-0002-001 FR-004: a material conflict returns dependent work to the earliest affected phase and an engineer cannot override owner, legal, privacy or safety authority', () => {
    const routed = routeMaterialConflict(
      ['D5', 'D2', 'D4'],
      [
        { id: 'spec', phase: 'D1' },
        { id: 'tests', phase: 'D2' },
        { id: 'helper', phase: 'D3' },
        { id: 'journey', phase: 'D5' },
      ],
    );
    expect(routed.earliestAffectedPhase).toBe('D2');
    expect(routed.returned).toEqual([
      { id: 'tests', from: 'D2', to: 'D2' },
      { id: 'helper', from: 'D3', to: 'D2' },
      { id: 'journey', from: 'D5', to: 'D2' },
    ]);
    expect(routed.unaffected).toEqual(['spec']);

    for (const domain of ['owner', 'legal', 'privacy', 'safety'] as const) {
      const denied = evaluateAuthorityOverride({
        deciderDomain: 'engineering',
        delegatedCompetence: [],
        overridesDomain: domain,
      });
      expect(denied.allowed).toBe(false);
      expect(denied.findings).toEqual([
        {
          reason: 'authority_outside_competence',
          subject: `engineering->${domain}`,
        },
      ]);
      // Delegation of a different domain does not widen competence.
      expect(
        evaluateAuthorityOverride({
          deciderDomain: 'engineering',
          delegatedCompetence: ['engineering'],
          overridesDomain: domain,
        }).allowed,
      ).toBe(false);
    }
  });
});

// ---------------------------------------------------------------- surfaces

const ROOT = locateRepositoryRoot(__dirname);
// Repo-tree checks need the whole checkout; where only backend/ is mounted
// they are reported as skipped instead of passing or crashing.
const itWhereRepoMounted = ROOT ? it : it.skip;
const PUBSPEC = [
  'name: brightpath',
  'dependencies:',
  '  flutter:',
  '    sdk: flutter',
  '  drift: ^2.20.0',
].join('\n');
const MUI_SCREEN = `import Box from '@mui/material/Box';\nexport const S = () => <Box sx={{ p: 2 }}>ok</Box>;`;
const TW_SCREEN = `export const S = () => <div className="flex items-center p-4 bg-blue-500">x</div>;`;
const DART_OK = `import 'package:flutter/material.dart';\nclass A extends StatelessWidget { Widget build(c) => const Text('a'); }`;
const cleanReview = {
  flutterTopLevelEntries: ['android', 'ios', 'lib', 'pubspec.yaml'],
  pubspec: PUBSPEC,
  dartSources: [{ path: 'apps/flutter/lib/a.dart', content: DART_OK }],
  webSources: [{ path: 'apps/portal/src/pages/A.tsx', content: MUI_SCREEN }],
  tailwindBaseline: [] as string[],
};

describe('BP-BLUEPRINT-0003-001 built-surface inspection', () => {
  it('BP-BLUEPRINT-0003-001 FR-005: marketing SSR/SSG, portal MUI v7, Flutter widgets and an unclaimed PWA pass; each deviation fails with its own reason', () => {
    const good = [
      {
        kind: 'marketing' as const,
        publicRoutes: [
          { path: '/', renderMode: 'ssg' as const },
          { path: '/pricing', renderMode: 'ssr' as const },
        ],
      },
      { kind: 'portal' as const, uiPackages: { '@mui/material': '^7.1.0' } },
      {
        kind: 'native' as const,
        platforms: ['android', 'ios'],
        dependencies: ['drift'],
        flutterWidgetTree: true,
      },
      {
        kind: 'pwa' as const,
        claimedJourneys: [],
        approvedJourneys: [],
        serviceWorkerCachedRoutes: [],
      },
    ];
    expect(
      inspectSurfaceSet(good, ['marketing', 'portal', 'native', 'pwa']).passes,
    ).toBe(true);

    const reasonOf = (s: Parameters<typeof inspectBuiltSurface>[0]) =>
      inspectBuiltSurface(s).findings.map((f) => f.reason);
    expect(
      reasonOf({
        kind: 'marketing',
        publicRoutes: [{ path: '/x', renderMode: 'csr' }],
      }),
    ).toEqual(['surface_render_mode_forbidden']);
    expect(
      reasonOf({ kind: 'portal', uiPackages: { '@mui/material': '6.5.0' } }),
    ).toEqual(['surface_technology_mismatch']);
    expect(
      reasonOf({
        kind: 'native',
        platforms: ['ios'],
        dependencies: [],
        flutterWidgetTree: false,
      }),
    ).toEqual(['surface_technology_mismatch']);
    // PWA: only an approved journey may be claimed; a cache writer never.
    expect(
      reasonOf({
        kind: 'pwa',
        claimedJourneys: ['attendance', 'fees'],
        approvedJourneys: ['attendance'],
        serviceWorkerCachedRoutes: [],
      }),
    ).toEqual(['surface_journey_unapproved']);

    // A required surface that was never inspected is reported, not skipped.
    const missing = inspectSurfaceSet(good.slice(0, 2), [
      'marketing',
      'portal',
      'native',
    ]);
    expect(missing.passes).toBe(false);
    expect(missing.bySurface.native?.[0].subject).toBe('native:not-inspected');
  });

  itWhereRepoMounted(
    'BP-BLUEPRINT-0003-001 FR-005: the checked-in tree satisfies the same rule (skipped visibly when the repository is not mounted)',
    () => {
      // Over the checked-in tree: every surface inspected, none uninspected.
      expect(ROOT).not.toBeNull();
      const snap = collectRepoSnapshot(ROOT!);
      const { bySurface, verdict } = checkSurfaceTechnology(
        snap,
        loadBaseline(),
      );
      for (const kind of ['marketing', 'portal', 'native'] as const) {
        expect(bySurface[kind]).toEqual([]);
      }
      expect(verdict.newFindings).toEqual([]);
    },
  );

  it('BP-BLUEPRINT-0003-001 FR-006: a WebView shell or a Windows/macOS Flutter target fails structural review; phone targets pass', () => {
    expect(runStructuralReview(cleanReview).passes).toBe(true);
    for (const desktop of ['windows', 'macos', 'linux']) {
      const v = runStructuralReview({
        ...cleanReview,
        flutterTopLevelEntries: [
          ...cleanReview.flutterTopLevelEntries,
          desktop,
        ],
      });
      expect(v.passes).toBe(false);
      expect(v.findings).toEqual([
        {
          reason: 'surface_target_forbidden',
          subject: `apps/flutter/${desktop}`,
        },
      ]);
    }
    expect(
      scanFlutterTargets(['android', 'ios', 'macos/']).map((f) => f.subject),
    ).toEqual(['apps/flutter/macos']);
    for (const pkg of [
      'webview_flutter',
      'flutter_inappwebview',
      'flutter_webview_plugin',
    ]) {
      expect(
        scanPubspecForWebView(`${PUBSPEC}\n  ${pkg}: ^1.0.0`).map(
          (f) => f.reason,
        ),
      ).toEqual(['surface_webview_forbidden']);
    }
    expect(
      inspectBuiltSurface({
        kind: 'native',
        platforms: ['android', 'windows'],
        dependencies: ['webview_flutter'],
        flutterWidgetTree: true,
      }).findings.map((f) => f.reason),
    ).toEqual(['surface_target_forbidden', 'surface_webview_forbidden']);
  });

  itWhereRepoMounted(
    'BP-BLUEPRINT-0003-001 FR-006: the checked-in tree satisfies the same rule (skipped visibly when the repository is not mounted)',
    () => {
      const { review } = checkStructuralBoundaries(
        collectRepoSnapshot(ROOT!),
        loadBaseline(),
      );
      expect(
        review.findings.filter(
          (f) =>
            f.reason === 'surface_target_forbidden' ||
            f.reason === 'surface_webview_forbidden',
        ),
      ).toEqual([]);
    },
  );
});

describe('BP-BLUEPRINT-0006-001 web UI and accessibility boundaries', () => {
  it('BP-BLUEPRINT-0006-001 FR-007: Tailwind in a new web screen, portal UI embedded in Flutter and a desktop Flutter target each fail a structural check; MUI sx passes', () => {
    expect(runStructuralReview(cleanReview).passes).toBe(true);

    const tw = runStructuralReview({
      ...cleanReview,
      webSources: [{ path: 'apps/portal/src/pages/B.tsx', content: TW_SCREEN }],
    });
    expect(tw.findings.map((f) => f.reason)).toEqual([
      'surface_tailwind_forbidden',
    ]);
    // Only an already-baselined path is grandfathered; a new one still fails.
    const grandfathered = runStructuralReview({
      ...cleanReview,
      webSources: [{ path: 'apps/portal/src/pages/B.tsx', content: TW_SCREEN }],
      tailwindBaseline: ['apps/portal/src/pages/B.tsx'],
    });
    expect(grandfathered.passes).toBe(true);
    expect(grandfathered.grandfathered).toHaveLength(1);

    const embedded = runStructuralReview({
      ...cleanReview,
      dartSources: [
        {
          path: 'apps/flutter/lib/p.dart',
          content: `import 'dart:html';\nfinal v = HtmlElementView(viewType: 'portal');`,
        },
      ],
    });
    expect(embedded.passes).toBe(false);
    expect(new Set(embedded.findings.map((f) => f.reason))).toEqual(
      new Set(['surface_embedded_portal_forbidden']),
    );

    expect(
      runStructuralReview({
        ...cleanReview,
        flutterTopLevelEntries: ['android', 'ios', 'windows'],
      }).findings.map((f) => f.reason),
    ).toEqual(['surface_target_forbidden']);

    // A Tailwind dependency in the portal lockfile fails technology review.
    expect(
      inspectBuiltSurface({
        kind: 'portal',
        uiPackages: { '@mui/material': '7.2.0', '@tailwindcss/vite': '4.0.0' },
      }).findings.map((f) => f.reason),
    ).toEqual(['surface_tailwind_forbidden']);
  });

  itWhereRepoMounted(
    'BP-BLUEPRINT-0006-001 FR-007: the checked-in tree satisfies the same rule (skipped visibly when the repository is not mounted)',
    () => {
      const { review, tailwind } = checkStructuralBoundaries(
        collectRepoSnapshot(ROOT!),
        loadBaseline(),
      );
      expect(tailwind.newFindings).toEqual([]);
      expect(
        review.findings.filter(
          (f) => f.reason === 'surface_embedded_portal_forbidden',
        ),
      ).toEqual([]);
    },
  );

  it('BP-BLUEPRINT-0006-001 FR-008: web and native accessibility are reported separately and one never satisfies the other', () => {
    const web = { surface: 'web' as const, suite: 'playwright-axe' };
    const native = { surface: 'native' as const, suite: 'flutter-semantics' };
    expect(
      reportAccessibility([
        { ...web, passed: true, casesRun: 5 },
        { ...native, passed: true, casesRun: 5 },
      ]),
    ).toMatchObject({ web: 'pass', native: 'pass', findings: [] });

    // Web passes, native absent: native is missing, not inherited.
    const webOnly = reportAccessibility([
      { ...web, passed: true, casesRun: 9 },
    ]);
    expect(webOnly).toMatchObject({ web: 'pass', native: 'missing' });
    expect(webOnly.findings).toEqual([
      { reason: 'accessibility_evidence_missing', subject: 'native:missing' },
    ]);

    // Native passes, web failing: web fails independently.
    const nativeOnly = reportAccessibility([
      { ...web, passed: false, casesRun: 2 },
      { ...native, passed: true, casesRun: 7 },
    ]);
    expect(nativeOnly).toMatchObject({ web: 'fail', native: 'pass' });

    // A native run produced by a web toolchain does not count for native.
    expect(
      reportAccessibility([
        { ...web, passed: true, casesRun: 1 },
        {
          surface: 'native',
          suite: 'playwright-axe',
          passed: true,
          casesRun: 1,
        },
      ]).native,
    ).toBe('missing');
  });
});

// ------------------------------------------------------- credential paths

const PORTAL = 'https://portal.example.test';
const PROVIDER = 'abc.supabase.co';
const target = (
  surface: ClientRequestTarget['surface'],
  url: string,
): ClientRequestTarget => ({
  surface,
  url,
  declaredOrigins: [PORTAL],
  providerHosts: [PROVIDER],
  backendOrigin: 'https://api.example.test',
});
const CATALOGUE = new Map<string, readonly CredentialChannel[]>([
  ['students.list', ['BFF_SESSION']],
  ['attendance.mark', ['BEARER']],
]);
const cookie = (
  over: Partial<VerifiedCredentials> = {},
): VerifiedCredentials => ({
  sessionCookiePresent: true,
  sessionCookieVerified: true,
  bearerPresent: false,
  bearerVerified: false,
  ...over,
});

describe('BP-BLUEPRINT-0008-001 credential paths', () => {
  it('BP-BLUEPRINT-0008-001 FR-009: portal/PWA use same-origin /api, Flutter its Bearer to NestJS, and no client reaches provider database, RPC, Edge, Realtime or Storage for business data', () => {
    for (const s of ['portal', 'pwa'] as const) {
      expect(
        classifyClientRequest(target(s, `${PORTAL}/api/v1/students`)).allowed,
      ).toBe(true);
    }
    expect(
      classifyClientRequest(
        target('native', 'https://api.example.test/api/v1/attendance'),
      ).allowed,
    ).toBe(true);

    const providerPaths: [string, string][] = [
      ['/rest/v1/students', 'database'],
      ['/rest/v1/rpc/fn', 'rpc'],
      ['/functions/v1/pay', 'edge-function'],
      ['/realtime/v1/websocket', 'realtime'],
      ['/storage/v1/object/public/x.png', 'storage'],
    ];
    for (const s of ['portal', 'pwa', 'native'] as const) {
      for (const [path, label] of providerPaths) {
        const v = classifyClientRequest(
          target(s, `https://${PROVIDER}${path}`),
        );
        expect(v.allowed).toBe(false);
        expect(v.findings[0].subject).toBe(`${s}:${label}`);
      }
    }
    // A browser never calls an origin other than its own.
    expect(
      classifyClientRequest(target('portal', 'https://evil.example/api/v1/x'))
        .allowed,
    ).toBe(false);
  });

  itWhereRepoMounted(
    'BP-BLUEPRINT-0008-001 FR-009: the checked-in tree satisfies the same rule (skipped visibly when the repository is not mounted)',
    () => {
      const snap = collectRepoSnapshot(ROOT!);
      const v = checkCredentialPaths(snap, loadBaseline());
      expect(v.portal.newFindings).toEqual([]);
      expect(v.native.newFindings).toEqual([]);
      expect(v.portalUsesSharedApi).toBe(true);
    },
  );

  it('BP-BLUEPRINT-0008-001 FR-010: cookie plus Bearer, and a Bearer on a BFF_SESSION-only operation, are rejected before any business effect', () => {
    const mixed = evaluateOperationChannel(
      'students.list',
      cookie({ bearerPresent: true, bearerVerified: true }),
      CATALOGUE,
    );
    expect(mixed).toEqual({
      admitted: false,
      findings: [{ reason: 'credential_mixed', subject: 'cookie+bearer' }],
    });
    // Mixing is rejected even when the Bearer is unverified material.
    expect(
      evaluateOperationChannel(
        'students.list',
        cookie({ bearerPresent: true }),
        CATALOGUE,
      ).findings[0].reason,
    ).toBe('credential_mixed');

    const bearerOnly = cookie({
      sessionCookiePresent: false,
      sessionCookieVerified: false,
      bearerPresent: true,
      bearerVerified: true,
    });
    expect(
      evaluateOperationChannel('students.list', bearerOnly, CATALOGUE),
    ).toEqual({
      admitted: false,
      findings: [
        {
          reason: 'credential_channel_not_admitted',
          subject: 'students.list:BEARER',
        },
      ],
    });
    // The matching channels are admitted.
    expect(
      evaluateOperationChannel('students.list', cookie(), CATALOGUE),
    ).toMatchObject({ admitted: true, channel: 'BFF_SESSION' });
    expect(
      evaluateOperationChannel('attendance.mark', bearerOnly, CATALOGUE),
    ).toMatchObject({ admitted: true, channel: 'BEARER' });
  });
});

// ------------------------------------------------------ client contract

const OPENAPI = sha256Digest('openapi-v1');
const TS_TREE = sha256Digest('ts-tree');
const DART_TREE = sha256Digest('dart-tree');
const PINS = [
  { language: 'typescript' as const, generator: 'ts-gen', version: '1.0.0' },
  { language: 'dart' as const, generator: 'dart-gen', version: '7.20.0' },
];
const fresh = (over: Partial<FreshnessInput> = {}): FreshnessInput => ({
  checkedInOpenapiDigest: OPENAPI,
  exportedOpenapiDigest: OPENAPI,
  pins: PINS,
  projections: [
    {
      language: 'typescript',
      sourceOpenapiDigest: OPENAPI,
      generator: 'ts-gen',
      generatorVersion: '1.0.0',
      checkedInDigest: TS_TREE,
      reproducedDigest: TS_TREE,
    },
    {
      language: 'dart',
      sourceOpenapiDigest: OPENAPI,
      generator: 'dart-gen',
      generatorVersion: '7.20.0',
      checkedInDigest: DART_TREE,
      reproducedDigest: DART_TREE,
    },
  ],
  ...over,
});
const DOC: OpenApiDocument = {
  paths: {
    '/things': {
      get: {
        operationId: 'Things_list',
        parameters: [{ name: 'q', in: 'query', required: false }],
        responses: {
          '200': {
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Thing' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Thing: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
          kind: { type: 'string', enum: ['a', 'b'] },
        },
      },
    },
  },
};
const copy = (d: OpenApiDocument): OpenApiDocument =>
  JSON.parse(JSON.stringify(d)) as OpenApiDocument;

describe('BP-CLIENT-CONTRACT-SYMMETRY-001 projections', () => {
  it('BP-CLIENT-CONTRACT-SYMMETRY-001 FR-011: both projections reproduce from the pinned generation of backend/openapi.json; a DTO change without regeneration fails', () => {
    expect(evaluateContractFreshness(fresh())).toMatchObject({
      fresh: true,
      findings: [],
    });
    // DTO change: export differs from the checked-in openapi.json.
    expect(
      evaluateContractFreshness(
        fresh({ exportedOpenapiDigest: sha256Digest('dto-changed') }),
      ).findings.map((f) => f.reason),
    ).toEqual([
      'contract_openapi_stale',
      'contract_projection_stale',
      'contract_projection_stale',
    ]);
    // Projection generated from an older openapi than the checked-in one.
    const old = fresh();
    expect(
      evaluateContractFreshness({
        ...old,
        projections: old.projections.map((p) =>
          p.language === 'dart'
            ? { ...p, sourceOpenapiDigest: sha256Digest('older') }
            : p,
        ),
      }).fresh,
    ).toBe(false);
    // Missing language projection.
    expect(
      evaluateContractFreshness({
        ...old,
        projections: old.projections.filter((p) => p.language === 'dart'),
      }).findings,
    ).toEqual([
      { reason: 'contract_projection_missing', subject: 'typescript' },
    ]);
  });

  itWhereRepoMounted(
    'BP-CLIENT-CONTRACT-SYMMETRY-001 FR-011: the checked-in tree satisfies the same rule (skipped visibly when the repository is not mounted)',
    () => {
      // The checked-in tree reproduces against the checked-in openapi.json.
      const v = checkContractSymmetry(
        collectRepoSnapshot(ROOT!),
        loadBaseline(),
      );
      expect(v.verdict.newFindings).toEqual([]);
      expect(v.treeDrift).toEqual([]);
    },
  );

  it('BP-CLIENT-CONTRACT-SYMMETRY-001 FR-012: after regeneration unchanged operations keep wire semantics for old clients and a hand-edited tree is rejected', () => {
    expect(compareWireSemantics(DOC, copy(DOC))).toEqual([]);
    expect(evaluateClientContract(fresh(), DOC, copy(DOC)).passes).toBe(true);

    const retyped = copy(DOC);
    retyped.components!.schemas!.Thing.properties!.id = { type: 'integer' };
    expect(
      compareWireSemantics(DOC, retyped).map((c) => c.operationId),
    ).toEqual(['Things_list']);

    const widened = copy(DOC);
    widened.components!.schemas!.Thing.properties!.kind = {
      type: 'string',
      enum: ['a', 'b', 'c'],
    };
    expect(compareWireSemantics(DOC, widened)).not.toEqual([]);

    const result = evaluateClientContract(fresh(), DOC, widened);
    expect(result.passes).toBe(false);

    // Generated client code edited by hand: reproduced digest differs.
    const base = fresh();
    const handEdit = {
      ...base,
      projections: base.projections.map((p) =>
        p.language === 'dart'
          ? { ...p, checkedInDigest: sha256Digest('hand-edit') }
          : p,
      ),
    };
    expect(evaluateContractFreshness(handEdit).findings).toEqual([
      { reason: 'contract_projection_stale', subject: 'dart:tree' },
    ]);
  });
});

// -------------------------------------------------------- artifact set

const TREE = 'e'.repeat(40);
const ABSENT = new Set([
  'android_binary',
  'ios_binary',
  'edge_functions',
  'cron',
  'queue',
]);
function build(seed: string, environment = 'staging'): ReleaseArtifactManifest {
  const members: ManifestMember[] = REQUIRED_MEMBER_KINDS.map((kind) =>
    ABSENT.has(kind)
      ? { kind, naReceipt: `N/A:RECEIPT-${kind}` }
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
const observed = (m: ReleaseArtifactManifest): ObservedMember[] =>
  m.members
    .filter((x): x is PresentMember => !isAbsentMember(x))
    .map((x) => ({ kind: x.kind, name: x.name, digest: x.digest }));
const withMember = (
  m: ReleaseArtifactManifest,
  kind: string,
  patch: Partial<PresentMember>,
): ReleaseArtifactManifest => ({
  ...m,
  members: m.members.map((x) =>
    x.kind === kind && !isAbsentMember(x) ? { ...x, ...patch } : x,
  ),
});
const PREV = build('r1');
const NEXT = build('r2');

describe('BP-RELEASE-ARTIFACT-001 one manifest, one admitted set', () => {
  it('BP-RELEASE-ARTIFACT-001 FR-013: the manifest binds every required member kind and an absent surface must be explicit N/A:<receipt>', () => {
    expect(REQUIRED_MEMBER_KINDS).toEqual(
      expect.arrayContaining([
        'backend_build',
        'backend_runtime_config',
        'portal_assets',
        'portal_routing_headers',
        'marketing_assets',
        'marketing_routing_headers',
        'android_binary',
        'ios_binary',
        'openapi',
        'typescript_projection',
        'dart_projection',
        'migrations',
        'edge_functions',
        'cron',
        'queue',
        'storage_policy',
        'lockfiles',
        'sbom',
        'provenance',
        'subprofiles',
      ]),
    );
    expect(validateManifest(NEXT)).toEqual([]);
    // Every kind, omitted in turn, is reported missing (never silently absent).
    for (const kind of REQUIRED_MEMBER_KINDS) {
      const without = {
        ...NEXT,
        members: NEXT.members.filter((m) => m.kind !== kind),
      };
      expect(validateManifest(without)).toEqual([
        { reason: 'artifact_member_missing', subject: kind },
      ]);
    }
    // N/A must cite a decision receipt; a bare N/A or empty string does not.
    for (const bad of ['N/A', 'n/a:x', '', 'N/A: ']) {
      const m = {
        ...NEXT,
        members: NEXT.members.map((x) =>
          x.kind === 'ios_binary' ? { kind: x.kind, naReceipt: bad } : x,
        ),
      };
      expect(validateManifest(m)).toEqual([
        { reason: 'artifact_member_invalid', subject: 'ios_binary:na' },
      ]);
    }
  });

  it('BP-RELEASE-ARTIFACT-001 FR-014: each member carries media type, digest, provenance, bounds and environment; a mutable tag/branch/URL never suffices and identity is tree hash plus catalogue digest', () => {
    for (const bad of [
      'latest',
      'main',
      'https://cdn.example/app.js',
      'v1.2.3',
    ]) {
      expect(
        validateManifest(
          withMember(NEXT, 'portal_assets', { digest: bad }),
        ).map((f) => f.reason),
      ).toEqual(['artifact_mutable_reference']);
    }
    expect(
      validateManifest(withMember(NEXT, 'sbom', { mediaType: '' }))[0].reason,
    ).toBe('artifact_member_invalid');
    expect(
      validateManifest(
        withMember(NEXT, 'sbom', {
          provenance: {
            sourceTreeHash: TREE,
            builder: 'ci-attested',
            receiptRef: '',
          },
        }),
      )[0].reason,
    ).toBe('artifact_member_invalid');
    expect(
      validateManifest(
        withMember(NEXT, 'sbom', { compatibility: { min: '', max: '1.0.0' } }),
      )[0].reason,
    ).toBe('artifact_member_invalid');
    expect(
      validateManifest(
        withMember(NEXT, 'sbom', { environment: 'production' }),
      )[0].reason,
    ).toBe('artifact_environment_mismatch');
    // A branch name or repository hash alone is not the evidence identity.
    expect(validateManifest({ ...NEXT, treeHash: 'main' })[0].reason).toBe(
      'artifact_identity_missing',
    );
    expect(
      validateManifest({ ...NEXT, catalogueDigest: 'abc123' })[0].reason,
    ).toBe('artifact_identity_missing');
    // Identity digest of the set changes when its catalogue digest changes.
    expect(manifestDigest(NEXT)).not.toBe(
      manifestDigest({ ...NEXT, catalogueDigest: sha256Digest('other') }),
    );
  });

  it('BP-RELEASE-ARTIFACT-001 FR-015: substituting, omitting or adding a member, or serving a mutable tag, fails admission before exposure and leaves the previous set serving', () => {
    const ok = evaluateArtifactAdmission({
      candidate: NEXT,
      observed: observed(NEXT),
      previousAdmitted: PREV,
      targetEnvironment: 'staging',
    });
    expect(ok.admitted).toBe(true);
    expect(ok.serving).toBe(NEXT);

    const obs = observed(NEXT);
    const attempts: [string, ObservedMember[], string][] = [
      [
        'substituted',
        obs.map((o) =>
          o.kind === 'backend_build'
            ? { ...o, digest: sha256Digest('evil') }
            : o,
        ),
        'artifact_member_substituted',
      ],
      [
        'omitted',
        obs.filter((o) => o.kind !== 'openapi'),
        'artifact_member_missing',
      ],
      [
        'added',
        [
          ...obs,
          { kind: 'android_binary', name: 'x.apk', digest: sha256Digest('a') },
        ],
        'artifact_member_unlisted',
      ],
      [
        'mutable tag under same name',
        obs.map((o) =>
          o.kind === 'portal_assets' ? { ...o, reference: 'latest' } : o,
        ),
        'artifact_mutable_reference',
      ],
      [
        'tag resolved without a digest',
        obs.map((o) =>
          o.kind === 'portal_assets' ? { ...o, digest: undefined } : o,
        ),
        'artifact_mutable_reference',
      ],
    ];
    for (const [label, observedSet, reason] of attempts) {
      const v = evaluateArtifactAdmission({
        candidate: NEXT,
        observed: observedSet,
        previousAdmitted: PREV,
        targetEnvironment: 'staging',
      });
      expect([label, v.admitted]).toEqual([label, false]);
      expect(v.findings.map((f) => f.reason)).toContain(reason);
      // Previous admitted set is untouched and still the serving identity.
      expect(v.serving).toBe(PREV);
      expect(v.servingDigest).toBe(manifestDigest(PREV));
    }
    // With no previous set a refusal serves nothing rather than the candidate.
    const first = evaluateArtifactAdmission({
      candidate: NEXT,
      observed: obs.slice(1),
      previousAdmitted: null,
      targetEnvironment: 'staging',
    });
    expect(first).toMatchObject({
      admitted: false,
      serving: null,
      servingDigest: null,
    });
  });
});

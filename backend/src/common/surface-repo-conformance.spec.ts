// Feature 35 D3 - structural surface checks over the REAL repository tree.
// Rows: FR-005, FR-006, FR-007, FR-008, FR-009, FR-011, US-35.2, US-35.4.
// The scanners' own specs prove them on synthetic fixtures; this spec feeds
// them the checked-in tree so a new WebView, desktop target, Tailwind file,
// direct provider client or projection drift fails here. Existing debt passes
// only through surface-repo-conformance.baseline.json, which may only shrink.
// Clause: INV-VERIFY-003 - every verdict is paired with a mutation that fails.
import { join, resolve } from 'node:path';

import { reportAccessibility } from './surface-structure.helper';
import {
  type RepoSurfaceSnapshot,
  type SurfaceRepoBaseline,
  ACCESSIBILITY_EVIDENCE,
  PROJECTION_ROOTS,
  UNRECORDED,
  UNREPRODUCED,
  accessibilityRuns,
  checkContractSymmetry,
  checkCredentialPaths,
  checkStructuralBoundaries,
  checkSurfaceTechnology,
  collectAccessibilityEvidence,
  collectRepoSnapshot,
  findingKey,
  freshnessInputFromSnapshot,
  isBackendOnlyMount,
  isNonShippedSource,
  loadBaseline,
  locateRepositoryRoot,
  marketingRenderMode,
  marketingRouteOf,
  ratchet,
  readGeneratorPins,
  readProjectionIdentity,
  readRequired,
  scanDartForProviderBusinessCalls,
  serviceWorkerCacheWriters,
} from './surface-repo-conformance.helper';

const ROOT = locateRepositoryRoot(__dirname);

function staleMessage(kind: string, stale: readonly string[]): string {
  return `${kind}: baseline entries no longer observed - remove them from surface-repo-conformance.baseline.json (shrink-only): ${stale.join(', ')}`;
}

describe('surface-repo-conformance: repository availability', () => {
  it('only the backend-only canonical mount may lack the repository tree', () => {
    // In an ordinary checkout the surfaces must be present; a missing tree
    // there is a defect, never a silent skip.
    if (ROOT === null) {
      expect(isBackendOnlyMount(__dirname)).toBe(true);
    } else {
      expect(isBackendOnlyMount(__dirname)).toBe(false);
      expect(resolve(ROOT, 'backend', 'src', 'common')).toBe(
        resolve(__dirname),
      );
    }
  });

  it('locateRepositoryRoot returns null outside the monorepo', () => {
    expect(locateRepositoryRoot('/')).toBeNull();
  });

  it('readRequired fails closed on a directory', () => {
    expect(() => readRequired(resolve(__dirname, '..'), 'common')).toThrow(
      /is not a file/,
    );
  });

  it('loadBaseline refuses an unknown schema', () => {
    expect(() =>
      loadBaseline(resolve(__dirname, '..', '..', 'package.json')),
    ).toThrow(/unknown baseline schema/);
  });
});

// Synthetic snapshot: exercises the row checks where the tree is not mounted
// (the backend-only canonical container), so the checks never go unexecuted.
function syntheticSnapshot(): RepoSurfaceSnapshot {
  return {
    root: '/synthetic',
    flutterTopLevelEntries: ['android', 'ios', 'lib', 'pubspec.yaml'],
    pubspec: 'name: x\ndependencies:\n  flutter:\n    sdk: flutter\n',
    dartSources: [
      { path: 'apps/flutter/lib/main.dart', content: 'runApp(const App());' },
      {
        path: 'apps/flutter/lib/app.dart',
        content: 'return MaterialApp.router(routerConfig: r);',
      },
    ],
    portalSources: [
      {
        path: 'apps/portal/src/pages/Home.tsx',
        content:
          "import { Box } from '@mui/material';\nimport { api } from '@brightpath/shared/api';",
      },
    ],
    marketingSources: [
      { path: 'apps/marketing/src/app/page.tsx', content: 'export default 1;' },
    ],
    marketingPages: [
      { path: 'apps/marketing/src/app/page.tsx', content: 'export default 1;' },
    ],
    portalPackageJson: JSON.stringify({
      dependencies: { '@mui/material': '^7.3.0' },
    }),
    pwaManifest: JSON.stringify({ name: 'x' }),
    portalPublicScripts: [],
    openapiDigest: `sha256:${'a'.repeat(64)}`,
    openapiPathCount: 1,
    projections: [
      {
        language: 'typescript',
        root: 'packages/shared',
        generatorVersion: null,
        recordedSourceOpenapiDigest: null,
        checkedInTreeDigest: null,
        listedFiles: 0,
      },
      {
        language: 'dart',
        root: 'packages/dart-sdk',
        generatorVersion: '7.20.0',
        recordedSourceOpenapiDigest: `sha256:${'a'.repeat(64)}`,
        checkedInTreeDigest: `sha256:${'b'.repeat(64)}`,
        listedFiles: 1,
      },
    ],
    generatorPins: [
      {
        language: 'dart',
        generator: 'dart-dio',
        version: '7.20.0',
        target: 'packages/dart-sdk',
      },
    ],
  };
}

const EMPTY_BASELINE: SurfaceRepoBaseline = {
  schema: 'surface-repo-conformance-baseline/v1',
  tailwindPaths: [],
  providerClientPaths: [],
  nativeProviderPaths: [],
  surfaceFindings: [],
  contractFindings: [],
  projectionTreeDigests: { dart: `sha256:${'b'.repeat(64)}` },
};

describe('surface-repo-conformance row checks (synthetic tree)', () => {
  it('US-35.2 a clean synthetic tree passes every structural row', () => {
    const s = syntheticSnapshot();
    expect(checkStructuralBoundaries(s, EMPTY_BASELINE).review.passes).toBe(
      true,
    );
    const tech = checkSurfaceTechnology(s, EMPTY_BASELINE);
    expect(tech.verdict.newFindings).toEqual([]);
    expect(tech.muiPages).toEqual(['apps/portal/src/pages/Home.tsx']);
    const cred = checkCredentialPaths(s, EMPTY_BASELINE);
    expect(cred.portal.newFindings).toEqual([]);
    expect(cred.portalUsesSharedApi).toBe(true);
  });

  it('US-35.4 synthetic: unreproduced tree and missing TypeScript projection are findings', () => {
    const v = checkContractSymmetry(syntheticSnapshot(), EMPTY_BASELINE);
    expect(v.verdict.newFindings).toEqual([
      'contract_projection_missing|typescript',
      'contract_projection_stale|dart:tree',
    ]);
    expect(v.treeDrift).toEqual([]);
    // A baseline entry with no finding is stale (shrink-only).
    const stale = checkContractSymmetry(syntheticSnapshot(), {
      ...EMPTY_BASELINE,
      contractFindings: ['contract_projection_stale|dart:source'],
    });
    expect(stale.verdict.staleBaseline).toEqual([
      'contract_projection_stale|dart:source',
    ]);
  });

  it('FR-005 synthetic: an advertised PWA journey and a cache writer are unapproved', () => {
    const s: RepoSurfaceSnapshot = {
      ...syntheticSnapshot(),
      pwaManifest: JSON.stringify({
        shortcuts: [{ url: '/a' }, { name: 'no-url' }],
        share_target: { action: '/share' },
      }),
      portalPublicScripts: [
        { path: 'apps/portal/public/sw.js', content: 'cache.addAll(x)' },
      ],
    };
    expect(
      checkSurfaceTechnology(s, EMPTY_BASELINE).verdict.newFindings,
    ).toEqual([
      'surface_journey_unapproved|pwa:/a',
      'surface_journey_unapproved|pwa:share:/share',
      'surface_journey_unapproved|pwa:sw-cache:apps/portal/public/sw.js',
    ]);
  });

  it('FR-009 synthetic: shipped-source filter excludes tests and fixtures', () => {
    expect(isNonShippedSource('apps/portal/src/tests/a.ts')).toBe(true);
    expect(isNonShippedSource('apps/portal/src/x/__mocks__/a.ts')).toBe(true);
    expect(isNonShippedSource('apps/portal/src/x/a.test.tsx')).toBe(true);
    expect(isNonShippedSource('apps/portal/src/x/a.tsx')).toBe(false);
  });
});

const describeRepo = ROOT === null ? describe.skip : describe;

describeRepo('surface-repo-conformance over the real tree', () => {
  let snap: RepoSurfaceSnapshot;
  let baseline: SurfaceRepoBaseline;

  beforeAll(() => {
    snap = collectRepoSnapshot(ROOT!);
    baseline = loadBaseline();
  });

  it('collects a non-vacuous snapshot of every surface', () => {
    expect(snap.dartSources.length).toBeGreaterThan(0);
    expect(snap.portalSources.length).toBeGreaterThan(0);
    expect(snap.marketingSources.length).toBeGreaterThan(0);
    expect(snap.marketingPages.length).toBeGreaterThan(0);
    expect(snap.flutterTopLevelEntries).toEqual(
      expect.arrayContaining(['android', 'ios', 'lib', 'pubspec.yaml']),
    );
    expect(snap.openapiPathCount).toBeGreaterThan(0);
    expect(snap.openapiDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
    // Shipped-source filter: tests and fixtures are not client request paths.
    expect(snap.portalSources.some((f) => isNonShippedSource(f.path))).toBe(
      false,
    );
  });

  // ------------------------------------------------------------- FR-005

  it('FR-005 marketing SSR/SSG, portal MUI v7, native widgets, PWA claims no unapproved subset', () => {
    const { bySurface, verdict, muiPages } = checkSurfaceTechnology(
      snap,
      baseline,
    );
    // Every surface was inspected (none reported as not-inspected).
    for (const kind of ['marketing', 'portal', 'native', 'pwa'] as const) {
      expect(bySurface[kind]).toBeDefined();
      expect((bySurface[kind] ?? []).map((f) => f.subject)).not.toContain(
        `${kind}:not-inspected`,
      );
    }
    // Marketing, portal and native carry no finding at all.
    expect(bySurface.marketing).toEqual([]);
    expect(bySurface.portal).toEqual([]);
    expect(bySurface.native).toEqual([]);
    // Portal admin flows render through MUI.
    expect(muiPages.length).toBeGreaterThan(0);
    // O-27-2: the PWA subset is not claimed; only grandfathered claims remain.
    expect(verdict.newFindings).toEqual([]);
    if (verdict.staleBaseline.length > 0) {
      throw new Error(staleMessage('surfaceFindings', verdict.staleBaseline));
    }
    for (const f of bySurface.pwa ?? []) {
      expect(f.reason).toBe('surface_journey_unapproved');
    }
  });

  it('FR-005 mutation: a CSR marketing page, MUI 6, a WebView shell or a new PWA claim fails', () => {
    const csr: RepoSurfaceSnapshot = {
      ...snap,
      marketingPages: [
        ...snap.marketingPages,
        {
          path: 'apps/marketing/src/app/scratch/page.tsx',
          content: "const X = dynamic(() => import('./x'), { ssr: false });",
        },
      ],
    };
    expect(checkSurfaceTechnology(csr, baseline).verdict.newFindings).toContain(
      'surface_render_mode_forbidden|marketing:/scratch',
    );

    const pkg = JSON.parse(snap.portalPackageJson) as {
      dependencies: Record<string, string>;
    };
    const mui6: RepoSurfaceSnapshot = {
      ...snap,
      portalPackageJson: JSON.stringify({
        ...pkg,
        dependencies: { ...pkg.dependencies, '@mui/material': '^6.4.0' },
      }),
    };
    expect(
      checkSurfaceTechnology(mui6, baseline).verdict.newFindings,
    ).toContain('surface_technology_mismatch|portal:@mui/material@^6.4.0');

    const shell: RepoSurfaceSnapshot = {
      ...snap,
      dartSources: snap.dartSources.filter(
        (s) => !/\b(?:MaterialApp|CupertinoApp|WidgetsApp)/.test(s.content),
      ),
    };
    expect(
      checkSurfaceTechnology(shell, baseline).verdict.newFindings,
    ).toContain('surface_technology_mismatch|native:not-flutter-widgets');

    const manifest = JSON.parse(snap.pwaManifest) as {
      shortcuts?: { url: string }[];
    };
    const claim: RepoSurfaceSnapshot = {
      ...snap,
      pwaManifest: JSON.stringify({
        ...manifest,
        shortcuts: [...(manifest.shortcuts ?? []), { url: '/scratch-journey' }],
      }),
    };
    expect(checkSurfaceTechnology(claim, baseline).verdict.newFindings).toEqual(
      ['surface_journey_unapproved|pwa:/scratch-journey'],
    );
  });

  it('FR-005 render mode and route derivation', () => {
    expect(marketingRenderMode("export const dynamic = 'force-dynamic';")).toBe(
      'ssr',
    );
    expect(marketingRenderMode('export const revalidate = 0;')).toBe('ssr');
    expect(marketingRenderMode("import { cookies } from 'next/headers';")).toBe(
      'ssr',
    );
    expect(marketingRenderMode("'use client';\nexport default 1;")).toBe('ssg');
    expect(
      marketingRouteOf('apps/marketing/src/app/(site)/pricing/page.tsx'),
    ).toBe('/pricing');
    expect(marketingRouteOf('apps/marketing/src/app/page.tsx')).toBe('/');
    expect(
      serviceWorkerCacheWriters([
        { path: 'a.js', content: "caches.open('v1')" },
        { path: 'b.js', content: 'caches.delete(k)' },
      ]),
    ).toEqual(['a.js']);
  });

  // ------------------------------------------------------------- FR-006

  it('FR-006 the real Flutter project has no desktop target and no WebView shell', () => {
    const { review } = checkStructuralBoundaries(snap, baseline);
    const native = review.findings.filter(
      (f) =>
        f.reason === 'surface_target_forbidden' ||
        f.reason === 'surface_webview_forbidden',
    );
    expect(native).toEqual([]);
  });

  it('FR-006 mutation: a macOS/Windows folder or a WebView dependency fails', () => {
    const desktop: RepoSurfaceSnapshot = {
      ...snap,
      flutterTopLevelEntries: [
        ...snap.flutterTopLevelEntries,
        'macos',
        'windows',
      ],
    };
    expect(
      checkStructuralBoundaries(desktop, baseline).review.findings.map(
        findingKey,
      ),
    ).toEqual(
      expect.arrayContaining([
        'surface_target_forbidden|apps/flutter/macos',
        'surface_target_forbidden|apps/flutter/windows',
      ]),
    );
    const webview: RepoSurfaceSnapshot = {
      ...snap,
      pubspec: snap.pubspec.replace(
        /^dependencies:\s*$/m,
        'dependencies:\n  webview_flutter: ^4.10.0',
      ),
    };
    expect(
      checkStructuralBoundaries(webview, baseline).review.findings.map(
        findingKey,
      ),
    ).toContain('surface_webview_forbidden|pubspec:webview_flutter');
  });

  // ------------------------------------------------------------- FR-007

  it('FR-007 no new Tailwind in web sources and no portal UI embedded in Flutter', () => {
    const { review, tailwind } = checkStructuralBoundaries(snap, baseline);
    expect(tailwind.newFindings).toEqual([]);
    if (tailwind.staleBaseline.length > 0) {
      throw new Error(staleMessage('tailwindPaths', tailwind.staleBaseline));
    }
    expect(
      review.findings.filter(
        (f) => f.reason === 'surface_embedded_portal_forbidden',
      ),
    ).toEqual([]);
    // Marketing carries no Tailwind debt at all.
    expect(
      baseline.tailwindPaths.filter((p) => p.startsWith('apps/marketing/')),
    ).toEqual([]);
  });

  it('FR-007 mutation: Tailwind in a new screen or a WebView in Dart fails', () => {
    const tw: RepoSurfaceSnapshot = {
      ...snap,
      portalSources: [
        ...snap.portalSources,
        {
          path: 'apps/portal/src/pages/ScratchScreen.tsx',
          content: '<div className="flex items-center p-4" />',
        },
      ],
    };
    const v = checkStructuralBoundaries(tw, baseline);
    expect(v.tailwind.newFindings).toEqual([
      'apps/portal/src/pages/ScratchScreen.tsx',
    ]);
    expect(v.review.passes).toBe(false);

    const embedded: RepoSurfaceSnapshot = {
      ...snap,
      dartSources: [
        ...snap.dartSources,
        {
          path: 'apps/flutter/lib/scratch.dart',
          content: "import 'package:webview_flutter/webview_flutter.dart';",
        },
      ],
    };
    expect(
      checkStructuralBoundaries(embedded, baseline).review.findings.map(
        findingKey,
      ),
    ).toContain(
      'surface_embedded_portal_forbidden|apps/flutter/lib/scratch.dart:webview-import',
    );
  });

  // ------------------------------------------------------------- FR-008

  it('FR-008 web and native accessibility evidence are two separate entries', () => {
    const entries = collectAccessibilityEvidence(ROOT!);
    expect(entries.map((e) => e.surface)).toEqual(['web', 'native']);
    expect(new Set(entries.map((e) => e.path)).size).toBe(2);
    expect(entries.map((e) => e.path)).toEqual(
      ACCESSIBILITY_EVIDENCE.map((e) => e.path),
    );
    for (const e of entries) expect(e.declaredCases).toBeGreaterThan(0);

    // A passing web run never satisfies native, and vice versa.
    const webOnly = reportAccessibility(
      accessibilityRuns(entries, { web: true }),
    );
    expect(webOnly.web).toBe('pass');
    expect(webOnly.native).toBe('missing');
    const nativeOnly = reportAccessibility(
      accessibilityRuns(entries, { native: true }),
    );
    expect(nativeOnly.native).toBe('pass');
    expect(nativeOnly.web).toBe('missing');
    const both = reportAccessibility(
      accessibilityRuns(entries, { web: true, native: true }),
    );
    expect(both.findings).toEqual([]);
    const nativeFailed = reportAccessibility(
      accessibilityRuns(entries, { web: true, native: false }),
    );
    expect(nativeFailed.native).toBe('fail');
  });

  it('FR-008 mutation: relabelling the native suite as web leaves native missing', () => {
    const entries = collectAccessibilityEvidence(ROOT!).map((e) => ({
      ...e,
      surface: 'web' as const,
    }));
    const r = reportAccessibility(accessibilityRuns(entries, { web: true }));
    expect(r.native).toBe('missing');
  });

  // ------------------------------------------------------------- FR-009

  it('FR-009 no new direct provider business client in shipped client source', () => {
    const v = checkCredentialPaths(snap, baseline);
    expect(v.portal.newFindings).toEqual([]);
    if (v.portal.staleBaseline.length > 0) {
      throw new Error(
        staleMessage('providerClientPaths', v.portal.staleBaseline),
      );
    }
    expect(v.marketing).toEqual([]);
    expect(v.native.newFindings).toEqual([]);
    if (v.native.staleBaseline.length > 0) {
      throw new Error(
        staleMessage('nativeProviderPaths', v.native.staleBaseline),
      );
    }
    // The canonical portal transport is consumed.
    expect(v.portalUsesSharedApi).toBe(true);
  });

  it('FR-009 mutation: a new supabase client in portal or Dart fails', () => {
    const portal: RepoSurfaceSnapshot = {
      ...snap,
      portalSources: [
        ...snap.portalSources,
        {
          path: 'apps/portal/src/pages/ScratchData.tsx',
          content: "const rows = await supabase.from('students').select();",
        },
      ],
    };
    expect(checkCredentialPaths(portal, baseline).portal.newFindings).toEqual([
      'apps/portal/src/pages/ScratchData.tsx',
    ]);
    const dart = {
      path: 'apps/flutter/lib/scratch_repo.dart',
      content: "await Supabase.instance.client.rpc('mark');",
    };
    expect(scanDartForProviderBusinessCalls(dart).map(findingKey)).toEqual([
      'provider_business_call_forbidden|apps/flutter/lib/scratch_repo.dart:rpc',
    ]);
    expect(
      scanDartForProviderBusinessCalls({
        path: 'x.dart',
        content: 'await Supabase.instance.client.auth.signOut();',
      }),
    ).toEqual([]);
    const native: RepoSurfaceSnapshot = {
      ...snap,
      dartSources: [...snap.dartSources, dart],
    };
    expect(checkCredentialPaths(native, baseline).native.newFindings).toEqual([
      'apps/flutter/lib/scratch_repo.dart',
    ]);
  });

  // ------------------------------------------------------------- FR-011

  it('FR-011 projection identities against the checked-in openapi.json digest', () => {
    const v = checkContractSymmetry(snap, baseline);
    expect(v.verdict.newFindings).toEqual([]);
    if (v.verdict.staleBaseline.length > 0) {
      throw new Error(
        staleMessage('contractFindings', v.verdict.staleBaseline),
      );
    }
    // A generated tree may change only with a reviewed baseline digest.
    expect(v.treeDrift).toEqual([]);
    // The OpenAPI document itself is never reported stale in repository mode;
    // DTO->openapi freshness is the openapi-freshness CI gate's evidence.
    expect(v.findings.map(findingKey)).not.toContain(
      'contract_openapi_stale|backend/openapi.json',
    );
    const dart = snap.projections.find((p) => p.language === 'dart')!;
    expect(dart.root).toBe(PROJECTION_ROOTS.dart);
    expect(dart.listedFiles).toBeGreaterThan(0);
    expect(snap.generatorPins.find((p) => p.language === 'dart')?.version).toBe(
      dart.generatorVersion,
    );
  });

  it('FR-011 mutation: a recorded wrong source digest or a changed tree fails', () => {
    const wrong: RepoSurfaceSnapshot = {
      ...snap,
      projections: snap.projections.map((p) =>
        p.language === 'dart' ? { ...p, generatorVersion: '7.19.0' } : p,
      ),
    };
    expect(
      checkContractSymmetry(wrong, baseline).verdict.newFindings,
    ).toContain('contract_generator_drift|dart:dart-dio@7.19.0');
    const edited: RepoSurfaceSnapshot = {
      ...snap,
      projections: snap.projections.map((p) =>
        p.language === 'dart'
          ? { ...p, checkedInTreeDigest: `sha256:${'0'.repeat(64)}` }
          : p,
      ),
    };
    expect(checkContractSymmetry(edited, baseline).treeDrift).toHaveLength(1);
    // A projection that records the exact checked-in digest and is reproduced
    // clears its source finding: matching is by recorded identity only.
    const input = freshnessInputFromSnapshot(snap);
    for (const p of input.projections) {
      expect(p.reproducedDigest).toBe(UNREPRODUCED);
    }
    const recorded = freshnessInputFromSnapshot({
      ...snap,
      projections: snap.projections.map((p) => ({
        ...p,
        recordedSourceOpenapiDigest: snap.openapiDigest,
      })),
    });
    expect(
      recorded.projections.every(
        (p) =>
          p.sourceOpenapiDigest === snap.openapiDigest &&
          p.sourceOpenapiDigest !== UNRECORDED,
      ),
    ).toBe(true);
  });

  it('FR-011 identity readers fail closed on an absent projection', () => {
    const absent = readProjectionIdentity(
      ROOT!,
      'typescript',
      'packages/absent',
    );
    expect(absent.generatorVersion).toBeNull();
    expect(absent.checkedInTreeDigest).toBeNull();
    expect(readGeneratorPins(join(ROOT!, 'backend'))).toEqual([]);
  });

  // ------------------------------------------------- US-35.2 / US-35.4

  it('US-35.2 one structural review of the real tree passes only with grandfathered debt', () => {
    const { review, tailwind } = checkStructuralBoundaries(snap, baseline);
    expect(review.findings).toEqual([]);
    expect(review.passes).toBe(true);
    expect(tailwind.grandfathered).toEqual([...baseline.tailwindPaths].sort());
    // The three scratch changes of BP-BLUEPRINT-0006-AC-001 each fail.
    const scratch: RepoSurfaceSnapshot = {
      ...snap,
      flutterTopLevelEntries: [...snap.flutterTopLevelEntries, 'windows'],
      portalSources: [
        ...snap.portalSources,
        {
          path: 'apps/portal/src/pages/Scratch.tsx',
          content: "import { twMerge } from 'tailwind-merge';",
        },
      ],
      dartSources: [
        ...snap.dartSources,
        {
          path: 'apps/flutter/lib/s.dart',
          content: 'HtmlElementView(viewType: "x")',
        },
      ],
    };
    const reasons = new Set(
      checkStructuralBoundaries(scratch, baseline).review.findings.map(
        (f) => f.reason,
      ),
    );
    expect([...reasons].sort()).toEqual([
      'surface_embedded_portal_forbidden',
      'surface_tailwind_forbidden',
      'surface_target_forbidden',
    ]);
  });

  it('US-35.4 both projections are held to one checked-in OpenAPI identity', () => {
    const input = freshnessInputFromSnapshot(snap);
    expect(input.checkedInOpenapiDigest).toBe(snap.openapiDigest);
    // Every projection compared against the same digest; none is skipped.
    const v = checkContractSymmetry(snap, baseline);
    const subjects = v.findings.map((f) => f.subject.split(':')[0]);
    for (const language of ['typescript', 'dart']) {
      const covered =
        input.projections.some((p) => p.language === language) ||
        subjects.includes(language);
      expect(covered).toBe(true);
    }
  });

  it('ratchet reports new findings and stale baseline entries', () => {
    expect(ratchet(['a', 'b'], ['b', 'c'])).toEqual({
      newFindings: ['a'],
      staleBaseline: ['c'],
      grandfathered: ['b'],
    });
  });
});

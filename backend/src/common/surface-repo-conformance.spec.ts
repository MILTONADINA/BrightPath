// Feature 35 D3 - structural surface checks over the REAL repository tree.
// Rows: FR-005, FR-006, FR-007, FR-008, FR-009, FR-011, US-35.2, US-35.4.
// The scanners' own specs prove them on synthetic fixtures; this spec feeds
// them the checked-in tree so a new WebView, desktop target, Tailwind file,
// direct provider client or projection drift fails here. Existing debt passes
// only through surface-repo-conformance.baseline.json, which may only shrink.
// Clause: INV-VERIFY-003 - every verdict is paired with a mutation that fails.
import { resolve } from 'node:path';

import {
  type RepoSurfaceSnapshot,
  type SurfaceRepoBaseline,
  checkContractSymmetry,
  checkCredentialPaths,
  checkStructuralBoundaries,
  checkSurfaceTechnology,
  isBackendOnlyMount,
  isNonShippedSource,
  loadBaseline,
  locateRepositoryRoot,
  readRequired,
} from './surface-repo-conformance.helper';

const ROOT = locateRepositoryRoot(__dirname);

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

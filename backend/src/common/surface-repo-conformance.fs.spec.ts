// Feature 35 D3 - the repository readers over a synthetic on-disk tree, so the
// snapshot, walk and projection-identity readers are executed even where the
// monorepo is not mounted (backend-only canonical container).
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  SOURCE_DIGEST_RECORD,
  accessibilityRuns,
  checkContractSymmetry,
  checkCredentialPaths,
  checkStructuralBoundaries,
  collectAccessibilityEvidence,
  collectRepoSnapshot,
  loadBaseline,
  marketingDescriptor,
  marketingRenderMode,
  locateRepositoryRoot,
  nativeDescriptor,
  portalDescriptor,
  readGeneratorPins,
  readProjectionIdentity,
  readRequired,
  scanDartForProviderBusinessCalls,
  walkFiles,
  type SurfaceRepoBaseline,
} from './surface-repo-conformance.helper';

const DIGEST = `sha256:${'c'.repeat(64)}`;
const BASE: SurfaceRepoBaseline = {
  schema: 'surface-repo-conformance-baseline/v1',
  tailwindPaths: [],
  providerClientPaths: [],
  nativeProviderPaths: [],
  surfaceFindings: [],
  contractFindings: [],
  projectionTreeDigests: {},
};

let root: string;
const put = (rel: string, content: string) => {
  const abs = join(root, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'surface-repo-'));
  put('pnpm-workspace.yaml', 'packages: []\n');
  put(
    'backend/openapi.json',
    JSON.stringify({ paths: { '/a': {}, '/b': {} } }),
  );
  put('apps/flutter/pubspec.yaml', 'name: x\ndependencies:\n  dio: ^5.0.0\n');
  mkdirSync(join(root, 'apps/flutter/android'), { recursive: true });
  mkdirSync(join(root, 'apps/flutter/build'), { recursive: true });
  put('apps/flutter/lib/main.dart', 'void main() => runApp(const App());');
  put('apps/flutter/lib/app.dart', 'final s = supabase.from("t");');
  put('apps/flutter/lib/node_modules/skip.dart', 'ignored');
  put('apps/flutter/lib/readme.md', 'not dart');
  put(
    'apps/portal/src/pages/Home.tsx',
    "import { Box } from '@mui/material';\nimport { twMerge } from 'tailwind-merge';",
  );
  put('apps/portal/src/pages/Home.test.tsx', 'test');
  put(
    'apps/portal/package.json',
    JSON.stringify({ devDependencies: { a: '1' } }),
  );
  put('apps/portal/public/manifest.json', JSON.stringify({ name: 'x' }));
  put('apps/portal/public/sw.js', 'self.addEventListener("fetch", f);');
  put('apps/marketing/src/app/(m)/pricing/page.tsx', 'export default 1;');
  put('apps/marketing/src/lib/util.ts', 'export const u = 1;');
  put('packages/shared/.openapi-generator/VERSION', '7.20.0\n');
  put(
    'packages/shared/.openapi-generator/FILES',
    '# header\napi.ts\nmissing.ts\nlinked.ts\n\n',
  );
  put('packages/shared/api.ts', 'export {};');
  symlinkSync(
    join(root, 'packages/shared/api.ts'),
    join(root, 'packages/shared/linked.ts'),
  );
  put(`packages/shared/${SOURCE_DIGEST_RECORD}`, `${DIGEST}\n`);
  put(`packages/dart-sdk/${SOURCE_DIGEST_RECORD}`, 'not-a-digest');
  put(
    'packages/dart-sdk/tool/regenerate_contract_apis.sh',
    'target_root="packages/dart-sdk"\ngenerator_version="7.20.0"\nnpx gen -g dart-dio\n',
  );
  put('apps/portal/e2e/accessibility.spec.ts', 'test(\'a\', x); test("b", y);');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('surface-repo-conformance readers over an on-disk tree', () => {
  it('locates the root from a nested directory', () => {
    expect(locateRepositoryRoot(join(root, 'apps/flutter/lib'))).toBe(root);
  });

  it('collects a bounded snapshot that skips build/vendor dirs and tests', () => {
    const s = collectRepoSnapshot(root);
    expect(s.flutterTopLevelEntries).toEqual([
      'android',
      'lib',
      'pubspec.yaml',
    ]);
    expect(s.dartSources.map((f) => f.path)).toEqual([
      'apps/flutter/lib/app.dart',
      'apps/flutter/lib/main.dart',
    ]);
    expect(s.portalSources.map((f) => f.path)).toEqual([
      'apps/portal/src/pages/Home.tsx',
    ]);
    expect(s.marketingPages.map((f) => f.path)).toEqual([
      'apps/marketing/src/app/(m)/pricing/page.tsx',
    ]);
    expect(s.marketingSources).toHaveLength(2);
    expect(s.portalPublicScripts.map((f) => f.path)).toEqual([
      'apps/portal/public/sw.js',
    ]);
    expect(s.openapiPathCount).toBe(2);
    expect(s.openapiDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(s.generatorPins).toEqual([
      {
        language: 'dart',
        generator: 'dart-dio',
        version: '7.20.0',
        target: 'packages/dart-sdk',
      },
    ]);
  });

  it('counts an openapi document without paths as zero paths', () => {
    put('backend/openapi.json', '{}');
    expect(collectRepoSnapshot(root).openapiPathCount).toBe(0);
  });

  it('reads projection identity: digest of listed files, recorded source digest', () => {
    const ts = readProjectionIdentity(root, 'typescript');
    expect(ts).toMatchObject({
      language: 'typescript',
      root: 'packages/shared',
      generatorVersion: '7.20.0',
      recordedSourceOpenapiDigest: DIGEST,
      listedFiles: 3,
    });
    expect(ts.checkedInTreeDigest).toMatch(/^sha256:/);
    // the digest moves when a listed file changes
    put('packages/shared/api.ts', 'export const changed = 1;');
    expect(
      readProjectionIdentity(root, 'typescript').checkedInTreeDigest,
    ).not.toBe(ts.checkedInTreeDigest);
    const dart = readProjectionIdentity(root, 'dart');
    expect(dart).toMatchObject({
      generatorVersion: null,
      recordedSourceOpenapiDigest: null,
      checkedInTreeDigest: null,
      listedFiles: 0,
    });
  });

  it('reads no pins from an absent, incomplete or untargeted script', () => {
    const script = 'packages/dart-sdk/tool/regenerate_contract_apis.sh';
    put(script, 'target_root="packages/dart-sdk"\n');
    expect(readGeneratorPins(root)).toEqual([]);
    put(script, 'target_root="elsewhere"\ngenerator_version="1"\nx -g g\n');
    expect(readGeneratorPins(root)).toEqual([]);
    rmSync(join(root, script));
    expect(readGeneratorPins(root)).toEqual([]);
  });

  it('fails closed on symlinks and oversized files', () => {
    symlinkSync(join(root, 'pnpm-workspace.yaml'), join(root, 'link.yaml'));
    expect(() => readRequired(root, 'link.yaml')).toThrow(/is a symlink/);
    symlinkSync(
      join(root, 'apps/flutter/lib/main.dart'),
      join(root, 'apps/flutter/lib/z.dart'),
    );
    expect(() => walkFiles(root, 'apps/flutter/lib', () => true)).toThrow(
      /symlink in scanned tree/,
    );
    put('big/file.txt', 'x'.repeat(4 * 1024 * 1024 + 1));
    expect(() => walkFiles(root, 'big', () => true)).toThrow(/exceeds/);
  });

  it('collects accessibility evidence per surface; declarations are not passes', () => {
    const entries = collectAccessibilityEvidence(root);
    expect(entries.map((e) => [e.surface, e.declaredCases])).toEqual([
      ['web', 2],
      ['native', 0],
    ]);
    expect(accessibilityRuns(entries, { web: true })).toEqual([
      { surface: 'web', suite: 'playwright-axe', passed: true, casesRun: 2 },
    ]);
    expect(accessibilityRuns(entries, { native: false })[0]).toMatchObject({
      surface: 'native',
      passed: false,
    });
  });

  it('row checks over the on-disk snapshot report Tailwind and provider calls', () => {
    const s = collectRepoSnapshot(root);
    const structural = checkStructuralBoundaries(s, BASE);
    expect(structural.tailwind.newFindings).toEqual([
      'apps/portal/src/pages/Home.tsx',
    ]);
    const grandfathered = checkStructuralBoundaries(s, {
      ...BASE,
      tailwindPaths: ['apps/portal/src/pages/Home.tsx'],
    });
    expect(grandfathered.tailwind.newFindings).toEqual([]);
    expect(grandfathered.tailwind.grandfathered).toEqual([
      'apps/portal/src/pages/Home.tsx',
    ]);
    const cred = checkCredentialPaths(s, BASE);
    expect(cred.native.newFindings).toEqual(['apps/flutter/lib/app.dart']);
    expect(cred.portalUsesSharedApi).toBe(false);
    expect(
      scanDartForProviderBusinessCalls({
        path: 'a.dart',
        content: 'supabase.auth.signIn()',
      }),
    ).toEqual([]);
  });

  it('contract symmetry reports tree drift against the reviewed digest', () => {
    const s = collectRepoSnapshot(root);
    const drift = checkContractSymmetry(s, BASE).treeDrift;
    expect(drift).toEqual([
      expect.stringMatching(/^typescript: reviewed none observed sha256:/),
    ]);
    const tsDigest = s.projections.find(
      (p) => p.language === 'typescript',
    )!.checkedInTreeDigest!;
    expect(
      checkContractSymmetry(s, {
        ...BASE,
        projectionTreeDigests: { typescript: tsDigest, dart: DIGEST },
      }).treeDrift,
    ).toEqual([`dart: reviewed ${DIGEST} observed none`]);
  });

  it('descriptors derive platforms, dependencies and packages', () => {
    expect(
      nativeDescriptor(['android', 'lib', 'macos'], 'name: x\n', [
        { path: 'a.dart', content: 'runApp(x); CupertinoApp(home: h);' },
      ]),
    ).toMatchObject({
      platforms: ['android', 'macos'],
      flutterWidgetTree: true,
    });
    expect(nativeDescriptor([], 'name: x\n', []).flutterWidgetTree).toBe(false);
    expect(portalDescriptor('{}').uiPackages).toEqual({});
    expect(
      portalDescriptor(
        JSON.stringify({
          dependencies: { a: '2' },
          devDependencies: { a: '1', b: '1' },
        }),
      ).uiPackages,
    ).toEqual({ a: '2', b: '1' });
  });

  it('stops ascending after the bounded number of parents', () => {
    const deep = join(root, 'a/b/c/d/e/f/g/h/i/j');
    mkdirSync(deep, { recursive: true });
    expect(locateRepositoryRoot(deep)).toBeNull();
  });

  it('derives marketing routes and render modes from page source', () => {
    expect(
      marketingDescriptor([
        {
          path: 'apps/marketing/src/app/(m)/@modal/pricing/page.tsx',
          content: 'const d = dynamic(f, { ssr: false });',
        },
        {
          path: 'apps/marketing/src/app/page.tsx',
          content: "export const dynamic = 'force-dynamic';",
        },
      ]).publicRoutes,
    ).toEqual([
      { path: '/pricing', renderMode: 'csr' },
      { path: '/', renderMode: 'ssr' },
    ]);
    expect(marketingRenderMode('export const revalidate = 0;')).toBe('ssr');
    expect(marketingRenderMode("'use client';")).toBe('ssg');
  });

  it('loads the checked-in baseline by default', () => {
    expect(loadBaseline().schema).toBe('surface-repo-conformance-baseline/v1');
  });
});

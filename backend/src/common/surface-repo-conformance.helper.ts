/**
 * BPA-SURFACE-CONTRACTS D3 - real-repository structural conformance
 * (US-35.2, US-35.4; FR-005, FR-006, FR-007, FR-008, FR-009, FR-011).
 *
 * The D3 scanners (surface-boundaries, surface-structure,
 * surface-credential-paths, client-contract-symmetry) are pure functions over
 * caller-supplied inputs. This module is the caller for the REAL tree: it
 * locates the repository root from __dirname, reads the surface inputs
 * (Flutter top-level entries, pubspec, lib/**.dart, portal and marketing
 * sources, the PWA manifest, backend/openapi.json and the projection
 * identities recorded in packages/shared and packages/dart-sdk) and feeds them
 * to the existing helpers unchanged.
 *
 * Read-only: nothing here writes, regenerates or exports. Existing debt is
 * grandfathered only through the checked-in ratchet baseline
 * (surface-repo-conformance.baseline.json): a finding absent from the baseline
 * fails, and a baseline entry whose finding has disappeared is reported as
 * stale so the baseline can only shrink.
 *
 * Fail closed: an unreadable required input, a symlink inside a scanned tree
 * or a walk exceeding its bound throws instead of returning a partial (and so
 * vacuously clean) snapshot.
 */
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';

import {
  type FreshnessInput,
  type GeneratorPin,
  type ProjectionLanguage,
  type ProjectionRecord,
  REQUIRED_PROJECTIONS,
  evaluateContractFreshness,
} from './client-contract-symmetry.helper';
import {
  type SurfaceContractFinding,
  canonicalJsonDigest,
  sha256Digest,
} from './graph-surface-contracts-policy-helper';
import {
  applyBoundaryBaseline,
  extractPubspecDependencies,
  runStructuralReview,
} from './surface-boundaries.helper';
import { scanPortalSourceForProviderClients } from './surface-credential-paths.helper';
import {
  type AccessibilityRun,
  type MarketingSurfaceDescriptor,
  type NativeSurfaceDescriptor,
  type PortalSurfaceDescriptor,
  type PwaSurfaceDescriptor,
  type SurfaceDescriptor,
  inspectSurfaceSet,
} from './surface-structure.helper';

// ------------------------------------------------------------ repository root

/** Marker files that only the real monorepo root carries together. */
const ROOT_MARKERS = [
  'pnpm-workspace.yaml',
  'apps/flutter/pubspec.yaml',
  'backend/openapi.json',
];
const MAX_ROOT_ASCENT = 8;

/**
 * Walks up from `startDir` to the monorepo root. Returns null when no ancestor
 * carries every marker (the canonical backend-only container mounts only
 * backend/ at /app, so the surfaces are absent there by construction).
 */
export function locateRepositoryRoot(
  startDir: string = __dirname,
): string | null {
  let dir = resolve(startDir);
  for (let i = 0; i <= MAX_ROOT_ASCENT; i += 1) {
    if (ROOT_MARKERS.every((m) => existsSync(join(dir, m)))) return dir;
    const parent = resolve(dir, '..');
    if (parent === dir) return null;
    dir = parent;
  }
  return null;
}

/**
 * True only for the backend-only mount: the directory that holds this
 * module's `src/` is not itself named `backend`. In an ordinary checkout the
 * backend directory is `<root>/backend`, so a missing root there is a defect,
 * never an admissible skip.
 */
export function isBackendOnlyMount(moduleDir: string = __dirname): boolean {
  const backendDir = resolve(moduleDir, '..', '..');
  return basename(backendDir) !== 'backend';
}

// ------------------------------------------------------------- bounded walk

export interface RepoSourceFile {
  /** Repository-relative POSIX path. */
  readonly path: string;
  readonly content: string;
}

const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  '.dart_tool',
  '.git',
  '.next',
  'build',
  'dist',
  'coverage',
  '.turbo',
  '.vercel',
]);
export const MAX_WALK_FILES = 40000;
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

function toPosix(p: string): string {
  return sep === '/' ? p : p.split(sep).join('/');
}

function rel(root: string, absolute: string): string {
  return toPosix(relative(root, absolute));
}

/** Reads a required file; throws (fail closed) when it is missing or a link. */
export function readRequired(root: string, relPath: string): string {
  const absolute = join(root, relPath);
  const st = lstatSync(absolute);
  if (st.isSymbolicLink()) {
    throw new Error(`surface-repo-conformance: ${relPath} is a symlink`);
  }
  if (!st.isFile()) {
    throw new Error(`surface-repo-conformance: ${relPath} is not a file`);
  }
  return readFileSync(absolute, 'utf8');
}

function readOptional(root: string, relPath: string): string | null {
  const absolute = join(root, relPath);
  if (!existsSync(absolute)) return null;
  return readRequired(root, relPath);
}

/**
 * Recursively lists files under `relDir` whose name satisfies `accept`.
 * Symlinks fail closed; the walk is bounded by MAX_WALK_FILES.
 */
export function walkFiles(
  root: string,
  relDir: string,
  accept: (relPath: string) => boolean,
): RepoSourceFile[] {
  const out: RepoSourceFile[] = [];
  const stack = [join(root, relDir)];
  let visited = 0;
  while (stack.length > 0) {
    const dir = stack.pop()!;
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const absolute = join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(
          `surface-repo-conformance: symlink in scanned tree ${rel(root, absolute)}`,
        );
      }
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRECTORIES.has(entry.name)) stack.push(absolute);
        continue;
      }
      visited += 1;
      if (visited > MAX_WALK_FILES) {
        throw new Error(
          `surface-repo-conformance: walk of ${relDir} exceeds ${MAX_WALK_FILES} files`,
        );
      }
      const relPath = rel(root, absolute);
      if (!entry.isFile() || !accept(relPath)) continue;
      const size = lstatSync(absolute).size;
      if (size > MAX_FILE_BYTES) {
        throw new Error(
          `surface-repo-conformance: ${relPath} exceeds ${MAX_FILE_BYTES} bytes`,
        );
      }
      out.push({ path: relPath, content: readFileSync(absolute, 'utf8') });
    }
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Test, fixture and mock files are not shipped client code, so they are not
 * client request paths (FR-009) or new web screens (FR-007).
 */
export function isNonShippedSource(relPath: string): boolean {
  return (
    /(^|\/)(?:tests?|__tests__|__mocks__|__fixtures__|e2e)\//.test(relPath) ||
    /\.(?:test|spec|stories)\.[cm]?[jt]sx?$/.test(relPath)
  );
}

const WEB_SOURCE = /\.(?:[cm]?[jt]sx?|css)$/;

// --------------------------------------------------------------- snapshot

export interface ProjectionIdentity {
  readonly language: ProjectionLanguage;
  /** Repository-relative projection root. */
  readonly root: string;
  /** Pinned generator version recorded by the generator (.openapi-generator/VERSION). */
  readonly generatorVersion: string | null;
  /** OpenAPI digest the projection records it was generated from, if any. */
  readonly recordedSourceOpenapiDigest: string | null;
  /** Digest of the checked-in generated tree listed in .openapi-generator/FILES. */
  readonly checkedInTreeDigest: string | null;
  /** Number of generated files listed (0 when no generator manifest exists). */
  readonly listedFiles: number;
}

export interface RepoSurfaceSnapshot {
  readonly root: string;
  readonly flutterTopLevelEntries: readonly string[];
  readonly pubspec: string;
  readonly dartSources: readonly RepoSourceFile[];
  readonly portalSources: readonly RepoSourceFile[];
  readonly marketingSources: readonly RepoSourceFile[];
  readonly marketingPages: readonly RepoSourceFile[];
  readonly portalPackageJson: string;
  readonly pwaManifest: string;
  readonly portalPublicScripts: readonly RepoSourceFile[];
  readonly openapiDigest: string;
  readonly openapiPathCount: number;
  readonly projections: readonly ProjectionIdentity[];
  readonly generatorPins: readonly (GeneratorPin & { target: string })[];
}

/** Projection roots per language (FR-011: packages/shared, packages/dart-sdk). */
export const PROJECTION_ROOTS: Readonly<Record<ProjectionLanguage, string>> = {
  typescript: 'packages/shared',
  dart: 'packages/dart-sdk',
};

/**
 * Proposed record of the source digest a pinned generation consumed. No
 * projection writes it yet (open question FR-011-SOURCE-DIGEST); until one
 * does, the projection's source identity is unrecorded and the finding is
 * grandfathered in the baseline.
 */
export const SOURCE_DIGEST_RECORD = '.openapi-generator/SOURCE_OPENAPI_DIGEST';

const DIGEST_LINE = /^sha256:[0-9a-f]{64}$/;

export function readProjectionIdentity(
  root: string,
  language: ProjectionLanguage,
  projectionRoot: string = PROJECTION_ROOTS[language],
): ProjectionIdentity {
  const version = readOptional(
    root,
    `${projectionRoot}/.openapi-generator/VERSION`,
  );
  const files = readOptional(
    root,
    `${projectionRoot}/.openapi-generator/FILES`,
  );
  const source = readOptional(
    root,
    `${projectionRoot}/${SOURCE_DIGEST_RECORD}`,
  );
  const listed = (files ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'))
    .sort();
  let treeDigest: string | null = null;
  if (files !== null) {
    const entries = listed.map((p) => {
      const absolute = join(root, projectionRoot, p);
      if (!existsSync(absolute)) return [p, 'missing'];
      const st = lstatSync(absolute);
      if (st.isSymbolicLink() || !st.isFile()) return [p, 'not-a-file'];
      return [p, sha256Digest(readFileSync(absolute))];
    });
    treeDigest = canonicalJsonDigest(entries);
  }
  const recorded = source?.trim() ?? null;
  return {
    language,
    root: projectionRoot,
    generatorVersion: version?.trim() || null,
    recordedSourceOpenapiDigest:
      recorded !== null && DIGEST_LINE.test(recorded) ? recorded : null,
    checkedInTreeDigest: treeDigest,
    listedFiles: listed.length,
  };
}

/** Pins declared by the repository's pinned generation scripts. */
export function readGeneratorPins(
  root: string,
): (GeneratorPin & { target: string })[] {
  const script = readOptional(
    root,
    'packages/dart-sdk/tool/regenerate_contract_apis.sh',
  );
  if (script === null) return [];
  const target = /^target_root="([^"]+)"/m.exec(script)?.[1];
  const version = /^generator_version="([^"]+)"/m.exec(script)?.[1];
  const generator = /\s-g\s+([A-Za-z0-9_-]+)/.exec(script)?.[1];
  if (!target || !version || !generator) return [];
  const language = (Object.keys(PROJECTION_ROOTS) as ProjectionLanguage[]).find(
    (l) => PROJECTION_ROOTS[l] === target,
  );
  return language ? [{ language, generator, version, target }] : [];
}

export function collectRepoSnapshot(root: string): RepoSurfaceSnapshot {
  const flutterTopLevelEntries = readdirSync(join(root, 'apps/flutter'))
    .filter((e) => !SKIPPED_DIRECTORIES.has(e))
    .sort();
  const openapi = readRequired(root, 'backend/openapi.json');
  const parsed = JSON.parse(openapi) as { paths?: Record<string, unknown> };
  return {
    root,
    flutterTopLevelEntries,
    pubspec: readRequired(root, 'apps/flutter/pubspec.yaml'),
    dartSources: walkFiles(root, 'apps/flutter/lib', (p) =>
      p.endsWith('.dart'),
    ),
    portalSources: walkFiles(
      root,
      'apps/portal/src',
      (p) => WEB_SOURCE.test(p) && !isNonShippedSource(p),
    ),
    marketingSources: walkFiles(
      root,
      'apps/marketing/src',
      (p) => WEB_SOURCE.test(p) && !isNonShippedSource(p),
    ),
    marketingPages: walkFiles(root, 'apps/marketing/src/app', (p) =>
      /\/page\.[jt]sx?$/.test(p),
    ),
    portalPackageJson: readRequired(root, 'apps/portal/package.json'),
    pwaManifest: readRequired(root, 'apps/portal/public/manifest.json'),
    portalPublicScripts: walkFiles(root, 'apps/portal/public', (p) =>
      /\.[cm]?js$/.test(p),
    ),
    openapiDigest: sha256Digest(openapi),
    openapiPathCount: Object.keys(parsed.paths ?? {}).length,
    projections: REQUIRED_PROJECTIONS.map((l) =>
      readProjectionIdentity(root, l),
    ),
    generatorPins: readGeneratorPins(root),
  };
}

// ----------------------------------------------------- surface descriptors

/** `apps/marketing/src/app/(group)/pricing/page.tsx` -> `/pricing`. */
export function marketingRouteOf(relPath: string): string {
  const inside = relPath.replace(/^apps\/marketing\/src\/app\/?/, '');
  const segments = inside
    .split('/')
    .slice(0, -1)
    .filter((s) => !/^\(.*\)$/.test(s) && !s.startsWith('@'));
  return `/${segments.join('/')}`;
}

/**
 * Source-derived render mode for an App Router page. A Next build manifest is
 * the stronger evidence; in its absence a page is SSR when it opts into
 * dynamic rendering, CSR when it disables server rendering, else SSG (the App
 * Router prerenders a page by default, `'use client'` included).
 */
export function marketingRenderMode(content: string): 'ssr' | 'ssg' | 'csr' {
  if (/\bssr\s*:\s*false\b/.test(content)) return 'csr';
  if (
    /export\s+const\s+dynamic\s*=\s*['"]force-dynamic['"]/.test(content) ||
    /export\s+const\s+revalidate\s*=\s*0\b/.test(content) ||
    /from\s+['"]next\/headers['"]/.test(content)
  ) {
    return 'ssr';
  }
  return 'ssg';
}

export function marketingDescriptor(
  pages: readonly RepoSourceFile[],
): MarketingSurfaceDescriptor {
  return {
    kind: 'marketing',
    publicRoutes: pages.map((p) => ({
      path: marketingRouteOf(p.path),
      renderMode: marketingRenderMode(p.content),
    })),
  };
}

export function portalDescriptor(packageJson: string): PortalSurfaceDescriptor {
  const pkg = JSON.parse(packageJson) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  return {
    kind: 'portal',
    uiPackages: { ...(pkg.devDependencies ?? {}), ...(pkg.dependencies ?? {}) },
  };
}

const FLUTTER_PLATFORM_NAMES = [
  'android',
  'ios',
  'windows',
  'macos',
  'linux',
  'web',
];

export function nativeDescriptor(
  topLevelEntries: readonly string[],
  pubspec: string,
  dartSources: readonly RepoSourceFile[],
): NativeSurfaceDescriptor {
  const hasRunApp = dartSources.some((s) => /\brunApp\s*\(/.test(s.content));
  const hasNativeApp = dartSources.some((s) =>
    /\b(?:MaterialApp|CupertinoApp|WidgetsApp)(?:\.router)?\s*\(/.test(
      s.content,
    ),
  );
  return {
    kind: 'native',
    platforms: topLevelEntries.filter((e) =>
      FLUTTER_PLATFORM_NAMES.includes(e),
    ),
    dependencies: extractPubspecDependencies(pubspec),
    flutterWidgetTree: hasRunApp && hasNativeApp,
  };
}

/**
 * Journeys an installed PWA advertises: manifest shortcuts and a share target.
 * O-27-2 (DECIDED): the PWA subset is not claimed, so the approved list is
 * empty for FIRST_SCHOOL_PORTAL_V1 and every advertised journey is a finding.
 */
export function pwaClaimedJourneys(manifest: string): string[] {
  const m = JSON.parse(manifest) as {
    shortcuts?: { url?: string }[];
    share_target?: { action?: string };
  };
  const claimed = (m.shortcuts ?? [])
    .map((s) => s.url)
    .filter((u): u is string => typeof u === 'string');
  if (m.share_target?.action) claimed.push(`share:${m.share_target.action}`);
  return claimed;
}

const CACHE_WRITE =
  /\b(?:caches\s*\.\s*open|cache\s*\.\s*(?:put|add|addAll))\s*\(/;

/** Shipped scripts that open or write a Cache Storage cache (O-27-2: none). */
export function serviceWorkerCacheWriters(
  files: readonly RepoSourceFile[],
): string[] {
  return files.filter((f) => CACHE_WRITE.test(f.content)).map((f) => f.path);
}

export const PWA_APPROVED_JOURNEYS: readonly string[] = [];

export function pwaDescriptor(
  manifest: string,
  shippedScripts: readonly RepoSourceFile[],
): PwaSurfaceDescriptor {
  return {
    kind: 'pwa',
    claimedJourneys: pwaClaimedJourneys(manifest),
    approvedJourneys: PWA_APPROVED_JOURNEYS,
    serviceWorkerCachedRoutes: serviceWorkerCacheWriters(shippedScripts),
  };
}

export function surfaceDescriptors(
  s: RepoSurfaceSnapshot,
): SurfaceDescriptor[] {
  return [
    marketingDescriptor(s.marketingPages),
    portalDescriptor(s.portalPackageJson),
    nativeDescriptor(s.flutterTopLevelEntries, s.pubspec, s.dartSources),
    pwaDescriptor(s.pwaManifest, [
      ...s.portalPublicScripts,
      ...s.portalSources,
    ]),
  ];
}

/** Portal page modules that render through MUI (FR-005 admin flows). */
export function portalMuiPages(s: RepoSurfaceSnapshot): string[] {
  return s.portalSources
    .filter(
      (f) =>
        /^apps\/portal\/src\/pages\/.+\.tsx$/.test(f.path) &&
        /from\s+['"]@mui\/material(?:\/[\w-]+)?['"]/.test(f.content),
    )
    .map((f) => f.path);
}

// ----------------------------------------------------------------- ratchet

export interface SurfaceRepoBaseline {
  readonly schema: 'surface-repo-conformance-baseline/v1';
  /** Grandfathered portal paths with Tailwind findings (FR-007). */
  readonly tailwindPaths: readonly string[];
  /** Grandfathered portal paths with direct provider clients (FR-009, CLAUDE.md rule 3). */
  readonly providerClientPaths: readonly string[];
  /** Grandfathered native Dart paths with direct provider business calls (FR-009). */
  readonly nativeProviderPaths: readonly string[];
  /** Grandfathered surface-inspection findings `reason|subject` (FR-005). */
  readonly surfaceFindings: readonly string[];
  /** Grandfathered contract findings `reason|subject` (FR-011). */
  readonly contractFindings: readonly string[];
  /** Reviewed digest per projection tree; any byte change must be re-reviewed. */
  readonly projectionTreeDigests: Readonly<
    Partial<Record<ProjectionLanguage, string>>
  >;
}

export function loadBaseline(
  path: string = join(__dirname, 'surface-repo-conformance.baseline.json'),
): SurfaceRepoBaseline {
  const raw = JSON.parse(readFileSync(path, 'utf8')) as SurfaceRepoBaseline;
  if (raw.schema !== 'surface-repo-conformance-baseline/v1') {
    throw new Error('surface-repo-conformance: unknown baseline schema');
  }
  return raw;
}

export interface RatchetVerdict {
  /** Observed but not grandfathered: each one fails. */
  readonly newFindings: readonly string[];
  /** Grandfathered but no longer observed: remove from the baseline (shrink-only). */
  readonly staleBaseline: readonly string[];
  readonly grandfathered: readonly string[];
}

export function ratchet(
  observed: readonly string[],
  baseline: readonly string[],
): RatchetVerdict {
  const seen = new Set(observed);
  const base = new Set(baseline);
  return {
    newFindings: [...seen].filter((k) => !base.has(k)).sort(),
    staleBaseline: [...base].filter((k) => !seen.has(k)).sort(),
    grandfathered: [...seen].filter((k) => base.has(k)).sort(),
  };
}

export const findingKey = (f: SurfaceContractFinding): string =>
  `${f.reason}|${f.subject}`;

/** Path part of a scanner subject `<path>:<label>`. */
export const subjectPath = (f: SurfaceContractFinding): string =>
  f.subject.split(':')[0];

const uniqueSorted = (xs: readonly string[]): string[] =>
  [...new Set(xs)].sort();

// ------------------------------------------------------------- row checks

/** FR-006 / FR-007 / US-35.2: the existing structural review over the real tree. */
export function checkStructuralBoundaries(
  s: RepoSurfaceSnapshot,
  baseline: SurfaceRepoBaseline,
): {
  review: ReturnType<typeof runStructuralReview>;
  tailwind: RatchetVerdict;
} {
  const webSources = [...s.portalSources, ...s.marketingSources];
  const review = runStructuralReview({
    flutterTopLevelEntries: s.flutterTopLevelEntries,
    pubspec: s.pubspec,
    dartSources: s.dartSources,
    webSources,
    tailwindBaseline: baseline.tailwindPaths,
  });
  const tailwindPaths = review.grandfathered.map(subjectPath);
  const failingTailwind = review.findings
    .filter((f) => f.reason === 'surface_tailwind_forbidden')
    .map(subjectPath);
  const tailwind = ratchet(
    uniqueSorted([...tailwindPaths, ...failingTailwind]),
    baseline.tailwindPaths,
  );
  return { review, tailwind };
}

/** FR-005: every built surface inspected through inspectSurfaceSet. */
export function checkSurfaceTechnology(
  s: RepoSurfaceSnapshot,
  baseline: SurfaceRepoBaseline,
): {
  bySurface: ReturnType<typeof inspectSurfaceSet>['bySurface'];
  verdict: RatchetVerdict;
  muiPages: string[];
} {
  const { bySurface } = inspectSurfaceSet(surfaceDescriptors(s), [
    'marketing',
    'portal',
    'native',
    'pwa',
  ]);
  const observed = Object.values(bySurface)
    .flatMap((f) => f ?? [])
    .map(findingKey);
  return {
    bySurface,
    verdict: ratchet(uniqueSorted(observed), baseline.surfaceFindings),
    muiPages: portalMuiPages(s),
  };
}

/**
 * Dart receivers that address the provider SDK directly for business data.
 * Provider Auth (`.auth.`) is the one admitted native provider path (FR-009).
 */
const DART_PROVIDER_BUSINESS =
  /\b(?:supabase|Supabase\.instance\.client|_?supabaseClient|_?supabase)\s*\.\s*(from|rpc|channel|functions|storage|realtime)\b/;

export function scanDartForProviderBusinessCalls(
  file: RepoSourceFile,
): SurfaceContractFinding[] {
  const m = DART_PROVIDER_BUSINESS.exec(file.content);
  return m
    ? [
        {
          reason: 'provider_business_call_forbidden',
          subject: `${file.path}:${m[1]}`,
        },
      ]
    : [];
}

/** FR-009: no shipped client source reaches provider business APIs directly. */
export function checkCredentialPaths(
  s: RepoSurfaceSnapshot,
  baseline: SurfaceRepoBaseline,
): {
  portal: RatchetVerdict;
  marketing: readonly SurfaceContractFinding[];
  native: RatchetVerdict;
  portalUsesSharedApi: boolean;
} {
  const portalFindings = s.portalSources.flatMap((f) =>
    scanPortalSourceForProviderClients(f.path, f.content),
  );
  const split = applyBoundaryBaseline(
    portalFindings,
    baseline.providerClientPaths,
  );
  const portal = ratchet(
    uniqueSorted([...split.failing, ...split.grandfathered].map(subjectPath)),
    baseline.providerClientPaths,
  );
  const marketing = s.marketingSources.flatMap((f) =>
    scanPortalSourceForProviderClients(f.path, f.content),
  );
  const native = ratchet(
    uniqueSorted(
      s.dartSources.flatMap(scanDartForProviderBusinessCalls).map(subjectPath),
    ),
    baseline.nativeProviderPaths,
  );
  const portalUsesSharedApi = s.portalSources.some((f) =>
    /from\s+['"]@brightpath\/shared\/api['"]/.test(f.content),
  );
  return { portal, marketing, native, portalUsesSharedApi };
}

/** Sentinel for a reproduction that this read-only check cannot perform. */
export const UNREPRODUCED = 'unreproduced';
export const UNRECORDED = 'unrecorded';

/**
 * FR-011 / US-35.4 in repository mode. The fresh `swagger:export` digest is
 * the openapi-freshness CI gate's evidence; here the checked-in document is
 * the reference, so the verdict asks whether every projection RECORDS that
 * exact digest and the pinned generator version. A projection that records
 * no source digest, no generator manifest, or no reproduction receipt yields
 * a finding (deny by default), never an inferred match.
 */
export function freshnessInputFromSnapshot(
  s: RepoSurfaceSnapshot,
): FreshnessInput {
  const projections: ProjectionRecord[] = s.projections
    .filter((p) => p.generatorVersion !== null)
    .map((p) => {
      const pin = s.generatorPins.find((g) => g.language === p.language);
      return {
        language: p.language,
        sourceOpenapiDigest: p.recordedSourceOpenapiDigest ?? UNRECORDED,
        generator: pin && pin.target === p.root ? pin.generator : UNRECORDED,
        generatorVersion: p.generatorVersion ?? UNRECORDED,
        checkedInDigest: p.checkedInTreeDigest ?? UNRECORDED,
        reproducedDigest: UNREPRODUCED,
      };
    });
  return {
    checkedInOpenapiDigest: s.openapiDigest,
    exportedOpenapiDigest: s.openapiDigest,
    projections,
    pins: s.generatorPins.map(({ language, generator, version }) => ({
      language,
      generator,
      version,
    })),
  };
}

export function checkContractSymmetry(
  s: RepoSurfaceSnapshot,
  baseline: SurfaceRepoBaseline,
): {
  findings: readonly SurfaceContractFinding[];
  verdict: RatchetVerdict;
  treeDrift: readonly string[];
} {
  const { findings } = evaluateContractFreshness(freshnessInputFromSnapshot(s));
  const verdict = ratchet(
    uniqueSorted(findings.map(findingKey)),
    baseline.contractFindings,
  );
  const treeDrift: string[] = [];
  for (const p of s.projections) {
    const pinned = baseline.projectionTreeDigests[p.language];
    if (pinned === undefined && p.checkedInTreeDigest === null) continue;
    if (pinned !== p.checkedInTreeDigest) {
      treeDrift.push(
        `${p.language}: reviewed ${pinned ?? 'none'} observed ${p.checkedInTreeDigest ?? 'none'}`,
      );
    }
  }
  return { findings, verdict, treeDrift };
}

// ------------------------------------------------------------------ FR-008

export interface AccessibilityEvidenceEntry {
  readonly surface: 'web' | 'native';
  readonly suite: string;
  readonly path: string;
  /** Cases the file declares (declared, not executed). */
  readonly declaredCases: number;
}

/** Evidence files for each surface; distinct toolchains, distinct paths. */
export const ACCESSIBILITY_EVIDENCE: readonly Omit<
  AccessibilityEvidenceEntry,
  'declaredCases'
>[] = [
  {
    surface: 'web',
    suite: 'playwright-axe',
    path: 'apps/portal/e2e/accessibility.spec.ts',
  },
  {
    surface: 'native',
    suite: 'flutter-semantics',
    path: 'apps/flutter/test/accessibility/native_semantics_fr008_test.dart',
  },
];

const DECLARED_CASE: Readonly<Record<'web' | 'native', RegExp>> = {
  web: /\btest\s*\(\s*['"`]/g,
  native: /\btestWidgets\s*\(\s*['"`]/g,
};

export function collectAccessibilityEvidence(
  root: string,
): AccessibilityEvidenceEntry[] {
  return ACCESSIBILITY_EVIDENCE.map((e) => {
    const content = readOptional(root, e.path) ?? '';
    return {
      ...e,
      declaredCases: (content.match(DECLARED_CASE[e.surface]) ?? []).length,
    };
  });
}

/**
 * Projects evidence entries onto AccessibilityRun records for
 * reportAccessibility. `passed` comes from the surface's own executed run
 * (the caller supplies it); a declaration alone is never a pass.
 */
export function accessibilityRuns(
  entries: readonly AccessibilityEvidenceEntry[],
  passedBySurface: Readonly<Partial<Record<'web' | 'native', boolean>>>,
): AccessibilityRun[] {
  return entries
    .filter((e) => passedBySurface[e.surface] !== undefined)
    .map((e) => ({
      surface: e.surface,
      suite: e.suite,
      passed: passedBySurface[e.surface] === true,
      casesRun: e.declaredCases,
    }));
}

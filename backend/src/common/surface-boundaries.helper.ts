/**
 * BPA-SURFACE-CONTRACTS D3 - structural surface boundaries (US-35.2).
 *
 * FR-006 a WebView-based native shell or a desktop Flutter target fails
 *        structural review; desktop users are served by the portal/PWA.
 * FR-007 new web screens use MUI v7 and never add Tailwind; portal or MUI UI is
 *        never embedded in Flutter; Flutter never gains a desktop target; each
 *        violation fails a structural check.
 *
 * CLAUDE.md rule 2: Flutter targets iOS and Android phones only. Every other
 * Flutter platform folder (windows, macos, linux, web) is therefore a
 * forbidden target. Pure scanners over file paths and contents; the caller
 * walks the repository. Grandfathered portal Tailwind debt is a ratchet
 * baseline (path list) - a finding in a path outside the baseline fails.
 */
import {
  type SurfaceContractFinding,
  finding,
} from './graph-surface-contracts-policy-helper';

export const NATIVE_ALLOWED_PLATFORMS: readonly string[] = ['android', 'ios'];
const FLUTTER_PLATFORM_FOLDERS = [
  'android',
  'ios',
  'windows',
  'macos',
  'linux',
  'web',
];

const WEBVIEW_PACKAGES = [
  'webview_flutter',
  'flutter_inappwebview',
  'flutter_webview_plugin',
  'webview_windows',
  'desktop_webview_window',
];

export function isWebViewPackage(name: string): boolean {
  const n = name.trim().toLowerCase();
  return WEBVIEW_PACKAGES.includes(n) || /(^|_)webview(_|$)/.test(n);
}

// ------------------------------------------------------------ FR-006 / 007

/**
 * Flutter project top-level entries (relative to apps/flutter). A platform
 * folder other than android/ios is a forbidden target.
 */
export function scanFlutterTargets(
  topLevelEntries: readonly string[],
): SurfaceContractFinding[] {
  return topLevelEntries
    .map((e) => e.replace(/\/+$/, ''))
    .filter(
      (e) =>
        FLUTTER_PLATFORM_FOLDERS.includes(e) &&
        !NATIVE_ALLOWED_PLATFORMS.includes(e),
    )
    .map((e) => finding('surface_target_forbidden', `apps/flutter/${e}`));
}

/** Dependency names declared under dependencies/dev_dependencies in pubspec. */
export function extractPubspecDependencies(pubspec: string): string[] {
  const names: string[] = [];
  let inDeps = false;
  for (const raw of pubspec.split(/\r?\n/)) {
    if (/^\S/.test(raw)) {
      inDeps =
        /^(dependencies|dev_dependencies|dependency_overrides):\s*$/.test(raw);
      continue;
    }
    if (!inDeps) continue;
    const m = /^ {2}([A-Za-z0-9_]+):/.exec(raw);
    if (m) names.push(m[1]);
  }
  return names;
}

export function scanPubspecForWebView(
  pubspec: string,
): SurfaceContractFinding[] {
  return extractPubspecDependencies(pubspec)
    .filter(isWebViewPackage)
    .map((d) => finding('surface_webview_forbidden', `pubspec:${d}`));
}

const EMBEDDED_WEB_PATTERNS: readonly { re: RegExp; label: string }[] = [
  {
    re: /import\s+['"]package:(?:webview_flutter|flutter_inappwebview|flutter_webview_plugin)\//,
    label: 'webview-import',
  },
  {
    re: /\b(?:WebViewWidget|WebViewController|InAppWebView|WebviewScaffold)\b/,
    label: 'webview-widget',
  },
  { re: /\bHtmlElementView\b/, label: 'html-element-view' },
  { re: /import\s+['"]dart:html['"]/, label: 'dart-html' },
  { re: /import\s+['"]package:web\/web\.dart['"]/, label: 'package-web' },
];

/** Dart source that embeds web/portal UI instead of native widgets. */
export function scanDartForEmbeddedPortal(
  path: string,
  content: string,
): SurfaceContractFinding[] {
  const out: SurfaceContractFinding[] = [];
  for (const p of EMBEDDED_WEB_PATTERNS) {
    if (p.re.test(content)) {
      out.push(
        finding('surface_embedded_portal_forbidden', `${path}:${p.label}`),
      );
    }
  }
  return out;
}

// ------------------------------------------------------------------ Tailwind

const TAILWIND_SOURCE_PATTERNS: readonly { re: RegExp; label: string }[] = [
  {
    re: /@tailwind\s+(?:base|components|utilities)/,
    label: 'tailwind-directive',
  },
  { re: /@import\s+['"]tailwindcss/, label: 'tailwind-import' },
  {
    re: /from\s+['"](?:tailwindcss|tailwind-merge|@tailwindcss\/[\w-]+)['"]/,
    label: 'tailwind-module',
  },
  { re: /require\(\s*['"]tailwindcss['"]\s*\)/, label: 'tailwind-require' },
];

/** Utility tokens that only make sense as Tailwind classes. */
const TAILWIND_UTILITY =
  /^(?:-?[mp][xytrbl]?-\d+(?:\.\d+)?|(?:text|bg|border|ring|from|to|via)-(?:[a-z]+)-\d{2,3}|(?:w|h|min-w|min-h|max-w|max-h)-(?:\d+|full|screen)|rounded(?:-(?:sm|md|lg|xl|2xl|3xl|full|none))?|flex|grid|gap-\d+|items-(?:center|start|end)|justify-(?:center|between|start|end)|(?:sm|md|lg|xl|2xl|hover|focus|dark):\S+)$/;

function classAttributeValues(content: string): string[] {
  const values: string[] = [];
  const re = /className\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*`([^`]*)`\s*\})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null)
    values.push(m[1] ?? m[2] ?? m[3] ?? '');
  return values;
}

/**
 * FR-007: Tailwind in a web source file. Two utility tokens in one className
 * are required before a class string counts, so a lone semantic `flex` or
 * `grid` class name does not trip the check.
 */
export function scanWebSourceForTailwind(
  path: string,
  content: string,
): SurfaceContractFinding[] {
  const out: SurfaceContractFinding[] = [];
  for (const p of TAILWIND_SOURCE_PATTERNS) {
    if (p.re.test(content)) {
      out.push(finding('surface_tailwind_forbidden', `${path}:${p.label}`));
    }
  }
  for (const value of classAttributeValues(content)) {
    const hits = value.split(/\s+/).filter((t) => TAILWIND_UTILITY.test(t));
    if (hits.length >= 2) {
      out.push(
        finding('surface_tailwind_forbidden', `${path}:class:${hits[0]}`),
      );
      break;
    }
  }
  return out;
}

/**
 * Ratchet: grandfathered paths (the existing portal baseline) are reported but
 * never fail; any finding in another path fails. The baseline only shrinks.
 */
export function applyBoundaryBaseline(
  findings: readonly SurfaceContractFinding[],
  grandfatheredPaths: readonly string[],
): {
  failing: SurfaceContractFinding[];
  grandfathered: SurfaceContractFinding[];
} {
  const base = new Set(grandfatheredPaths);
  const failing: SurfaceContractFinding[] = [];
  const grandfathered: SurfaceContractFinding[] = [];
  for (const f of findings) {
    const path = f.subject.split(':')[0];
    (base.has(path) ? grandfathered : failing).push(f);
  }
  return { failing, grandfathered };
}

export interface StructuralReviewInput {
  readonly flutterTopLevelEntries: readonly string[];
  readonly pubspec: string;
  readonly dartSources: readonly { path: string; content: string }[];
  readonly webSources: readonly { path: string; content: string }[];
  readonly tailwindBaseline: readonly string[];
}

/** One structural review over all three boundary checks (US-35.2). */
export function runStructuralReview(input: StructuralReviewInput): {
  passes: boolean;
  findings: readonly SurfaceContractFinding[];
  grandfathered: readonly SurfaceContractFinding[];
} {
  const tailwind = applyBoundaryBaseline(
    input.webSources.flatMap((s) =>
      scanWebSourceForTailwind(s.path, s.content),
    ),
    input.tailwindBaseline,
  );
  const findings = [
    ...scanFlutterTargets(input.flutterTopLevelEntries),
    ...scanPubspecForWebView(input.pubspec),
    ...input.dartSources.flatMap((s) =>
      scanDartForEmbeddedPortal(s.path, s.content),
    ),
    ...tailwind.failing,
  ];
  return {
    passes: findings.length === 0,
    findings,
    grandfathered: tailwind.grandfathered,
  };
}

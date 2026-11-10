/**
 * BPA-SURFACE-CONTRACTS D3 - built-surface inspection (US-35.2).
 *
 * FR-005 each built surface is inspected: marketing renders public SSR/SSG
 *        pages, the portal renders administrative MUI v7 flows, Flutter
 *        packages phone-native widgets, and the PWA claims only its selected
 *        supplemental journey subset.
 * FR-008 native and web accessibility are tested separately; passing one never
 *        satisfies the other.
 *
 * Pure: a build step extracts a descriptor (route render modes from the Next
 * build manifest, resolved UI libraries from the portal lockfile, Flutter
 * platforms and dependencies from pubspec/project folders, PWA claims from the
 * web manifest and profile) and this module returns the verdict. For
 * FIRST_SCHOOL_PORTAL_V1 the PWA subset is not claimed (decision O-27-2), so a
 * caller passes an empty approved journey list and any claim fails.
 */
import {
  type SurfaceContractFinding,
  finding,
} from './graph-surface-contracts-policy-helper';
import {
  NATIVE_ALLOWED_PLATFORMS,
  isWebViewPackage,
} from './surface-boundaries.helper';

export type SurfaceKind = 'marketing' | 'portal' | 'native' | 'pwa';

export interface MarketingSurfaceDescriptor {
  readonly kind: 'marketing';
  readonly publicRoutes: readonly {
    path: string;
    renderMode: 'ssr' | 'ssg' | 'csr';
  }[];
}

export interface PortalSurfaceDescriptor {
  readonly kind: 'portal';
  /** Resolved packages: name -> exact version from the lockfile. */
  readonly uiPackages: Readonly<Record<string, string>>;
}

export interface NativeSurfaceDescriptor {
  readonly kind: 'native';
  readonly platforms: readonly string[];
  readonly dependencies: readonly string[];
  /** True when the packaged UI is built from Flutter widgets (not a web shell). */
  readonly flutterWidgetTree: boolean;
}

export interface PwaSurfaceDescriptor {
  readonly kind: 'pwa';
  readonly claimedJourneys: readonly string[];
  readonly approvedJourneys: readonly string[];
  /** Routes a service worker caches or intercepts (O-27-2: must be empty). */
  readonly serviceWorkerCachedRoutes: readonly string[];
}

export type SurfaceDescriptor =
  | MarketingSurfaceDescriptor
  | PortalSurfaceDescriptor
  | NativeSurfaceDescriptor
  | PwaSurfaceDescriptor;

const MUI_PACKAGE = '@mui/material';
const MUI_MAJOR = 7;
const TAILWIND_PACKAGES = [
  'tailwindcss',
  '@tailwindcss/postcss',
  '@tailwindcss/vite',
];

function majorOf(version: string): number | null {
  const m = /^[~^]?(\d+)\./.exec(version.trim());
  return m ? Number(m[1]) : null;
}

export function inspectBuiltSurface(surface: SurfaceDescriptor): {
  passes: boolean;
  findings: readonly SurfaceContractFinding[];
} {
  const out: SurfaceContractFinding[] = [];
  switch (surface.kind) {
    case 'marketing':
      if (surface.publicRoutes.length === 0) {
        out.push(
          finding('surface_technology_mismatch', 'marketing:no-public-routes'),
        );
      }
      for (const route of surface.publicRoutes) {
        if (route.renderMode !== 'ssr' && route.renderMode !== 'ssg') {
          out.push(
            finding('surface_render_mode_forbidden', `marketing:${route.path}`),
          );
        }
      }
      break;
    case 'portal': {
      const mui = surface.uiPackages[MUI_PACKAGE];
      if (mui === undefined || majorOf(mui) !== MUI_MAJOR) {
        out.push(
          finding(
            'surface_technology_mismatch',
            `portal:${MUI_PACKAGE}@${mui ?? 'absent'}`,
          ),
        );
      }
      for (const pkg of TAILWIND_PACKAGES) {
        if (surface.uiPackages[pkg] !== undefined) {
          out.push(finding('surface_tailwind_forbidden', `portal:${pkg}`));
        }
      }
      break;
    }
    case 'native':
      if (!surface.flutterWidgetTree) {
        out.push(
          finding('surface_technology_mismatch', 'native:not-flutter-widgets'),
        );
      }
      for (const p of surface.platforms) {
        if (!NATIVE_ALLOWED_PLATFORMS.includes(p)) {
          out.push(finding('surface_target_forbidden', `native:${p}`));
        }
      }
      for (const dep of surface.dependencies) {
        if (isWebViewPackage(dep)) {
          out.push(finding('surface_webview_forbidden', `native:${dep}`));
        }
      }
      break;
    case 'pwa':
      for (const j of surface.claimedJourneys) {
        if (!surface.approvedJourneys.includes(j)) {
          out.push(finding('surface_journey_unapproved', `pwa:${j}`));
        }
      }
      for (const route of surface.serviceWorkerCachedRoutes) {
        out.push(
          finding('surface_journey_unapproved', `pwa:sw-cache:${route}`),
        );
      }
      break;
  }
  return { passes: out.length === 0, findings: out };
}

/** Inspects every surface; a surface absent from the set is reported as such. */
export function inspectSurfaceSet(
  surfaces: readonly SurfaceDescriptor[],
  requiredKinds: readonly SurfaceKind[],
): {
  passes: boolean;
  bySurface: Readonly<
    Partial<Record<SurfaceKind, readonly SurfaceContractFinding[]>>
  >;
} {
  const bySurface: Partial<Record<SurfaceKind, SurfaceContractFinding[]>> = {};
  for (const kind of requiredKinds) {
    const s = surfaces.find((x) => x.kind === kind);
    bySurface[kind] = s
      ? [...inspectBuiltSurface(s).findings]
      : [finding('surface_technology_mismatch', `${kind}:not-inspected`)];
  }
  const passes = Object.values(bySurface).every((f) => (f ?? []).length === 0);
  return { passes, bySurface };
}

// ------------------------------------------------------------------ FR-008

export interface AccessibilityRun {
  readonly surface: 'web' | 'native';
  readonly suite: string; // e.g. playwright-axe, flutter-semantics
  readonly passed: boolean;
  readonly casesRun: number;
}

const WEB_SUITES = /^(?:playwright|axe|vitest|jest-axe|pa11y)/i;
const NATIVE_SUITES = /^(?:flutter|semantics|integration_test)/i;

export interface AccessibilityReport {
  readonly web: 'pass' | 'fail' | 'missing';
  readonly native: 'pass' | 'fail' | 'missing' | 'not_applicable';
  readonly findings: readonly SurfaceContractFinding[];
}

/**
 * FR-008: reports web and native results separately. A run counts only for
 * the surface whose toolchain produced it, an empty run (0 cases) is missing,
 * and native is not_applicable only with an explicit N/A receipt.
 */
export function reportAccessibility(
  runs: readonly AccessibilityRun[],
  nativeNaReceipt?: string,
): AccessibilityReport {
  const out: SurfaceContractFinding[] = [];
  const statusFor = (
    surface: 'web' | 'native',
    pattern: RegExp,
  ): 'pass' | 'fail' | 'missing' => {
    const own = runs.filter(
      (r) => r.surface === surface && pattern.test(r.suite) && r.casesRun > 0,
    );
    if (own.length === 0) return 'missing';
    return own.every((r) => r.passed) ? 'pass' : 'fail';
  };
  const web = statusFor('web', WEB_SUITES);
  if (web !== 'pass')
    out.push(finding('accessibility_evidence_missing', `web:${web}`));
  let native: AccessibilityReport['native'];
  if (nativeNaReceipt && /^N\/A:\S+$/.test(nativeNaReceipt)) {
    native = 'not_applicable';
  } else {
    native = statusFor('native', NATIVE_SUITES);
    if (native !== 'pass') {
      out.push(finding('accessibility_evidence_missing', `native:${native}`));
    }
  }
  return { web, native, findings: out };
}

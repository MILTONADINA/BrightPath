// Feature 35 rows FR-005, FR-008 (US-35.2 built-surface inspection).
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  type SurfaceDescriptor,
  inspectBuiltSurface,
  inspectSurfaceSet,
  reportAccessibility,
} from './surface-structure.helper';

const GOOD: SurfaceDescriptor[] = [
  {
    kind: 'marketing',
    publicRoutes: [
      { path: '/pricing', renderMode: 'ssg' },
      { path: '/contact', renderMode: 'ssr' },
    ],
  },
  { kind: 'portal', uiPackages: { '@mui/material': '7.1.0', react: '18.3.1' } },
  {
    kind: 'native',
    platforms: ['android', 'ios'],
    dependencies: ['drift', 'flutter_secure_storage'],
    flutterWidgetTree: true,
  },
  {
    kind: 'pwa',
    claimedJourneys: [],
    approvedJourneys: [],
    serviceWorkerCachedRoutes: [],
  },
];

describe('BPA-SURFACE-CONTRACTS D3', () => {
  it('BP-BLUEPRINT-0003-AC-001: each built surface is inspected for its assigned technology', () => {
    const all = inspectSurfaceSet(GOOD, [
      'marketing',
      'portal',
      'native',
      'pwa',
    ]);
    expect(all.passes).toBe(true);

    const webview = inspectBuiltSurface({
      kind: 'native',
      platforms: ['android', 'ios'],
      dependencies: ['webview_flutter'],
      flutterWidgetTree: true,
    });
    expect(webview.findings.map((f) => f.reason)).toEqual([
      'surface_webview_forbidden',
    ]);

    const desktop = inspectBuiltSurface({
      kind: 'native',
      platforms: ['android', 'ios', 'macos', 'windows'],
      dependencies: [],
      flutterWidgetTree: true,
    });
    expect(desktop.findings.map((f) => f.subject)).toEqual([
      'native:macos',
      'native:windows',
    ]);
  });
});

describe('FR-005 per-surface technology inspection', () => {
  it('fails CSR marketing pages, a non-v7 MUI portal, a shell app and an unapproved PWA claim', () => {
    expect(
      inspectBuiltSurface({
        kind: 'marketing',
        publicRoutes: [{ path: '/', renderMode: 'csr' }],
      }).findings[0].reason,
    ).toBe('surface_render_mode_forbidden');
    expect(
      inspectBuiltSurface({ kind: 'marketing', publicRoutes: [] }).passes,
    ).toBe(false);
    expect(
      inspectBuiltSurface({
        kind: 'portal',
        uiPackages: { '@mui/material': '^6.4.0' },
      }).findings[0].reason,
    ).toBe('surface_technology_mismatch');
    expect(
      inspectBuiltSurface({
        kind: 'portal',
        uiPackages: { '@mui/material': '7.0.0', tailwindcss: '4.0.0' },
      }).findings[0].reason,
    ).toBe('surface_tailwind_forbidden');
    expect(
      inspectBuiltSurface({
        kind: 'native',
        platforms: ['android'],
        dependencies: [],
        flutterWidgetTree: false,
      }).passes,
    ).toBe(false);
    const pwa = inspectBuiltSurface({
      kind: 'pwa',
      claimedJourneys: ['attendance'],
      approvedJourneys: [],
      serviceWorkerCachedRoutes: ['/portal'],
    });
    expect(pwa.findings.map((f) => f.subject)).toEqual([
      'pwa:attendance',
      'pwa:sw-cache:/portal',
    ]);
  });

  it('reports an uninspected required surface instead of passing silently', () => {
    const v = inspectSurfaceSet(
      GOOD.filter((s) => s.kind !== 'native'),
      ['marketing', 'portal', 'native'],
    );
    expect(v.passes).toBe(false);
    expect(v.bySurface.native?.[0].subject).toBe('native:not-inspected');
  });
});

describe('FR-008 native and web accessibility are tested separately', () => {
  it('a passing web run never satisfies native, and empty runs count as missing', () => {
    const webOnly = reportAccessibility([
      { surface: 'web', suite: 'playwright-axe', passed: true, casesRun: 12 },
    ]);
    expect(webOnly.web).toBe('pass');
    expect(webOnly.native).toBe('missing');
    expect(webOnly.findings.map((f) => f.subject)).toEqual(['native:missing']);

    const mislabelled = reportAccessibility([
      { surface: 'web', suite: 'playwright-axe', passed: true, casesRun: 3 },
      { surface: 'native', suite: 'playwright-axe', passed: true, casesRun: 3 },
    ]);
    expect(mislabelled.native).toBe('missing');

    const empty = reportAccessibility([
      { surface: 'web', suite: 'playwright-axe', passed: true, casesRun: 0 },
      {
        surface: 'native',
        suite: 'flutter-semantics',
        passed: false,
        casesRun: 4,
      },
    ]);
    expect(empty).toMatchObject({ web: 'missing', native: 'fail' });

    const na = reportAccessibility(
      [{ surface: 'web', suite: 'axe', passed: true, casesRun: 1 }],
      'N/A:FIRST_SCHOOL_PORTAL_V1-native',
    );
    expect(na).toMatchObject({
      web: 'pass',
      native: 'not_applicable',
      findings: [],
    });
    expect(
      reportAccessibility(
        [{ surface: 'web', suite: 'axe', passed: true, casesRun: 1 }],
        'not a receipt',
      ).native,
    ).toBe('missing');
  });
});

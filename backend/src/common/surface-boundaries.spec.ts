// Feature 35 rows US-35.2, FR-006, FR-007 (structural surface boundaries).
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  applyBoundaryBaseline,
  extractPubspecDependencies,
  isWebViewPackage,
  runStructuralReview,
  scanDartForEmbeddedPortal,
  scanFlutterTargets,
  scanPubspecForWebView,
  scanWebSourceForTailwind,
} from './surface-boundaries.helper';

const PUBSPEC = [
  'name: brightpath',
  'dependencies:',
  '  flutter:',
  '    sdk: flutter',
  '  drift: ^2.20.0',
  'dev_dependencies:',
  '  flutter_test:',
  '    sdk: flutter',
  'flutter:',
  '  uses-material-design: true',
].join('\n');

const MUI_SCREEN = `import Box from '@mui/material/Box';\nexport const Screen = () => <Box sx={{ p: 2 }} className="screen-root">ok</Box>;`;
const TAILWIND_SCREEN = `export const Screen = () => <div className="flex items-center p-4 bg-blue-500">x</div>;`;
const NATIVE_SCREEN = `import 'package:flutter/material.dart';\nclass A extends StatelessWidget { Widget build(c) => const Text('a'); }`;
const EMBED_SCREEN = `import 'package:webview_flutter/webview_flutter.dart';\nfinal w = WebViewWidget(controller: c);`;

const clean = {
  flutterTopLevelEntries: ['android', 'ios', 'lib', 'test', 'pubspec.yaml'],
  pubspec: PUBSPEC,
  dartSources: [{ path: 'apps/flutter/lib/a.dart', content: NATIVE_SCREEN }],
  webSources: [{ path: 'apps/portal/src/pages/New.tsx', content: MUI_SCREEN }],
  tailwindBaseline: [],
};

describe('BPA-SURFACE-CONTRACTS D3', () => {
  it('BP-BLUEPRINT-0006-AC-001: Tailwind, embedded portal UI or a desktop target fails structural review', () => {
    expect(runStructuralReview(clean).passes).toBe(true);

    const tailwind = runStructuralReview({
      ...clean,
      webSources: [
        { path: 'apps/portal/src/pages/New.tsx', content: TAILWIND_SCREEN },
      ],
    });
    expect(tailwind.passes).toBe(false);
    expect(tailwind.findings.map((f) => f.reason)).toEqual([
      'surface_tailwind_forbidden',
    ]);

    const embedded = runStructuralReview({
      ...clean,
      dartSources: [
        { path: 'apps/flutter/lib/portal.dart', content: EMBED_SCREEN },
      ],
    });
    expect(embedded.findings.map((f) => f.reason)).toEqual([
      'surface_embedded_portal_forbidden',
      'surface_embedded_portal_forbidden',
    ]);

    const desktop = runStructuralReview({
      ...clean,
      flutterTopLevelEntries: [...clean.flutterTopLevelEntries, 'macos'],
    });
    expect(desktop.findings).toEqual([
      { reason: 'surface_target_forbidden', subject: 'apps/flutter/macos' },
    ]);
  });
});

describe('FR-006 WebView shell or desktop Flutter target fails structural review', () => {
  it('flags every non-phone platform folder and webview dependency', () => {
    expect(
      scanFlutterTargets([
        'android',
        'ios',
        'windows/',
        'linux',
        'web',
        'lib',
      ]).map((f) => f.subject),
    ).toEqual([
      'apps/flutter/windows',
      'apps/flutter/linux',
      'apps/flutter/web',
    ]);
    const pub = `${PUBSPEC.replace('  drift: ^2.20.0', '  drift: ^2.20.0\n  flutter_inappwebview: ^6.0.0')}`;
    expect(extractPubspecDependencies(pub)).toContain('flutter_inappwebview');
    expect(scanPubspecForWebView(pub)).toEqual([
      {
        reason: 'surface_webview_forbidden',
        subject: 'pubspec:flutter_inappwebview',
      },
    ]);
    expect(scanPubspecForWebView(PUBSPEC)).toEqual([]);
    expect(isWebViewPackage('webview_flutter')).toBe(true);
    expect(isWebViewPackage('drift')).toBe(false);
  });
});

describe('FR-007 MUI only on web, no portal UI in Flutter, Tailwind ratchet', () => {
  it('detects tailwind directives and modules, ignores single semantic class names', () => {
    expect(
      scanWebSourceForTailwind('a.css', '@tailwind utilities;')[0].subject,
    ).toBe('a.css:tailwind-directive');
    expect(
      scanWebSourceForTailwind(
        'b.tsx',
        "import { twMerge } from 'tailwind-merge';",
      )[0].subject,
    ).toBe('b.tsx:tailwind-module');
    expect(
      scanWebSourceForTailwind('c.tsx', '<div className="flex">x</div>'),
    ).toEqual([]);
    expect(scanWebSourceForTailwind('d.tsx', MUI_SCREEN)).toEqual([]);
  });

  it('detects dart:html and HtmlElementView embedding', () => {
    const src = `import 'dart:html';\nfinal v = HtmlElementView(viewType: 'portal');`;
    expect(
      scanDartForEmbeddedPortal('x.dart', src).map((f) => f.subject),
    ).toEqual(['x.dart:html-element-view', 'x.dart:dart-html']);
    expect(scanDartForEmbeddedPortal('y.dart', NATIVE_SCREEN)).toEqual([]);
  });

  it('grandfathers only baseline paths; new paths fail', () => {
    const findings = [
      ...scanWebSourceForTailwind('apps/portal/src/old.tsx', TAILWIND_SCREEN),
      ...scanWebSourceForTailwind('apps/portal/src/new.tsx', TAILWIND_SCREEN),
    ];
    const r = applyBoundaryBaseline(findings, ['apps/portal/src/old.tsx']);
    expect(r.grandfathered.map((f) => f.subject.split(':')[0])).toEqual([
      'apps/portal/src/old.tsx',
    ]);
    expect(r.failing.map((f) => f.subject.split(':')[0])).toEqual([
      'apps/portal/src/new.tsx',
    ]);
  });
});

describe('US-35.2 each surface stays on its assigned technology and custody boundary', () => {
  it('a Tailwind class on a new portal screen and a desktop Flutter target both fail', () => {
    const v = runStructuralReview({
      ...clean,
      flutterTopLevelEntries: [...clean.flutterTopLevelEntries, 'windows'],
      webSources: [
        { path: 'apps/portal/src/pages/Fresh.tsx', content: TAILWIND_SCREEN },
      ],
    });
    expect(v.passes).toBe(false);
    expect(v.findings.map((f) => f.reason).sort()).toEqual([
      'surface_tailwind_forbidden',
      'surface_target_forbidden',
    ]);
  });
});

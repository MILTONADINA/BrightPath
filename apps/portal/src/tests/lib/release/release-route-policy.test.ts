/**
 * INV-AUTHZ-034 — a route is admitted only when a declared module owns it and
 * EVERY operation the module declares is enabled. Everything else is denied.
 *
 * Each denial case is paired with the admitting case it differs from by one
 * fact (INV-SEC-003), so a policy that denied everything would fail here.
 */
import { describe, expect, it } from 'vitest';
import {
  evaluateReleaseRoute,
  isReleaseShellRoute,
  normalizeReleaseRoute,
  releaseRouteOwns,
  type ReleaseModule,
} from '@/lib/release/release-route-policy';

const MODULES: readonly ReleaseModule[] = [
  { id: 'grading', routes: ['/teacher/grade-entry'], operations: ['http.G.list', 'http.G.save'] },
  { id: 'grading-export', routes: ['/teacher/grade-entry/export'], operations: ['http.G.export'] },
  { id: 'reports', routes: ['/reports'], operations: ['http.R.list'] },
  { id: 'unsafe-empty', routes: ['/empty'], operations: [] },
];
const SHELL = ['/help', '/terms'];
const ALL = new Set(['http.G.list', 'http.G.save', 'http.G.export', 'http.R.list']);
const evaluate = (path: string, enabled: ReadonlySet<string> = ALL) =>
  evaluateReleaseRoute(path, enabled, MODULES, SHELL);

describe('route ownership', () => {
  it('owns the route itself and its children, never a sibling that shares a prefix', () => {
    expect(releaseRouteOwns('/a/b', '/a/b')).toBe(true);
    expect(releaseRouteOwns('/a/b', '/a/b/c/d')).toBe(true);
    expect(releaseRouteOwns('/a/b', '/a/bc')).toBe(false);
    expect(releaseRouteOwns('/a/b', '/a')).toBe(false);
    expect(releaseRouteOwns('/a/b', '/x/a/b')).toBe(false);
  });

  it.each([
    ['/a/b/', '/a/b'],
    ['/a//b', '/a/b'],
    ['/a/b?x=1', '/a/b'],
    ['/a/b#frag', '/a/b'],
    ['/a/b/?x=1#f', '/a/b'],
    ['a/b', '/a/b'],
    ['/', '/'],
    ['', '/'],
  ])('normalises %j to %j', (input, expected) => {
    expect(normalizeReleaseRoute(input)).toBe(expected);
  });
});

describe('evaluateReleaseRoute', () => {
  it('admits a declared route when every declared operation is enabled', () => {
    expect(evaluate('/reports')).toEqual({ admitted: true, via: 'MODULE' });
    expect(evaluate('/teacher/grade-entry')).toEqual({ admitted: true, via: 'MODULE' });
  });

  it('denies when any ONE declared operation is not enabled', () => {
    const verdict = evaluate('/teacher/grade-entry', new Set(['http.G.list']));
    expect(verdict).toEqual({ admitted: false, reason: 'MISSING_OPERATION' });
    expect(evaluate('/teacher/grade-entry', new Set(['http.G.list', 'http.G.save'])).admitted).toBe(true);
  });

  it('denies a route no module declares, even when every operation is enabled', () => {
    expect(evaluate('/finance/invoices')).toEqual({ admitted: false, reason: 'UNDECLARED' });
    expect(evaluate('/')).toEqual({ admitted: false, reason: 'UNDECLARED' });
    expect(evaluate('/reportsX')).toEqual({ admitted: false, reason: 'UNDECLARED' });
  });

  it('denies a module that declares no operations rather than admitting it for free', () => {
    expect(evaluate('/empty')).toEqual({ admitted: false, reason: 'NO_OPERATIONS_DECLARED' });
    expect(evaluate('/empty/child')).toEqual({ admitted: false, reason: 'NO_OPERATIONS_DECLARED' });
  });

  it('denies everything but the shell when no operations are enabled', () => {
    const none = new Set<string>();
    expect(evaluate('/reports', none).admitted).toBe(false);
    expect(evaluate('/teacher/grade-entry', none).admitted).toBe(false);
    expect(evaluate('/help', none)).toEqual({ admitted: true, via: 'SHELL' });
  });

  it('admits child paths and parameter patterns under an owned prefix', () => {
    expect(evaluate('/teacher/grade-entry/42').admitted).toBe(true);
    expect(evaluate('/teacher/grade-entry/:assessmentId').admitted).toBe(true);
    expect(evaluate('/teacher/grade-entry/42/', ALL).admitted).toBe(true);
  });

  it('lets the longest prefix win, so a narrower module can require more', () => {
    const withoutExport = new Set(['http.G.list', 'http.G.save']);
    expect(evaluate('/teacher/grade-entry/7', withoutExport).admitted).toBe(true);
    expect(evaluate('/teacher/grade-entry/export', withoutExport)).toEqual({
      admitted: false,
      reason: 'MISSING_OPERATION',
    });
    expect(evaluate('/teacher/grade-entry/export/csv', ALL).admitted).toBe(true);
  });

  it('lets the longest prefix win whatever order the modules are declared in', () => {
    const narrowFirst = [MODULES[1], MODULES[0]];
    const withoutExport = new Set(['http.G.list', 'http.G.save']);
    expect(evaluateReleaseRoute('/teacher/grade-entry/7', withoutExport, narrowFirst, SHELL).admitted).toBe(true);
    expect(evaluateReleaseRoute('/teacher/grade-entry/export', withoutExport, narrowFirst, SHELL)).toEqual({
      admitted: false,
      reason: 'MISSING_OPERATION',
    });
    expect(evaluateReleaseRoute('/teacher/grade-entry/export', ALL, narrowFirst, SHELL).admitted).toBe(true);
  });

  it('ignores a query string or fragment when deciding', () => {
    expect(evaluate('/reports?tab=term#top').admitted).toBe(true);
    expect(evaluate('/finance/invoices?next=/reports').admitted).toBe(false);
  });

  it('does not admit a path that only embeds an admitted route', () => {
    expect(evaluate('/x/reports').admitted).toBe(false);
    expect(evaluate('/finance/reports').admitted).toBe(false);
    expect(evaluate('/REPORTS').admitted).toBe(false);
  });
});

describe('the shell exemption', () => {
  it('admits shell routes and their children in every state', () => {
    for (const path of ['/help', '/help/getting-started', '/terms', '/terms/']) {
      expect(isReleaseShellRoute(path, SHELL)).toBe(true);
      expect(evaluate(path, new Set()).admitted).toBe(true);
    }
  });

  it('does not exempt look-alikes or the pages around the shell', () => {
    for (const path of ['/helpdesk', '/x/help', '/dashboard', '/profile', '/security/mfa']) {
      expect(isReleaseShellRoute(path, SHELL)).toBe(false);
      expect(evaluate(path, ALL).admitted).toBe(false);
    }
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, PROFILE, SCOPE, ALLOW, census, markdown, enabledRequirements } from './check-portal-release-calls.mjs';

const script = resolve(ROOT, 'scripts/check-portal-release-calls.mjs');
const inventory = 'docs/security/inventories/portal-release-calls';
const goodScreen = "import { backendApi } from '@/transport'; export default function Screen() { return backendApi.get('/records/row-a'); }";
function fixture(t, source = goodScreen) {
  // Fixtures stay within this worker's allowed inventory lane, never in the
  // portal/backend source trees or a shared system temporary directory.
  const root = mkdtempSync(resolve(ROOT, 'docs/security/inventories/.portal-calls-test-'));
  t.after(() => rmSync(root, { recursive: true }));
  const put = (path, text) => { const target = resolve(root, path); mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, text); };
  const json = (path, value) => put(path, JSON.stringify(value, null, 2) + '\n');
  put(PROFILE, '### A. Proposed ENABLED (1)\n| 1 | `BP-TEST-001` | enabled | |\n### B. disabled\n`BP-DEFERRED-001`\n');
  json(SCOPE, { profile: 'FIRST_SCHOOL_PORTAL_V1', screens: [{ route: '/enabled', symbol: 'Screen', file: 'apps/portal/src/routes/fixture.tsx', requirements: ['BP-TEST-001'], reason: 'Fixture enabled requirement and its route-table screen.' }] });
  json(ALLOW, []);
  put('apps/portal/src/routes/fixture.tsx', "import Screen from '@/Screen'; export const routes = [{ path: '/enabled', element: <Screen /> }];");
  put('apps/portal/src/transport.ts', 'export const backendApi = {};');
  put('apps/portal/src/Screen.tsx', source);
  put('packages/shared/src/api/generated/operations.ts', `export const API_OPERATIONS = {
    Good: { method: 'GET', path: '/api/v1/records/{id}' },
    StaticList: { method: 'GET', path: '/api/v1/records/list' },
    Uncatalogued: { method: 'GET', path: '/api/v1/uncatalogued' },
    Deferred: { method: 'POST', path: '/api/v1/deferred' },
    Login: { method: 'POST', path: '/api/v1/auth/web-session/login' },
    Logout: { method: 'POST', path: '/api/v1/auth/web-session/logout' },
  } as const;`);
  put('backend/src/release-catalogue/release-catalogue.entries.ts', `export const RELEASE_CATALOGUE_ENTRIES = [
    { catalogue_operation_id: 'fixture.good', binding: 'GET /api/v1/records/:id', requirement_id: 'BP-TEST-001' },
    { catalogue_operation_id: 'fixture.list', binding: 'GET /api/v1/records/list', requirement_id: 'BP-TEST-001' },
    { catalogue_operation_id: 'fixture.deferred', binding: 'POST /api/v1/deferred', requirement_id: 'BP-DEFERRED-001' },
    { catalogue_operation_id: 'fixture.login', binding: 'POST /api/v1/auth/web-session/login', requirement_id: 'BP-TEST-001' },
    { catalogue_operation_id: 'fixture.logout', binding: 'POST /api/v1/auth/web-session/logout', requirement_id: 'BP-TEST-001' },
  ];`);
  const run = (...args) => spawnSync(process.execPath, [script, '--root', root, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
  return { root, put, json, run };
}

test('joins a reached portal HTTP call to generated operation, exact binding and list A requirement', (t) => {
  const f = fixture(t);
  const report = census(f.root);
  assert.deepEqual(report.counts, { OK: 1, UNCATALOGUED: 0, 'NOT-ENABLED': 0 });
  assert.equal(report.failures, 0);
  assert.equal(report.calls[0].operation, 'Good');
  assert.equal(report.calls[0].binding, 'GET /api/v1/records/:id');
  assert.equal(report.calls[0].catalogue_id, 'fixture.good');
  assert.match(report.calls[0].location, /apps\/portal\/src\/Screen.tsx:1$/);
  assert.ok(report.calls[0].import_chain.length);
  assert.match(report.scope_basis, /NOT signed operation admission/);
});

test('mutation: change enabled screen to uncatalogued operation; CLI names it and fails; restore passes', (t) => {
  const f = fixture(t);
  assert.equal(f.run().status, 0);
  f.put('apps/portal/src/Screen.tsx', goodScreen.replace('/records/row-a', '/uncatalogued'));
  const mutant = f.run();
  assert.equal(mutant.status, 1, mutant.stderr);
  const line = 'UNCATALOGUED /enabled Screen Uncatalogued GET /api/v1/uncatalogued apps/portal/src/Screen.tsx:1';
  assert.ok(mutant.stdout.split('\n').includes(line), mutant.stdout);
  console.log(`MUTATION_EXPECTED_FAILURE exit=1 ${line}`);
  f.put('apps/portal/src/Screen.tsx', goodScreen);
  const restored = f.run();
  assert.equal(restored.status, 0, restored.stderr);
  assert.match(restored.stdout, /OK=1 UNCATALOGUED=0 NOT-ENABLED=0 failures=0/);
  console.log('RESTORED_PASS exit=0 portal_release_calls OK=1 UNCATALOGUED=0 NOT-ENABLED=0 failures=0');
});

test('a catalogued but non-list-A operation is NOT-ENABLED and returns failure', (t) => {
  const f = fixture(t, "import { backendApi } from '@/transport'; export default () => backendApi.post('/deferred');");
  const report = census(f.root);
  assert.equal(report.calls[0].verdict, 'NOT-ENABLED');
  assert.equal(report.calls[0].catalogue_id, 'fixture.deferred');
  assert.equal(report.calls[0].enabled_in_profile, false);
  assert.equal(f.run().status, 1);
});

test('deny-only entries cannot become OK through requirement membership', (t) => {
  const f = fixture(t);
  const p = 'backend/src/release-catalogue/release-catalogue.entries.ts';
  f.put(p, readFileSync(resolve(f.root, p), 'utf8').replace("catalogue_operation_id: 'fixture.good'", "deny_only: true, catalogue_operation_id: 'fixture.good'"));
  assert.equal(census(f.root).calls[0].verdict, 'NOT-ENABLED');
});

test('follows lazy imports, named aliases, re-export barrels and cycles without including unrelated exports', (t) => {
  const f = fixture(t, "import { lazy } from 'react'; export default lazy(() => import('./Page'));");
  f.put('apps/portal/src/Page.tsx', "import { load as read } from './barrel'; export default () => read();");
  f.put('apps/portal/src/barrel.ts', "export { load } from './calls'; export { unused } from './unused'; export * from './cycle';");
  f.put('apps/portal/src/cycle.ts', "export * from './barrel';");
  f.put('apps/portal/src/calls.ts', "import { backendApi as wire } from './transport'; export const load = () => wire.get('/records/row-a');");
  f.put('apps/portal/src/unused.ts', "import { backendApi } from './transport'; export const unused = () => backendApi.post('/deferred');");
  const report = census(f.root);
  assert.deepEqual(report.calls.map((r) => r.operation), ['Good']);
  assert.ok(report.calls[0].import_chain.some((p) => p.includes('Page.tsx')));
});

test('ignores type-only imports but includes runtime side-effect requests', (t) => {
  const f = fixture(t, "import type { Missing } from './absent-types'; import './side-effect'; export default () => null;");
  f.put('apps/portal/src/side-effect.ts', "import { backendApi } from './transport'; const request = backendApi.get('/uncatalogued');");
  assert.deepEqual(census(f.root).calls.map((r) => r.operation), ['Uncatalogued']);
});

test('propagates path helper arguments, imported constants, templates and both conditional branches', (t) => {
  const f = fixture(t, "import { read } from './reader'; import { PATH } from './paths'; export default () => read(Math.random() ? PATH : '/uncatalogued');");
  f.put('apps/portal/src/paths.ts', "export const PATH = '/records/row-a';");
  f.put('apps/portal/src/reader.ts', "import { backendApi } from './transport'; export function read(path: string) { return backendApi.get(path); }");
  const report = census(f.root);
  assert.deepEqual(new Set(report.calls.map((r) => r.operation)), new Set(['Good', 'Uncatalogued']));
  assert.equal(report.failures, 1);
});

test('resolves frozen nested generated operation paths, templates and object path functions', (t) => {
  const f = fixture(t, `import { backendApi } from './transport';
    const operations = Object.freeze({ good: { path: '/records/row-a' } });
    const paths = { item: (id: string) => \`/records/\${encodeURIComponent(id)}\` };
    export default () => { backendApi.get(operations.good.path); return backendApi.get(paths.item('row-a')); };`);
  const report = census(f.root);
  assert.equal(report.calls.length, 2);
  assert.ok(report.calls.every((r) => r.operation === 'Good'));
});

test('a literal static endpoint is not also attributed to a dynamic-id sibling', (t) => {
  const f = fixture(t, goodScreen.replace('/records/row-a', '/records/list'));
  assert.deepEqual(census(f.root).calls.map((r) => r.operation), ['StaticList']);
});

test('generated API_OPERATIONS references resolve through a named re-export projection', (t) => {
  const f = fixture(t, "import { backendApi } from './transport'; import { API_OPERATIONS } from './projection'; export default () => backendApi.get(API_OPERATIONS.Good.path);");
  f.put('apps/portal/src/projection.ts', "export { API_OPERATIONS } from '../../../packages/shared/src/api/generated/operations';");
  assert.deepEqual(census(f.root).calls.map((r) => r.operation), ['Good']);
});

test('unknown dynamic imports are explicit failures, never an empty graph', (t) => {
  const f = fixture(t, 'export default () => import(window.location.hash);');
  assert.throws(() => census(f.root), /UNRESOLVED_DYNAMIC_IMPORT apps\/portal\/src\/Screen.tsx:1/);
});

test('joins by method as well as path and keeps unresolved request configs as findings', (t) => {
  const f = fixture(t, "import { backendApi } from './transport'; export default () => { backendApi.post('/records/row-a'); backendApi.request({ method: 'get', url: window.location.hash }); };");
  const report = census(f.root);
  assert.equal(report.counts.UNCATALOGUED, 2);
  assert.ok(report.calls.every((r) => r.operation === '(no generated operation)'));
});

test('counts BFF request wrappers and frozen core-session fetch paths', (t) => {
  const f = fixture(t, `import { bffRequest } from './bff';
    const paths = Object.freeze({ login: '/api/v1/auth/web-session/login' });
    export default () => { bffRequest(null, { method: 'POST', path: '/logout' }); return fetch(paths.login, { method: 'POST' }); };`);
  f.put('apps/portal/src/bff.ts', 'export function bffRequest() {}');
  const report = census(f.root);
  assert.deepEqual(new Set(report.calls.map((r) => r.operation)), new Set(['Login', 'Logout']));
  assert.equal(report.failures, 0);
});

test('a non-network bounded cache helper is not classified as an HTTP transport', (t) => {
  const f = fixture(t, 'const bounded = (task: () => unknown) => task(); export default () => bounded(() => caches.keys());');
  assert.deepEqual(census(f.root).calls, []);
});

test('allowlisting requires an exact call identity and a nonblank reason; stale entries fail', (t) => {
  const f = fixture(t, goodScreen.replace('/records/row-a', '/uncatalogued'));
  const entry = { route: '/enabled', operation: 'Uncatalogued', location: 'apps/portal/src/Screen.tsx:1', reason: 'Fixture exception demonstrates exact matching only, not production permission.' };
  f.json(ALLOW, [entry]);
  assert.equal(census(f.root).failures, 0);
  assert.equal(census(f.root).calls[0].verdict, 'UNCATALOGUED');
  f.json(ALLOW, [{ ...entry, reason: ' ' }]);
  assert.throws(() => census(f.root), /require exact route, operation, location and reason/);
  f.json(ALLOW, [{ ...entry, location: 'apps/portal/src/Screen.tsx:2' }]);
  assert.throws(() => census(f.root), /STALE_ALLOWLIST/);
});

test('empty scope, missing root, stale route binding and missing local imports cannot silently pass', (t) => {
  const f = fixture(t);
  const scope = JSON.parse(readFileSync(resolve(f.root, SCOPE), 'utf8'));
  f.json(SCOPE, { screens: [] });
  assert.throws(() => census(f.root), /UNMAPPED_PROFILE_REQUIREMENT BP-TEST-001/);
  f.json(SCOPE, { screens: [{ ...scope.screens[0], symbol: 'Missing' }] });
  assert.throws(() => census(f.root), /STALE_SCREEN_BINDING/);
  f.json(SCOPE, { screens: [{ ...scope.screens[0], symbol: 'Missing', shell: true }] });
  assert.throws(() => census(f.root), /UNRESOLVED_ROOT/);
  f.json(SCOPE, scope);
  f.put('apps/portal/src/Screen.tsx', "import { load } from './does-not-exist'; export default () => load();");
  assert.throws(() => census(f.root), /UNRESOLVED_IMPORT/);
});

test('write retains failures without turning the gate green; check rejects stale JSON or Markdown', (t) => {
  const f = fixture(t);
  assert.equal(f.run('--write').status, 0);
  assert.equal(f.run('--check').status, 0);
  for (const suffix of ['.json', '.md']) {
    const path = inventory + suffix;
    const original = readFileSync(resolve(f.root, path), 'utf8');
    f.put(path, original + '\n');
    const stale = f.run('--check');
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /STALE_INVENTORY/);
    f.put(path, original);
  }
  f.put('apps/portal/src/Screen.tsx', goodScreen.replace('/records/row-a', '/uncatalogued'));
  assert.equal(f.run('--write').status, 1);
  assert.equal(JSON.parse(readFileSync(resolve(f.root, inventory + '.json'), 'utf8')).failures, 1);
});

// INV-VERIFY-221: --check used to print "inventory CURRENT" and exit 1 for findings, so a reader could not
// tell freshness from findings. --check-fresh answers freshness alone; every mode's last line names its causes.
test('--check-fresh separates inventory freshness from findings; --check keeps both and names each cause', (t) => {
  const f = fixture(t);
  f.put('apps/portal/src/Screen.tsx', goodScreen.replace('/records/row-a', '/uncatalogued'));
  assert.equal(f.run('--write').status, 1); // findings retained, gate stays red
  const fresh = f.run('--check-fresh');
  assert.equal(fresh.status, 0, fresh.stdout + fresh.stderr);
  assert.match(fresh.stdout, /portal_release_calls_inventory CURRENT/);
  assert.match(fresh.stdout, /^portal_release_calls_exit 0 \(freshness only\): none$/m);
  const both = f.run('--check');
  assert.equal(both.status, 1);
  assert.match(both.stdout, /^portal_release_calls_exit 1 \(freshness and findings\): findings=1$/m);
  const path = inventory + '.md';
  const original = readFileSync(resolve(f.root, path), 'utf8');
  f.put(path, original + '\n');
  const stale = f.run('--check-fresh');
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /STALE_INVENTORY docs\/security\/inventories\/portal-release-calls\.md/);
  assert.match(stale.stdout, /^portal_release_calls_exit 1 \(freshness only\): inventory STALE$/m);
  assert.match(f.run('--check').stdout, /^portal_release_calls_exit 1 \(freshness and findings\): inventory STALE, findings=1$/m);
  assert.equal(readFileSync(resolve(f.root, path), 'utf8'), original + '\n', '--check-fresh never writes');
  f.put(path, original);
  f.put('apps/portal/src/Screen.tsx', goodScreen);
  assert.equal(f.run('--write').status, 0);
  assert.match(f.run('--check').stdout, /^portal_release_calls_exit 0 \(freshness and findings\): none$/m);
});

test('--check-fresh refuses to be combined with --write or --check', (t) => {
  const f = fixture(t);
  for (const other of ['--write', '--check']) {
    const out = f.run('--check-fresh', other);
    assert.equal(out.status, 1);
    assert.match(out.stderr, /USAGE --check-fresh is freshness only/);
  }
});

test('list A parsing never enables candidate or disabled requirement rows', () => {
  const rows = enabledRequirements('### A. Proposed ENABLED\n| 1 | `BP-ONE-001` | yes | |\n### B.\n| 2 | `BP-TWO-001` | no | |');
  assert.deepEqual([...rows], ['BP-ONE-001']);
  assert.throws(() => enabledRequirements('no profile section'), /list A section missing/);
});

test('real-tree inventory is deterministic, complete by verdict and contains manual-finance and shared-shell evidence', () => {
  const report = census(ROOT);
  assert.deepEqual(JSON.parse(readFileSync(resolve(ROOT, ALLOW), 'utf8')), []);
  assert.equal(report.enabled_requirement_count, 55);
  assert.equal(report.calls.length, Object.values(report.counts).reduce((a, b) => a + b, 0));
  assert.equal(report.failures, report.counts.UNCATALOGUED + report.counts['NOT-ENABLED']);
  assert.ok(report.calls.some((r) => r.route === '/finance/collection/fee-items' && r.binding === 'POST /api/v1/finance/fee-items' && r.verdict === 'OK'));
  assert.ok(report.calls.some((r) => r.route.includes('shared application shell') && r.location.includes('web-session')));
  assert.ok(report.calls.some((r) => r.route === '/teacher/attendance' && r.verdict === 'UNCATALOGUED'));
  assert.deepEqual(report, JSON.parse(readFileSync(resolve(ROOT, inventory + '.json'), 'utf8')));
  assert.equal(markdown(report), readFileSync(resolve(ROOT, inventory + '.md'), 'utf8'));
  console.log(`REAL_TREE_VERDICTS OK=${report.counts.OK} UNCATALOGUED=${report.counts.UNCATALOGUED} NOT-ENABLED=${report.counts['NOT-ENABLED']} failures=${report.failures}`);
});

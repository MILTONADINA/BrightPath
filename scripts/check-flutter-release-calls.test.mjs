import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { canonicalPath, census, generatedOperations, joinCalls, markdown, sourceCalls, tokens } from './check-flutter-release-calls.mjs';

const call = { method: 'POST', path: '/api/v1/widgets/:parameter', file: 'apps/flutter/lib/features/widgets/test.dart', feature: 'widgets', line: 1, operation: null, transport: 'RAW_OR_DELEGATED' };
const binding = 'POST /api/v1/widgets/:id';
const entry = { binding, operation_class: 'BUSINESS_HTTP', catalogue_operation_id: 'widget.create' };
const inventory = [{ id: `backend:${binding}` }];

for (const missing of ['Flutter', 'mobile API']) {
  test(`census refuses an empty ${missing} source root independently`, () => {
    const root = mkdtempSync(resolve('docs/native-census-floor-'));
    try {
      mkdirSync(join(root, 'apps/flutter'), { recursive: true });
      mkdirSync(join(root, 'packages/dart-sdk/mobile/lib/src/api'), { recursive: true });
      if (missing === 'Flutter') mkdirSync(join(root, 'apps/flutter/lib'));
      else symlinkSync(resolve('apps/flutter/lib'), join(root, 'apps/flutter/lib'), 'dir');
      assert.throws(() => census(root), missing === 'Flutter' ? /underscanned apps\/flutter\/lib/ : /underscanned mobile API/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}

test('Dart comments/navigation are not HTTP calls; lines and interpolated path segments survive', () => {
  const source = `// api.post('/not-a-call');\n/* ignored\n api.get('/ignored'); */\ncontext.go('/home');\napi.post<Map<String, Object?>>('/widgets/\${Uri.encodeComponent(id)}');`;
  assert.deepEqual(sourceCalls(source).calls, [{ method: 'POST', path: '/api/v1/widgets/:parameter', line: 5 }]);
  assert.equal(tokens(source).find((token) => token.text === 'context').line, 4);
});

test('constants, injected callbacks, generic clients and history adapters are enumerated', () => {
  const result = sourceCalls(`const path = '/timetables/current';\napi.get<dynamic>(path);\nawait _apiPost('/grades/bulk-upsert', body);\nfetchAllGradeHistoryPages(api, '/grades/student/$id');`);
  assert.deepEqual(result.calls.map(({ method, path }) => [method, path]), [
    ['GET', '/api/v1/timetables/current'], ['POST', '/api/v1/grades/bulk-upsert'], ['GET', '/api/v1/grades/student/:parameter'],
  ]);
  assert.deepEqual(sourceCalls('api.get<dynamic>(path);').adapters, [{ line: 1, expression: 'get(path)' }]);
  assert.throws(() => sourceCalls('api.get<dynamic>(newPath);'), /Unresolved HTTP path/);
});

test('generated operation bodies supply the method and path, not the app method spelling', () => {
  const source = `Future<Response<ReadResponse>> widgetsControllerList({String? id,}) async { final _path = r'/widgets/{id}'; final _options = Options(method: r'GET'); }`;
  assert.deepEqual(generatedOperations(source), [{ operation: 'widgetsControllerList', method: 'GET', path: '/api/v1/widgets/:parameter' }]);
  assert.throws(() => generatedOperations('Future<Response<void>> unknown({}) async { changed(); }'), /Unrecognized generated/);
  assert.equal(canonicalPath('/api/v1/widgets/$id?unused=1'), '/api/v1/widgets/:parameter');
});

test('join is exact by verb and path shape, retains every source and reports gaps without granting authority', () => {
  const joined = joinCalls([call, { ...call, line: 2 }, { ...call, method: 'GET' }], [entry], inventory);
  assert.equal(joined.length, 2);
  assert.equal(joined.find((row) => row.catalogued).sources.length, 2);
  assert.equal(joined.find((row) => row.catalogued).verdict, 'PROFILE_REQUIRED');
  assert.equal(joined.find((row) => !row.catalogued).verdict, 'REFUSED_UNCATALOGUED');
  assert.equal(joinCalls([call], [{ ...entry, operation_class: 'GENERIC_SYNC' }], inventory)[0].verdict, 'REFUSED_UNMODELLED_CLASS');
  assert.throws(() => joinCalls([call], [entry, entry], inventory), /Duplicate release binding/);
  assert.throws(() => joinCalls([call], [], [...inventory, { id: 'backend:POST /api/v1/widgets/:other' }]), /Ambiguous native binding/);
});

test('current Flutter sources, generated mobile client and typed catalogue reproduce both committed inventories', () => {
  const report = census();
  const stored = JSON.parse(readFileSync('docs/security/inventories/flutter-release-calls.json', 'utf8'));
  assert.deepEqual(report, stored);
  assert.equal(markdown(report), readFileSync('docs/security/inventories/flutter-release-calls.md', 'utf8'));
  assert.equal(report.operation_count, 89);
  // Batch 81 wave 3 (ce1c10935a's twelve-entry catalogue) catalogued the three
  // attendance reads the Flutter sources call — attendance.commit.read,
  // attendance.session.roster and attendance.policy.current: catalogued 9 -> 12,
  // uncatalogued 80 -> 77; the operation total and the generated-client rows
  // (7) are unchanged.
  assert.equal(report.catalogued_count, 12);
  const generated = report.operations.filter((row) => row.sources.some((source) => source.transport === 'GENERATED'));
  assert.equal(generated.length, 7);
  assert.equal(report.operations.find((row) => row.binding === 'GET /api/v1/attendance/configured-sessions/:id/commit').catalogued, true);
  assert.ok(report.native_step_up_unavailable.some((row) => row.handler === 'RoleGrantsController.issue'));
  const native = readFileSync('backend/src/release-authority/native-execution-policy.helper.ts', 'utf8');
  const installed = [...native.matchAll(/'(backend:[^']+)'/g)].map((match) => match[1]).sort();
  assert.deepEqual(installed, report.operations.filter((row) => row.verdict === 'PROFILE_REQUIRED').map((row) => row.operation).sort());
});

test('CLI checks freshness and rejects unknown modes instead of silently writing', () => {
  const checked = spawnSync(process.execPath, ['scripts/check-flutter-release-calls.mjs', '--check'], { encoding: 'utf8' });
  assert.equal(checked.status, 0, checked.stderr);
  assert.match(checked.stdout, /89 operations; 12 catalogued; 77 uncatalogued/);
  const invalid = spawnSync(process.execPath, ['scripts/check-flutter-release-calls.mjs', '--enable'], { encoding: 'utf8' });
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /usage:/);
});

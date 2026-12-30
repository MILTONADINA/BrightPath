import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { OPERATION_FLOOR, generate, strayEntries } from './shared-ts-projection.mjs';

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), 'shared-ts-projection.mjs');

const fixture = () => ({
  openapi: '3.0.0',
  paths: {
    '/api/v1/widgets': {
      get: { operationId: 'WidgetsController_list', tags: ['widgets'] },
      post: {
        operationId: 'WidgetsController_create',
        tags: ['widgets'],
        'x-brightpath-capabilities': ['widget.create'],
        'x-brightpath-effect': 'ZERO_OR_ONE',
      },
    },
  },
});

const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

function scratch(doc) {
  const dir = mkdtempSync(join(tmpdir(), 'shared-ts-projection-'));
  // The spec lives outside the generated directory: --check requires that
  // directory to hold the projection alone (INV-VERIFY-214).
  const spec = join(dir, 'openapi.json');
  writeFileSync(spec, JSON.stringify(doc));
  mkdirSync(join(dir, 'generated'));
  return { spec, out: join(dir, 'generated', 'operations.ts') };
}

test('strayEntries fails closed on a missing directory and inventories existing entries', () => {
  const { spec, out } = scratch(fixture());
  rmSync(dirname(out), { recursive: true });
  assert.throws(() => strayEntries(out), {
    message: `generated directory does not exist: ${dirname(out)}`,
  });
  const args = ['--spec', spec, '--out', out, '--min-operations', '2'];
  const missing = run(['--check', ...args]);
  assert.notEqual(missing.status, 0);
  assert.ok(missing.stderr.includes(`generated directory does not exist: ${dirname(out)}`));
  assert.equal(run(['--write', ...args]).status, 0);
  assert.deepEqual(strayEntries(out), []);
  assert.equal(run(['--check', ...args]).status, 0);
  writeFileSync(join(dirname(out), 'stray.ts'), '// stray fixture\n');
  assert.deepEqual(strayEntries(out), ['stray.ts']);
});

test('generation is byte-deterministic and sorted by operationId', () => {
  const first = generate(fixture());
  const second = generate(JSON.parse(JSON.stringify(fixture())));
  assert.equal(first, second);
  assert.ok(first.indexOf('WidgetsController_create') < first.indexOf('WidgetsController_list'));
  assert.match(
    first,
    /^\/\/ GENERATED from backend\/openapi\.json by scripts\/shared-ts-projection\.mjs\./
  );
  assert.match(first, /DO NOT EDIT/);
  assert.match(first, /'x-brightpath-capabilities': \['widget\.create'\]/);
  assert.match(first, /as const;/);
});

test('a changed operation changes the output', () => {
  const delta = fixture();
  delete delta.paths['/api/v1/widgets'].get;
  delta.paths['/api/v1/widgets'].put = { operationId: 'WidgetsController_list', tags: ['widgets'] };
  assert.notEqual(generate(delta), generate(fixture()));
  const ext = fixture();
  ext.paths['/api/v1/widgets'].post['x-brightpath-effect'] = 'EXACTLY_ONE';
  assert.notEqual(generate(ext), generate(fixture()));
});

test('--check passes on a fresh file and fails on a stale one, naming the operation', () => {
  const { spec, out } = scratch(fixture());
  assert.equal(run(['--write', '--spec', spec, '--out', out, '--min-operations', '2']).status, 0);
  assert.equal(run(['--check', '--spec', spec, '--out', out, '--min-operations', '2']).status, 0);
  writeFileSync(out, readFileSync(out, 'utf8').replace("method: 'POST'", "method: 'PUT'"));
  const stale = run(['--check', '--spec', spec, '--out', out, '--min-operations', '2']);
  assert.notEqual(stale.status, 0);
  assert.match(stale.stderr, /WidgetsController_create/);
  assert.doesNotMatch(stale.stderr, /WidgetsController_list/);
});

test('an operation without an operationId fails generation instead of being dropped', () => {
  const broken = fixture();
  delete broken.paths['/api/v1/widgets'].get.operationId;
  assert.throws(() => generate(broken), /GET \/api\/v1\/widgets/);
  const { spec, out } = scratch(broken);
  const result = run(['--write', '--spec', spec, '--out', out, '--min-operations', '2']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /operation without an operationId: GET \/api\/v1\/widgets/);
});

test('a duplicate operationId fails generation', () => {
  const dup = fixture();
  dup.paths['/api/v1/widgets'].get.operationId = 'WidgetsController_create';
  assert.throws(() => generate(dup), /duplicate operationId/);
});

test('F6: a document with empty or missing paths fails generation and --check', () => {
  for (const doc of [{ openapi: '3.0.0', paths: {} }, { openapi: '3.0.0' }, { openapi: '3.0.0', paths: { '/x': {} } }]) {
    assert.throws(() => generate(doc), /no operations/);
    const { spec, out } = scratch(doc);
    writeFileSync(out, generate({ openapi: '3.0.0', paths: { '/a': { get: { operationId: 'A_a', tags: [] } } } }).replace(/A_a[\s\S]*?\},\n/, ''));
    const checked = run(['--check', '--spec', spec, '--out', out, '--min-operations', '0']);
    assert.notEqual(checked.status, 0, checked.stdout);
    assert.match(checked.stderr, /no operations/);
  }
});

test('F6: an operation count below the floor fails; the real floor is the true count and the default', () => {
  const { spec, out } = scratch(fixture());
  assert.equal(run(['--write', '--spec', spec, '--out', out, '--min-operations', '2']).status, 0);
  const below = run(['--check', '--spec', spec, '--out', out]);
  assert.notEqual(below.status, 0);
  assert.match(below.stderr, /2 operations is below the floor/);
  assert.ok(OPERATION_FLOOR >= 3181, `floor ${OPERATION_FLOOR}`);
});

test('INV-VERIFY-214: a hand-written file beside the projection fails --check, naming it', () => {
  const { spec, out } = scratch(fixture());
  const args = ['--spec', spec, '--out', out, '--min-operations', '2'];
  assert.equal(run(['--write', ...args]).status, 0);
  assert.equal(run(['--check', ...args]).status, 0);
  const stray = join(dirname(out), 'types.ts');
  writeFileSync(stray, 'export type Widget = { id: string };\n');
  const planted = run(['--check', ...args]);
  assert.equal(planted.status, 1);
  assert.match(planted.stderr, /entries the generator does not write: types\.ts/);
  rmSync(stray);
  assert.equal(run(['--check', ...args]).status, 0);
});

test('INV-VERIFY-214: an edit outside every operation block still fails --check', () => {
  const { spec, out } = scratch(fixture());
  const args = ['--spec', spec, '--out', out, '--min-operations', '2'];
  assert.equal(run(['--write', ...args]).status, 0);
  writeFileSync(out, readFileSync(out, 'utf8').replace('DO NOT EDIT', 'edit freely'));
  const planted = run(['--check', ...args]);
  assert.equal(planted.status, 1);
  assert.match(planted.stderr, /is stale against/);
});

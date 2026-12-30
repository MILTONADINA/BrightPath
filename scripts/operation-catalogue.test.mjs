// ADR-007 operation catalogue completeness gate.
//
// The live assertions fail when a backend route, Edge Function entrypoint or
// scheduled job exists in source but not in backend/operation-catalogue.json,
// or when the catalogue lists an operation that no longer exists. Fixture
// assertions prove the diff and fail-closed scanner behaviour in temp roots.

import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CATALOGUE_RELATIVE_PATH,
  DEFAULT_ROOT,
  buildCatalogue,
  digestOperations,
  diffCatalogue,
  enumerateOperations,
  serializeCatalogue,
  WITHHELD_CONTROLLERS,
} from './generate-operation-catalogue.mjs';
import { parseClauses } from './spec-clause-grammar.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'generate-operation-catalogue.mjs');
const CATALOGUE = join(DEFAULT_ROOT, CATALOGUE_RELATIVE_PATH);
const SPEC = join(DEFAULT_ROOT, 'docs', 'architecture', 'specs', 'PLATFORM_INVARIANTS_SPEC.md');

function fixtureRoot(files) {
  const root = mkdtempSync(join(tmpdir(), 'bp-opcat-'));
  for (const [rel, body] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, body);
  }
  // INV-VERIFY-010: the edge-function scan now fails closed on a missing tree
  // instead of cataloguing nothing, so every fixture root declares the tree.
  mkdirSync(join(root, 'supabase', 'functions'), { recursive: true });
  return root;
}

const CONTROLLER = `
import { Controller, Get, Post } from '@nestjs/common';
@Controller('widgets')
export class WidgetsController {
  @Get()
  list() {}
  @Post(':id')
  make() {}
}
`;

// A controller is catalogued only when some @Module registers it.
const MODULE = `
import { Module } from '@nestjs/common';
import { WidgetsController } from './widgets.controller';
@Module({ controllers: [WidgetsController] })
export class WidgetsModule {}
`;
const WIDGETS_FILES = {
  'backend/src/widgets/widgets.controller.ts': CONTROLLER,
  'backend/src/widgets/widgets.module.ts': MODULE,
};

test('committed catalogue lists every source route, Edge entrypoint and job', () => {
  const expected = enumerateOperations(DEFAULT_ROOT);
  const committed = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
  const { missing, stale, changed } = diffCatalogue(expected, committed.operations);
  assert.deepEqual(
    { missing, stale, changed },
    { missing: [], stale: [], changed: [] },
    'catalogue drift: missing = in source but not catalogued; stale = catalogued but gone; changed = fields differ. Run: node scripts/generate-operation-catalogue.mjs',
  );
});

test('committed digest is the content address of its operations', () => {
  const committed = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
  assert.equal(committed.schema, 'brightpath.operation-catalogue.v1');
  assert.equal(committed.count, committed.operations.length);
  assert.equal(committed.digest, digestOperations(committed.operations));
  assert.equal(
    committed.unclassified_count,
    committed.operations.filter((op) => op.auth_class === 'unclassified').length,
  );
});

test('fixture: an Edge Function is catalogued and counted as unclassified', () => {
  const root = fixtureRoot({
    ...WIDGETS_FILES,
    'supabase/functions/hello/index.ts': 'export {};\n',
  });
  const catalogue = buildCatalogue(enumerateOperations(root));
  assert.equal(catalogue.unclassified_count, 1);
  assert.equal(catalogue.operations.find((o) => o.id === 'edge:hello').auth_class, 'unclassified');
});

test('committed file is byte-identical to a fresh generation', () => {
  const fresh = serializeCatalogue(buildCatalogue(enumerateOperations(DEFAULT_ROOT)));
  assert.equal(readFileSync(CATALOGUE, 'utf8'), fresh);
});

test('INV-VERIFY-090 Known gap list is exactly the unclassified operations', () => {
  const clause = parseClauses(readFileSync(SPEC, 'utf8')).find((c) => c.id === 'INV-VERIFY-090');
  assert.ok(clause, 'INV-VERIFY-090 is missing from the spec');
  const line = clause.body.split('\n').find((l) => l.startsWith('**Known gap'));
  assert.ok(line, 'INV-VERIFY-090 has no Known gap line');
  const listed = [...line.matchAll(/`(edge:[a-z0-9-]+)`/g)].map((m) => m[1]).sort();
  const committed = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
  const unclassified = committed.operations
    .filter((op) => op.auth_class === 'unclassified')
    .map((op) => op.id)
    .sort();
  assert.ok(unclassified.length > 0, 'expected the unclassified Edge Functions to be catalogued');
  assert.deepEqual(listed, unclassified);
});

test('generator output is byte-identical across two runs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-opcat-run-'));
  const outs = [join(dir, 'a.json'), join(dir, 'b.json')];
  for (const out of outs) {
    const run = spawnSync(process.execPath, [SCRIPT, '--out', out], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
  }
  assert.equal(readFileSync(outs[0], 'utf8'), readFileSync(outs[1], 'utf8'));
});

test('an unknown flag or a bare --out is refused before anything is written', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-opcat-args-'));
  const out = join(dir, 'never.json');
  for (const args of [['--help', '--out', out], ['--chek', '--out', out], ['--out']]) {
    const run = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
    assert.equal(run.status, 2, `${args.join(' ')}: ${run.stdout}`);
    assert.match(run.stderr, /usage: generate-operation-catalogue\.mjs/);
  }
  assert.throws(() => readFileSync(out, 'utf8'), /ENOENT/);
});

test('fixture: a route in source that the catalogue lacks is reported missing', () => {
  const root = fixtureRoot({ ...WIDGETS_FILES });
  const expected = enumerateOperations(root);
  assert.deepEqual(
    expected.map((o) => o.id),
    ['backend:GET /api/v1/widgets', 'backend:POST /api/v1/widgets/:id'],
  );
  const { missing } = diffCatalogue(expected, []);
  assert.deepEqual(missing, ['backend:GET /api/v1/widgets', 'backend:POST /api/v1/widgets/:id']);
});

test('fixture: aliased and namespace-imported Nest decorators are still catalogued (PR #527 review)', () => {
  const aliased = `
import { Controller as Ctl, Get as Read, Post } from '@nestjs/common';
@Ctl('widgets')
export class WidgetsController {
  @Read()
  list() {}
  @Post(':id')
  make() {}
}
`;
  const namespaced = `
import * as nest from '@nestjs/common';
import { WidgetsController } from './widgets.controller';
@nest.Module({ controllers: [WidgetsController] })
export class WidgetsModule {}
`;
  const root = fixtureRoot({
    'backend/src/widgets/widgets.controller.ts': aliased,
    'backend/src/widgets/widgets.module.ts': namespaced,
  });
  assert.deepEqual(
    enumerateOperations(root).map((o) => o.id),
    ['backend:GET /api/v1/widgets', 'backend:POST /api/v1/widgets/:id'],
  );
});

test('fixture: a catalogued operation that no longer exists is reported stale', () => {
  const root = fixtureRoot({ ...WIDGETS_FILES });
  const expected = enumerateOperations(root);
  const withGhost = [...expected, { ...expected[0], id: 'backend:GET /api/v1/ghost', path: '/api/v1/ghost' }];
  const { stale, missing } = diffCatalogue(expected, withGhost);
  assert.deepEqual(stale, ['backend:GET /api/v1/ghost']);
  assert.deepEqual(missing, []);
});

test('fixture: a non-literal route path fails closed', () => {
  const root = fixtureRoot({
    ...WIDGETS_FILES,
    'backend/src/widgets/widgets.controller.ts': CONTROLLER.replace("@Post(':id')", '@Post(PATH)'),
  });
  assert.throws(() => enumerateOperations(root), /route\/controller path must be a string literal/);
});

test('fixture: a duplicate operation id fails closed', () => {
  const root = fixtureRoot({
    ...WIDGETS_FILES,
    'backend/src/widgets/widgets.controller.ts': CONTROLLER.replace("@Post(':id')", '@Get()'),
  });
  assert.throws(() => enumerateOperations(root), /duplicate catalogue operation id: backend:GET \/api\/v1\/widgets/);
});

test('fixture: a scheduled job without a matching backend route fails closed', () => {
  const root = fixtureRoot({
    ...WIDGETS_FILES,
    'backend/vercel.json': JSON.stringify({ crons: [{ path: '/api/v1/internal/cron/none', schedule: '* * * * *' }] }),
  });
  assert.throws(() => enumerateOperations(root), /has no matching backend GET route/);
});

test('fixture: a function directory without index.ts fails closed', () => {
  const root = fixtureRoot({
    ...WIDGETS_FILES,
    'supabase/functions/broken/readme.md': 'no entrypoint',
  });
  assert.throws(() => enumerateOperations(root), /directory has no index\.ts entrypoint/);
});

test('fixture: a controller no @Module registers fails closed', () => {
  const root = fixtureRoot({ 'backend/src/widgets/widgets.controller.ts': CONTROLLER });
  assert.throws(
    () => enumerateOperations(root),
    /controller WidgetsController is not registered in any @Module controllers array/,
  );
});

test('fixture: a controller registered through a flag-gated spread is catalogued', () => {
  const root = fixtureRoot({
    'backend/src/widgets/widgets.controller.ts': CONTROLLER,
    'backend/src/widgets/widgets.module.ts': `
import { Module } from '@nestjs/common';
import { WidgetsController } from './widgets.controller';
const gated = process.env.WIDGETS_ON === 'true' ? [WidgetsController] : [];
@Module({ controllers: [...gated] })
export class WidgetsModule {}
`,
  });
  assert.deepEqual(
    enumerateOperations(root).map((o) => o.id),
    ['backend:GET /api/v1/widgets', 'backend:POST /api/v1/widgets/:id'],
  );
});

test('fixture: a controller registered through a spread imported from a relative module is catalogued', () => {
  const root = fixtureRoot({
    'backend/src/widgets/widgets.controller.ts': CONTROLLER,
    'backend/src/widgets/widgets.providers.ts': `
import { WidgetsController } from './widgets.controller';
export const WIDGET_CONTROLLERS = [WidgetsController];
`,
    'backend/src/widgets/widgets.module.ts': `
import { Module } from '@nestjs/common';
import { WIDGET_CONTROLLERS } from './widgets.providers';
@Module({ controllers: [...WIDGET_CONTROLLERS] })
export class WidgetsModule {}
`,
  });
  assert.deepEqual(
    enumerateOperations(root).map((o) => o.id),
    ['backend:GET /api/v1/widgets', 'backend:POST /api/v1/widgets/:id'],
  );
});

test('fixture: a spread of a package import or a non-exported const fails closed', () => {
  for (const providers of [
    `import { WidgetsController } from './widgets.controller';\nconst WIDGET_CONTROLLERS = [WidgetsController];\n`,
  ]) {
    const root = fixtureRoot({
      'backend/src/widgets/widgets.controller.ts': CONTROLLER,
      'backend/src/widgets/widgets.providers.ts': providers,
      'backend/src/widgets/widgets.module.ts': `
import { Module } from '@nestjs/common';
import { WIDGET_CONTROLLERS } from './widgets.providers';
@Module({ controllers: [...WIDGET_CONTROLLERS] })
export class WidgetsModule {}
`,
    });
    assert.throws(() => enumerateOperations(root), /spread WIDGET_CONTROLLERS must resolve/);
  }
  const pkg = fixtureRoot({
    'backend/src/widgets/widgets.controller.ts': CONTROLLER,
    'backend/src/widgets/widgets.module.ts': `
import { Module } from '@nestjs/common';
import { WIDGET_CONTROLLERS } from 'some-package';
@Module({ controllers: [...WIDGET_CONTROLLERS] })
export class WidgetsModule {}
`,
  });
  assert.throws(() => enumerateOperations(pkg), /spread WIDGET_CONTROLLERS must resolve/);
});

const WITHHELD_CONTROLLER = `
import { Controller, Get } from '@nestjs/common';
@Controller('offline')
export class OfflinePreloadController {
  @Get('preload')
  preload() {}
}
`;

test('fixture: a declared withheld controller is absent from the catalogue', () => {
  const root = fixtureRoot({
    ...WIDGETS_FILES,
    'backend/src/offline/offline-preload.controller.ts': WITHHELD_CONTROLLER,
  });
  assert.deepEqual(
    enumerateOperations(root).map((o) => o.id),
    ['backend:GET /api/v1/widgets', 'backend:POST /api/v1/widgets/:id'],
  );
});

test('fixture: a declared withheld controller that a @Module registers fails as stale', () => {
  const root = fixtureRoot({
    ...WIDGETS_FILES,
    'backend/src/offline/offline-preload.controller.ts': WITHHELD_CONTROLLER,
    'backend/src/offline/offline.module.ts': `
import { Module } from '@nestjs/common';
import { OfflinePreloadController } from './offline-preload.controller';
@Module({ controllers: [OfflinePreloadController] })
export class OfflineModule {}
`,
  });
  assert.throws(() => enumerateOperations(root), /declared withheld but is registered/);
});

test('fixture: every duplicate binding is reported in one failure', () => {
  const root = fixtureRoot({
    ...WIDGETS_FILES,
    'backend/src/widgets/widgets-copy.controller.ts': CONTROLLER.replace(
      'class WidgetsController',
      'class WidgetsCopyController',
    ),
    'backend/src/widgets/widgets.module.ts': MODULE.replace(
      "import { WidgetsController } from './widgets.controller';",
      "import { WidgetsController } from './widgets.controller';\nimport { WidgetsCopyController } from './widgets-copy.controller';",
    ).replace('[WidgetsController]', '[WidgetsController, WidgetsCopyController]'),
  });
  assert.throws(
    () => enumerateOperations(root),
    (error) =>
      /backend:GET \/api\/v1\/widgets \(/.test(error.message) &&
      /backend:POST \/api\/v1\/widgets\/:id \(/.test(error.message),
  );
});

test('INV-VERIFY-090 Withheld list is exactly the declared withheld controllers', () => {
  const clause = parseClauses(readFileSync(SPEC, 'utf8')).find((c) => c.id === 'INV-VERIFY-090');
  const line = clause.body.split('\n').find((l) => l.startsWith('**Withheld controllers'));
  assert.ok(line, 'INV-VERIFY-090 has no Withheld controllers line');
  const listed = [...line.matchAll(/`([A-Za-z]+Controller)`/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed, [...WITHHELD_CONTROLLERS.keys()].sort());
});

// Release review finding 10: an @Module registration the scanner cannot read
// literally must fail closed instead of being skipped (a skipped registration
// hides every route of the controllers it registers).
test('fixture: release finding 10 — a non-literal or shorthand @Module controllers fails closed', () => {
  const cases = [
    [`const controllers = [WidgetsController];\n@Module({ controllers })`, /not a shorthand property/],
    [`const meta = { controllers: [WidgetsController] };\n@Module(meta)`, /metadata must be an object literal/],
    [`const base = { controllers: [WidgetsController] };\n@Module({ ...base })`, /must not spread another object/],
    [`const K = 'controllers';\n@Module({ [K]: [WidgetsController] })`, /metadata keys must be literal/],
    [`const list = [WidgetsController];\n@Module({ controllers: list })`, /controllers must be an array literal/],
  ];
  for (const [decl, pattern] of cases) {
    const root = fixtureRoot({
      'backend/src/widgets/widgets.controller.ts': CONTROLLER,
      'backend/src/widgets/widgets.module.ts': `
import { Module } from '@nestjs/common';
import { WidgetsController } from './widgets.controller';
${decl}
export class WidgetsModule {}
`,
    });
    assert.throws(() => enumerateOperations(root), pattern, decl);
  }
  // A string-literal key is still read literally and catalogued.
  const quoted = fixtureRoot({
    'backend/src/widgets/widgets.controller.ts': CONTROLLER,
    'backend/src/widgets/widgets.module.ts': `
import { Module } from '@nestjs/common';
import { WidgetsController } from './widgets.controller';
@Module({ 'controllers': [WidgetsController] })
export class WidgetsModule {}
`,
  });
  assert.equal(enumerateOperations(quoted).length, 2);
});

test('fixture: routes that differ only by parameter name are one shadowed binding', () => {
  const root = fixtureRoot({
    'backend/src/widgets/widgets.controller.ts': `
import { Controller, Get, Post } from '@nestjs/common';
@Controller('widgets')
export class WidgetsController {
  @Post(':id/confirm')
  confirm() {}
  @Get(':id/confirm')
  read() {}
}
@Controller('widgets')
export class OtherWidgetsController {
  @Post(':ref/confirm')
  confirm() {}
}
`,
    'backend/src/widgets/widgets.module.ts': `
import { Module } from '@nestjs/common';
import { WidgetsController, OtherWidgetsController } from './widgets.controller';
@Module({ controllers: [WidgetsController, OtherWidgetsController] })
export class WidgetsModule {}
`,
  });
  assert.throws(
    () => enumerateOperations(root),
    /duplicate route shape \(parameter names differ\): backend:POST \/api\/v1\/widgets\/:id\/confirm .* ~ backend:POST \/api\/v1\/widgets\/:ref\/confirm/,
  );
});

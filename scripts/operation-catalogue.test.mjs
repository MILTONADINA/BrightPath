// ADR-007 operation catalogue completeness gate.
//
// The live assertions fail when a backend route, Edge Function entrypoint or
// scheduled job exists in source but not in backend/operation-catalogue.json,
// or when the catalogue lists an operation that no longer exists. Fixture
// assertions prove the diff and fail-closed scanner behaviour in temp roots.

import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CATALOGUE_RELATIVE_PATH,
  DEFAULT_ROOT,
  EDGE_AUTH_CLASSES_RELATIVE_PATH,
  EDGE_AUTH_CLASSES_SCHEMA,
  EDGE_DECLARED_AUTH_CLASSES,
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
  // Re-targeted (INV-VERIFY-367): the Known gap may now be empty, so the
  // non-vacuity precondition is that every Edge Function entrypoint in source
  // is catalogued, not that some of them are unclassified.
  const fnRoot = join(DEFAULT_ROOT, 'supabase', 'functions');
  const entrypoints = readdirSync(fnRoot, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_') && !e.name.startsWith('.'))
    .map((e) => `edge:${e.name}`)
    .sort();
  const edgeOps = committed.operations.filter((op) => op.surface === 'edge-function').map((op) => op.id).sort();
  assert.ok(entrypoints.length > 0, 'expected Edge Function entrypoints in source');
  assert.deepEqual(edgeOps, entrypoints);
  assert.deepEqual(listed, unclassified);
});

// ---------------------------------------------------------------------------
// INV-VERIFY-367: an Edge Function auth class is derived structurally (inert)
// or from a declared deciding guard the generator proves is called.
// ---------------------------------------------------------------------------

const EDGE_DECL = (functions) =>
  JSON.stringify({ schema: EDGE_AUTH_CLASSES_SCHEMA, functions });
const GUARDED_FN = `import { serve } from "../_shared/release-contained-serve.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
serve(async (req) => {
  const caller = await resolveCallerTenant(req);
  if ("error" in caller) return new Response("no", { status: caller.status });
  return new Response("ok");
});
`;
const INERT_FN = `import { serve } from "../_shared/release-contained-serve.ts";
import { corsHeaders } from "../_shared/cors.ts";
serve((req) => new Response("gone", { status: 410, headers: corsHeaders(null) }));
`;

function edgeCatalogue(files) {
  return buildCatalogue(enumerateOperations(fixtureRoot({ ...WIDGETS_FILES, ...files })));
}

test('INV-VERIFY-367 fixture: a declared deciding guard that is called classifies the function', () => {
  const catalogue = edgeCatalogue({
    'supabase/functions/guarded/index.ts': GUARDED_FN,
    [EDGE_AUTH_CLASSES_RELATIVE_PATH]: EDGE_DECL({
      guarded: { auth_class: 'edge-supabase-session', deciding_guard: 'resolveCallerTenant' },
    }),
  });
  const op = catalogue.operations.find((o) => o.id === 'edge:guarded');
  assert.equal(op.auth_class, 'edge-supabase-session');
  assert.deepEqual(op.guards, ['resolveCallerTenant']);
  assert.equal(catalogue.unclassified_count, 0);
});

test('INV-VERIFY-367 fixture: a declared guard that is never called fails generation', () => {
  const uncalled = GUARDED_FN.replace('await resolveCallerTenant(req)', '{ userId: "x" }');
  assert.throws(
    () =>
      edgeCatalogue({
        'supabase/functions/guarded/index.ts': uncalled,
        [EDGE_AUTH_CLASSES_RELATIVE_PATH]: EDGE_DECL({
          guarded: { auth_class: 'edge-supabase-session', deciding_guard: 'resolveCallerTenant' },
        }),
      }),
    /supabase\/functions\/guarded\/index\.ts: declared deciding_guard resolveCallerTenant is never called/,
  );
});

test('INV-VERIFY-367 fixture: an undeclared non-inert function stays unclassified', () => {
  const catalogue = edgeCatalogue({ 'supabase/functions/guarded/index.ts': GUARDED_FN });
  assert.equal(catalogue.operations.find((o) => o.id === 'edge:guarded').auth_class, 'unclassified');
  assert.equal(catalogue.unclassified_count, 1);
});

test('INV-VERIFY-367 fixture: inert is derived only for an I/O-free entrypoint or a leading top-level throw', () => {
  const catalogue = edgeCatalogue({
    'supabase/functions/gone/index.ts': INERT_FN,
    'supabase/functions/thrown/index.ts':
      'import { serve } from "../_shared/release-contained-serve.ts";\nthrow new Error("disabled");\nserve(() => fetch("https://x"));\n',
    'supabase/functions/env/index.ts': INERT_FN.replace('"gone"', 'Deno.env.get("K") ?? "gone"'),
    'supabase/functions/fetcher/index.ts': INERT_FN.replace('new Response("gone"', 'await fetch("https://x") && new Response("gone"'),
    'supabase/functions/dynimport/index.ts': INERT_FN.replace('new Response("gone"', '(await import("npm:x")) && new Response("gone"'),
    'supabase/functions/extra/index.ts': `import { x } from "../_shared/supabase-client.ts";\n${INERT_FN}`,
    'supabase/functions/lateThrow/index.ts':
      'import { serve } from "../_shared/release-contained-serve.ts";\nserve(() => fetch("https://x"));\nthrow new Error("late");\n',
    // Verdict findings 2-4: every way to load a module or reach a global the
    // closed allowlist does not name.
    'supabase/functions/reexport/index.ts': `${INERT_FN}export { db } from "../_shared/supabase-client.ts";\n`,
    'supabase/functions/globalIndex/index.ts': INERT_FN.replace('"gone"', 'globalThis["De" + "no"].env.get("K")'),
    'supabase/functions/computed/index.ts': INERT_FN.replace('"gone"', 'req["headers"]'),
    'supabase/functions/ctorEscape/index.ts': INERT_FN.replace('"gone"', 'Response.constructor("return 1")()'),
    'supabase/functions/unlisted/index.ts': INERT_FN.replace('"gone"', 'Bun.env.K'),
    'supabase/functions/importThenThrow/index.ts':
      'import { serve } from "../_shared/release-contained-serve.ts";\nimport "../_shared/side-effect.ts";\nthrow new Error("disabled");\n',
    'supabase/functions/throwWithIo/index.ts':
      'import { serve } from "../_shared/release-contained-serve.ts";\nthrow new Error(Deno.env.get("K"));\n',
    // Repair verdict findings A and B: a hoisted function the leading throw
    // calls, and a shorthand destructuring that binds `constructor` as a local.
    'supabase/functions/hoistedThrow/index.ts':
      'import { serve } from "../_shared/release-contained-serve.ts";\nthrow new Error(f());\nfunction f() { return Deno.env.get("K"); }\n',
    'supabase/functions/shorthandCtor/index.ts':
      `import { serve } from "../_shared/release-contained-serve.ts";\nconst { constructor } = () => 0;\nconstructor("return fetch(\\"https://x\\")")();\n${INERT_FN.split('\n').slice(1).join('\n')}`,
    'supabase/functions/stringCtor/index.ts':
      `import { serve } from "../_shared/release-contained-serve.ts";\nconst { "constructor": c } = () => 0;\nc("return 1")();\n${INERT_FN.split('\n').slice(1).join('\n')}`,
    'supabase/functions/computedCtor/index.ts':
      `import { serve } from "../_shared/release-contained-serve.ts";\nconst { ["constr" + "uctor"]: c } = () => 0;\nc("return 1")();\n${INERT_FN.split('\n').slice(1).join('\n')}`,
    'supabase/functions/hoistedPure/index.ts':
      'import { serve } from "../_shared/release-contained-serve.ts";\nthrow new Error(f());\nfunction f() { return "disabled"; }\n',
    'supabase/functions/meta/index.ts': `${INERT_FN.replace('serve(', 'if (import.meta.main) serve(')}`,
  });
  const cls = (name) => catalogue.operations.find((o) => o.id === `edge:${name}`).auth_class;
  assert.equal(cls('gone'), 'inert');
  assert.equal(cls('thrown'), 'inert');
  assert.equal(cls('meta'), 'inert');
  assert.equal(cls('hoistedPure'), 'inert');
  for (const name of [
    'env', 'fetcher', 'dynimport', 'extra', 'lateThrow', 'reexport', 'globalIndex',
    'computed', 'ctorEscape', 'unlisted', 'importThenThrow', 'throwWithIo',
    'hoistedThrow', 'shorthandCtor', 'stringCtor', 'computedCtor',
  ]) {
    assert.equal(cls(name), 'unclassified', name);
  }
});

test('INV-VERIFY-367 fixture: malformed, stale and shadowing declarations fail generation', () => {
  const cases = [
    [{ guarded: { auth_class: 'tenant-admin', deciding_guard: 'resolveCallerTenant' } }, /guarded: unknown auth_class "tenant-admin"/],
    // The backend's SupabaseGuard label is not in the Edge vocabulary: the G2.5
    // census would otherwise drop a call-proven Edge Function (verdict finding 1).
    [{ guarded: { auth_class: 'supabase-session', deciding_guard: 'resolveCallerTenant' } }, /guarded: unknown auth_class "supabase-session"/],
    [{ guarded: { auth_class: 'none-declared', deciding_guard: 'resolveCallerTenant' } }, /guarded: deciding_guard must be null for none-declared/],
    [{ guarded: { auth_class: 'edge-supabase-session', deciding_guard: null } }, /guarded: deciding_guard must be an identifier/],
    [{ ghost: { auth_class: 'none-declared', deciding_guard: null } }, /declares missing Edge Functions: ghost/],
    [{ gone: { auth_class: 'none-declared', deciding_guard: null } }, /gone: inert entrypoint must not be declared/],
  ];
  for (const [functions, expected] of cases) {
    assert.throws(
      () =>
        edgeCatalogue({
          'supabase/functions/guarded/index.ts': GUARDED_FN,
          'supabase/functions/gone/index.ts': INERT_FN,
          [EDGE_AUTH_CLASSES_RELATIVE_PATH]: EDGE_DECL(functions),
        }),
      expected,
    );
  }
  assert.throws(
    () => edgeCatalogue({ [EDGE_AUTH_CLASSES_RELATIVE_PATH]: JSON.stringify({ schema: 'other', functions: {} }) }),
    /schema must be brightpath\.edge-function-auth-classes\.v1/,
  );
});

test('INV-VERIFY-367 live: every Edge Function has a closed-vocabulary class and declared ones name their called guard', () => {
  const committed = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
  const declarations = JSON.parse(readFileSync(join(DEFAULT_ROOT, EDGE_AUTH_CLASSES_RELATIVE_PATH), 'utf8'));
  const allowed = new Set([...EDGE_DECLARED_AUTH_CLASSES, 'inert']);
  const edgeOps = committed.operations.filter((op) => op.surface === 'edge-function');
  assert.ok(edgeOps.length > 0);
  for (const op of edgeOps) {
    const name = op.id.slice('edge:'.length);
    assert.ok(allowed.has(op.auth_class), `${op.id}: ${op.auth_class}`);
    const declared = declarations.functions[name];
    if (op.auth_class === 'inert') {
      assert.equal(declared, undefined, op.id);
      assert.deepEqual(op.guards, []);
    } else {
      assert.equal(declared.auth_class, op.auth_class, op.id);
      assert.deepEqual(op.guards, declared.deciding_guard === null ? [] : [declared.deciding_guard], op.id);
    }
  }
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

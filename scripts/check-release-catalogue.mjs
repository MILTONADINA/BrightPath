#!/usr/bin/env node
// Feature 39 FR-008 / FR-012 build check for the typed release catalogue
// (backend/src/release-catalogue/release-catalogue.entries.ts).
//
// Pure and deterministic: no network, no Nest boot, no secrets read. It fails
// (exit 1) when
//   - an entry's binding is not in the generated route inventory
//     (backend/operation-catalogue.json, `backend:<METHOD> <path>` ids):
//     UNRECOGNIZED_BINDING;
//   - an FR-012 boot/meta route kind has no explicitly classed entry:
//     BOOT_ROUTE_UNCLASSED;
//   - two entries share a binding, or one id is reused for another binding with
//     different semantics, or an entry names another artifact member, or a
//     binding is a family/wildcard instead of one exact route.
// Inventory routes with no entry are UNMAPPED: they are denied at request time
// in a release-restricted runtime. The check is a ratchet over them (G2.1,
// INV-AUTHZ-028): the committed backend/release-catalogue-unmapped.baseline
// lists today's unmapped bindings; an unmapped route outside it fails
// (UNMAPPED_ROUTE), and a baseline row that is now mapped or no longer in the
// inventory fails (STALE_UNMAPPED_BASELINE), so the baseline only shrinks.
// `--tighten` rewrites the baseline only when no new unmapped route exists.
// INV-VERIFY-038-SHRINK-ONLY: the --tighten write below is guarded by the
// `unmapped_new > 0` refusal; scripts/check-release-catalogue-unmapped.test.mjs proves it.
//
// The startup check (release-catalogue-startup.service.ts) applies the full
// validateCatalogue rules to the bindings compiled into the running process.
//
// The release build measures its own artifact. `--release-build --artifact`
// hands the built module to backend/scripts/emit-release-artifact-observation.mjs
// (LB-06-F15) so the registered route set and the OpenAPI path set must equal
// the release allowlist exactly; any difference fails the build. A caller
// supplied observation file is still accepted for retained-evidence reruns.
//
// `--selftest` (INV-VERIFY-001, gate [86] order rule) classifies a table of
// hostile catalogues before the gate certifies the real tree: a complete one
// passes with its unmapped routes counted, and each defect above fails alone.
//
// Usage:
//   node scripts/check-release-catalogue.mjs --selftest
//   node scripts/check-release-catalogue.mjs
//   node scripts/check-release-catalogue.mjs --entries <ts> --inventory <json> [--json]
//   node scripts/check-release-catalogue.mjs --release-build <artifact-observation.json>
//   node scripts/check-release-catalogue.mjs --release-build --artifact <built-artifact.cjs>
//     [--allowlist-file <json>] [--entries <ts>]

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..');
export const ENTRIES_RELATIVE_PATH = 'backend/src/release-catalogue/release-catalogue.entries.ts';
export const INVENTORY_RELATIVE_PATH = 'backend/operation-catalogue.json';
export const UNMAPPED_BASELINE_RELATIVE_PATH = 'backend/release-catalogue-unmapped.baseline';
export const OBSERVATION_RELATIVE_PATH = 'backend/scripts/emit-release-artifact-observation.mjs';
export const RELEASE_BUILD_USAGE =
  'usage: --release-build <artifact-observation.json> | ' +
  '--release-build --artifact <built-artifact.cjs> [--allowlist-file <json>] [--entries <ts>]';

// Mirrors BOOT_ROUTE_KINDS in backend/src/common/release-operation-catalogue.helper.ts.
export const BOOT_ROUTE_KINDS = [
  'BOOTSTRAP',
  'HEALTH',
  'VERSION_POLICY',
  'LEAD',
  'AUTHENTICATION',
  'CALLBACK',
  'RECONCILIATION',
  'EMERGENCY_DISABLE',
];
const FAMILY_MARKERS = ['*', '**', '/:any', '(.*)'];
const BACKEND_ARTIFACT_MEMBER = 'backend';

function loadTypeScript(root) {
  const req = createRequire(join(root, 'backend', 'package.json'));
  return req('typescript');
}

/**
 * Transpile the typed entries file and evaluate it in an isolated context.
 * The file may hold only type imports (erased) and literal data; any runtime
 * import is refused so the check never executes application code.
 */
export function loadCatalogueEntries(entriesPath, root = DEFAULT_ROOT) {
  const ts = loadTypeScript(root);
  const source = readFileSync(entriesPath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: entriesPath,
  });
  const module = { exports: {} };
  const sandbox = {
    module,
    exports: module.exports,
    require: (name) => {
      throw new Error(`catalogue entries file must not import runtime code (${name})`);
    },
  };
  vm.runInNewContext(outputText, sandbox, { filename: entriesPath, timeout: 5_000 });
  const entries = module.exports.RELEASE_CATALOGUE_ENTRIES;
  if (!Array.isArray(entries)) throw new Error('RELEASE_CATALOGUE_ENTRIES export missing or not an array');
  return entries;
}

export function loadInventoryBindings(inventoryPath) {
  const doc = JSON.parse(readFileSync(inventoryPath, 'utf8'));
  if (doc.schema !== 'brightpath.operation-catalogue.v1' || !Array.isArray(doc.operations)) {
    throw new Error(`unrecognized route inventory schema in ${inventoryPath}`);
  }
  return new Set(
    doc.operations
      .filter((op) => op.surface === 'backend-http' && typeof op.id === 'string' && op.id.startsWith('backend:'))
      .map((op) => op.id.slice('backend:'.length)),
  );
}

/** One binding per line, sorted. A missing file is an error, never an empty baseline. */
export function loadUnmappedBaseline(path) {
  if (!existsSync(path)) throw new Error(`unmapped baseline is missing: ${path}`);
  return new Set(readFileSync(path, 'utf8').split('\n').filter((line) => line.length > 0));
}

function semanticsOf(e) {
  return JSON.stringify([e.semantic_digest, e.operation_class, e.scope_kind, e.effect_class]);
}

/** Pure verdict over parsed inputs; exported for the script's tests. */
export function checkReleaseCatalogue(entries, inventory, unmappedBaseline = null) {
  const failures = [];
  const byId = new Map();
  const bindings = new Set();
  for (const e of entries) {
    const id = String(e?.catalogue_operation_id ?? '');
    const binding = String(e?.binding ?? '');
    if (!inventory.has(binding)) failures.push({ defect: 'UNRECOGNIZED_BINDING', subject: `${id} -> ${binding}` });
    if (bindings.has(binding)) failures.push({ defect: 'DUPLICATE_BINDING', subject: binding });
    bindings.add(binding);
    const prior = byId.get(id);
    if (prior && prior.binding === binding) failures.push({ defect: 'DUPLICATE_ID', subject: id });
    else if (prior && semanticsOf(prior) !== semanticsOf(e)) failures.push({ defect: 'ALIAS_SEMANTICS_DIFFER', subject: id });
    else if (!prior) byId.set(id, e);
    if (e?.artifact_member !== BACKEND_ARTIFACT_MEMBER) {
      failures.push({ defect: 'WRONG_ARTIFACT', subject: `${id} -> ${e?.artifact_member}` });
    }
    if (FAMILY_MARKERS.some((m) => binding.includes(m)) || binding.endsWith('/') || !/^[A-Z]+ \//.test(binding)) {
      failures.push({ defect: 'FAMILY_ONLY_BINDING', subject: `${id} -> ${binding}` });
    }
  }
  const presentKinds = new Set(entries.map((e) => e?.boot_route_kind).filter(Boolean));
  for (const kind of BOOT_ROUTE_KINDS) {
    if (!presentKinds.has(kind)) failures.push({ defect: 'BOOT_ROUTE_UNCLASSED', subject: `boot-kind:${kind}` });
  }
  const unmapped = [...inventory].filter((b) => !bindings.has(b)).sort();
  let unmappedNew = 0;
  if (unmappedBaseline) {
    for (const binding of unmapped) {
      if (unmappedBaseline.has(binding)) continue;
      unmappedNew += 1;
      failures.push({ defect: 'UNMAPPED_ROUTE', subject: binding });
    }
    const unmappedSet = new Set(unmapped);
    for (const binding of [...unmappedBaseline].sort()) {
      if (!unmappedSet.has(binding)) failures.push({ defect: 'STALE_UNMAPPED_BASELINE', subject: binding });
    }
  }
  return {
    ok: failures.length === 0,
    failures,
    unmapped_count: unmapped.length,
    unmapped_new: unmappedNew,
    unmapped,
    entry_count: entries.length,
  };
}

function parseArgs(argv) {
  const args = { root: DEFAULT_ROOT, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--entries') args.entries = argv[++i];
    else if (a === '--inventory') args.inventory = argv[++i];
    else if (a === '--tighten') args.tighten = true;
    else if (a === '--root') args.root = resolve(argv[++i]);
    else throw new Error(`unknown argument: ${a}`);
  }
  args.entries = resolve(args.root, args.entries ?? ENTRIES_RELATIVE_PATH);
  args.inventory = resolve(args.root, args.inventory ?? INVENTORY_RELATIVE_PATH);
  args.baseline = resolve(args.root, UNMAPPED_BASELINE_RELATIVE_PATH);
  return args;
}

/**
 * Parse `--release-build` arguments. A bare path is a retained observation
 * file; `--artifact` measures a freshly built module instead.
 */
export function parseReleaseBuildArgs(argv) {
  const valueFlags = {
    '--artifact': 'artifact',
    '--allowlist-file': 'allowlistFile',
    '--entries': 'entries',
  };
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const key = valueFlags[flag];
    if (key) {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`missing value for ${flag}`);
      }
      args[key] = value;
      index += 1;
    } else if (flag.startsWith('--')) {
      throw new Error(`unknown argument: ${flag}`);
    } else if (args.observation === undefined) {
      args.observation = flag;
    } else {
      throw new Error(RELEASE_BUILD_USAGE);
    }
  }
  if ((args.observation === undefined) === (args.artifact === undefined)) {
    throw new Error(RELEASE_BUILD_USAGE);
  }
  return args;
}

/**
 * Measure the built artifact with the LB-06-F15 emitter and fail the build on
 * any registered route or OpenAPI path outside/below the release allowlist.
 * The emitter runs as its own process because it imports this module for the
 * catalogue loader; a nested ESM import would deadlock that cycle.
 */
function checkReleaseArtifactObservation(args) {
  const directory = mkdtempSync(join(tmpdir(), 'brightpath-release-observation-'));
  const observationPath = join(directory, 'observation.json');
  const emitterArgs = [
    resolve(DEFAULT_ROOT, OBSERVATION_RELATIVE_PATH),
    '--artifact',
    resolve(args.artifact),
    '--out',
    observationPath,
  ];
  if (args.allowlistFile) emitterArgs.push('--allowlist-file', resolve(args.allowlistFile));
  if (args.entries) emitterArgs.push('--entries', resolve(args.entries));
  try {
    const emitter = spawnSync(process.execPath, emitterArgs, {
      cwd: DEFAULT_ROOT,
      encoding: 'utf8',
    });
    if (emitter.stderr) process.stderr.write(emitter.stderr);
    if (!existsSync(observationPath)) {
      process.stdout.write(`release-build: findings=unmeasured\n`);
      return 1;
    }
    const observation = JSON.parse(readFileSync(observationPath, 'utf8'));
    process.stdout.write(
      `release-build: findings=${observation.findings.length} ` +
        `registered_routes=${observation.registered_routes.length} ` +
        `openapi_paths=${observation.openapi_paths.length}\n`,
    );
    return emitter.status === 0 && observation.admitted === true ? 0 : 1;
  } finally {
    if (existsSync(observationPath)) unlinkSync(observationPath);
    rmdirSync(directory);
  }
}

/** One valid entry per boot route kind, plus one ordinary operation. */
function selftestCatalogue() {
  const entry = (id, binding, extra = {}) => ({
    catalogue_operation_id: id,
    binding,
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    semantic_digest: `sha256:${id}`,
    operation_class: 'READ',
    scope_kind: 'TENANT',
    effect_class: 'NONE',
    ...extra,
  });
  const entries = BOOT_ROUTE_KINDS.map((kind, i) =>
    entry(`selftest.boot.${i}`, `GET /api/v1/selftest/boot/${i}`, { boot_route_kind: kind }),
  );
  entries.push(entry('selftest.read', 'GET /api/v1/selftest/read'));
  const inventory = new Set([...entries.map((e) => e.binding), 'POST /api/v1/selftest/unmapped']);
  return { entries, inventory, entry };
}

/** Hostile cases; returns the number that misclassified (0 = detector proven). */
export function selftest(write = (line) => process.stdout.write(`${line}\n`)) {
  const { entries, inventory, entry } = selftestCatalogue();
  const clean = checkReleaseCatalogue(entries, inventory);
  let wrong = 0;
  if (!clean.ok || clean.unmapped_count !== 1 || clean.entry_count !== entries.length) {
    write(`SELFTEST FAIL: a complete catalogue was not admitted with 1 unmapped route (${JSON.stringify(clean)})`);
    wrong += 1;
  }
  const withEntry = (extra) => [...entries, extra];
  const cases = [
    ['UNRECOGNIZED_BINDING', withEntry(entry('selftest.ghost', 'GET /api/v1/selftest/ghost'))],
    ['DUPLICATE_BINDING', withEntry(entry('selftest.twin', 'GET /api/v1/selftest/read'))],
    ['DUPLICATE_ID', withEntry(entry('selftest.read', 'GET /api/v1/selftest/read'))],
    [
      'ALIAS_SEMANTICS_DIFFER',
      withEntry(entry('selftest.read', 'POST /api/v1/selftest/unmapped', { operation_class: 'WRITE' })),
    ],
    ['WRONG_ARTIFACT', withEntry(entry('selftest.web', 'POST /api/v1/selftest/unmapped', { artifact_member: 'portal' }))],
    ['FAMILY_ONLY_BINDING', withEntry(entry('selftest.family', 'GET /api/v1/selftest/*'))],
    ['BOOT_ROUTE_UNCLASSED', entries.filter((e) => e.boot_route_kind !== 'HEALTH')],
  ];
  const grown = new Set([...inventory, 'DELETE /api/v1/selftest/new-unmapped']);
  const ratchet = checkReleaseCatalogue(entries, grown, new Set(['POST /api/v1/selftest/unmapped']));
  if (ratchet.ok || !ratchet.failures.some((f) => f.defect === 'UNMAPPED_ROUTE')) {
    write('SELFTEST FAIL: UNMAPPED_ROUTE was not detected');
    wrong += 1;
  }
  const stale = checkReleaseCatalogue(entries, inventory, new Set(['POST /api/v1/selftest/unmapped', 'GET /api/v1/selftest/read']));
  if (stale.ok || !stale.failures.some((f) => f.defect === 'STALE_UNMAPPED_BASELINE')) {
    write('SELFTEST FAIL: STALE_UNMAPPED_BASELINE was not detected');
    wrong += 1;
  }
  for (const [defect, hostile] of cases) {
    const verdict = checkReleaseCatalogue(hostile, new Set([...inventory, 'GET /api/v1/selftest/*']));
    if (verdict.ok || !verdict.failures.some((f) => f.defect === defect)) {
      write(`SELFTEST FAIL: ${defect} was not detected`);
      wrong += 1;
    }
  }
  write(
    wrong === 0
      ? `release-catalogue selftest: PASS (${cases.length + 3} cases)`
      : `release-catalogue selftest: FAIL (${wrong} misclassified)`,
  );
  return wrong;
}

export function main(argv = process.argv.slice(2)) {
  if (argv[0] === '--selftest') {
    if (argv.length !== 1) throw new Error('usage: --selftest takes no arguments');
    return selftest() === 0 ? 0 : 1;
  }
  // Release artifacts require independently measured router, discovery and
  // published sets. Never interpret the development inventory as that proof.
  if (argv[0] === '--release-build') {
    const args = parseReleaseBuildArgs(argv.slice(1));
    if (args.artifact !== undefined) return checkReleaseArtifactObservation(args);
    const req = createRequire(join(DEFAULT_ROOT, 'backend', 'package.json'));
    req('ts-node').register({
      transpileOnly: true,
      project: join(DEFAULT_ROOT, 'backend', 'tsconfig.json'),
    });
    const { checkReleaseBuildFile } = req(join(DEFAULT_ROOT, 'backend/scripts/adr007-release-build.ts'));
    const findings = checkReleaseBuildFile(resolve(args.observation));
    for (const finding of findings) process.stderr.write(`release-build: ${finding}\n`);
    process.stdout.write(`release-build: findings=${findings.length}\n`);
    return findings.length === 0 ? 0 : 1;
  }
  const args = parseArgs(argv);
  const entries = loadCatalogueEntries(args.entries, args.root);
  const inventory = loadInventoryBindings(args.inventory);
  const baseline = loadUnmappedBaseline(args.baseline);
  if (args.tighten) {
    const probe = checkReleaseCatalogue(entries, inventory, baseline);
    if (probe.unmapped_new > 0) throw new Error(`--tighten refused: ${probe.unmapped_new} new unmapped route(s)`);
    writeFileSync(args.baseline, probe.unmapped.map((b) => `${b}\n`).join(''));
  }
  const result = checkReleaseCatalogue(entries, inventory, args.tighten ? new Set(loadUnmappedBaseline(args.baseline)) : baseline);
  delete result.unmapped;
  if (args.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    for (const f of result.failures) process.stderr.write(`release-catalogue: ${f.defect} ${f.subject}\n`);
    process.stdout.write(
      `release-catalogue: entries=${result.entry_count} failures=${result.failures.length} ` +
        `catalogue_unmapped_binding_total=${result.unmapped_count} unmapped_new=${result.unmapped_new} ` +
        `(unmapped routes are denied in release-restricted runtimes; baseline ${UNMAPPED_BASELINE_RELATIVE_PATH})\n`,
    );
  }
  return result.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main();
  } catch (error) {
    process.stderr.write(`release-catalogue: ERROR ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}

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
// Inventory routes with no entry are listed as UNMAPPED and do NOT fail the
// build: they are denied at request time in a release-restricted runtime
// (spec Rollout: report-only inventory first, blocking in the release artifact).
//
// The startup check (release-catalogue-startup.service.ts) applies the full
// validateCatalogue rules to the bindings compiled into the running process.
//
// Usage:
//   node scripts/check-release-catalogue.mjs
//   node scripts/check-release-catalogue.mjs --entries <ts> --inventory <json> [--json]

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..');
export const ENTRIES_RELATIVE_PATH = 'backend/src/release-catalogue/release-catalogue.entries.ts';
export const INVENTORY_RELATIVE_PATH = 'backend/operation-catalogue.json';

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

function semanticsOf(e) {
  return JSON.stringify([e.semantic_digest, e.operation_class, e.scope_kind, e.effect_class]);
}

/** Pure verdict over parsed inputs; exported for the script's tests. */
export function checkReleaseCatalogue(entries, inventory) {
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
  return { ok: failures.length === 0, failures, unmapped_count: unmapped.length, entry_count: entries.length };
}

function parseArgs(argv) {
  const args = { root: DEFAULT_ROOT, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--entries') args.entries = argv[++i];
    else if (a === '--inventory') args.inventory = argv[++i];
    else if (a === '--root') args.root = resolve(argv[++i]);
    else throw new Error(`unknown argument: ${a}`);
  }
  args.entries = resolve(args.root, args.entries ?? ENTRIES_RELATIVE_PATH);
  args.inventory = resolve(args.root, args.inventory ?? INVENTORY_RELATIVE_PATH);
  return args;
}

export function main(argv = process.argv.slice(2)) {
  // Release artifacts require independently measured router, discovery and
  // published sets. Never interpret the development inventory as that proof.
  if (argv[0] === '--release-build') {
    if (argv.length !== 2) throw new Error('usage: --release-build <artifact-observation.json>');
    const req = createRequire(join(DEFAULT_ROOT, 'backend', 'package.json'));
    req('ts-node').register({
      transpileOnly: true,
      project: join(DEFAULT_ROOT, 'backend', 'tsconfig.json'),
    });
    const { checkReleaseBuildFile } = req(join(DEFAULT_ROOT, 'backend/scripts/adr007-release-build.ts'));
    const findings = checkReleaseBuildFile(resolve(argv[1]));
    for (const finding of findings) process.stderr.write(`release-build: ${finding}\n`);
    process.stdout.write(`release-build: findings=${findings.length}\n`);
    return findings.length === 0 ? 0 : 1;
  }
  const args = parseArgs(argv);
  const result = checkReleaseCatalogue(loadCatalogueEntries(args.entries, args.root), loadInventoryBindings(args.inventory));
  if (args.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    for (const f of result.failures) process.stderr.write(`release-catalogue: ${f.defect} ${f.subject}\n`);
    process.stdout.write(
      `release-catalogue: entries=${result.entry_count} failures=${result.failures.length} ` +
        `catalogue_unmapped_binding_total=${result.unmapped_count} (unmapped routes are denied in release-restricted runtimes)\n`,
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

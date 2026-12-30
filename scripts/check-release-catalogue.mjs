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
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { enumerateOperations } from './generate-operation-catalogue.mjs';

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
  if (!Array.isArray(entries))
    throw new Error('RELEASE_CATALOGUE_ENTRIES export missing or not an array');
  return entries;
}

export function loadInventoryBindings(inventoryPath) {
  const doc = JSON.parse(readFileSync(inventoryPath, 'utf8'));
  if (doc.schema !== 'brightpath.operation-catalogue.v1' || !Array.isArray(doc.operations)) {
    throw new Error(`unrecognized route inventory schema in ${inventoryPath}`);
  }
  return new Set(
    doc.operations
      .filter(
        (op) =>
          op.surface === 'backend-http' && typeof op.id === 'string' && op.id.startsWith('backend:')
      )
      .map((op) => op.id.slice('backend:'.length))
  );
}

/** One binding per line, sorted. A missing file is an error, never an empty baseline. */
export function loadUnmappedBaseline(path) {
  if (!existsSync(path)) throw new Error(`unmapped baseline is missing: ${path}`);
  return new Set(
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((line) => line.length > 0)
  );
}

function semanticsOf(e) {
  return JSON.stringify([e.semantic_digest, e.operation_class, e.scope_kind, e.effect_class]);
}

// Amendment 4 OD-RUNTIME-4: exact retained ids, never a prefix exemption.
export const DENY_ONLY_CONTROL_IDS = [
  'release.control.admit_manifest',
  'release.control.activate_manifest',
  'release.control.rollback_manifest',
  'release.control.emergency_disable',
  'release.control.list_receipts',
];

/** Read versioned literal declarations; never execute a boot verifier. */
export function loadControlPlaneContract(root = DEFAULT_ROOT) {
  const ts = loadTypeScript(root);
  const path = join(root, 'backend/src/release-authority/boot-policy-v2.helper.ts');
  const sf = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const literal = (node) => {
    if (ts.isAsExpression(node)) return literal(node.expression);
    if (ts.isStringLiteral(node)) return node.text;
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
    if (ts.isObjectLiteralExpression(node))
      return Object.fromEntries(
        node.properties.map((p) => {
          if (!ts.isPropertyAssignment(p) || !ts.isStringLiteral(p.name))
            throw new Error('control binding keys must be literal');
          return [p.name.text, literal(p.initializer)];
        })
      );
    throw new Error('control-plane contract must be literal');
  };
  const declarations = new Map();
  for (const statement of sf.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name))
        declarations.set(declaration.name.text, declaration.initializer);
    }
  }
  const names = [
    'CONTROL_PLANE_V2_ROUTES',
    'CONTROL_PLANE_PREREQUISITE_ROUTES',
    'CONTROL_PLANE_PREREQUISITE_BINDINGS',
  ];
  const [routes, prerequisites, bindings] = names.map((name) => {
    const node = declarations.get(name);
    if (!node) throw new Error(`missing literal control-plane contract: ${name}`);
    return literal(node);
  });
  if (routes.length !== 6 || prerequisites.length !== 3 || Object.keys(bindings).length !== 6)
    throw new Error('control-plane contract is not the closed amendment-4 set');
  // Amendment 7 extends catalogue vocabulary, never v2/v3 runtime admission.
  const v4Path = join(root, 'backend/src/release-authority/boot-policy-v4.helper.ts');
  const v4 = ts.createSourceFile(v4Path, readFileSync(v4Path, 'utf8'), ts.ScriptTarget.Latest, true);
  const v4Declarations = new Map();
  for (const statement of v4.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name))
        v4Declarations.set(declaration.name.text, declaration.initializer);
    }
  }
  const operation = literal(v4Declarations.get('COHORT_CHANGE_OPERATION'));
  const routeId = literal(v4Declarations.get('COHORT_CHANGE_ROUTE_ID'));
  const table = v4Declarations.get('CONTROL_PLANE_V4_PREREQUISITE_BINDINGS');
  if (!table || !ts.isAsExpression(table) || !ts.isObjectLiteralExpression(table.expression))
    throw new Error('missing literal v4 prerequisite bindings');
  const added = table.expression.properties.filter(ts.isPropertyAssignment);
  if (added.length !== 2 || !ts.isComputedPropertyName(added[0].name) ||
      added[0].name.expression.getText(v4) !== 'COHORT_CHANGE_OPERATION' ||
      literal(added[1].name) !== 'identity.platform_administrator.invitation_issue' ||
      JSON.stringify(literal(added[0].initializer)) !== JSON.stringify(['PLATFORM_RELEASE_CONTROL', 'LIVE_RELEASE_OWNER']) ||
      JSON.stringify(literal(added[1].initializer)) !== JSON.stringify(['PLATFORM_ROLE_GRANT', 'FIRST_SCHOOL_AND_PROVISION_GRANT']) ||
      operation !== 'control-plane:release-authority.change-cohort' ||
      routeId !== 'backend:POST /api/v1/release-authority/cohorts/changes')
    throw new Error('control-plane v4 contract is not the closed amendment-7 extension');
  bindings[operation] = literal(added[0].initializer);
  bindings['identity.platform_administrator.invitation_issue'] = literal(added[1].initializer);
  routes.push(['POST', routeId.slice('backend:POST '.length), operation.slice('control-plane:'.length)]);
  return { routes, prerequisites, bindings };
}

/** SEC127-DUAL-USE-PREREQ: exact dual-use routes, never a prefix exemption. */
const DUAL_USE_PREREQUISITES = [
  'POST /api/v1/auth/web-session/elevate',
  'POST /api/v1/auth/web-session/mfa/challenge',
  'POST /api/v1/auth/web-session/mfa/verify',
];

/** Two-way equality against source-enumerated registered routes, not a baseline. */
export function checkControlPlaneBindings(entries, mounted, contract) {
  const failures = [];
  const fail = (defect, subject) => failures.push({ defect, subject });
  const prerequisites = contract.prerequisites.map(([method, path]) => `${method} ${path}`);
  for (const binding of DUAL_USE_PREREQUISITES) {
    if (!prerequisites.includes(binding)) fail('DUAL_USE_PREREQUISITE_MISSING', binding);
  }
  for (const binding of prerequisites) {
    if (!DUAL_USE_PREREQUISITES.includes(binding))
      fail('DUAL_USE_PREREQUISITE_UNEXPECTED', binding);
  }
  const pair = (operation) => {
    const [purpose, extra_authority] = contract.bindings[operation] ?? [];
    return { operation, purpose, extra_authority };
  };
  const expected = new Map([
    ...contract.routes.map(([method, path, operation]) => [
      `${method} ${path}`,
      {
        kind: operation === 'platform.tenant.provision' ? 'PROVISIONING' : 'AUTHORITY',
        bindings: [pair(`control-plane:${operation}`)],
      },
    ]),
    ...contract.prerequisites.map(([method, path]) => [
      `${method} ${path}`,
      { kind: 'PREREQUISITE', bindings: Object.keys(contract.bindings).map(pair) },
    ]),
  ]);
  for (const binding of mounted) {
    if (/^[A-Z]+ \/api\/v1\/release-authority\//.test(binding) && !expected.has(binding))
      fail('CONTROL_ROUTE_UNBOUND', binding);
  }
  for (const [binding, metadata] of expected) {
    if (!mounted.has(binding)) fail('CONTROL_ROUTE_NOT_MOUNTED', binding);
    const matches = entries.filter((e) => e.binding === binding);
    if (matches.length !== 1) {
      fail('CONTROL_ROUTE_ENTRY_COUNT', binding);
      continue;
    }
    const e = matches[0];
    if (JSON.stringify(e.control_plane) !== JSON.stringify(metadata))
      fail('CONTROL_AUTHORITY_BINDING_MISMATCH', binding);
    const dualUse = DUAL_USE_PREREQUISITES.includes(binding);
    for (const [key, value] of Object.entries({
      operation_class: dualUse ? 'AUTHENTICATION_BFF' : 'RELEASE_CONTROL',
      scope_kind: dualUse ? 'TENANT_SCHOOL' : 'CONTROL_PLANE',
      authentication_class: dualUse ? 'USER' : 'CONTROL_PLANE',
      idempotency: 'INTENT_ID',
      effect_class: 'ZERO_OR_ONE',
      boot_rule: 'TCB_ONLY',
    })) {
      if (e[key] !== value) fail('CONTROL_ENTRY_CONTRACT_MISMATCH', `${binding}:${key}`);
    }
  }
  for (const e of entries) {
    if (DENY_ONLY_CONTROL_IDS.includes(e.catalogue_operation_id)) {
      if (e.deny_only !== true || e.control_plane !== undefined)
        fail('LEGACY_CONTROL_NOT_DENY_ONLY', e.catalogue_operation_id);
      continue;
    }
    if (
      (e.operation_class === 'RELEASE_CONTROL' || e.control_plane !== undefined) &&
      !expected.has(e.binding)
    )
      fail('CONTROL_ENTRY_NOT_MOUNTED', e.catalogue_operation_id);
  }
  for (const id of DENY_ONLY_CONTROL_IDS) {
    if (entries.filter((e) => e.catalogue_operation_id === id).length !== 1)
      fail('LEGACY_CONTROL_ENTRY_COUNT', id);
  }
  return failures;
}

/** Pure verdict over parsed inputs; exported for the script's tests. */
export function checkReleaseCatalogue(entries, inventory, unmappedBaseline = null) {
  const failures = [];
  const byId = new Map();
  const bindings = new Set();
  for (const e of entries) {
    const id = String(e?.catalogue_operation_id ?? '');
    const binding = String(e?.binding ?? '');
    if (!inventory.has(binding))
      failures.push({ defect: 'UNRECOGNIZED_BINDING', subject: `${id} -> ${binding}` });
    if (bindings.has(binding)) failures.push({ defect: 'DUPLICATE_BINDING', subject: binding });
    bindings.add(binding);
    const prior = byId.get(id);
    if (prior && prior.binding === binding) failures.push({ defect: 'DUPLICATE_ID', subject: id });
    else if (prior && semanticsOf(prior) !== semanticsOf(e))
      failures.push({ defect: 'ALIAS_SEMANTICS_DIFFER', subject: id });
    else if (!prior) byId.set(id, e);
    if (e?.artifact_member !== BACKEND_ARTIFACT_MEMBER) {
      failures.push({ defect: 'WRONG_ARTIFACT', subject: `${id} -> ${e?.artifact_member}` });
    }
    if (
      FAMILY_MARKERS.some((m) => binding.includes(m)) ||
      binding.endsWith('/') ||
      !/^[A-Z]+ \//.test(binding)
    ) {
      failures.push({ defect: 'FAMILY_ONLY_BINDING', subject: `${id} -> ${binding}` });
    }
  }
  const presentKinds = new Set(entries.map((e) => e?.boot_route_kind).filter(Boolean));
  for (const kind of BOOT_ROUTE_KINDS) {
    if (!presentKinds.has(kind))
      failures.push({ defect: 'BOOT_ROUTE_UNCLASSED', subject: `boot-kind:${kind}` });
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
      if (!unmappedSet.has(binding))
        failures.push({ defect: 'STALE_UNMAPPED_BASELINE', subject: binding });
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
        `openapi_paths=${observation.openapi_paths.length}\n`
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
    entry(`selftest.boot.${i}`, `GET /api/v1/selftest/boot/${i}`, { boot_route_kind: kind })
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
    write(
      `SELFTEST FAIL: a complete catalogue was not admitted with 1 unmapped route (${JSON.stringify(clean)})`
    );
    wrong += 1;
  }
  const withEntry = (extra) => [...entries, extra];
  const cases = [
    ['UNRECOGNIZED_BINDING', withEntry(entry('selftest.ghost', 'GET /api/v1/selftest/ghost'))],
    ['DUPLICATE_BINDING', withEntry(entry('selftest.twin', 'GET /api/v1/selftest/read'))],
    ['DUPLICATE_ID', withEntry(entry('selftest.read', 'GET /api/v1/selftest/read'))],
    [
      'ALIAS_SEMANTICS_DIFFER',
      withEntry(
        entry('selftest.read', 'POST /api/v1/selftest/unmapped', { operation_class: 'WRITE' })
      ),
    ],
    [
      'WRONG_ARTIFACT',
      withEntry(
        entry('selftest.web', 'POST /api/v1/selftest/unmapped', { artifact_member: 'portal' })
      ),
    ],
    ['FAMILY_ONLY_BINDING', withEntry(entry('selftest.family', 'GET /api/v1/selftest/*'))],
    ['BOOT_ROUTE_UNCLASSED', entries.filter((e) => e.boot_route_kind !== 'HEALTH')],
  ];
  const grown = new Set([...inventory, 'DELETE /api/v1/selftest/new-unmapped']);
  const ratchet = checkReleaseCatalogue(
    entries,
    grown,
    new Set(['POST /api/v1/selftest/unmapped'])
  );
  if (ratchet.ok || !ratchet.failures.some((f) => f.defect === 'UNMAPPED_ROUTE')) {
    write('SELFTEST FAIL: UNMAPPED_ROUTE was not detected');
    wrong += 1;
  }
  const stale = checkReleaseCatalogue(
    entries,
    inventory,
    new Set(['POST /api/v1/selftest/unmapped', 'GET /api/v1/selftest/read'])
  );
  if (stale.ok || !stale.failures.some((f) => f.defect === 'STALE_UNMAPPED_BASELINE')) {
    write('SELFTEST FAIL: STALE_UNMAPPED_BASELINE was not detected');
    wrong += 1;
  }
  for (const [defect, hostile] of cases) {
    const verdict = checkReleaseCatalogue(
      hostile,
      new Set([...inventory, 'GET /api/v1/selftest/*'])
    );
    if (verdict.ok || !verdict.failures.some((f) => f.defect === defect)) {
      write(`SELFTEST FAIL: ${defect} was not detected`);
      wrong += 1;
    }
  }
  write(
    wrong === 0
      ? `release-catalogue selftest: PASS (${cases.length + 3} cases)`
      : `release-catalogue selftest: FAIL (${wrong} misclassified)`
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
    const { checkReleaseBuildFile } = req(
      join(DEFAULT_ROOT, 'backend/scripts/adr007-release-build.ts')
    );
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
    if (probe.unmapped_new > 0)
      throw new Error(`--tighten refused: ${probe.unmapped_new} new unmapped route(s)`);
    writeFileSync(args.baseline, probe.unmapped.map((b) => `${b}\n`).join(''));
  }
  const result = checkReleaseCatalogue(
    entries,
    inventory,
    args.tighten ? new Set(loadUnmappedBaseline(args.baseline)) : baseline
  );
  const contract = loadControlPlaneContract(args.root);
  const mounted = new Set(
    enumerateOperations(args.root)
      .filter((op) => op.surface === 'backend-http')
      .map((op) => `${op.method} ${op.path}`)
  );
  result.failures.push(...checkControlPlaneBindings(entries, mounted, contract));
  result.ok = result.failures.length === 0;
  delete result.unmapped;
  if (args.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    for (const f of result.failures)
      process.stderr.write(`release-catalogue: ${f.defect} ${f.subject}\n`);
    process.stdout.write(
      `release-catalogue: entries=${result.entry_count} failures=${result.failures.length} ` +
        `catalogue_unmapped_binding_total=${result.unmapped_count} unmapped_new=${result.unmapped_new} ` +
        `(unmapped routes are denied in release-restricted runtimes; baseline ${UNMAPPED_BASELINE_RELATIVE_PATH})\n`
    );
  }
  return result.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main();
  } catch (error) {
    process.stderr.write(
      `release-catalogue: ERROR ${error instanceof Error ? error.message : String(error)}\n`
    );
    process.exitCode = 1;
  }
}

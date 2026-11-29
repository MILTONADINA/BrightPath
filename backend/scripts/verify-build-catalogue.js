#!/usr/bin/env node
// G2.2 / INV-AUTHZ-028 build half: the production build itself rejects a
// missing, duplicate or orphan operation and emits the hashed catalogue.
//
// Runs as the last step of `npm run build`, after `nest build` and
// verify-build-artifact.js. It reads only files inside backend/ (the
// self-hosted image builds with backend/ as its whole context, so the
// repository-level generator and supabase/functions are not present there):
//   - backend/operation-catalogue.json, the committed content-addressed
//     catalogue the boot probe also recomputes;
//   - the BUILT artifact: dist/release-artifact/release-artifact.entry.js,
//     whose controllers are the classes the compiled AppModule graph registers
//     (Nest preview mode; no provider is constructed, no environment file or
//     secret is read, no network is touched).
//
// It fails the build when:
//   - the catalogue digest is not the content address of its operations, or
//     its count/sort/uniqueness is broken (duplicate id);
//   - the built artifact serves an HTTP route the catalogue lacks (missing);
//   - the catalogue lists a backend-http operation no compiled controller
//     declares (orphan), or a scheduled job whose GET route is not served;
//     a compiled controller the build's environment leaves unregistered is
//     recorded as withheld, not failed;
//   - two built handlers bind the same method and path (duplicate binding).
// On success it writes dist/operation-catalogue.build.json: the catalogue
// digest, the sha256 of the exact catalogue bytes and the built route digest.
//
// Edge Function and control-plane rows are not derivable from backend/ alone;
// gate [6] (`node scripts/generate-operation-catalogue.mjs --check`) owns them.

const { createHash } = require('node:crypto');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');

const RECEIPT_SCHEMA = 'brightpath.operation-catalogue.build-receipt.v1';
const CATALOGUE_SCHEMA = 'brightpath.operation-catalogue.v1';
const GLOBAL_PREFIX = 'api/v1';
const ENTRY_RELATIVE = join(
  'dist',
  'release-artifact',
  'release-artifact.entry.js',
);
const RECEIPT_RELATIVE = join('dist', 'operation-catalogue.build.json');
// Same key as FAMILY_WITHHELD_ROUTE_METADATA in
// src/common/department-family-release.helper.ts.
const WITHHELD_ROUTE_METADATA = 'brightpath:family-withheld-route';

// Same canonical form as scripts/generate-operation-catalogue.mjs
// (canonicalJson/digestOperations), so the digest is the one gate [6] writes.
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

function digestOperations(operations) {
  return `sha256:${sha256(canonicalJson(operations))}`;
}

function joinRoutePath(...segments) {
  const parts = segments
    .flatMap((segment) => String(segment).split('/'))
    .filter((part) => part.length > 0);
  return `/${parts.join('/')}`;
}

function pathList(value) {
  if (value === undefined) return ['/'];
  return Array.isArray(value) ? value : [value];
}

// Every (method, path) binding the built controllers declare, read from the
// same decorator metadata the Nest router explorer reads. With
// `includeWithheld`, a legacy family handler whose route FamilyRouteInBuild
// stripped outside the build (common/department-family-release.helper.ts)
// contributes the binding it kept under WITHHELD_ROUTE_METADATA: it is
// compiled in but withheld, never served.
function builtRoutes(controllers, nest, { includeWithheld = false } = {}) {
  const { PATH_METADATA, METHOD_METADATA } = nest.constants;
  const { RequestMethod } = nest.common;
  const bindings = [];
  for (const controller of new Set(controllers)) {
    const prefixes = pathList(Reflect.getMetadata(PATH_METADATA, controller));
    const seen = new Set();
    for (
      let proto = controller.prototype;
      proto && proto !== Object.prototype;
      proto = Object.getPrototypeOf(proto)
    ) {
      for (const name of Object.getOwnPropertyNames(proto)) {
        if (name === 'constructor' || seen.has(name)) continue;
        seen.add(name);
        const handler = Object.getOwnPropertyDescriptor(proto, name)?.value;
        if (typeof handler !== 'function') continue;
        const declared = Reflect.getMetadata(METHOD_METADATA, handler);
        const kept =
          includeWithheld && declared === undefined
            ? Reflect.getMetadata(WITHHELD_ROUTE_METADATA, handler)
            : undefined;
        const method = declared ?? kept?.method;
        if (method === undefined) continue;
        const handlerPath =
          declared === undefined
            ? kept.path
            : Reflect.getMetadata(PATH_METADATA, handler);
        for (const prefix of prefixes) {
          for (const suffix of pathList(handlerPath)) {
            const verb = RequestMethod[method];
            const path = joinRoutePath(GLOBAL_PREFIX, prefix, suffix);
            bindings.push({
              id: `backend:${verb} ${path}`,
              handler: `${controller.name}.${name}`,
            });
          }
        }
      }
    }
  }
  return bindings;
}

function catalogueProblems(catalogue) {
  const problems = [];
  if (catalogue.schema !== CATALOGUE_SCHEMA)
    problems.push(
      `catalogue schema is ${catalogue.schema}, expected ${CATALOGUE_SCHEMA}`,
    );
  const operations = Array.isArray(catalogue.operations)
    ? catalogue.operations
    : [];
  if (!Array.isArray(catalogue.operations))
    problems.push('catalogue has no operations array');
  if (catalogue.count !== operations.length)
    problems.push(
      `catalogue count ${catalogue.count} != ${operations.length} operations`,
    );
  const digest = digestOperations(operations);
  if (catalogue.digest !== digest)
    problems.push(
      `catalogue digest ${catalogue.digest} is not the content address ${digest}`,
    );
  for (let i = 1; i < operations.length; i += 1) {
    const [a, b] = [operations[i - 1].id, operations[i].id];
    if (a === b) problems.push(`duplicate catalogue operation id: ${b}`);
    else if (a > b) problems.push(`catalogue is not sorted by id at ${b}`);
  }
  return problems;
}

// `registered` are the bindings the built AppModule graph serves under this
// build's environment; `compiled` are the ids every compiled controller in a
// catalogued source module declares, registered or not. A release-restricted
// runtime legitimately leaves some compiled controllers unregistered (for
// example DEPARTMENTS_CONTROLLERS, the BFF ceremony routes): such an operation
// is withheld, not orphaned. An orphan has no compiled handler at all.
function routeProblems(catalogue, registered, compiled) {
  const problems = [];
  const served = new Map();
  for (const binding of registered) {
    const first = served.get(binding.id);
    if (first)
      problems.push(
        `duplicate built binding ${binding.id} (${first}, ${binding.handler})`,
      );
    else served.set(binding.id, binding.handler);
  }
  const operations = Array.isArray(catalogue.operations)
    ? catalogue.operations
    : [];
  const listed = new Set(
    operations.filter((op) => op.surface === 'backend-http').map((op) => op.id),
  );
  for (const id of [...served.keys()].sort()) {
    if (!listed.has(id))
      problems.push(
        `missing: built route ${id} (${served.get(id)}) is not in the catalogue`,
      );
  }
  const withheld = [];
  for (const id of [...listed].sort()) {
    if (served.has(id)) continue;
    if (compiled.has(id)) withheld.push(id);
    else
      problems.push(
        `orphan: catalogue operation ${id} has no handler in the built artifact`,
      );
  }
  for (const op of operations.filter((o) => o.surface === 'scheduled-job')) {
    if (!served.has(`backend:GET ${op.path}`))
      problems.push(`orphan: scheduled job ${op.id} has no built GET route`);
  }
  return { problems, served: [...served.keys()].sort(), withheld };
}

// Compiled controller classes exported by each catalogued backend-http source
// module (backend/src/x.ts -> dist/x.js). A missing module contributes none.
function compiledControllers(backendRoot, catalogue, nest) {
  const { CONTROLLER_WATERMARK } = nest.constants;
  const operations = Array.isArray(catalogue.operations)
    ? catalogue.operations
    : [];
  const sources = new Set(
    operations
      .filter(
        (op) => op.surface === 'backend-http' && typeof op.source === 'string',
      )
      .map((op) => op.source),
  );
  const classes = [];
  for (const source of [...sources].sort()) {
    const relativeSource = source
      .replace(/^backend\/src\//, '')
      .replace(/\.ts$/, '.js');
    const file = join(backendRoot, 'dist', relativeSource);
    if (!source.startsWith('backend/src/') || !existsSync(file)) continue;
    for (const value of Object.values(require(file))) {
      if (
        typeof value === 'function' &&
        Reflect.getMetadata(CONTROLLER_WATERMARK, value) === true
      ) {
        classes.push(value);
      }
    }
  }
  return classes;
}

// The Nest packages this backend (the artifact's own dependency tree) installs.
function loadNest() {
  return {
    constants: require('@nestjs/common/constants'),
    common: require('@nestjs/common'),
  };
}

async function verifyBuildCatalogue({
  backendRoot = resolve(__dirname, '..'),
  loadArtifact = (root) => require(join(root, ENTRY_RELATIVE)),
  nest = loadNest(),
  loadCompiled = compiledControllers,
  writeReceipt = true,
} = {}) {
  const cataloguePath = join(backendRoot, 'operation-catalogue.json');
  if (!existsSync(cataloguePath))
    return { ok: false, errors: [`missing ${cataloguePath}`] };
  const bytes = readFileSync(cataloguePath, 'utf8');
  const catalogue = JSON.parse(bytes);
  const errors = catalogueProblems(catalogue);
  const artifact = await loadArtifact(backendRoot);
  const controllers =
    artifact && Array.isArray(artifact.controllers) ? artifact.controllers : [];
  if (controllers.length === 0)
    errors.push('the built artifact registers no controllers');
  const compiled = new Set(
    builtRoutes(
      [...controllers, ...loadCompiled(backendRoot, catalogue, nest)],
      nest,
      { includeWithheld: true },
    ).map((b) => b.id),
  );
  const routes = routeProblems(
    catalogue,
    builtRoutes(controllers, nest),
    compiled,
  );
  errors.push(...routes.problems);
  const receipt = {
    schema: RECEIPT_SCHEMA,
    catalogue_digest: catalogue.digest,
    catalogue_sha256: `sha256:${sha256(bytes)}`,
    catalogue_count: catalogue.count,
    built_route_count: routes.served.length,
    built_route_digest: digestOperations(routes.served),
    // Catalogued operations compiled into the artifact but not registered
    // under this build's environment (release-restricted absence).
    withheld_by_runtime: routes.withheld,
  };
  if (errors.length === 0 && writeReceipt) {
    writeFileSync(
      join(backendRoot, RECEIPT_RELATIVE),
      `${JSON.stringify(receipt, null, 2)}\n`,
    );
  }
  return { ok: errors.length === 0, errors, receipt };
}

async function main() {
  const result = await verifyBuildCatalogue();
  if (!result.ok) {
    console.error(
      'FAIL: operation catalogue does not match the built artifact:',
    );
    for (const error of result.errors.slice(0, 25)) console.error(`  ${error}`);
    if (result.errors.length > 25)
      console.error(`  ... ${result.errors.length - 25} more problem(s)`);
    process.exitCode = 1;
    return;
  }
  const { receipt } = result;
  console.log(
    `PASS: operation catalogue matches the built artifact (${receipt.catalogue_digest} count=${receipt.catalogue_count} ` +
      `built_routes=${receipt.built_route_count} withheld=${receipt.withheld_by_runtime.length}); receipt ${RECEIPT_RELATIVE}`,
  );
}

if (require.main === module) {
  main().then(
    () => process.exit(process.exitCode ?? 0),
    (error) => {
      console.error(
        `FAIL: operation catalogue build check crashed: ${error && error.stack ? error.stack : error}`,
      );
      process.exit(1);
    },
  );
}

module.exports = {
  canonicalJson,
  digestOperations,
  builtRoutes,
  compiledControllers,
  verifyBuildCatalogue,
};

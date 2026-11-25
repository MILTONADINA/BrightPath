#!/usr/bin/env node
/**
 * LB-06-F15 (ADR-007 section 3) build-time observation for the backend artifact.
 *
 * The deployed production artifact must register exactly the release allowlist:
 * "the registered route set and the OpenAPI path set equal the release allowlist
 * exactly". This script measures those two sets from a BUILT artifact (never
 * from the development inventory) and fails closed on any difference:
 *   - a registered route the allowlist does not admit (ROUTE:EXTRA),
 *   - an allowlisted route the artifact does not register (ROUTE:MISSING),
 *   - a route registered twice (ROUTE:DUPLICATE),
 *   - an OpenAPI path outside the allowlist (OPENAPI:EXTRA),
 *   - an allowlisted OpenAPI path the document does not publish
 *     (OPENAPI:MISSING), or a path published twice (OPENAPI:DUPLICATE).
 *
 * Artifact module contract (CommonJS, as emitted by `nest build`):
 *   module.exports = {
 *     controllers,      // loaded Nest controller classes, decorator metadata intact
 *     registrations,    // optional non-HTTP {kind,name,target,method} registrations
 *     openapi,          // the emitted OpenAPI document ({openapi, paths})
 *     artifact_member,  // optional, defaults to "backend"
 *   }
 * A module may export a thenable instead, because the release artifact builds
 * its OpenAPI document from a Nest application; it is awaited before any set is
 * measured.
 * Route identity is derived with the same helpers the release gate uses
 * (handlerBindings), so the observation cannot drift from the admitted bindings.
 * The published OpenAPI document names a parameter `{id}` where the release
 * identity uses `:id`, so published paths are normalised to the release form
 * before the two sets are compared.
 *
 * The allowlist is explicit and required: --allowlist-file or
 * RELEASE_BUILD_ALLOWLIST_JSON. There is no default, no wildcard and no
 * fallback to the whole catalogue; a missing or empty allowlist fails closed.
 *
 * Usage:
 *   node backend/scripts/emit-release-artifact-observation.mjs \
 *     --artifact <built-artifact.cjs> [--allowlist-file <allowlist.json>]
 *     [--entries <release-catalogue.entries.ts>] [--out <observation.json>]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadCatalogueEntries } from '../../scripts/check-release-catalogue.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = resolve(SCRIPT_DIR, '..');
export const REPO_ROOT = resolve(BACKEND_ROOT, '..');
export const DEFAULT_ENTRIES = resolve(
  BACKEND_ROOT,
  'src/release-catalogue/release-catalogue.entries.ts',
);
export const OBSERVATION_SCHEMA = 'brightpath.release-artifact-observation.v1';
export const OPENAPI_METHODS = [
  'get',
  'put',
  'post',
  'delete',
  'options',
  'head',
  'patch',
  'trace',
];
const HTTP_BINDING = /^[A-Z]+ \//;
const OPENAPI_PARAMETER = /\{([^}/]+)\}/g;

let cachedHelpers;

/** Load the release-gate helpers so binding identity is single-sourced. */
function releaseHelpers() {
  if (cachedHelpers) return cachedHelpers;
  const req = createRequire(resolve(BACKEND_ROOT, 'package.json'));
  req('ts-node').register({
    transpileOnly: true,
    project: resolve(BACKEND_ROOT, 'tsconfig.json'),
  });
  const load = (relative) => req(resolve(BACKEND_ROOT, relative));
  cachedHelpers = {
    ...load('src/release-catalogue/adr007-release-inventory.helper.ts'),
    ...load(
      'src/release-catalogue/adr007-executable-registration.helper.ts',
    ),
    ...load('src/release-catalogue/adr007-release-exclusion.helper.ts'),
  };
  return cachedHelpers;
}

/** Strict allowlist parse: non-empty, string-only, duplicate-free. */
export function parseReleaseAllowlist(value) {
  const parsed = typeof value === 'string' ? JSON.parse(value) : value;
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('INVALID_RELEASE_BUILD_ALLOWLIST');
  }
  const seen = new Set();
  for (const id of parsed) {
    if (typeof id !== 'string' || id.length === 0) {
      throw new Error('INVALID_RELEASE_BUILD_ALLOWLIST');
    }
    if (seen.has(id)) throw new Error(`DUPLICATE_RELEASE_OPERATION:${id}`);
    seen.add(id);
  }
  return [...parsed].sort();
}

/** The HTTP bindings an allowlist admits, derived from the catalogue entries. */
export function releaseRouteExpectation(entries, allowlist) {
  const { admittedReleaseEntries } = releaseHelpers();
  const findings = [];
  let admitted;
  try {
    admitted = admittedReleaseEntries(entries, allowlist);
  } catch (error) {
    findings.push(
      `ALLOWLIST:${error instanceof Error ? error.message : String(error)}`,
    );
    admitted = entries.filter((entry) =>
      allowlist.includes(entry.catalogue_operation_id),
    );
  }
  const routes = [
    ...new Set(
      admitted
        .map((entry) => entry.binding)
        .filter((binding) => HTTP_BINDING.test(binding)),
    ),
  ].sort();
  return { routes, findings };
}

/** Release route identity: OpenAPI names a parameter `{id}`, Express `:id`. */
export function releaseRoutePath(path) {
  return path.replace(OPENAPI_PARAMETER, ':$1');
}

/** Flatten a published OpenAPI document into `METHOD /path` bindings. */
export function openapiPathBindings(document) {
  const paths = document && document.paths;
  if (!paths || typeof paths !== 'object' || Array.isArray(paths)) {
    throw new Error('MISSING_ARTIFACT_OPENAPI_PATHS');
  }
  const bindings = [];
  for (const [path, operations] of Object.entries(paths)) {
    if (typeof path !== 'string' || !path.startsWith('/')) {
      throw new Error(`INVALID_OPENAPI_PATH:${String(path)}`);
    }
    for (const method of Object.keys(operations ?? {})) {
      if (!OPENAPI_METHODS.includes(method)) continue;
      bindings.push(`${method.toUpperCase()} ${releaseRoutePath(path)}`);
    }
  }
  return bindings.sort();
}

/** Read both measured surfaces from a loaded artifact module. */
export function extractArtifactObservation(artifact) {
  const {
    discoverReleaseControllers,
    extractReleaseInventory,
    extractExecutableRegistrations,
  } = releaseHelpers();
  if (!artifact || typeof artifact !== 'object') {
    throw new Error('MISSING_ARTIFACT_MODULE');
  }
  const {
    controllers,
    registrations = [],
    openapi,
    artifact_member = 'backend',
  } = artifact;
  if (
    !Array.isArray(controllers) ||
    controllers.length === 0 ||
    controllers.some((controller) => typeof controller !== 'function')
  ) {
    throw new Error('MISSING_ARTIFACT_CONTROLLERS');
  }
  if (!Array.isArray(registrations)) {
    throw new Error('INVALID_ARTIFACT_REGISTRATIONS');
  }
  const compiled = extractReleaseInventory(
    discoverReleaseControllers(controllers),
    extractExecutableRegistrations(registrations, artifact_member),
    artifact_member,
  );
  return {
    artifact_member,
    registered_routes: compiled
      .map(({ binding }) => binding)
      .filter((binding) => HTTP_BINDING.test(binding))
      .sort(),
    openapi_paths: openapiPathBindings(openapi),
  };
}

function exactSet(label, actual, expected) {
  const findings = [];
  const seen = new Set();
  for (const value of actual) {
    if (seen.has(value)) findings.push(`${label}:DUPLICATE:${value}`);
    seen.add(value);
    if (!expected.includes(value)) findings.push(`${label}:EXTRA:${value}`);
  }
  for (const value of expected) {
    if (!seen.has(value)) findings.push(`${label}:MISSING:${value}`);
  }
  return findings;
}

/** Every difference between the two observed sets and the allowlist. */
export function compareReleaseObservation(observed, expected) {
  return [
    ...exactSet('ROUTE', observed.registered_routes, expected.routes),
    ...exactSet('OPENAPI', observed.openapi_paths, expected.routes),
  ].sort();
}

/** Build the complete, self-describing LB-06-F15 observation record. */
export function buildReleaseObservation({
  artifact,
  artifactPath = null,
  allowlist,
  allowlistSource,
  entries,
}) {
  const expectation = releaseRouteExpectation(entries, allowlist);
  const observed = extractArtifactObservation(artifact);
  const findings = [
    ...expectation.findings,
    ...compareReleaseObservation(observed, expectation),
  ].sort();
  return {
    schema: OBSERVATION_SCHEMA,
    criterion: 'LB-06-F15',
    artifact_member: observed.artifact_member,
    artifact_module: artifactPath === null ? null : resolve(artifactPath),
    allowlist_source: allowlistSource,
    allowlist_operations: allowlist,
    expected_routes: expectation.routes,
    registered_routes: observed.registered_routes,
    openapi_paths: observed.openapi_paths,
    findings,
    admitted: findings.length === 0,
  };
}

export function loadReleaseEntries(entriesPath) {
  return loadCatalogueEntries(entriesPath, REPO_ROOT);
}

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!['--artifact', '--allowlist-file', '--entries', '--out'].includes(flag)) {
      throw new Error(`unknown argument: ${flag}`);
    }
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`missing value for ${flag}`);
    }
    const key = flag.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    args[key] = value;
    index += 1;
  }
  if (!args.artifact) throw new Error('missing --artifact <built-artifact.cjs>');
  return args;
}

function resolveAllowlist(args) {
  if (args.allowlistFile) {
    const path = resolve(args.allowlistFile);
    return {
      allowlist: parseReleaseAllowlist(readFileSync(path, 'utf8')),
      allowlistSource: `file:${path}`,
    };
  }
  const fromEnv = process.env.RELEASE_BUILD_ALLOWLIST_JSON;
  if (fromEnv === undefined || fromEnv.trim() === '') {
    throw new Error('MISSING_RELEASE_ALLOWLIST');
  }
  return {
    allowlist: parseReleaseAllowlist(fromEnv),
    allowlistSource: 'env:RELEASE_BUILD_ALLOWLIST_JSON',
  };
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const { allowlist, allowlistSource } = resolveAllowlist(args);
  const artifactPath = resolve(args.artifact);
  const artifact = await Promise.resolve(
    createRequire(import.meta.url)(artifactPath),
  );
  const observation = buildReleaseObservation({
    artifact,
    artifactPath,
    allowlist,
    allowlistSource,
    entries: loadReleaseEntries(args.entries ? resolve(args.entries) : DEFAULT_ENTRIES),
  });
  for (const finding of observation.findings) {
    process.stderr.write(`release-artifact-observation: ${finding}\n`);
  }
  if (args.out) {
    writeFileSync(resolve(args.out), `${JSON.stringify(observation, null, 2)}\n`);
    process.stdout.write(
      `release-artifact-observation: admitted=${observation.admitted}` +
        ` registered_routes=${observation.registered_routes.length}` +
        ` openapi_paths=${observation.openapi_paths.length}` +
        ` findings=${observation.findings.length}\n`,
    );
  } else {
    process.stdout.write(`${JSON.stringify(observation, null, 2)}\n`);
  }
  return observation.admitted ? 0 : 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const fail = (error) => {
    process.stderr.write(
      `release-artifact-observation: ERROR ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  };
  main().then((code) => {
    process.exitCode = code;
  }, fail);
}

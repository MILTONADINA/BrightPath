/**
 * LB-06-F15 / RELEASE-AUTH-AC-001 (ADR-007 section 3) build-artifact harness.
 *
 * These tests measure the BUILT backend, not the development inventory:
 *   - the compiled release-artifact entry exports exactly the controller
 *     classes the compiled AppModule graph registers;
 *   - the observation reports a route the artifact does not register
 *     (ROUTE:MISSING) and a registered route outside the allowlist
 *     (ROUTE:EXTRA), each with exit status 1;
 *   - the release build step refuses to run without an explicit allowlist and
 *     writes its observation into dist/.
 *
 * The artifact must already be built: `cd backend && npm run build`.
 */
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BACKEND = resolve(ROOT, 'backend');
const ENTRY = resolve(BACKEND, 'dist/release-artifact/release-artifact.entry.js');
const EMITTER = resolve(
  BACKEND,
  'scripts/emit-release-artifact-observation.mjs',
);
const OBSERVE = resolve(BACKEND, 'scripts/release-observe.mjs');
const DEFAULT_OBSERVATION = resolve(
  BACKEND,
  'dist/release-artifact-observation.json',
);
const req = createRequire(resolve(BACKEND, 'package.json'));

assert.ok(
  existsSync(ENTRY),
  `the release artifact entry is not built: ${ENTRY} (run \`npm run build\` in backend/)`,
);

const HEALTH_ID = 'meta.health.liveness';
const HEALTH_BINDING = 'GET /api/v1/health';
const ABSENT_ID = 'meta.release-artifact.probe-absent';
const ABSENT_BINDING = 'GET /api/v1/release-artifact-probe-absent';

/**
 * The built artifact's controller contract: every class the compiled module
 * graph registers must be exported, and nothing else.
 */
function controllerFindings(exported, registered) {
  const have = new Set(exported);
  const want = new Set(registered);
  const findings = [];
  for (const controller of want) {
    if (!have.has(controller)) {
      findings.push(`CONTROLLER:MISSING:${controller.name}`);
    }
  }
  for (const controller of have) {
    if (!want.has(controller)) {
      findings.push(`CONTROLLER:EXTRA:${controller.name}`);
    }
  }
  return findings.sort();
}

/**
 * Load the compiled AppModule with environment validation neutralised, so the
 * graph can be read without an environment file or a database.
 */
function loadCompiledApplicationModule() {
  const graph = req(
    resolve(BACKEND, 'dist/release-artifact/release-artifact-graph.js'),
  );
  graph.neutralizeEnvValidation();
  return req(resolve(BACKEND, 'dist/app.module.js')).AppModule;
}

/** Controller classes Nest registers from a module class's compiled graph. */
async function registeredControllers(AppModule) {
  const { NestFactory } = req('@nestjs/core');
  const app = await NestFactory.create(AppModule, {
    preview: true,
    logger: false,
  });
  const controllers = [];
  for (const module of app.container.getModules().values()) {
    for (const wrapper of module.controllers.values()) {
      controllers.push(wrapper.metatype);
    }
  }
  return controllers;
}

function fixtureDirectory(label) {
  return mkdtempSync(join(tmpdir(), `brightpath-${label}-`));
}

function writeEntries(directory, entries) {
  const file = join(directory, 'entries.ts');
  const rows = entries
    .map(
      ([id, binding]) =>
        `  { catalogue_operation_id: '${id}', binding: '${binding}' },`,
    )
    .join('\n');
  writeFileSync(
    file,
    `export const RELEASE_CATALOGUE_ENTRIES = [\n${rows}\n];\n`,
  );
  return file;
}

function writeAllowlist(directory, ids) {
  const file = join(directory, 'allowlist.json');
  writeFileSync(file, JSON.stringify(ids));
  return file;
}

function runEmitter(args) {
  return spawnSync(process.execPath, [EMITTER, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, RELEASE_BUILD_ALLOWLIST_JSON: '' },
  });
}

function cleanup(directory, files) {
  for (const file of files) {
    if (existsSync(file)) unlinkSync(file);
  }
  rmdirSync(directory);
}

test('RELEASE-AUTH-AC-001 LB-06-F15 the built artifact exports exactly the controllers the compiled AppModule registers', async () => {
  const artifact = await req(ENTRY);
  const AppModule = loadCompiledApplicationModule();
  const registered = await registeredControllers(AppModule);

  // Feature 13 FR-003: a department family the catalogue does not admit is
  // ABSENT from the release build, so its controllers are compiled but not
  // registered. The whole backend is still the registered controllers plus
  // exactly those withheld ones; the floor below counts both, and every
  // withheld controller must belong to a family the catalogue does not admit.
  const families = req(
    resolve(BACKEND, 'dist/common/department-family-release.helper.js'),
  );
  const registeredSet = new Set(registered);
  const withheld = [];
  for (const [family, declared] of families.declaredFamilyControllers()) {
    for (const controller of declared) {
      const present = registeredSet.has(controller);
      assert.equal(
        present,
        families.familyAdmittedInCatalogue(family),
        `${controller.name} of ${family} is ${present ? 'registered' : 'withheld'} against the family catalogue`,
      );
      if (!present) withheld.push(controller);
    }
  }
  assert.ok(
    registered.length + withheld.length > 1000,
    `expected the module graph to hold the whole backend, saw ${registered.length} registered and ${withheld.length} withheld controllers`,
  );
  assert.deepEqual(controllerFindings(artifact.controllers, registered), []);
  assert.equal(artifact.artifact_member, 'backend');
  assert.ok(Object.keys(artifact.openapi.paths).length > 0);

  // Non-HTTP registrations are the ones the compiled graph declares: this
  // serverless backend has no in-process cron/queue/event handler (durable
  // jobs are drained by the catalogued `job:` HTTP operation), and the artifact
  // may not invent one.
  const graph = req(
    resolve(BACKEND, 'dist/release-artifact/release-artifact-graph.js'),
  );
  const declared = graph.discoverExecutableRegistrations(
    graph.readModuleGraph(AppModule).providers,
  );
  const identity = (registration) =>
    `${registration.kind}:${registration.name}:${registration.method}`;
  assert.deepEqual(
    artifact.registrations.map(identity),
    declared.map(identity),
  );
});

test('RELEASE-AUTH-AC-001 LB-06-F15 a controller added to the module graph without appearing in the artifact fails the contract', async () => {
  const artifact = await req(ENTRY);
  const AppModule = loadCompiledApplicationModule();
  const { Module, Controller, Get } = req('@nestjs/common');

  class ReleaseArtifactProbeController {
    probe() {
      return 'ok';
    }
  }
  Controller('release-artifact-probe')(ReleaseArtifactProbeController);
  Get('probe')(
    ReleaseArtifactProbeController.prototype,
    'probe',
    Object.getOwnPropertyDescriptor(
      ReleaseArtifactProbeController.prototype,
      'probe',
    ),
  );
  class ExtendedModule {}
  Module({ imports: [AppModule], controllers: [ReleaseArtifactProbeController] })(
    ExtendedModule,
  );

  const registered = await registeredControllers(ExtendedModule);
  assert.deepEqual(controllerFindings(artifact.controllers, registered), [
    'CONTROLLER:MISSING:ReleaseArtifactProbeController',
  ]);
});

test('RELEASE-AUTH-AC-001 LB-06-F15 an allowlisted route the artifact does not register reports ROUTE:MISSING and exits 1', () => {
  const directory = fixtureDirectory('release-artifact-missing');
  const entries = writeEntries(directory, [
    [HEALTH_ID, HEALTH_BINDING],
    [ABSENT_ID, ABSENT_BINDING],
  ]);
  const allowlist = writeAllowlist(directory, [HEALTH_ID, ABSENT_ID]);
  const observation = join(directory, 'observation.json');
  try {
    const result = runEmitter([
      '--artifact',
      ENTRY,
      '--allowlist-file',
      allowlist,
      '--entries',
      entries,
      '--out',
      observation,
    ]);
    assert.equal(result.status, 1, result.stderr);
    assert.match(
      result.stderr,
      /ROUTE:MISSING:GET \/api\/v1\/release-artifact-probe-absent/,
    );
    const emitted = JSON.parse(readFileSync(observation, 'utf8'));
    assert.equal(emitted.admitted, false);
    assert.ok(
      emitted.registered_routes.includes(HEALTH_BINDING),
      'the artifact must still register the allowlisted health route',
    );
  } finally {
    cleanup(directory, [entries, allowlist, observation]);
  }
});

test('RELEASE-AUTH-AC-001 LB-06-F15 a registered route outside the allowlist reports ROUTE:EXTRA and exits 1', () => {
  const directory = fixtureDirectory('release-artifact-extra');
  const entries = writeEntries(directory, [[HEALTH_ID, HEALTH_BINDING]]);
  const allowlist = writeAllowlist(directory, [HEALTH_ID]);
  const observation = join(directory, 'observation.json');
  try {
    const result = runEmitter([
      '--artifact',
      ENTRY,
      '--allowlist-file',
      allowlist,
      '--entries',
      entries,
      '--out',
      observation,
    ]);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /ROUTE:EXTRA:GET \/api\/v1\//);
    assert.match(result.stdout, /admitted=false/);
  } finally {
    cleanup(directory, [entries, allowlist, observation]);
  }
});

test('RELEASE-AUTH-AC-001 LB-06-F15 release:observe refuses to run without an allowlist file', () => {
  const absent = spawnSync(process.execPath, [OBSERVE], {
    cwd: BACKEND,
    encoding: 'utf8',
    env: { ...process.env, RELEASE_BUILD_ALLOWLIST_JSON: '' },
  });
  assert.equal(absent.status, 1);
  assert.match(absent.stderr, /release-observe: ERROR MISSING_ALLOWLIST_FILE/);

  const missing = spawnSync(
    process.execPath,
    [OBSERVE, '--allowlist-file', join(tmpdir(), 'brightpath-absent.json')],
    { cwd: BACKEND, encoding: 'utf8' },
  );
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /MISSING_ALLOWLIST_FILE:/);
});

test('RELEASE-AUTH-AC-001 LB-06-F15 release:observe writes the artifact observation into dist/', () => {
  const directory = fixtureDirectory('release-artifact-observe');
  const entries = writeEntries(directory, [[HEALTH_ID, HEALTH_BINDING]]);
  const allowlist = writeAllowlist(directory, [HEALTH_ID]);
  try {
    const result = spawnSync(
      'npm',
      [
        'run',
        '--silent',
        'release:observe',
        '--',
        '--allowlist-file',
        allowlist,
        '--entries',
        entries,
      ],
      {
        cwd: BACKEND,
        encoding: 'utf8',
        env: { ...process.env, RELEASE_BUILD_ALLOWLIST_JSON: '' },
      },
    );
    // The committed corpus registers far more than the one allowlisted route,
    // so the step must fail closed rather than admit the build.
    assert.equal(result.status, 1, `${result.stdout}\n${result.stderr}`);
    assert.ok(
      existsSync(DEFAULT_OBSERVATION),
      `expected ${DEFAULT_OBSERVATION} to be written`,
    );
    const observation = JSON.parse(readFileSync(DEFAULT_OBSERVATION, 'utf8'));
    assert.equal(
      observation.schema,
      'brightpath.release-artifact-observation.v1',
    );
    assert.equal(observation.criterion, 'LB-06-F15');
    assert.equal(observation.admitted, false);
    assert.ok(observation.registered_routes.length > 0);
    assert.match(result.stdout, /release-observe: artifact=.*admitted=false/);
  } finally {
    cleanup(directory, [entries, allowlist]);
    if (existsSync(DEFAULT_OBSERVATION)) unlinkSync(DEFAULT_OBSERVATION);
  }
});

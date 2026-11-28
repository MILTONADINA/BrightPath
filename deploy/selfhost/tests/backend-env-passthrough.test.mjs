// INV-VERIFY-095: a backend setting declared as `export const X_ENV = 'NAME'` must reach the
// self-hosted backend container, or it is configurable nowhere in this deployment. Measured on
// local staging 2026-11-19: docker-compose.yml passed neither BP_API_REPLAY_* name, so every
// idempotent write failed closed with 503 IDEMPOTENCY.WINDOW.NOT_CONFIGURED and the roster
// batch journey could not validate a single row.
//   node --test deploy/selfhost/tests/backend-env-passthrough.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, matchesGlob, relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND = join(SELFHOST, '..', '..', 'backend');
const BACKEND_SRC = join(BACKEND, 'src');

/** Names a deployment never sets, each with the reason. Every entry must still be declared. */
const NOT_DEPLOYMENT_SETTINGS = {};

/**
 * The production build's exclusions (backend/tsconfig.build.json). A constant declared only in
 * an excluded file (a spec helper, a fixture) is not in the image, so the container can never
 * read it and it is not a deployment setting. Read from the build config, never restated here.
 */
const BUILD_EXCLUDE = JSON.parse(readFileSync(join(BACKEND, 'tsconfig.build.json'), 'utf8')).exclude;

export function excludedFromBuild(relativePath, patterns = BUILD_EXCLUDE) {
  return patterns.some(
    (p) => matchesGlob(relativePath, p) || relativePath === p || relativePath.startsWith(`${p}/`),
  );
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    if (!path.endsWith('.ts')) return [];
    return excludedFromBuild(relative(BACKEND, path).split(sep).join('/')) ? [] : [path];
  });
}

function declaredBackendEnv() {
  const names = new Set();
  for (const file of walk(BACKEND_SRC)) {
    for (const m of readFileSync(file, 'utf8').matchAll(/export const \w+_ENV = '([A-Z][A-Z0-9_]+)'/g)) {
      names.add(m[1]);
    }
  }
  return names;
}

/** Keys of the backend service's `environment:` mapping in docker-compose.yml. */
function composeBackendEnv() {
  const lines = readFileSync(join(SELFHOST, 'docker-compose.yml'), 'utf8').split('\n');
  const start = lines.indexOf('  backend:');
  assert.ok(start >= 0, 'docker-compose.yml has no backend service');
  const env = lines.indexOf('    environment:', start);
  assert.ok(env > start, 'the backend service has no environment mapping');
  const keys = new Map();
  for (let i = env + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    if (!line.startsWith('      ')) break;
    const m = /^ {6}([A-Z][A-Z0-9_]*):(.*)$/.exec(line);
    if (m) keys.set(m[1], m[2].trim());
  }
  return keys;
}

const declared = declaredBackendEnv();
const passed = composeBackendEnv();
const documented = new Set(
  readFileSync(join(SELFHOST, '.env.example'), 'utf8')
    .split('\n')
    .map((l) => /^(?:# )?([A-Z][A-Z0-9_]*)=/.exec(l)?.[1])
    .filter(Boolean),
);

test('the scan finds the backend settings (a vacuous scan cannot pass)', () => {
  assert.ok(declared.size >= 10, `only ${declared.size} *_ENV constants found under backend/src`);
  assert.ok(passed.size >= 30, `only ${passed.size} backend environment keys parsed from compose`);
});

test('only files the production build excludes leave the scan; a built source file never does', () => {
  assert.ok(BUILD_EXCLUDE.includes('**/*.spec-helper.ts'), 'tsconfig.build.json no longer excludes spec helpers');
  for (const p of [
    'src/common/guarded-history-postgres.spec-helper.ts',
    'src/events/event-feed-two-instance.fixture.ts',
    'src/staff/x.service.spec.ts',
    'src/a/testing/harness.ts',
    'test/app.e2e-spec.ts',
  ]) {
    assert.equal(excludedFromBuild(p), true, `${p} should be outside the build`);
  }
  for (const p of [
    'src/common/idempotency/api-replay.config.ts',
    'src/main.ts',
    'src/staff/spec-helper-names.service.ts',
    'src/testing-policy/testing.service.ts',
  ]) {
    assert.equal(excludedFromBuild(p), false, `${p} is built, so its settings must be scanned`);
  }
});

test('every declared backend setting reaches the self-hosted backend container', () => {
  const missing = [...declared].filter((n) => !passed.has(n) && !(n in NOT_DEPLOYMENT_SETTINGS));
  assert.deepEqual(missing, [], `not passed by docker-compose.yml: ${missing.join(', ')}`);
});

test('a declared setting is passed value-less, so an absent setting stays unset, never empty', () => {
  // `NAME: ${NAME:-}` hands the container '' when .env lacks NAME, and the boot schema refuses
  // an empty PURPOSE_KEY_LEGACY_DIGEST_UNTIL (staging restart loop, 2026-11-19). The value-less
  // form `NAME:` takes the .env value when set and otherwise leaves the variable unset.
  const valued = [...declared].filter((n) => passed.has(n) && passed.get(n) !== '');
  assert.deepEqual(valued, [], `pass these value-less (NAME:): ${valued.join(', ')}`);
});

test('every passed-through declared setting is documented in .env.example', () => {
  const undocumented = [...declared].filter((n) => passed.has(n) && !documented.has(n));
  assert.deepEqual(undocumented, [], `missing from .env.example: ${undocumented.join(', ')}`);
});

test('the not-a-deployment-setting list holds only names the backend still declares', () => {
  const stale = Object.keys(NOT_DEPLOYMENT_SETTINGS).filter((n) => !declared.has(n));
  assert.deepEqual(stale, [], `stale entries: ${stale.join(', ')}`);
});

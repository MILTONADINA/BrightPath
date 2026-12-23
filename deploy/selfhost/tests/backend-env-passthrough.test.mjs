// INV-VERIFY-095: a backend setting declared as `export const X_ENV = 'NAME'` must reach the
// self-hosted backend container, or it is configurable nowhere in this deployment. Measured on
// local staging 2026-11-19: docker-compose.yml passed neither BP_API_REPLAY_* name, so every
// idempotent write failed closed with 503 IDEMPOTENCY.WINDOW.NOT_CONFIGURED and the roster
// batch journey could not validate a single row.
//   node --test deploy/selfhost/tests/backend-env-passthrough.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, matchesGlob, relative, resolve, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { backendEnvironment, ceremonyReaderEnvNames, POSITIVE_INT } from './ceremony-reader-env.mjs';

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
    return path.endsWith('.ts') ? [path] : [];
  });
}

const backendRelative = (path) => relative(BACKEND, path).split(sep).join('/');

/** The .ts file a relative import specifier resolves to, or null. */
function resolveImport(fromFile, specifier) {
  const base = resolve(dirname(fromFile), specifier);
  for (const candidate of [`${base}.ts`, join(base, 'index.ts'), base]) {
    if (candidate.endsWith('.ts') && existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/**
 * Every backend/src file the production build ships. `exclude` only removes a file from
 * tsc's root set: a built file that imports an excluded one (a `*.fixture.ts` constant
 * read by a service) still compiles it into the image, so it is followed here too.
 */
export function shippedSources(root = BACKEND_SRC) {
  const all = walk(root);
  const shipped = new Set(all.filter((p) => !excludedFromBuild(backendRelative(p))));
  const queue = [...shipped];
  while (queue.length > 0) {
    const file = queue.pop();
    const source = readFileSync(file, 'utf8');
    for (const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)['"](\.{1,2}\/[^'"]*)['"]/gm)) {
      const target = resolveImport(file, m[1]);
      if (target && !shipped.has(target)) {
        shipped.add(target);
        queue.push(target);
      }
    }
  }
  return [...shipped];
}

function declaredBackendEnv() {
  const names = new Set();
  for (const file of shippedSources()) {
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

test('no built file imports a build-excluded file; a spec-only fixture stays out of the scan', () => {
  // Until 2026-11-30 full-platform-coverage.service.ts imported the build-excluded
  // full-platform-coverage-register.fixture.ts, so the scan had to follow that import. The
  // register now lives in full-platform-coverage-register.ts (a built file), and
  // backend/src/common/build-excluded-imports.spec.ts refuses any such import. The scan still
  // follows imports: if a built file imported an excluded file again, it would appear here.
  const shipped = new Set(shippedSources().map(backendRelative));
  const excludedButShipped = [...shipped].filter((p) => excludedFromBuild(p));
  assert.deepEqual(
    excludedButShipped,
    [],
    `a build-excluded file is imported by a built file: ${excludedButShipped.join(', ')}`,
  );
  assert.ok(
    shipped.has('src/common/full-platform-coverage-register.ts'),
    'the coverage register left the shipped set',
  );
  for (const testOnly of [
    'src/common/guarded-history-postgres.spec-helper.ts',
    'src/events/event-feed-two-instance.fixture.ts',
  ]) {
    assert.equal(shipped.has(testOnly), false, `${testOnly} is imported only by specs, yet the scan reads it`);
  }
  assert.equal(
    [...shipped].some((p) => /\.spec\.ts$/.test(p)),
    false,
    'a spec file reached the shipped set through an import',
  );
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

// INV-TRUTH-247: a setting the backend refuses without must be providable here. Most names are read
// from the backend's own refusing readers; the rest are read by plain lookups and are listed.
const REFUSING_READ = /\brequired(?:Setting|Duration|Environment)\(\s*(?:env,\s*)?'([A-Z][A-Z0-9_]+)'/g;
const APP_PLATFORMS = ['ANDROID', 'IOS', 'WINDOWS', 'MACOS', 'UNKNOWN'];
const LISTED_REQUIRED = [
  'TRUST_PROXY_HOPS', 'API_PUBLIC_URL', 'SUPABASE_URL', 'SUPABASE_INTERNAL_URL', 'SUPABASE_SERVICE_ROLE_KEY',
  'FRONTEND_URL', 'MAIL_FROM', 'WEBAUTHN_RP_ID', 'WEBAUTHN_RP_NAME', 'WEBAUTHN_ORIGIN',
  'MEILISEARCH_HOST', 'MEILISEARCH_API_KEY', 'GEMINI_API_KEY',
  'AFRICASTALKING_API_KEY', 'AFRICASTALKING_USERNAME', 'AFRICASTALKING_SENDER_ID',
  'MTN_COLLECTION_SUBSCRIPTION_KEY', 'MTN_TARGET_ENVIRONMENT',
  ...APP_PLATFORMS.flatMap((p) => [`APP_VERSION_${p}_CURRENT`, `APP_VERSION_${p}_MINIMUM`, `APP_STORE_URL_${p}`]),
];
const refusingReads = new Set(
  shippedSources().flatMap((file) => [...readFileSync(file, 'utf8').matchAll(REFUSING_READ)].map((m) => m[1])),
);
const requiredNames = [...new Set([...LISTED_REQUIRED, ...refusingReads])];

function templateValues() {
  return new Map(
    readFileSync(join(SELFHOST, '.env.example'), 'utf8')
      .split('\n')
      .map((l) => /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(l))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
}

test('every setting the backend refuses without is passed and documented', () => {
  assert.ok(refusingReads.size >= 10, `only ${refusingReads.size} refusing reads found under backend/src`);
  const unpassed = requiredNames.filter((n) => !passed.has(n));
  assert.deepEqual(unpassed, [], `not passed by docker-compose.yml: ${unpassed.join(', ')}`);
  // A name compose fills from another template name (SUPABASE_URL from API_EXTERNAL_URL) is set there.
  const source = (n) => /\$\{([A-Z0-9_]+)/.exec(passed.get(n))?.[1] ?? n;
  const undocumentedRequired = requiredNames.filter((n) => !documented.has(n) && !documented.has(source(n)));
  assert.deepEqual(undocumentedRequired, [], `missing from .env.example: ${undocumentedRequired.join(', ')}`);
});

test('.env.example gives the settings the stack boots on a usable practice value', () => {
  const template = templateValues();
  assert.match(template.get('TRUST_PROXY_HOPS') ?? '', /^(10|[0-9])$/);
  for (const name of ['BFF_LOGIN_ATTEMPT_SECONDS', 'BFF_REFRESH_ATTEMPT_SECONDS', 'BFF_PROVIDER_TIMEOUT_MS']) {
    assert.match(template.get(name) ?? '', POSITIVE_INT, name);
  }
  const portal = new URL(template.get('FRONTEND_URL'));
  assert.equal(template.get('WEBAUTHN_RP_ID'), portal.hostname);
  assert.equal(template.get('WEBAUTHN_ORIGIN'), portal.origin);
  assert.ok(template.get('WEBAUTHN_RP_NAME'));
});

// Feature 05 FR-013 / AUTH-CEREMONY-LIFETIMES. The BFF web-ceremony reader takes most of its names
// from a map (WEB_CEREMONY_ENV), which the *_ENV scan above does not see; the names are read from
// that exported map (ceremony-reader-env.mjs), never restated here.
const ceremonyNames = ceremonyReaderEnvNames();

test('docker-compose.yml passes every BFF ceremony setting to the backend, value-less', () => {
  const missing = ceremonyNames.filter((n) => !passed.has(n));
  assert.deepEqual(missing, [], `not passed by docker-compose.yml: ${missing.join(', ')}`);
  const valued = ceremonyNames.filter((n) => passed.get(n) !== '');
  assert.deepEqual(valued, [], `pass these value-less (NAME:): ${valued.join(', ')}`);
  assert.deepEqual(backendEnvironment('docker-compose.yml'), passed, 'the two compose parsers disagree');
});

test('.env.example (the self-host and practice .env template) sets every BFF ceremony setting', () => {
  const template = new Map(
    readFileSync(join(SELFHOST, '.env.example'), 'utf8')
      .split('\n')
      .map((l) => /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(l))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
  const missing = ceremonyNames.filter((n) => !POSITIVE_INT.test(template.get(n) ?? ''));
  assert.deepEqual(missing, [], `not set to a positive integer in .env.example: ${missing.join(', ')}`);
});

test('the self-host README names every BFF ceremony setting', () => {
  const readme = readFileSync(join(SELFHOST, 'README.md'), 'utf8');
  const missing = ceremonyNames.filter((n) => !new RegExp(`\\b${n}\\b`).test(readme));
  assert.deepEqual(missing, [], `not named in deploy/selfhost/README.md: ${missing.join(', ')}`);
});

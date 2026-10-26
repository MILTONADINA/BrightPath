import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { resolveCrawlConfig } from './crawl-config.mjs';

const credentials = {
  BRIGHTPATH_CRAWL_EMAIL: 'crawler@example.test',
  BRIGHTPATH_CRAWL_PASSWORD: 'fixture-only-password',
};

test('defaults to the loopback portal without storing credentials in source config', () => {
  assert.deepEqual(resolveCrawlConfig(credentials), {
    baseUrl: 'http://127.0.0.1:8080',
    email: 'crawler@example.test',
    password: 'fixture-only-password',
    environment: 'local',
  });
});

test('requires both credentials', () => {
  assert.throws(() => resolveCrawlConfig({}), /BRIGHTPATH_CRAWL_EMAIL is required/);
  assert.throws(
    () => resolveCrawlConfig({ BRIGHTPATH_CRAWL_EMAIL: 'crawler@example.test' }),
    /BRIGHTPATH_CRAWL_PASSWORD is required/,
  );
});

test('refuses every named BrightPath production host even with staging opt-in', () => {
  for (const hostname of [
    'bright-path-ten.vercel.app',
    'brightpath-backend-delta.vercel.app',
    'marketing-plum-sigma.vercel.app',
    'goyccjlekcczyyjipcqx.supabase.co',
  ]) {
    assert.throws(
      () => resolveCrawlConfig({
        ...credentials,
        BRIGHTPATH_CRAWL_BASE_URL: `https://${hostname}`,
        BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
      }),
      /protected production host/,
    );
  }
});

test('requires an explicit opt-in for non-loopback targets', () => {
  assert.throws(
    () => resolveCrawlConfig({
      ...credentials,
      BRIGHTPATH_CRAWL_BASE_URL: 'https://preview.example.test',
    }),
    /STAGING_APPROVED=true/,
  );
});

test('admits an explicitly approved HTTPS staging target', () => {
  assert.equal(resolveCrawlConfig({
    ...credentials,
    BRIGHTPATH_CRAWL_BASE_URL: 'https://preview.example.test',
    BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
  }).environment, 'staging');
});

test('rejects cleartext staging', () => {
  assert.throws(
    () => resolveCrawlConfig({
      ...credentials,
      BRIGHTPATH_CRAWL_BASE_URL: 'http://preview.example.test',
      BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
    }),
    /staging crawl requires HTTPS/,
  );
});

test('rejects URL credentials and non-HTTP schemes', () => {
  assert.throws(
    () => resolveCrawlConfig({
      ...credentials,
      BRIGHTPATH_CRAWL_BASE_URL: 'https://user:pass@preview.example.test',
      BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
    }),
    /credential-free HTTP/,
  );
  assert.throws(
    () => resolveCrawlConfig({
      ...credentials,
      BRIGHTPATH_CRAWL_BASE_URL: 'file:///tmp/portal',
      BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
    }),
    /credential-free HTTP/,
  );
});

test('rejects a base URL with a path, query, or fragment', () => {
  for (const suffix of ['/portal', '/?tenant=a', '/#admin']) {
    assert.throws(
      () => resolveCrawlConfig({
        ...credentials,
        BRIGHTPATH_CRAWL_BASE_URL: `https://preview.example.test${suffix}`,
        BRIGHTPATH_CRAWL_STAGING_APPROVED: 'true',
      }),
      /only scheme, host, and optional port/,
    );
  }
});

// INV-SEC-045: a crawl script takes its account from the environment and never holds
// a password in source. Four legacy crawlers hard-coded the password of the one
// account left usable in production, beside a crawler that already read it from
// BRIGHTPATH_CRAWL_PASSWORD.
const SCRIPTS_DIRECTORY = dirname(fileURLToPath(import.meta.url));

// A password held in source: a string literal assigned to a password-named binding
// or property, a literal fallback after || or ??, or a literal handed straight to
// .fill() on the Password textbox. Reading it from the configuration is not one.
const PASSWORD_LITERALS = [
  /\b[\w$]*password\b\s*[:=]\s*(['"`])[^'"`\n]/i,
  /\b[\w$]*password\b[^\n;]*(?:\|\||\?\?)\s*(['"`])[^'"`\n]/i,
  /name:\s*['"]password['"]\s*\}\s*\)\s*\.fill\(\s*['"`][^'"`\n]/i,
];

function holdsPasswordLiteral(source) {
  return PASSWORD_LITERALS.some((pattern) => pattern.test(source));
}

test('the password-literal detector flags the shapes the legacy crawlers used and passes configuration reads', () => {
  for (const source of [
    "const PASSWORD = 'x';",
    "const CRAWL_PASSWORD = 'x';",
    'const options = { password: "x" };',
    "const password = process.env.CRAWL_PW || 'x';",
    "const password = env.pw ?? 'x';",
    "await page.getByRole('textbox', { name: 'Password' }).fill('x');",
  ]) {
    assert.equal(holdsPasswordLiteral(source), true, source);
  }
  for (const source of [
    'const { baseUrl: BASE, email: EMAIL, password: PASSWORD } = resolveCrawlConfig();',
    "password: required(env, 'BRIGHTPATH_CRAWL_PASSWORD'),",
    "await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);",
    'if (base.username || base.password) {',
    "const password = env.pw ?? '';",
  ]) {
    assert.equal(holdsPasswordLiteral(source), false, source);
  }
});

test('no crawl or diagnostic script holds a password literal, and every script that signs in reads it from the configuration', () => {
  const scripts = readdirSync(SCRIPTS_DIRECTORY)
    .filter((name) => name.endsWith('.mjs') && !name.endsWith('.test.mjs'))
    .sort();
  assert.ok(scripts.length >= 10, `only ${scripts.length} scripts were examined`);
  const source = (name) => readFileSync(join(SCRIPTS_DIRECTORY, name), 'utf8');

  assert.deepEqual(
    scripts.filter((name) => holdsPasswordLiteral(source(name))),
    [],
    'Take the account from BRIGHTPATH_CRAWL_EMAIL and BRIGHTPATH_CRAWL_PASSWORD through resolveCrawlConfig.',
  );

  const signIn = scripts.filter((name) => /name:\s*'Password'/.test(source(name)));
  assert.ok(signIn.length >= 5, `only ${signIn.length} sign-in scripts were found`);
  for (const name of signIn) {
    assert.match(source(name), /resolveCrawlConfig\(\)/, `${name} signs in without resolveCrawlConfig`);
  }
});

import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, readFileSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  census,
  checkDocumentation,
  computedFamilyNames,
  environmentNames,
  MIN_SOURCE_FILES,
  sourceFiles,
  tableNames,
  templateNames,
} from './check-production-env-census.mjs';

const guide = (rows) => `### A.1 Backend (Vercel)\n${rows}\n### A.2 Web Portal`;

test('extracts direct, bracket, alias, destructured and typed ConfigService reads', () => {
  assert.deepEqual(
    environmentNames(`
    const KEY = 'BRACKET_SECRET';
    const environment = process.env;
    const { SECRET_ONE: local } = process.env;
    const env = process.env;
    environment.SECRET_TWO;
    process.env[KEY];
    env['SECRET_THREE'];
    this.config.get<string>('RESEND_API_KEY');
    config.getOrThrow('EVENT_FEED_CURSOR_SECRET');
    process.env.npm_package_version;
    const fallbackEnv = dependencies.env ?? process.env;
    fallbackEnv.FALLBACK_SECRET;
  `),
    [
      'BRACKET_SECRET',
      'EVENT_FEED_CURSOR_SECRET',
      'FALLBACK_SECRET',
      'RESEND_API_KEY',
      'SECRET_ONE',
      'SECRET_THREE',
      'SECRET_TWO',
      'npm_package_version',
    ]
  );
});

test('captures indirect key maps, bounds helpers, validated secrets and Joi requirements', () => {
  assert.deepEqual(
    environmentNames(`
    const POLICY_ENV = Object.freeze({ ttl: 'OWNER_TTL_SECONDS' });
    seconds(env, 'OWNER_IDLE_SECONDS');
    validatedSecret('ENCRYPTION_KEY');
    const schema = { CRON_SECRET: Joi.string().required() };
  `),
    ['CRON_SECRET', 'ENCRYPTION_KEY', 'OWNER_IDLE_SECONDS', 'OWNER_TTL_SECONDS']
  );
});

test('does not treat comments, strings, enum properties or Map.get as environment reads', () => {
  assert.deepEqual(
    environmentNames(`
    // process.env.NOT_REAL
    const sample = "config.get('ALSO_NOT_REAL')";
    map.get('DENIAL_CODE');
    const enums = { STATUS: { SOME_VALUE: 'SOME_VALUE' } };
    const nested = { PROFILE: { NAME: Joi.string() } };
    const env = parseEnvelope(bytes);
    verify(env, 'ARTIFACT', 'ADMIT_ARTIFACT');
  `),
    ['NAME']
  );
});

test('fails if either document alone omits a required name', () => {
  assert.deepEqual(
    checkDocumentation(['CRON_SECRET'], '', guide('| `CRON_SECRET` | Yes | owner |')),
    ['CRON_SECRET: missing from backend/.env.production.example']
  );
  assert.deepEqual(checkDocumentation(['CRON_SECRET'], 'CRON_SECRET=CHANGE_ME', guide('')), [
    'CRON_SECRET: missing from deployment guide backend table',
  ]);
});

test('prose, wrong tables and name prefixes cannot satisfy the backend table', () => {
  const text =
    guide('CRON_SECRET in prose\n| `CRON_SECRET_EXTRA` | Yes | owner |') +
    '\n| `CRON_SECRET` | Yes | portal |';
  assert.equal(tableNames(text).has('CRON_SECRET'), false);
  assert.equal(checkDocumentation(['CRON_SECRET'], 'CRON_SECRET_EXTRA=CHANGE_ME', text).length, 2);
});

test('accepts names-only optional template slots without inspecting their values', () => {
  assert.deepEqual(
    [...templateNames('# OPTIONAL_KEY=CHANGE_ME\nCRON_SECRET=CHANGE_ME\n')],
    ['OPTIONAL_KEY', 'CRON_SECRET']
  );
  assert.deepEqual(
    checkDocumentation(
      ['CRON_SECRET'],
      'CRON_SECRET=CHANGE_ME',
      guide('| `CRON_SECRET` | Yes | owner |')
    ),
    []
  );
});

test('finite computed families follow new source enum members', () => {
  assert.deepEqual(
    computedFamilyNames(
      "const PLATFORMS = ['android', 'ios'] as const;",
      'PLATFORMS',
      ['APP_VERSION_'],
      [['CURRENT']],
      true
    ),
    ['APP_VERSION_ANDROID_CURRENT', 'APP_VERSION_IOS_CURRENT']
  );
  assert.deepEqual(
    computedFamilyNames(
      "const PURPOSES = ['NEW_PURPOSE'];",
      'PURPOSES',
      ['SYSTEM_EMAIL_MAX_'],
      [['']],
      false
    ),
    ['SYSTEM_EMAIL_MAX_NEW_PURPOSE']
  );
  assert.throws(() => computedFamilyNames('', 'MISSING_ENUM', [], [], false), /family missing/);
});

test('production walk excludes specs and fixtures while retaining production controllers', () => {
  const files = sourceFiles(fileURLToPath(new URL('../backend/src', import.meta.url)));
  assert.ok(files.length >= MIN_SOURCE_FILES);
  assert.throws(
    () => census(fileURLToPath(new URL('./nonexistent-a1-census-root', import.meta.url))),
    /ENOENT/
  );
  assert.ok(files.some((file) => file.endsWith('/common/health.controller.ts')));
  assert.ok(files.every((file) => !/\.(spec|test|fixture|spec-helper)\.ts$/.test(file)));
  const empty = mkdtempSync(fileURLToPath(new URL('./.a1-census-empty-', import.meta.url)));
  mkdirSync(join(empty, 'backend/src'), { recursive: true });
  try {
    assert.throws(() => census(empty), /source census too small: 0/);
  } finally {
    rmdirSync(join(empty, 'backend/src'));
    rmdirSync(join(empty, 'backend'));
    rmdirSync(empty);
  }
});

test('new production reads cannot hide outside a curated required-name list', () => {
  const names = environmentNames(
    'process.env.NEW_REQUIRED_SECRET; config.get("NEW_PROVIDER_KEY");'
  );
  assert.equal(checkDocumentation(names, '', guide('')).length, 4);
});

test('real source census and both committed documents agree', () => {
  const { names } = census();
  for (const name of [
    'CRON_SECRET',
    'RESEND_API_KEY',
    'SENTRY_DSN',
    'EVENT_FEED_CURSOR_SECRET',
    'BFF_SUBJECT_REFERENCE_KEY',
    'SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK',
    'APP_VERSION_ANDROID_CURRENT',
  ])
    assert.ok(names.includes(name), name);
  assert.deepEqual(
    checkDocumentation(
      names,
      readFileSync(new URL('../backend/.env.production.example', import.meta.url), 'utf8'),
      readFileSync(new URL('../docs/deployment/DEPLOYMENT_GUIDE.md', import.meta.url), 'utf8')
    ),
    []
  );
});

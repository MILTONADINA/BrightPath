/**
 * Restore rehearsal proofs.
 *
 * Hermetic suite (always registered, no container runtime needed): pure
 * units, plus the whole orchestration driven against a stub `docker` binary
 * that records every call, the environment it was given and the bytes psql
 * received, with real gpg and real gzip. This is what a gate may run.
 *
 * End-to-end suite (registered only when BP_RESTORE_REHEARSAL_E2E=1): the same
 * contract against a real container and a real pg_dump of a synthetic
 * database. BP_RESTORE_REHEARSAL_E2E_IMAGE selects the image (default
 * postgres:17-alpine); BP_RESTORE_REHEARSAL_E2E_SUPABASE=1 adds a run against
 * the production-matching image.
 *
 * Mutation record: docs/ops/BACKUP_AND_RESTORE.md, appendix B.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import { basename, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import test, { after, before, describe } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import {
  classifyErrors,
  computeRpo,
  DEFAULTS,
  DumpScanner,
  emptyReceipt,
  EXIT,
  parseArgs,
  RECEIPT_FIELDS,
  receiptConformance,
  receiptFieldsMarkdown,
  redactDiagnostic,
  resolveDumpInstant,
  sampleReceiptPaths,
  scanGzipStream,
} from './restore-rehearsal-core.mjs';
import { createDocker, Supervisor } from './restore-rehearsal-runner.mjs';
import { buildSyntheticDump, writeArtifact } from './restore-rehearsal-synthetic.mjs';
import { verifyTarget, VerifyError } from './restore-rehearsal-verify.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const CLI = join(HERE, 'restore-rehearsal.mjs');
const REPO = resolve(HERE, '..', '..');
const E2E = process.env.BP_RESTORE_REHEARSAL_E2E === '1';

/* ------------------------------ fixtures ---------------------------------- */

const created = { files: [], dirs: [] };

function sandbox(prefix = 'bp-rehearsal-test-') {
  const dir = mkdtempSync(join(os.tmpdir(), prefix));
  created.dirs.push(dir);
  return dir;
}

function track(path) {
  created.files.push(path);
  return path;
}

/** Remove only what this file created: tracked files first, then each sandbox root. */
function cleanupFixtures() {
  for (const file of created.files) {
    try {
      unlinkSync(file);
    } catch {
      /* already removed */
    }
  }
  for (const dir of created.dirs) removeSandbox(dir);
}

/**
 * Remove a sandbox this file created. The guard refuses anything that is not a
 * directory directly under the OS temp dir with one of our prefixes, so a
 * wrong path can never turn into a broad delete.
 */
function removeSandbox(dir) {
  if (resolve(dir, '..') !== resolve(os.tmpdir()) || !/^(bp-rehearsal-test-|bpg-)/.test(basename(dir))) return;
  const walk = (current) => {
    let entries = [];
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const child = join(current, entry.name);
      if (entry.isDirectory()) walk(child);
      else {
        try {
          unlinkSync(child);
        } catch {
          /* leave it */
        }
      }
    }
    try {
      rmdirSync(current);
    } catch {
      /* not empty: leave it */
    }
  };
  walk(dir);
}

let gnupgHome;

function gpgEnv() {
  return { GNUPGHOME: gnupgHome, PATH: process.env.PATH, HOME: process.env.HOME };
}

/** A pg_dump-shaped plain SQL document, deterministic apart from the padding. */
function fakeDump({ tables = 120, marker = '2026-09-11T02:16:33Z', header = true, padBytes = 220_000, extra = [] } = {}) {
  const lines = [];
  if (marker) lines.push(`-- brightpath-backup-started-at: ${marker}`);
  if (header) {
    lines.push('--', '-- PostgreSQL database dump', '--', '', '\\restrict synthetic', '', '-- Dumped from database version 17.6');
  }
  for (let i = 1; i <= tables; i += 1) lines.push(`CREATE TABLE public.syn_${i} (`, '    id integer NOT NULL', ');');
  lines.push('COPY public.syn_blob (id, payload) FROM stdin;');
  const padding = randomBytes(Math.ceil((padBytes * 3) / 4)).toString('base64');
  for (let i = 0; i < padding.length; i += 76) lines.push(`${i / 76}\t${padding.slice(i, i + 76)}`);
  lines.push('\\.', ...extra);
  return Buffer.from(`${lines.join('\n')}\n`);
}

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

// Assembled at runtime so no credential-shaped URL literal sits in the source.
const CANARY_URL = ['postgresql://', 'postgres.canary', ':', 'CANARY-DB-PASSWORD', '@aws-0-us-west-2.pooler.supabase.com:5432/postgres'].join('');

const SECRET_ENV = {
  DATABASE_URL: CANARY_URL,
  PGPASSWORD: 'CANARY-PGPASSWORD',
  PGHOST: 'canary-host.invalid',
  SUPABASE_SERVICE_ROLE_KEY: 'CANARY-SERVICE-ROLE',
  AWS_SECRET_ACCESS_KEY: 'CANARY-AWS',
  GITHUB_TOKEN: 'CANARY-GH',
  BP_CANARY_TOKEN: 'CANARY-OTHER',
};

/** Install a stub docker; its behaviour comes from mode.json beside it. */
function installStubDocker(dir, mode = {}) {
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  const script = `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const dir = __dirname;
const mode = JSON.parse(fs.readFileSync(path.join(dir, 'mode.json'), 'utf8'));
const argv = process.argv.slice(2);
const log = (entry) => fs.appendFileSync(path.join(dir, 'calls.jsonl'), JSON.stringify(entry) + '\\n');
const env = { names: Object.keys(process.env).sort(), canaryNames: Object.entries(process.env).filter(([, v]) => String(v).includes('CANARY')).map(([k]) => k), postgresPasswordLength: (process.env.POSTGRES_PASSWORD || '').length, pgPasswordLength: (process.env.PGPASSWORD || '').length };
const defaults = { ready: '1', server_version: '17.6', tables_total: '130', tables_by_schema: '{"public":125}', rls_enabled_tables: '125', rls_disabled_tables: '0', rls_disabled_sample: '[]', policies: '0', functions: '0', database_size_bytes: '1000', ledger_exists: 'f', bff_exists: 'f', sentinel_exists: 't', sentinel: '5', expected_exists: 't', expected: '3' };
const cmd = argv[0];
if (cmd === 'version') { log({ cmd, env }); if (mode.versionExit) process.exit(mode.versionExit); process.stdout.write('29.0.0\\n'); process.exit(0); }
if (cmd === 'image') { log({ cmd, argv, env }); process.stdout.write(JSON.stringify([{ Id: 'sha256:stubimage', RepoDigests: [], Config: { Env: ['POSTGRES_USER=postgres'] } }])); process.exit(0); }
if (cmd === 'pull') { log({ cmd, argv, env }); process.exit(1); }
if (cmd === 'run') { log({ cmd, argv, env }); if (mode.appendToFileOnRun) fs.appendFileSync(mode.appendToFileOnRun, Buffer.from(mode.appendBase64, 'base64')); if (mode.runExit) process.exit(mode.runExit); process.stdout.write('stubcontainerid\\n'); process.exit(0); }
if (cmd === 'rm') { log({ cmd, argv, env }); process.exit(0); }
if (cmd === 'ps') { log({ cmd, argv, env }); if (mode.psStillThere) process.stdout.write('stubcontainerid\\n'); process.exit(0); }
if (cmd === 'exec') {
  const cIndex = argv.indexOf('-c');
  if (cIndex !== -1) {
    const sql = argv[cIndex + 1] || '';
    const name = (/q:(\\w+)/.exec(sql) || [])[1] || 'unknown';
    log({ cmd, kind: 'query', name, env });
    if (mode.failQuery === name) process.exit(1);
    const answers = Object.assign({}, defaults, mode.queries || {});
    process.stdout.write((answers[name] === undefined ? '' : answers[name]) + '\\n');
    process.exit(0);
  }
  log({ cmd, kind: 'restore-start', env });
  const hash = crypto.createHash('sha256'); let bytes = 0;
  if (mode.restoreSleepMs) { setTimeout(() => process.exit(0), mode.restoreSleepMs); process.stdin.resume(); return; }
  process.stdin.on('data', (c) => { hash.update(c); bytes += c.length; });
  process.stdin.on('end', () => {
    log({ cmd, kind: 'restore', argv, env, stdinBytes: bytes, stdinSha256: hash.digest('hex') });
    for (const line of mode.restoreStderr || []) process.stderr.write(line + '\\n');
    process.exit(mode.restoreExit || 0);
  });
  return;
}
log({ cmd, argv, env }); process.exit(0);
`;
  const dockerPath = join(bin, 'docker');
  writeFileSync(dockerPath, script, { mode: 0o755 });
  chmodSync(dockerPath, 0o755);
  writeFileSync(join(bin, 'mode.json'), JSON.stringify(mode));
  for (const name of ['docker', 'mode.json', 'calls.jsonl']) track(join(bin, name));
  return bin;
}

function stubCalls(bin) {
  const path = join(bin, 'calls.jsonl');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function cliEnv(bin, extra = {}) {
  return {
    PATH: `${bin}:${process.env.PATH}`,
    HOME: process.env.HOME,
    GNUPGHOME: gnupgHome,
    ...SECRET_ENV,
    ...extra,
  };
}

function runCli(args, { env, cwd } = {}) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(process.execPath, [CLI, ...args], { env, cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (c) => (stdout += c));
    child.stderr.on('data', (c) => (stderr += c));
    child.once('error', reject);
    child.once('close', (status) => resolveRun({ status, stdout, stderr }));
  });
}

function readReceipt(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Write an artifact (optionally gpg-encrypted) into dir and track it. */
async function artifact(dir, sql, { name, passphrase = null, recipient = null } = {}) {
  const fileName = name ?? `brightpath-backup-2026-09-11.sql.gz${passphrase || recipient ? '.gpg' : ''}`;
  const path = await writeArtifact({ sql, dir, fileName, passphrase, recipient, env: gpgEnv() });
  track(path);
  return path;
}

const PASS_ENV_NAME = 'BP_TEST_PASSPHRASE';

let recipientFingerprint;

before(() => {
  gnupgHome = mkdtempSync(join(os.tmpdir(), 'bpg-'));
  chmodSync(gnupgHome, 0o700);
  created.dirs.push(gnupgHome);
  // A throwaway, unprotected key pair for the public-key path; it never leaves this sandbox.
  const gpg = (args) => spawnSync('gpg', ['--batch', '--pinentry-mode', 'loopback', '--passphrase', '', ...args], { env: gpgEnv(), encoding: 'utf8' });
  assert.equal(gpg(['--quick-generate-key', 'BrightPath Test <test@example.invalid>', 'ed25519', 'cert', 'never']).status, 0);
  const listing = spawnSync('gpg', ['--batch', '--list-keys', '--with-colons'], { env: gpgEnv(), encoding: 'utf8' }).stdout;
  recipientFingerprint = /^fpr:+([0-9A-F]{40}):/m.exec(listing)?.[1];
  assert.ok(recipientFingerprint, 'a fingerprint was generated');
  assert.equal(gpg(['--quick-add-key', recipientFingerprint, 'cv25519', 'encr', 'never']).status, 0);
});

after(() => {
  if (gnupgHome) spawnSync('gpgconf', ['--homedir', gnupgHome, '--kill', 'gpg-agent'], { env: { PATH: process.env.PATH } });
  cleanupFixtures();
});

/* ============================== hermetic suite ============================ */

describe('arguments', () => {
  test('defaults carry the production floors of the nightly workflow', () => {
    const parsed = parseArgs(['--dump', 'x.sql.gz']);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.options.minBytes, 102400);
    assert.equal(parsed.options.minTables, 100);
    assert.equal(parsed.options.image, DEFAULTS.image);
    assert.equal(parsed.options.decrypt, 'none');
    const workflow = readFileSync(join(REPO, '.github/workflows/backup-database.yml'), 'utf8');
    assert.match(workflow, /MIN_BYTES=102400/, 'the workflow floor changed: update DEFAULTS.minBytes and the doc together');
    assert.match(workflow, /"\$TABLES" -lt 100/, 'the workflow floor changed: update DEFAULTS.minTables and the doc together');
  });

  test('the default image is the production Postgres build recorded by the Supabase CLI link', () => {
    const recorded = readFileSync(join(REPO, 'supabase/.temp/postgres-version'), 'utf8').trim();
    assert.equal(DEFAULTS.image.endsWith(`:${recorded}`), true, `default image must track supabase/.temp/postgres-version (${recorded})`);
  });

  test('a .gpg file selects gpg; --decrypt-with takes the filter after --', () => {
    const gpg = parseArgs(['--dump', 'a.sql.gz.gpg', '--passphrase-env', 'PATH'], process.env);
    assert.equal(gpg.options.decrypt, 'gpg');
    assert.equal(gpg.options.passphraseEnv, 'PATH');
    const filter = parseArgs(['--dump', 'a.age', '--decrypt-with', '--', 'age', '-d', '-i', '/k/identity.txt']);
    assert.equal(filter.ok, true);
    assert.equal(filter.options.decrypt, 'filter');
    assert.deepEqual(filter.options.filterArgv, ['age', '-d', '-i', '/k/identity.txt']);
  });

  test('refuses malformed input without echoing values', () => {
    const cases = [
      [[], /--dump is required/],
      [['--dump', '-'], /stdin is not supported/],
      [['--dump', 'a.sql.gz', '--bogus'], /unknown flag: --bogus/],
      [['--dump', 'a.sql.gz', 'hunter2-positional'], /unexpected argument at position 3/],
      [['--dump', 'a.age'], /--decrypt-with -- age/],
      [['--dump', 'a.sql.gz', '--decrypt', 'rot13'], /expected none or gpg/],
      [['--dump', 'a.sql.gz.gpg', '--passphrase-env', 'correct horse battery staple'], /NAME of an environment variable/],
      [['--dump', 'a.sql.gz.gpg', '--passphrase-env', 'BP_DEFINITELY_UNSET_NAME'], /not set or is empty/],
      [['--dump', 'a.sql.gz', '--passphrase-env', 'PATH'], /only valid with --decrypt gpg/],
      [['--dump', 'a.sql.gz', '--accept-error', 'foo'], /<regex>::<justification/],
      [['--dump', 'a.sql.gz', '--accept-error', 'foo::short'], /at least 10 characters/],
      [['--dump', 'a.sql.gz', '--accept-error', '(::long enough justification'], /does not compile/],
      [['--dump', 'a.sql.gz', '--dump-taken-at', '2026-09-11'], /ISO 8601 instant/],
      [['--dump', 'a.sql.gz', '--sentinel', 'Public.Tenants'], /lowercase identifiers/],
      [['--dump', 'a.sql.gz', '--min-tables', '-1'], /non-negative integer/],
      [['--dump', 'a.sql.gz', '--', 'cat'], /only valid after --decrypt-with/],
      [['--dump', 'a.sql.gz', '--tmpfs-size', '4x'], /expected e\.g\. 512m or 4g/],
    ];
    for (const [argv, pattern] of cases) {
      const parsed = parseArgs(argv, { PATH: '/bin' });
      assert.equal(parsed.ok, false, `expected refusal for ${argv.join(' ')}`);
      assert.match(parsed.errors.join('\n'), pattern);
      assert.doesNotMatch(parsed.errors.join('\n'), /hunter2|correct horse|BP_DEFINITELY_UNSET_NAME/);
    }
  });

  test('accepts the full option set and records accepted-error justifications', () => {
    const parsed = parseArgs(
      [
        '--dump',
        'a.sql.gz',
        '--image=postgres:17-alpine',
        '--sentinel',
        'tenants:3',
        '--sentinel',
        'auth.users',
        '--schema',
        'public',
        '--schema',
        'app_private',
        '--accept-error',
        'role <q> does not exist::the target image lacks the legacy role, harmless here',
        '--dump-taken-at',
        '2026-09-11T02:16:33Z',
        '--target-time',
        '2026-10-07T12:00:00Z',
        '--operator',
        'owner-laptop',
        '--keep',
        '--require-rls',
      ],
      {},
    );
    assert.equal(parsed.ok, true, JSON.stringify(parsed.errors));
    const o = parsed.options;
    assert.deepEqual(o.sentinels, [
      { schema: 'public', table: 'tenants', minRows: 3 },
      { schema: 'auth', table: 'users', minRows: 1 },
    ]);
    assert.deepEqual(o.schemas, ['public', 'app_private']);
    assert.equal(o.acceptErrors[0].justification, 'the target image lacks the legacy role, harmless here');
    assert.equal(o.keep && o.requireRls, true);
    assert.equal(o.image, 'postgres:17-alpine');
  });
});

describe('dump scanning', () => {
  async function scan(buffer, chunkSize) {
    const scanner = new DumpScanner();
    const chunks = [];
    for (let i = 0; i < buffer.length; i += chunkSize) chunks.push(buffer.subarray(i, i + chunkSize));
    for (const chunk of chunks) await new Promise((res, rej) => scanner.write(chunk, (e) => (e ? rej(e) : res())));
    await new Promise((res) => scanner.end(res));
    return scanner.facts();
  }

  test('counts DDL outside COPY data, finds header and marker, hashes the bytes', async () => {
    const long = 'x'.repeat(4000);
    const sql = Buffer.from(
      [
        '-- brightpath-backup-started-at: 2026-09-11T02:16:33Z',
        '--',
        '-- PostgreSQL database dump',
        'CREATE TABLE public.a (',
        ');',
        `COPY public.b (${long}) FROM stdin;`,
        'CREATE TABLE public.not_ddl_it_is_a_data_row (',
        '\\.',
        'CREATE TABLE public.c (',
        'COPY public.d (id) FROM stdin;',
        '1',
        '\\.',
        '',
      ].join('\n'),
    );
    for (const size of [1, 7, 64, sql.length]) {
      const facts = await scan(sql, size);
      assert.equal(facts.createTableStatements, 2, `chunk size ${size}`);
      assert.equal(facts.copyBlocks, 2);
      assert.equal(facts.headerPresent, true);
      assert.equal(facts.startedAtMarker, '2026-09-11T02:16:33Z');
      assert.equal(facts.bytes, sql.length);
      assert.equal(facts.sha256, sha256(sql));
    }
  });

  test('a document without the header is reported as such', async () => {
    const facts = await scan(Buffer.from('SELECT 1;\nCREATE TABLE t (\n'), 5);
    assert.equal(facts.headerPresent, false);
    assert.equal(facts.createTableStatements, 1);
    assert.equal(facts.startedAtMarker, null);
  });

  test('a header past line 20 does not count', async () => {
    const filler = Array.from({ length: 25 }, (_, i) => `-- filler ${i}`).join('\n');
    const facts = await scan(Buffer.from(`${filler}\n-- PostgreSQL database dump\n`), 16);
    assert.equal(facts.headerPresent, false);
  });

  test('gzip errors are classified, valid streams report sizes', async () => {
    const sql = fakeDump({ tables: 3, padBytes: 1000 });
    const gz = gzipSync(sql);
    const ok = await scanGzipStream(Readable.from([gz]));
    assert.equal(ok.gzBytes, gz.length);
    assert.equal(ok.sha256, sha256(sql));
    await assert.rejects(scanGzipStream(Readable.from([gz.subarray(0, gz.length - 12)])), { code: 'gzip-invalid' });
    await assert.rejects(scanGzipStream(Readable.from([Buffer.from('not gzip at all')])), { code: 'gzip-invalid' });
  });
});

describe('diagnostic redaction and classification', () => {
  test('no data value survives redaction', () => {
    const canary = 'canary.person@example.invalid';
    const lines = [
      `psql:<stdin>:4412: ERROR:  duplicate key value violates unique constraint "tenants_contact_email_key"`,
      `DETAIL:  Key (contact_email)=(${canary}) already exists.`,
      `CONTEXT:  COPY tenants, line 3: "${canary}"`,
      `psql:<stdin>:9: ERROR:  invalid input syntax for type integer: "${canary}"`,
      `psql:<stdin>:10: ERROR:  value '${canary}' is out of range`,
      `ERROR:  Key (email)=(${canary}) is not present in table "users".`,
      'psql:<stdin>:11: FATAL:  terminating connection due to administrator command',
      'psql:<stdin>:12: NOTICE:  relation "x" already exists, skipping',
      'HINT:  something',
    ];
    const templates = lines.map(redactDiagnostic);
    assert.deepEqual(templates, [
      'ERROR: duplicate key value violates unique constraint <q>',
      null,
      null,
      'ERROR: invalid input syntax for type integer: <q>',
      'ERROR: value <q> is out of range',
      'ERROR: Key (<q>)=(<q>) is not present in table <q>.',
      'FATAL: terminating connection due to administrator command',
      null,
      null,
    ]);
    assert.doesNotMatch(templates.join('\n'), /canary/);
  });

  test('long messages are bounded and classification honours accepted patterns', () => {
    assert.equal(redactDiagnostic(`ERROR: ${'a'.repeat(500)}`).length <= 168, true);
    const accepted = [{ regex: /^ERROR: role <q> does not exist$/, justification: 'legacy role absent in the target image' }];
    const classes = classifyErrors(
      new Map([
        ['ERROR: role <q> does not exist', 7],
        ['ERROR: relation <q> does not exist', 2],
      ]),
      accepted,
    );
    assert.deepEqual(
      classes.map((c) => [c.class, c.count, c.disposition, c.justification]),
      [
        ['ERROR: role <q> does not exist', 7, 'accepted', 'legacy role absent in the target image'],
        ['ERROR: relation <q> does not exist', 2, 'unexpected', null],
      ],
    );
    assert.match(classes[0].id, /^[0-9a-f]{12}$/);
    assert.deepEqual(classifyErrors(['ERROR: x', 'ERROR: x'], []).map((c) => c.count), [2]);
  });
});

describe('RPO', () => {
  test('authority order and the pessimistic filename reading', () => {
    assert.deepEqual(
      resolveDumpInstant({ argument: '2026-09-11T02:16:33.000Z', marker: '2026-09-10T00:00:00Z', fileName: 'brightpath-backup-2026-09-09.sql.gz' }),
      { at: '2026-09-11T02:16:33.000Z', source: 'argument' },
    );
    assert.deepEqual(resolveDumpInstant({ argument: null, marker: '2026-09-11T02:16:33Z', fileName: 'x' }), {
      at: '2026-09-11T02:16:33.000Z',
      source: 'marker',
    });
    assert.deepEqual(resolveDumpInstant({ argument: null, marker: null, fileName: 'db-backup-2026-09-11.sql.gz' }), {
      at: '2026-09-11T00:00:00.000Z',
      source: 'filename-date-assumed-00:00Z',
    });
    assert.deepEqual(resolveDumpInstant({ argument: null, marker: 'garbage', fileName: 'no-date' }), { at: null, source: 'unknown' });
  });

  test('observed RPO is target minus dump, never negative, null when unknown', () => {
    const rpo = computeRpo({ dumpAt: '2026-09-11T02:16:33.000Z', targetTime: '2026-10-07T12:00:00.000Z' });
    assert.equal(rpo.observed_seconds, 26 * 86400 + 9 * 3600 + 43 * 60 + 27);
    assert.equal(rpo.observed_hours, 633.72);
    assert.equal(computeRpo({ dumpAt: '2026-10-08T00:00:00Z', targetTime: '2026-10-07T00:00:00Z' }).observed_seconds, 0);
    assert.equal(computeRpo({ dumpAt: null, targetTime: '2026-10-07T00:00:00Z' }).observed_hours, null);
  });
});

describe('receipt contract', () => {
  test('the code contract is self-consistent and the empty receipt conforms', () => {
    assert.deepEqual(sampleReceiptPaths(), [...RECEIPT_FIELDS]);
    assert.deepEqual(receiptConformance(emptyReceipt()), { unknown: [], missing: [] });
    const extra = emptyReceipt();
    extra.artifact.surprise = 1;
    assert.deepEqual(receiptConformance(extra).unknown, ['artifact.surprise']);
  });

  test('docs/ops/BACKUP_AND_RESTORE.md lists exactly the contract fields', () => {
    const doc = readFileSync(join(REPO, 'docs/ops/BACKUP_AND_RESTORE.md'), 'utf8');
    const start = doc.indexOf('<!-- receipt-fields:start -->');
    const end = doc.indexOf('<!-- receipt-fields:end -->');
    assert.ok(start !== -1 && end > start, 'receipt-fields markers are missing from the document');
    const documented = [...doc.slice(start, end).matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]).sort();
    assert.deepEqual(documented, [...RECEIPT_FIELDS]);
    assert.equal(receiptFieldsMarkdown().split('\n').length, RECEIPT_FIELDS.length + 2);
  });
});

describe('verification decisions', () => {
  function fakeQuery(overrides = {}) {
    const answers = {
      tables_total: '130',
      tables_by_schema: '{"public":125}',
      rls_enabled_tables: '125',
      rls_disabled_tables: '0',
      rls_disabled_sample: '[]',
      policies: '4',
      functions: '9',
      database_size_bytes: '123456',
      ledger_exists: 't',
      ledger_head: '20260726140338',
      bff_exists: 't',
      bff_nonterminal_sessions: '2',
      sentinel_exists: 't',
      sentinel: '5',
      expected_exists: 't',
      expected: '3',
      ...overrides,
    };
    return async (name) => {
      if (!(name in answers)) throw new Error(`unscripted query ${name}`);
      return answers[name];
    };
  }
  const base = { schemas: ['public'], sentinels: [], expectedCounts: {}, requireRls: false, createTableStatements: 123 };

  test('a complete restore passes and reports secret-bearing sessions', async () => {
    const result = await verifyTarget(fakeQuery(), {
      ...base,
      sentinels: [{ schema: 'public', table: 'tenants', minRows: 3 }],
      expectedCounts: { 'public.tenants': 3 },
    });
    assert.deepEqual(result.failures, []);
    assert.equal(result.verification.ledger_head, '20260726140338');
    assert.equal(result.verification.bff_nonterminal_sessions, 2);
    assert.equal(result.verification.sentinels[0].ok, true);
  });

  test('each failure class is detected from content', async () => {
    const codes = async (overrides, options) =>
      (await verifyTarget(fakeQuery(overrides), { ...base, ...options })).failures.map((f) => f.code);
    assert.deepEqual(await codes({ tables_total: '100' }, {}), ['tables-missing-after-restore']);
    assert.deepEqual(
      await codes({ sentinel: '2' }, { sentinels: [{ schema: 'public', table: 'tenants', minRows: 3 }] }),
      ['sentinel-failed'],
    );
    assert.deepEqual(
      await codes({ sentinel_exists: 'f' }, { sentinels: [{ schema: 'public', table: 'tenants', minRows: 1 }] }),
      ['sentinel-failed'],
    );
    assert.deepEqual(await codes({ expected: '4' }, { expectedCounts: { 'public.tenants': 3 } }), ['counts-mismatch']);
    assert.deepEqual(await codes({ rls_disabled_tables: '2' }, { requireRls: true }), ['rls-disabled']);
    assert.deepEqual(await codes({ rls_disabled_tables: '2' }, { requireRls: false }), []);
  });

  test('refuses to interpolate unsafe identifiers and malformed answers', async () => {
    await assert.rejects(
      verifyTarget(fakeQuery(), { ...base, sentinels: [{ schema: 'public', table: 'x"; DROP TABLE y;--', minRows: 1 }] }),
      VerifyError,
    );
    await assert.rejects(verifyTarget(fakeQuery({ tables_total: 'many' }), base), VerifyError);
    await assert.rejects(verifyTarget(fakeQuery({ tables_by_schema: '{' }), base), VerifyError);
  });
});

describe('orchestration against a stub docker', () => {
  const dirs = {};

  async function prepare(name, { sql = fakeDump(), passphrase = 'synthetic-passphrase-A', recipient = null, mode = {}, artifactName } = {}) {
    const dir = sandbox();
    dirs[name] = dir;
    const bin = installStubDocker(dir, mode);
    const file = await artifact(dir, sql, { passphrase: recipient ? null : passphrase, recipient, name: artifactName });
    const receipt = track(join(dir, 'receipt.json'));
    return { dir, bin, file, receipt, sql };
  }

  const args = (ctx, extra = []) => [
    '--dump',
    ctx.file,
    '--receipt',
    ctx.receipt,
    ...(ctx.file.endsWith('.gpg') && !ctx.publicKey ? ['--passphrase-env', PASS_ENV_NAME] : []),
    ...extra,
  ];
  const env = (ctx, passphrase = 'synthetic-passphrase-A') => cliEnv(ctx.bin, { [PASS_ENV_NAME]: passphrase });

  test('a clean restore passes, delivers every byte, isolates the target and cleans up', { timeout: 60_000 }, async () => {
    const ctx = await prepare('pass');
    const result = await runCli(args(ctx, ['--sentinel', 'tenants:3', '--require-rls']), { env: env(ctx) });
    assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
    const receipt = readReceipt(ctx.receipt);
    assert.equal(receipt.outcome, 'PASS');
    assert.deepEqual(receiptConformance(receipt), { unknown: [], missing: [] });
    assert.equal(receipt.artifact.sql_sha256, sha256(ctx.sql));
    assert.equal(receipt.artifact.ciphertext_sha256, sha256(readFileSync(ctx.file)));
    assert.equal(receipt.artifact.dump_at_source, 'marker');
    assert.equal(receipt.rpo.dump_at, '2026-09-11T02:16:33.000Z');
    assert.equal(receipt.target.parity, 'matches-production-image');
    assert.equal(receipt.cleanup.container_removed, true);

    const calls = stubCalls(ctx.bin);
    const run = calls.find((c) => c.cmd === 'run');
    assert.ok(run, 'the target container was started');
    const argv = run.argv.join(' ');
    for (const required of ['--network none', '--label bp.restore-rehearsal=1', '--tmpfs /var/lib/postgresql/data:rw,size=4g', '--rm']) {
      assert.ok(argv.includes(required), `docker run must include ${required}`);
    }
    assert.match(run.argv[run.argv.indexOf('--name') + 1], /^bp-restore-rehearsal-[0-9a-f]{8}$/);
    for (const forbidden of ['-p', '--publish', '-P', '-v', '--volume', '--mount', '--privileged', '--pid', '--net', '--cap-add', '--device', '--env-file']) {
      assert.equal(run.argv.includes(forbidden), false, `docker run must not use ${forbidden}`);
    }
    assert.ok(run.argv.includes('POSTGRES_PASSWORD'), 'the password is passed by name');
    assert.equal(run.argv.some((a) => a.startsWith('POSTGRES_PASSWORD=')), false);
    assert.ok(run.env.postgresPasswordLength >= 20, 'the value travels in the docker CLI environment');

    const restore = calls.find((c) => c.kind === 'restore');
    const restoreArgs = restore.argv.join(' ');
    for (const required of ['-v ON_ERROR_STOP=0', '-v VERBOSITY=terse', '-v SHOW_CONTEXT=never', '-o /dev/null', '-h 127.0.0.1', '-e PGPASSWORD']) {
      assert.ok(restoreArgs.includes(required), `psql restore must use ${required}`);
    }
    assert.equal(restore.argv.some((a) => a.startsWith('PGPASSWORD=')), false, 'the password is passed by name');
    assert.equal(restore.stdinBytes, ctx.sql.length, 'every byte of the dump reached psql');
    assert.equal(restore.stdinSha256, sha256(ctx.sql));
    assert.ok(calls.some((c) => c.cmd === 'rm' && c.argv.includes('-f')), 'the container is removed');
  });

  test('the caller environment never reaches docker', { timeout: 60_000 }, async () => {
    const ctx = await prepare('env');
    const result = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
    const calls = stubCalls(ctx.bin);
    assert.ok(calls.length >= 6);
    for (const call of calls) {
      assert.deepEqual(call.env.canaryNames, [], `a canary value leaked into a docker ${call.cmd} call`);
      const leaked = call.env.names.filter(
        (n) => /^(AWS_|PGHOST|PGUSER|PGPORT|PGDATABASE|SUPABASE_|DATABASE_|GITHUB_|BP_)/.test(n),
      );
      assert.deepEqual(leaked, [], `caller variables leaked into a docker ${call.cmd} call`);
    }
    assert.equal(
      calls.some((c) => c.env.names.includes(PASS_ENV_NAME)),
      false,
      'the artifact passphrase variable is not forwarded to docker',
    );
    assert.doesNotMatch(readFileSync(ctx.receipt, 'utf8'), /CANARY|synthetic-passphrase/);
  });

  test('unexpected diagnostics fail the rehearsal, stay redacted, and acceptance is recorded', { timeout: 60_000 }, async () => {
    const canary = 'canary.person@example.invalid';
    const stderr = [
      `psql:<stdin>:90: ERROR:  duplicate key value violates unique constraint "tenants_pkey"`,
      `DETAIL:  Key (contact_email)=(${canary}) already exists.`,
      `psql:<stdin>:91: ERROR:  role "legacy_reader" does not exist`,
      `psql:<stdin>:92: ERROR:  role "legacy_writer" does not exist`,
    ];
    const ctx = await prepare('errors', { mode: { restoreStderr: stderr } });
    const failed = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(failed.status, EXIT.FAIL, failed.stdout + failed.stderr);
    let receipt = readReceipt(ctx.receipt);
    assert.equal(receipt.outcome, 'FAIL');
    assert.equal(receipt.restore.errors_total, 3);
    assert.equal(receipt.restore.unexpected_error_count, 3);
    assert.ok(receipt.failures.some((f) => f.code === 'restore-errors-unexpected'));
    assert.doesNotMatch(readFileSync(ctx.receipt, 'utf8') + failed.stdout + failed.stderr, /canary|legacy_reader|legacy_writer/);
    assert.ok(stubCalls(ctx.bin).some((c) => c.cmd === 'rm'), 'cleanup still ran');

    const accepted = track(join(ctx.dir, 'receipt-accepted.json'));
    const ok = await runCli(
      [
        '--dump',
        ctx.file,
        '--receipt',
        accepted,
        '--passphrase-env',
        PASS_ENV_NAME,
        '--accept-error',
        '^ERROR: role <q> does not exist$::legacy roles are absent from the rehearsal image by design',
        '--accept-error',
        '^ERROR: duplicate key value violates unique constraint <q>$::synthetic duplicate injected by this test case',
      ],
      { env: env(ctx) },
    );
    assert.equal(ok.status, EXIT.PASS, ok.stdout + ok.stderr);
    receipt = readReceipt(accepted);
    assert.equal(receipt.restore.unexpected_error_count, 0);
    assert.deepEqual(receipt.restore.error_classes.map((c) => c.disposition).sort(), ['accepted', 'accepted']);
    assert.match(receipt.restore.error_classes[0].justification, /legacy roles|synthetic duplicate/);
  });

  test('a failing psql, a failed verification and a missing table are each reported', { timeout: 90_000 }, async () => {
    const psql = await prepare('psql', { mode: { restoreExit: 2 } });
    const a = await runCli(args(psql), { env: env(psql) });
    assert.equal(a.status, EXIT.FAIL);
    assert.ok(readReceipt(psql.receipt).failures.some((f) => f.code === 'restore-process-failed'));
    assert.ok(stubCalls(psql.bin).some((c) => c.cmd === 'rm'), 'cleanup ran after a failed restore');

    const small = await prepare('small', { mode: { queries: { tables_total: '10' } } });
    const b = await runCli(args(small), { env: env(small) });
    assert.equal(b.status, EXIT.FAIL);
    assert.ok(readReceipt(small.receipt).failures.some((f) => f.code === 'tables-missing-after-restore'));

    const query = await prepare('query', { mode: { failQuery: 'tables_total' } });
    const c = await runCli(args(query), { env: env(query) });
    assert.equal(c.status, EXIT.FAIL);
    assert.ok(readReceipt(query.receipt).failures.some((f) => f.code === 'verify-query-failed'));
    assert.ok(stubCalls(query.bin).some((x) => x.cmd === 'rm'));
  });

  test('artifact integrity failures stop before any target exists', { timeout: 90_000 }, async () => {
    const wrongPass = await prepare('wrong');
    const wrong = await runCli(args(wrongPass), { env: env(wrongPass, 'a-different-passphrase') });
    assert.equal(wrong.status, EXIT.INTEGRITY, wrong.stdout + wrong.stderr);
    assert.equal(readReceipt(wrongPass.receipt).failures[0].code, 'decrypt-failed');

    const tampered = await prepare('tamper');
    const bytes = readFileSync(tampered.file);
    bytes[Math.floor(bytes.length / 2)] ^= 0x01;
    writeFileSync(tampered.file, bytes);
    const t = await runCli(args(tampered), { env: env(tampered) });
    assert.equal(t.status, EXIT.INTEGRITY, t.stdout + t.stderr);
    assert.equal(readReceipt(tampered.receipt).failures[0].code, 'decrypt-failed');

    const truncated = await prepare('trunc', { passphrase: null, artifactName: 'truncated.sql.gz' });
    const full = readFileSync(truncated.file);
    writeFileSync(truncated.file, full.subarray(0, full.length - 40));
    const tr = await runCli(args(truncated), { env: env(truncated) });
    assert.equal(tr.status, EXIT.INTEGRITY);
    assert.equal(readReceipt(truncated.receipt).failures[0].code, 'gzip-invalid');

    const notGzip = await prepare('plain', { passphrase: null, artifactName: 'plain.sql.gz' });
    writeFileSync(notGzip.file, 'this is not a gzip file');
    const ng = await runCli(args(notGzip), { env: env(notGzip) });
    assert.equal(ng.status, EXIT.INTEGRITY);
    assert.match(readReceipt(notGzip.receipt).failures[0].message, /pass --decrypt gpg/);

    const noHeader = await prepare('header', { sql: fakeDump({ header: false }) });
    const nh = await runCli(args(noHeader), { env: env(noHeader) });
    assert.equal(nh.status, EXIT.INTEGRITY);
    assert.ok(readReceipt(noHeader.receipt).failures.some((f) => f.code === 'header-missing'));

    const fewTables = await prepare('few', { sql: fakeDump({ tables: 5 }) });
    const ft = await runCli(args(fewTables), { env: env(fewTables) });
    assert.equal(ft.status, EXIT.INTEGRITY);
    assert.ok(readReceipt(fewTables.receipt).failures.some((f) => f.code === 'tables-below-floor'));

    const tiny = await prepare('tiny', { sql: fakeDump({ padBytes: 500 }) });
    const ti = await runCli(args(tiny), { env: env(tiny) });
    assert.equal(ti.status, EXIT.INTEGRITY);
    assert.ok(readReceipt(tiny.receipt).failures.some((f) => f.code === 'bytes-below-floor'));

    for (const ctx of [wrongPass, tampered, truncated, notGzip, noHeader, fewTables, tiny]) {
      const calls = stubCalls(ctx.bin);
      assert.equal(calls.some((c) => c.cmd === 'run'), false, 'no container may start for a bad artifact');
      assert.equal(calls.some((c) => c.kind === 'restore'), false);
    }
  });

  test('an artifact that changes between the integrity pass and the restore pass is refused', { timeout: 60_000 }, async () => {
    const ctx = await prepare('changed', { passphrase: null, artifactName: 'changing.sql.gz' });
    const appended = gzipSync(Buffer.from('-- appended after the integrity pass\n')).toString('base64');
    installStubDocker(ctx.dir, { appendToFileOnRun: ctx.file, appendBase64: appended });
    const result = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(result.status, EXIT.INTEGRITY, result.stdout + result.stderr);
    const receipt = readReceipt(ctx.receipt);
    assert.ok(receipt.failures.some((f) => f.code === 'artifact-changed'), JSON.stringify(receipt.failures));
    assert.ok(stubCalls(ctx.bin).some((c) => c.cmd === 'rm'), 'cleanup ran');
  });

  test('public-key gpg restores with the private key in the keyring and is refused without it', { timeout: 60_000 }, async () => {
    const ctx = await prepare('pubkey', { recipient: recipientFingerprint });
    ctx.publicKey = true;
    const ok = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(ok.status, EXIT.PASS, ok.stdout + ok.stderr);
    assert.equal(readReceipt(ctx.receipt).artifact.decrypt, 'gpg');
    assert.equal(readReceipt(ctx.receipt).artifact.sql_sha256, sha256(ctx.sql));

    const emptyHome = sandbox('bpg-');
    chmodSync(emptyHome, 0o700);
    const denied = track(join(ctx.dir, 'receipt-denied.json'));
    const refused = await runCli(['--dump', ctx.file, '--receipt', denied], { env: { ...env(ctx), GNUPGHOME: emptyHome } });
    assert.equal(refused.status, EXIT.INTEGRITY, refused.stdout + refused.stderr);
    assert.equal(readReceipt(denied).failures[0].code, 'decrypt-failed');
    spawnSync('gpgconf', ['--homedir', emptyHome, '--kill', 'gpg-agent'], { env: { PATH: process.env.PATH } });
  });

  test('floors are parameters, not constants', { timeout: 60_000 }, async () => {
    const ctx = await prepare('floors', { sql: fakeDump({ tables: 5, padBytes: 500 }) });
    const result = await runCli(args(ctx, ['--min-tables', '5', '--min-bytes', '100']), { env: env(ctx) });
    assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
    assert.equal(readReceipt(ctx.receipt).floors.min_tables, 5);
  });

  test('--decrypt-with runs the supplied filter; --keep leaves the container', { timeout: 60_000 }, async () => {
    const ctx = await prepare('filter', { passphrase: null, artifactName: 'filter.sql.gz' });
    const result = await runCli(
      ['--dump', ctx.file, '--receipt', ctx.receipt, '--keep', '--decrypt-with', '--', process.execPath, '-e', 'process.stdin.pipe(process.stdout)'],
      { env: env(ctx) },
    );
    assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
    const receipt = readReceipt(ctx.receipt);
    assert.equal(receipt.artifact.decrypt, 'filter');
    assert.match(receipt.cleanup.kept_container, /^bp-restore-rehearsal-/);
    assert.equal(receipt.cleanup.container_removed, false);
    assert.equal(stubCalls(ctx.bin).some((c) => c.cmd === 'rm'), false, '--keep must not remove the container');
    assert.match(result.stdout, /KEPT container/);
  });

  test('a failing decryption filter is an integrity failure', { timeout: 60_000 }, async () => {
    const ctx = await prepare('badfilter', { passphrase: null, artifactName: 'filter.sql.gz' });
    const result = await runCli(
      ['--dump', ctx.file, '--receipt', ctx.receipt, '--decrypt-with', '--', process.execPath, '-e', 'process.exit(3)'],
      { env: env(ctx) },
    );
    assert.equal(result.status, EXIT.INTEGRITY);
    assert.equal(readReceipt(ctx.receipt).failures[0].code, 'decrypt-failed');
  });

  test('an unreachable Docker is an environment error without a receipt', { timeout: 60_000 }, async () => {
    const ctx = await prepare('nodocker', { mode: { versionExit: 1 } });
    const result = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(result.status, EXIT.ENVIRONMENT);
    assert.match(result.stderr, /Docker daemon is not reachable/);
    assert.equal(existsSync(ctx.receipt), false);
    assert.equal(stubCalls(ctx.bin).some((c) => c.cmd === 'run'), false);
  });

  test('a stuck restore is killed at the time budget and the container is removed', { timeout: 60_000 }, async () => {
    const ctx = await prepare('timeout', { mode: { restoreSleepMs: 60_000 } });
    const started = Date.now();
    const result = await runCli(args(ctx, ['--timeout-sec', '5']), { env: env(ctx) });
    assert.ok(Date.now() - started < 30_000, 'the run must end near the budget');
    assert.notEqual(result.status, EXIT.PASS);
    const receipt = readReceipt(ctx.receipt);
    assert.ok(receipt.failures.some((f) => f.code === 'timeout'), JSON.stringify(receipt.failures));
    assert.ok(stubCalls(ctx.bin).some((c) => c.cmd === 'rm'));
  });

  test('SIGINT stops the rehearsal, removes the container and exits 130', { timeout: 60_000 }, async () => {
    const ctx = await prepare('sigint', { mode: { restoreSleepMs: 60_000 } });
    const child = spawn(process.execPath, [CLI, ...args(ctx, ['--timeout-sec', '600'])], {
      env: env(ctx),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const closed = new Promise((resolveClose) => child.once('close', (status, signal) => resolveClose({ status, signal })));
    try {
      const deadline = Date.now() + 30_000;
      while (!stubCalls(ctx.bin).some((c) => c.kind === 'restore-start')) {
        assert.ok(Date.now() < deadline, 'the restore never started');
        await new Promise((resolveWait) => setTimeout(resolveWait, 100));
      }
      child.kill('SIGINT');
      const { status, signal } = await closed;
      assert.equal(signal, null, 'the tool must handle SIGINT itself');
      assert.equal(status, 130);
      assert.ok(stubCalls(ctx.bin).some((c) => c.cmd === 'rm' && c.argv.includes('-f')), 'the container was removed');
      assert.equal(readReceipt(ctx.receipt).outcome, 'FAIL');
    } finally {
      // A failed assertion must never leave the tool (and its stub restore) running.
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  });

  test('receipts are never overwritten and usage errors exit 2', { timeout: 60_000 }, async () => {
    const ctx = await prepare('overwrite');
    writeFileSync(ctx.receipt, 'precious');
    const result = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(result.status, EXIT.USAGE);
    assert.equal(readFileSync(ctx.receipt, 'utf8'), 'precious');
    assert.equal(stubCalls(ctx.bin).length, 0, 'nothing may run before the receipt path is accepted');
    const missing = await runCli(['--dump', join(ctx.dir, 'does-not-exist.sql.gz')], { env: env(ctx) });
    assert.equal(missing.status, EXIT.USAGE);
    const help = await runCli(['--help'], { env: env(ctx) });
    assert.equal(help.status, EXIT.PASS);
    assert.match(help.stdout, /Exit codes: 0 pass, 1 rehearsal failed, 2 usage, 3 environment, 4 artifact integrity/);
    const fields = await runCli(['--print-receipt-fields'], { env: env(ctx) });
    assert.equal(fields.status, EXIT.PASS);
    for (const field of RECEIPT_FIELDS) assert.ok(fields.stdout.includes(`\`${field}\``), field);
  });
});

/* ============================ end-to-end suite ============================ */

if (E2E) {
  describe('end to end against a real container', { concurrency: false }, () => {
    const image = process.env.BP_RESTORE_REHEARSAL_E2E_IMAGE ?? 'postgres:17-alpine';
    let docker;
    let imageInfo;
    let work;
    const synthetic = {};

    const labelled = () =>
      spawnSync('docker', ['ps', '-a', '--filter', 'label=bp.restore-rehearsal=1', '-q'], { encoding: 'utf8' }).stdout.trim();

    before(async () => {
      docker = createDocker({ supervisor: new Supervisor() });
      await docker.serverVersion();
      imageInfo = await docker.imageInfo(image, { pull: false });
      work = sandbox();
      synthetic.base = await buildSyntheticDump({ docker, image, imageInfo, options: { withoutRls: true, bffActive: 2 } });
      synthetic.clean = await buildSyntheticDump({ docker, image, imageInfo });
    });

    const realEnv = () => ({ PATH: process.env.PATH, HOME: process.env.HOME, GNUPGHOME: gnupgHome, ...SECRET_ENV, [PASS_ENV_NAME]: 'e2e-synthetic-passphrase' });
    const baseArgs = (file, receipt) => ['--dump', file, '--receipt', receipt, '--image', image, '--passphrase-env', PASS_ENV_NAME];

    test('real pg_dump of a synthetic database restores, verifies and leaves nothing behind', { timeout: 180_000 }, async () => {
      const before = labelled();
      const file = await artifact(work, synthetic.clean.sql, { passphrase: 'e2e-synthetic-passphrase' });
      const receiptPath = track(join(work, 'e2e-pass.json'));
      const result = await runCli(
        [
          ...baseArgs(file, receiptPath),
          '--sentinel',
          'tenants:3',
          '--require-rls',
          '--expect-counts',
          writeCounts(synthetic.clean.expected.counts),
        ],
        { env: realEnv() },
      );
      assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
      const receipt = readReceipt(receiptPath);
      assert.equal(receipt.outcome, 'PASS');
      assert.deepEqual(receiptConformance(receipt), { unknown: [], missing: [] });
      assert.equal(receipt.artifact.sql_sha256, sha256(synthetic.clean.sql));
      assert.equal(receipt.artifact.create_table_statements, synthetic.clean.expected.createTableStatements);
      assert.equal(receipt.verification.ledger_head, synthetic.clean.expected.ledgerHead);
      assert.equal(receipt.verification.rls_disabled_tables, 0);
      assert.equal(receipt.restore.errors_total, 0);
      assert.equal(receipt.artifact.dump_at_source, 'marker');
      assert.equal(receipt.cleanup.container_removed, true);
      assert.equal(labelled(), before, 'no rehearsal container may survive the run');
      assert.doesNotMatch(readFileSync(receiptPath, 'utf8'), /canary|e2e-synthetic-passphrase/);
    });

    test('tampering, a wrong passphrase, a missing header and unmet floors fail before a target starts', { timeout: 180_000 }, async () => {
      const before = labelled();
      const good = await artifact(work, synthetic.clean.sql, { passphrase: 'e2e-synthetic-passphrase', name: 'good-tamper.sql.gz.gpg' });
      const bytes = readFileSync(good);
      bytes[Math.floor(bytes.length / 3)] ^= 0xff;
      writeFileSync(good, bytes);
      const r1 = track(join(work, 'e2e-tamper.json'));
      assert.equal((await runCli(baseArgs(good, r1), { env: realEnv() })).status, EXIT.INTEGRITY);

      const fresh = await artifact(work, synthetic.clean.sql, { passphrase: 'e2e-synthetic-passphrase', name: 'good-wrong.sql.gz.gpg' });
      const r2 = track(join(work, 'e2e-wrong.json'));
      assert.equal(
        (await runCli(baseArgs(fresh, r2), { env: { ...realEnv(), [PASS_ENV_NAME]: 'not-the-passphrase' } })).status,
        EXIT.INTEGRITY,
      );

      const stripped = Buffer.from(synthetic.clean.sql.toString('utf8').replace('-- PostgreSQL database dump', '-- something else'));
      const noHeader = await artifact(work, stripped, { passphrase: 'e2e-synthetic-passphrase', name: 'good-header.sql.gz.gpg' });
      const r3 = track(join(work, 'e2e-header.json'));
      assert.equal((await runCli(baseArgs(noHeader, r3), { env: realEnv() })).status, EXIT.INTEGRITY);
      assert.equal(readReceipt(r3).failures[0].code, 'header-missing');

      const floorFile = await artifact(work, synthetic.clean.sql, { passphrase: 'e2e-synthetic-passphrase', name: 'good-floor.sql.gz.gpg' });
      const r4 = track(join(work, 'e2e-floor.json'));
      const floor = await runCli([...baseArgs(floorFile, r4), '--min-tables', '1000'], { env: realEnv() });
      assert.equal(floor.status, EXIT.INTEGRITY);
      assert.equal(labelled(), before);
    });

    test('RLS findings, count mismatches and BFF secret-bearing sessions are reported from content', { timeout: 180_000 }, async () => {
      const file = await artifact(work, synthetic.base.sql, { passphrase: 'e2e-synthetic-passphrase', name: 'base-rls.sql.gz.gpg' });
      const report = track(join(work, 'e2e-rls.json'));
      const informational = await runCli(baseArgs(file, report), { env: realEnv() });
      assert.equal(informational.status, EXIT.PASS, informational.stdout + informational.stderr);
      const receipt = readReceipt(report);
      assert.equal(receipt.verification.rls_disabled_tables, 1);
      assert.deepEqual(receipt.verification.rls_disabled_sample, ['public.syn_no_rls']);
      assert.equal(receipt.verification.bff_nonterminal_sessions, synthetic.base.expected.bffActive);

      const required = track(join(work, 'e2e-rls-required.json'));
      const failed = await runCli([...baseArgs(file, required), '--require-rls'], { env: realEnv() });
      assert.equal(failed.status, EXIT.FAIL);
      assert.ok(readReceipt(required).failures.some((f) => f.code === 'rls-disabled'));

      const wrong = track(join(work, 'e2e-counts.json'));
      const mismatch = await runCli(
        [...baseArgs(file, wrong), '--expect-counts', writeCounts({ 'public.tenants': 4 })],
        { env: realEnv() },
      );
      assert.equal(mismatch.status, EXIT.FAIL);
      assert.ok(readReceipt(wrong).failures.some((f) => f.code === 'counts-mismatch'));
    });

    test('a real diagnostic carrying a data value is redacted, and acceptance is recorded', { timeout: 180_000 }, async () => {
      const canary = synthetic.clean.canaries[0];
      const sql = Buffer.concat([
        synthetic.clean.sql,
        Buffer.from(`INSERT INTO public.tenants(name, contact_email) VALUES ('Synthetic Duplicate', '${canary}');\n`),
      ]);
      const file = await artifact(work, sql, { passphrase: 'e2e-synthetic-passphrase', name: 'dup.sql.gz.gpg' });
      const receiptPath = track(join(work, 'e2e-dup.json'));
      const result = await runCli(baseArgs(file, receiptPath), { env: realEnv() });
      assert.equal(result.status, EXIT.FAIL, result.stdout + result.stderr);
      const text = readFileSync(receiptPath, 'utf8') + result.stdout + result.stderr;
      assert.doesNotMatch(text, new RegExp(canary.replace(/\./g, '\\.')));
      const receipt = readReceipt(receiptPath);
      assert.equal(receipt.restore.unexpected_error_count >= 1, true);
      assert.match(receipt.restore.error_classes[0].class, /duplicate key value violates unique constraint <q>/);

      const accepted = track(join(work, 'e2e-dup-accepted.json'));
      const ok = await runCli(
        [...baseArgs(file, accepted), '--accept-error', 'duplicate key value violates unique constraint::the synthetic duplicate is injected by this proof'],
        { env: realEnv() },
      );
      assert.equal(ok.status, EXIT.PASS, ok.stdout + ok.stderr);
      assert.equal(readReceipt(accepted).restore.error_classes[0].disposition, 'accepted');
    });

    test('the selftest runs the whole pipeline on fabricated data', { timeout: 180_000 }, async () => {
      const receiptPath = track(join(work, 'e2e-selftest.json'));
      const result = await runCli(['--selftest', '--image', image, '--receipt', receiptPath], { env: realEnv() });
      assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
      assert.equal(readReceipt(receiptPath).operator, 'selftest');
    });

    if (process.env.BP_RESTORE_REHEARSAL_E2E_SUPABASE === '1') {
      test('the production-matching image restores a pg_dump of itself without diagnostics', { timeout: 300_000 }, async () => {
        const receiptPath = track(join(work, 'e2e-supabase.json'));
        const result = await runCli(['--selftest', '--receipt', receiptPath], { env: realEnv() });
        assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
        const receipt = readReceipt(receiptPath);
        assert.equal(receipt.target.parity, 'matches-production-image');
        assert.equal(receipt.restore.errors_total, 0);
      });
    }

    function writeCounts(counts) {
      const path = track(join(work, `counts-${randomBytes(3).toString('hex')}.json`));
      writeFileSync(path, JSON.stringify(counts));
      return path;
    }
  });
}

test('the module graph loads without side effects', () => {
  assert.equal(typeof createDocker, 'function');
  assert.equal(statSync(CLI).isFile(), true);
});

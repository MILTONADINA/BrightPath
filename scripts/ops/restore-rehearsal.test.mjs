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
  TRAILER_WINDOW_LINES,
} from './restore-rehearsal-core.mjs';
import { classifyDockerEndpoint, createDocker, ENV_ALLOWLIST, Supervisor } from './restore-rehearsal-runner.mjs';
import { integrityFailures, writeReceipt } from './restore-rehearsal-run.mjs';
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
function fakeDump({ tables = 120, marker = '2026-09-11T02:16:33Z', header = true, trailer = true, padBytes = 220_000, extra = [] } = {}) {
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
  // The tail of a PostgreSQL 17.6+ plain dump: completion line, then `--`, a blank line and \unrestrict.
  if (trailer) lines.push('', '', '--', '-- PostgreSQL database dump complete', '--', '', '\\unrestrict synthetic', '');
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

/**
 * Install a stub docker; its behaviour comes from mode.json beside it. Modes:
 * versionExit, endpoint (what `docker context inspect` reports), endpointExit,
 * runExit, runSleepMs (the client is slow), readySleepMs (readiness takes that
 * long), rmExit, rmSleepMs, psStillThere (the container survives `rm -f`),
 * restoreSleepMs, restoreExit, restoreStderr, queries, failQuery,
 * appendToFileOnRun/appendBase64.
 */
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
if (cmd === 'context') { log({ cmd, argv, env }); if (mode.endpointExit) process.exit(mode.endpointExit); process.stdout.write((mode.endpoint === undefined ? 'unix:///var/run/docker.sock' : mode.endpoint) + '\\n'); process.exit(0); }
if (cmd === 'image') { log({ cmd, argv, env }); process.stdout.write(JSON.stringify([{ Id: 'sha256:stubimage', RepoDigests: [], Config: { Env: ['POSTGRES_USER=postgres'] } }])); process.exit(0); }
if (cmd === 'pull') { log({ cmd, argv, env }); process.exit(1); }
if (cmd === 'run') {
  log({ cmd, argv, env });
  const finish = () => { if (mode.appendToFileOnRun) fs.appendFileSync(mode.appendToFileOnRun, Buffer.from(mode.appendBase64, 'base64')); if (mode.runExit) process.exit(mode.runExit); process.stdout.write('stubcontainerid\\n'); process.exit(0); };
  if (mode.runSleepMs) { setTimeout(finish, mode.runSleepMs); } else finish();
  return;
}
if (cmd === 'rm') {
  log({ cmd, argv, env });
  const finish = () => { log({ cmd: 'rm-done', argv, env }); process.exit(mode.rmExit || 0); };
  if (mode.rmSleepMs) { setTimeout(finish, mode.rmSleepMs); } else finish();
  return;
}
if (cmd === 'ps') { log({ cmd, argv, env }); if (mode.psStillThere) process.stdout.write('stubcontainerid\\n'); process.exit(0); }
if (cmd === 'exec') {
  const cIndex = argv.indexOf('-c');
  if (cIndex !== -1) {
    const sql = argv[cIndex + 1] || '';
    const name = (/q:(\\w+)/.exec(sql) || [])[1] || 'unknown';
    log({ cmd, kind: 'query', name, env });
    if (mode.failQuery === name) process.exit(1);
    const answers = Object.assign({}, defaults, mode.queries || {});
    const answer = () => { process.stdout.write((answers[name] === undefined ? '' : answers[name]) + '\\n'); process.exit(0); };
    if (name === 'ready' && mode.readySleepMs) { setTimeout(answer, mode.readySleepMs); return; }
    answer();
    return;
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

/**
 * Put a `gpg` in front of the real one that records its argv and the names of
 * the environment variables it was given, then execs the real gpg (an `exec` in
 * sh keeps fd 3, where the passphrase arrives). Returns the log path.
 */
function installGpgShim(bin) {
  const realGpg = spawnSync('sh', ['-c', 'command -v gpg'], { env: { PATH: process.env.PATH }, encoding: 'utf8' }).stdout.trim();
  assert.ok(realGpg, 'a real gpg is needed for the shim');
  const logPath = join(bin, 'gpg-calls.log');
  const shim = `#!/bin/sh
{
  printf 'ARGV'
  for a in "$@"; do printf ' [%s]' "$a"; done
  printf '\\n'
  printf 'ENVNAMES %s\\n' "$(env | cut -d= -f1 | sort | tr '\\n' ' ')"
  printf 'CANARY %s\\n' "$(env | grep CANARY | cut -d= -f1 | sort | tr '\\n' ' ')"
} >> "$(dirname "$0")/gpg-calls.log"
exec "${realGpg}" "$@"
`;
  const shimPath = join(bin, 'gpg');
  writeFileSync(shimPath, shim, { mode: 0o755 });
  chmodSync(shimPath, 0o755);
  track(shimPath);
  track(logPath);
  return logPath;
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

  test('the default image is the production Postgres build recorded in supabase/production-postgres-version', () => {
    const recorded = readFileSync(join(REPO, 'supabase/production-postgres-version'), 'utf8').trim();
    assert.equal(DEFAULTS.image.endsWith(`:${recorded}`), true, `default image must track supabase/production-postgres-version (${recorded})`);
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
      [['--dump', 'a.sql.gz', '--timeout-sec', '4'], /between 5 and 86400/],
      [['--dump', 'a.sql.gz', '--timeout-sec', '86401'], /between 5 and 86400/],
      [['--dump', 'a.sql.gz', '--dump', 'b.sql.gz'], /--dump: given more than once/],
      [['--dump', 'a.sql.gz', '--operator', 'two\nlines'], /at most 80 printable characters/],
      [['--dump', 'a.sql.gz', '--operator', 'x'.repeat(81)], /at most 80 printable characters/],
      [
        ['--dump', 'a.sql.gz', '--dump-taken-at', '2026-09-11T02:16:33Z', '--target-time', '2026-09-10T00:00:00Z'],
        /earlier than --dump-taken-at/,
      ],
      [['--dump', 'a.sql.gz', '--allow-remote-docker=yes'], /takes no value/],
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
        '--allow-remote-docker',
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
    assert.equal(o.allowRemoteDocker, true);
    assert.equal(o.image, 'postgres:17-alpine');
    assert.equal(parseArgs(['--dump', 'a.sql.gz'], {}).options.allowRemoteDocker, false, 'a remote daemon is never the default');
  });

  test('an operator label is at most 80 printable characters, recorded as given', () => {
    const exactly80 = 'o'.repeat(80);
    assert.equal(parseArgs(['--dump', 'a.sql.gz', '--operator', exactly80], {}).options.operator, exactly80);
    for (const bad of ['tab\there', 'bell\u0007', 'del\u007f', 'nul\u0000']) {
      assert.equal(parseArgs(['--dump', 'a.sql.gz', '--operator', bad], {}).ok, false, JSON.stringify(bad));
    }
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
        '--',
        '-- PostgreSQL database dump complete',
        '--',
        '',
        '\\unrestrict synthetic',
        '',
      ].join('\n'),
    );
    for (const size of [1, 7, 64, sql.length]) {
      const facts = await scan(sql, size);
      assert.equal(facts.createTableStatements, 2, `chunk size ${size}`);
      assert.equal(facts.copyBlocks, 2);
      assert.equal(facts.headerPresent, true);
      assert.equal(facts.trailerPresent, true);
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

  test('the completion trailer must be one of the last 10 lines and outside COPY data', async () => {
    const tail = ['--', '-- PostgreSQL database dump complete', '--', '', '\\unrestrict synthetic', ''];
    const body = (extra) => Buffer.from(['-- PostgreSQL database dump', 'CREATE TABLE public.a (', ');', ...extra].join('\n'));
    // the real layout: four lines follow the completion line
    assert.equal((await scan(body(tail), 9)).trailerPresent, true);
    // a dump cut at a statement boundary has no trailer at all
    assert.equal((await scan(body(['INSERT INTO public.a VALUES (1);']), 9)).trailerPresent, false);
    // exactly 10 lines after the completion line is the limit, 11 is too far
    const after = (n) => body(['-- PostgreSQL database dump complete', ...Array.from({ length: n }, (_, i) => `-- after ${i}`)]);
    assert.equal((await scan(after(10), 9)).trailerPresent, true, 'ten lines after the trailer');
    assert.equal((await scan(after(11), 9)).trailerPresent, false, 'eleven lines after the trailer');
    // a data row that happens to read like the trailer is not the trailer
    const inCopy = body(['COPY public.a (t) FROM stdin;', '-- PostgreSQL database dump complete', '\\.', 'SELECT 1;']);
    assert.equal((await scan(inCopy, 9)).trailerPresent, false);
    // the last completion line wins: an early one followed by a long tail does not count
    const early = body(['-- PostgreSQL database dump complete', ...Array.from({ length: 30 }, (_, i) => `SELECT ${i};`)]);
    assert.equal((await scan(early, 9)).trailerPresent, false);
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

  test('a value that spans lines, hides in a byte sequence or confuses the quote matcher is cut, not leaked', () => {
    const cases = [
      // psql prints one line per diagnostic: the first line of a multi-line quoted value has no closing quote
      ['psql:<stdin>:13: ERROR:  invalid input syntax for type integer: "12', 'ERROR: invalid input syntax for type integer: <q>'],
      ["psql:<stdin>:14: ERROR:  value 'first-line-of-a-value", 'ERROR: value <q>'],
      // data bytes
      ['psql:<stdin>:15: ERROR:  invalid byte sequence for encoding "UTF8": 0xc3 0x28', 'ERROR: invalid byte sequence for encoding <q>: <hex>'],
      ['ERROR:  character with byte sequence 0xe2 0x82 0xac in encoding "UTF8" has no equivalent in encoding "LATIN1"', 'ERROR: character with byte sequence <hex> in encoding <q> has no equivalent in encoding <q>'],
      // an identifier that starts with a quote makes the matcher pair the quotes wrongly
      ['ERROR:  unterminated quoted identifier at or near ""abcdef"', 'ERROR: unterminated quoted identifier at or near <q>'],
      ['ERROR:  relation "a""bcdef" does not exist', 'ERROR: relation <q>'],
      // a Key (...)=(...) form whose value continues on the next line
      ['ERROR:  Key (email)=(first-line-of-a-value', 'ERROR: <q>'],
    ];
    for (const [line, expected] of cases) {
      const template = redactDiagnostic(line);
      assert.equal(template, expected, line);
      assert.doesNotMatch(template, /first-line|abcdef|bcdef|\b12\b|0xc3|0x28|0xe2|20ac/i, `a value survived in: ${line}`);
    }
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

  test('observed RPO is target minus dump, zero at the same instant, null when unknown', () => {
    const rpo = computeRpo({ dumpAt: '2026-09-11T02:16:33.000Z', targetTime: '2026-10-07T12:00:00.000Z' });
    assert.equal(rpo.observed_seconds, 26 * 86400 + 9 * 3600 + 43 * 60 + 27);
    assert.equal(rpo.observed_hours, 633.72);
    assert.equal(computeRpo({ dumpAt: '2026-10-07T00:00:00Z', targetTime: '2026-10-07T00:00:00Z' }).observed_seconds, 0, 'a dump at the instant of loss has an RPO of zero');
    assert.equal(computeRpo({ dumpAt: null, targetTime: '2026-10-07T00:00:00Z' }).observed_hours, null);
  });

  test('a dump later than the assumed loss time has no recovery point, not a recovery point of zero', () => {
    const later = computeRpo({ dumpAt: '2026-12-01T00:00:00.000Z', targetTime: '2026-10-07T00:00:00.000Z' });
    assert.equal(later.observed_seconds, null);
    assert.equal(later.observed_hours, null);
    assert.equal(later.dump_at, '2026-12-01T00:00:00.000Z', 'the instants stay visible so the cause can be read');
    assert.equal(later.target_time, '2026-10-07T00:00:00.000Z');
    assert.equal(computeRpo({ dumpAt: '2026-10-07T00:00:01.000Z', targetTime: '2026-10-07T00:00:00.000Z' }).observed_seconds, null, 'one second late is still late');
  });
});

describe('integrity floors', () => {
  test('the nightly workflow (the prepared one until it lands) checks the same completion line in the same window', () => {
    const live = readFileSync(join(REPO, '.github/workflows/backup-database.yml'), 'utf8');
    // the prepared file is read only until the workflow patch landed
    const text = live.includes('database dump complete')
      ? live
      : readFileSync(join(REPO, 'docs/ops/pending-bound-edits/backup-database.yml.proposed'), 'utf8');
    assert.ok(text.includes(`tail -n ${TRAILER_WINDOW_LINES}`), 'the workflow reads a different window than the tool');
    assert.ok(text.includes("'^-- PostgreSQL database dump complete$'"), 'the workflow does not check the completion line');
  });

  const scan = (over = {}) => ({ headerPresent: true, trailerPresent: true, gzBytes: 102400, createTableStatements: 100, ...over });
  const options = { minBytes: 102400, minTables: 100 };
  const codes = (facts) => integrityFailures(facts, options).map((f) => f.code);

  test('exactly the floor passes, one under fails, as in the nightly job', () => {
    assert.deepEqual(codes(scan()), []);
    assert.deepEqual(codes(scan({ gzBytes: 102399 })), ['bytes-below-floor']);
    assert.deepEqual(codes(scan({ createTableStatements: 99 })), ['tables-below-floor']);
  });

  test('a missing header or a missing completion trailer each fail on their own', () => {
    assert.deepEqual(codes(scan({ headerPresent: false })), ['header-missing']);
    assert.deepEqual(codes(scan({ trailerPresent: false })), ['trailer-missing']);
    assert.deepEqual(codes(scan({ headerPresent: false, trailerPresent: false, gzBytes: 1, createTableStatements: 0 })), [
      'header-missing',
      'trailer-missing',
      'bytes-below-floor',
      'tables-below-floor',
    ]);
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

describe('child process environment', () => {
  const allowlistNames = (text) => [...text.matchAll(/`([A-Z][A-Z0-9_]*)`/g)].map((m) => m[1]).sort();

  test('docs/ops/BACKUP_AND_RESTORE.md names exactly the variables the code lets through', () => {
    const doc = readFileSync(join(REPO, 'docs/ops/BACKUP_AND_RESTORE.md'), 'utf8');
    const start = doc.indexOf('<!-- env-allowlist:start -->');
    const end = doc.indexOf('<!-- env-allowlist:end -->');
    assert.ok(start !== -1 && end > start, 'env-allowlist markers are missing from the document');
    assert.deepEqual(allowlistNames(doc.slice(start, end)), [...ENV_ALLOWLIST].sort());
  });

  test('the INV-VERIFY-065 clause names the same variables (in the spec once it landed, in the proposal until then)', () => {
    // Every source that carries the clause is checked, so the assertions are the same
    // before and after the clause lands. The proposal may be tidied away once the
    // spec carries the clause; at least one source must still exist.
    const sources = ['docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md', 'docs/ops/pending-bound-edits/INV-VERIFY-065.proposed.md']
      .filter((path) => existsSync(join(REPO, path)))
      .map((path) => readFileSync(join(REPO, path), 'utf8'))
      .filter((text) => text.includes('### INV-VERIFY-065'));
    assert.ok(sources.length > 0, 'no source carries the INV-VERIFY-065 clause');
    for (const text of sources) {
      const clause = text.slice(text.indexOf('### INV-VERIFY-065'));
      const start = clause.indexOf('**Normative:**');
      const end = clause.indexOf('**Falsified by:**');
      assert.ok(start !== -1 && end > start, 'the clause lacks its Normative field');
      assert.deepEqual(allowlistNames(clause.slice(start, end)), [...ENV_ALLOWLIST].sort());
    }
  });

  test('no allowlisted name can carry a database, cloud or token credential', () => {
    for (const name of ENV_ALLOWLIST) {
      assert.doesNotMatch(name, /^(DATABASE|DIRECT|PG|SUPABASE|AWS|AZURE|GOOGLE|GITHUB|GH|NPM|VERCEL|STRIPE|ANTHROPIC|OPENAI|BP)_|TOKEN|SECRET|PASSWORD|KEY$/i, name);
    }
  });
});

describe('docker endpoint', () => {
  test('only a local socket, a named pipe or a loopback address counts as local', () => {
    const cases = {
      'unix:///var/run/docker.sock': 'local-socket',
      'unix:///Users/someone/.docker/run/docker.sock': 'local-socket',
      'npipe:////./pipe/docker_engine': 'local-pipe',
      'tcp://localhost:2375': 'loopback-tcp',
      'tcp://127.0.0.1:2376': 'loopback-tcp',
      'tcp://[::1]:2375': 'loopback-tcp',
      'tcp://203.0.113.9:2375': 'remote',
      'tcp://build-host.example:2376': 'remote',
      'tcp://127.0.0.1.evil.example:2375': 'remote',
      'tcp://user@localhost:2375': 'remote',
      'ssh://user@203.0.113.9': 'remote',
      'ssh://localhost': 'remote',
      'https://docker.example': 'remote',
      '': 'unknown',
      'fd://': 'unknown',
      'something-else': 'unknown',
    };
    for (const [endpoint, kind] of Object.entries(cases)) assert.equal(classifyDockerEndpoint(endpoint), kind, endpoint);
    assert.equal(classifyDockerEndpoint(undefined), 'unknown');
  });
});

describe('receipt files', () => {
  test('a receipt is created exclusively, readable by its owner only, and never overwritten', () => {
    const dir = sandbox();
    const path = track(join(dir, 'unit-receipt.json'));
    writeReceipt(path, emptyReceipt());
    assert.equal(statSync(path).mode & 0o777, 0o600, 'a receipt can describe production-class data: owner only');
    const first = readFileSync(path, 'utf8');
    assert.throws(() => writeReceipt(path, { ...emptyReceipt(), outcome: 'PASS' }), { code: 'EEXIST' });
    assert.equal(readFileSync(path, 'utf8'), first);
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

  test('every boundary is decided exactly: one table without RLS, a sentinel at its minimum, a count at the declared number', async () => {
    const codes = async (overrides, options) =>
      (await verifyTarget(fakeQuery(overrides), { ...base, ...options })).failures.map((f) => f.code);
    // exactly one base table without row level security is enough to fail --require-rls
    assert.deepEqual(await codes({ rls_disabled_tables: '1' }, { requireRls: true }), ['rls-disabled']);
    assert.deepEqual(await codes({ rls_disabled_tables: '0' }, { requireRls: true }), []);
    // a sentinel with exactly its minimum rows is satisfied, one fewer is not
    const sentinels = [{ schema: 'public', table: 'tenants', minRows: 3 }];
    assert.deepEqual(await codes({ sentinel: '3' }, { sentinels }), []);
    assert.deepEqual(await codes({ sentinel: '2' }, { sentinels }), ['sentinel-failed']);
    // as many restored tables as the dump declares is complete, one fewer is not
    assert.deepEqual(await codes({ tables_total: '123' }, {}), []);
    assert.deepEqual(await codes({ tables_total: '122' }, {}), ['tables-missing-after-restore']);
    // an exact count: the same number passes, any other fails
    assert.deepEqual(await codes({ expected: '3' }, { expectedCounts: { 'public.tenants': 3 } }), []);
    assert.deepEqual(await codes({ expected: '2' }, { expectedCounts: { 'public.tenants': 3 } }), ['counts-mismatch']);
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
    assert.equal(receipt.artifact.trailer_present, true);
    assert.equal(receipt.host.docker_endpoint, 'local-socket');
    assert.equal(statSync(ctx.receipt).mode & 0o777, 0o600, 'the receipt is readable by its owner only');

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

    // a dump cut at a statement boundary: valid gzip, header, every table, no completion trailer
    const cut = await prepare('cut', { sql: fakeDump({ trailer: false }) });
    const cu = await runCli(args(cut), { env: env(cut) });
    assert.equal(cu.status, EXIT.INTEGRITY, cu.stdout + cu.stderr);
    const cutReceipt = readReceipt(cut.receipt);
    assert.deepEqual(cutReceipt.failures.map((f) => f.code), ['trailer-missing']);
    assert.equal(cutReceipt.artifact.trailer_present, false);
    assert.equal(cutReceipt.artifact.header_present, true);

    for (const ctx of [wrongPass, tampered, truncated, notGzip, noHeader, fewTables, tiny, cut]) {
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

  test('options reach the run: image parity, tmpfs size, operator label, --json and exact counts from a file', { timeout: 90_000 }, async () => {
    const ctx = await prepare('options');
    const counts = track(join(ctx.dir, 'counts.json'));
    writeFileSync(counts, JSON.stringify({ 'public.tenants': 3 }));
    const result = await runCli(
      args(ctx, ['--image', 'postgres:17-alpine', '--tmpfs-size', '512m', '--operator', 'owner-laptop', '--json', '--expect-counts', counts]),
      { env: env(ctx) },
    );
    assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
    const receipt = readReceipt(ctx.receipt);
    assert.equal(receipt.target.parity, 'non-production-image', 'any image but the production build says so');
    assert.equal(receipt.target.image, 'postgres:17-alpine');
    assert.equal(receipt.operator, 'owner-laptop', 'the operator label is recorded exactly as supplied');
    assert.deepEqual(receipt.verification.expected_counts, [{ table: 'public.tenants', expected: 3, actual: 3, ok: true }]);
    const run = stubCalls(ctx.bin).find((c) => c.cmd === 'run');
    assert.ok(run.argv.some((a) => a.includes('size=512m')), 'the requested data directory size reached docker');
    assert.ok(run.argv.includes('postgres:17-alpine'));
    // --json prints the receipt itself on stdout and the human summary on stderr
    assert.deepEqual(JSON.parse(result.stdout), receipt);
    assert.match(result.stderr, /^PASS {2}restore rehearsal/);

    const wrong = track(join(ctx.dir, 'wrong-counts.json'));
    writeFileSync(wrong, JSON.stringify({ 'public.tenants': 4 }));
    const mismatch = track(join(ctx.dir, 'receipt-mismatch.json'));
    const failed = await runCli(['--dump', ctx.file, '--receipt', mismatch, '--passphrase-env', PASS_ENV_NAME, '--expect-counts', wrong], { env: env(ctx) });
    assert.equal(failed.status, EXIT.FAIL, failed.stdout + failed.stderr);
    assert.deepEqual(readReceipt(mismatch).failures.map((f) => f.code), ['counts-mismatch']);
  });

  test('an --expect-counts file that is not a JSON object of non-negative integers is a usage error', { timeout: 60_000 }, async () => {
    const ctx = await prepare('badcounts');
    const bad = [
      ['{not json', /missing or is not valid JSON/],
      ['[1, 2]', /expected a JSON object/],
      ['{"public.tenants": -1}', /non-negative integers/],
      ['{"public.tenants": 1.5}', /non-negative integers/],
      ['{"Public.Tenants": 1}', /non-negative integers/],
    ];
    for (const [content, pattern] of bad) {
      const file = track(join(ctx.dir, `bad-${randomBytes(3).toString('hex')}.json`));
      writeFileSync(file, content);
      const result = await runCli(['--dump', ctx.file, '--receipt', join(ctx.dir, 'never.json'), '--passphrase-env', PASS_ENV_NAME, '--expect-counts', file], { env: env(ctx) });
      assert.equal(result.status, EXIT.USAGE, content);
      assert.match(result.stderr, pattern, content);
    }
    assert.equal(existsSync(join(ctx.dir, 'never.json')), false);
    assert.equal(stubCalls(ctx.bin).length, 0, 'nothing runs for a bad counts file');
  });

  test('a psql that reports a connection failure fails the run even when it exits 0', { timeout: 60_000 }, async () => {
    const ctx = await prepare('psqlconn', { mode: { restoreStderr: ['psql: error: connection to server on socket "/tmp/s.PGSQL.5432" failed: No such file or directory'] } });
    const result = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(result.status, EXIT.FAIL, result.stdout + result.stderr);
    const receipt = readReceipt(ctx.receipt);
    assert.ok(receipt.failures.some((f) => f.code === 'restore-process-failed'), JSON.stringify(receipt.failures));
    assert.equal(receipt.restore.errors_total, 0, 'a connection failure is not a data diagnostic');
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
      const calls = stubCalls(ctx.bin);
      assert.ok(calls.some((c) => c.cmd === 'rm' && c.argv.includes('-f')), 'the container was removed');
      assert.equal(
        calls.some((c) => c.kind === 'query' && c.name === 'tables_total'),
        false,
        'no verification query may start after the signal',
      );
      const receipt = readReceipt(ctx.receipt);
      assert.equal(receipt.outcome, 'FAIL');
      assert.equal(receipt.failures[0].code, 'interrupted');
      assert.equal(receipt.verification.tables_total, null, 'nothing was verified after the signal');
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

  test('gpg gets the passphrase on fd 3 only, and gpg and a decrypt filter get an allowlisted environment', { timeout: 90_000 }, async () => {
    const ctx = await prepare('gpgargv');
    const gpgLog = installGpgShim(ctx.bin);
    const result = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(result.status, EXIT.PASS, result.stdout + result.stderr);
    const lines = readFileSync(gpgLog, 'utf8').split('\n');
    const decrypts = lines.filter((l) => l.startsWith('ARGV') && l.includes('[--decrypt]'));
    assert.equal(decrypts.length, 2, 'gpg decrypts once per pass');
    for (const line of decrypts) {
      assert.match(line, /\[--passphrase-fd\] \[3\]/, 'the passphrase is read from fd 3');
      assert.doesNotMatch(line, /\[--passphrase\]/, 'no --passphrase flag');
      assert.doesNotMatch(line, /synthetic-passphrase-A/, 'the passphrase never sits in argv');
    }
    assert.doesNotMatch(lines.join('\n'), /synthetic-passphrase-A/);
    const canary = lines.filter((l) => l.startsWith('CANARY'));
    assert.ok(canary.length >= 3, 'every gpg call was observed');
    for (const line of canary) assert.equal(line.trim(), 'CANARY', 'no canary variable reached gpg');
    for (const line of lines.filter((l) => l.startsWith('ENVNAMES'))) {
      assert.doesNotMatch(line, /\bBP_|DATABASE_URL|PGPASSWORD|PGHOST|SUPABASE_|AWS_|GITHUB_/, 'a caller variable reached gpg');
    }

    const filterCtx = await prepare('filterenv', { passphrase: null, artifactName: 'filter-env.sql.gz' });
    const seen = track(join(filterCtx.dir, 'filter-env.json'));
    const code =
      "const fs=require('fs');fs.writeFileSync(process.argv[1],JSON.stringify({names:Object.keys(process.env),canary:Object.entries(process.env).filter(([,v])=>String(v).includes('CANARY')).map(([k])=>k)}));process.stdin.pipe(process.stdout)";
    const viaFilter = await runCli(
      ['--dump', filterCtx.file, '--receipt', filterCtx.receipt, '--decrypt-with', '--', process.execPath, '-e', code, seen],
      { env: env(filterCtx) },
    );
    assert.equal(viaFilter.status, EXIT.PASS, viaFilter.stdout + viaFilter.stderr);
    const observed = JSON.parse(readFileSync(seen, 'utf8'));
    assert.deepEqual(observed.canary, [], 'no canary value reached the decrypt filter');
    assert.deepEqual(observed.names.filter((n) => /^(AWS_|PG|SUPABASE_|DATABASE_|GITHUB_|BP_)/.test(n)), [], 'a caller variable reached the decrypt filter');
  });

  test('a container that cannot be confirmed removed fails the run and is named on stderr and in the receipt', { timeout: 60_000 }, async () => {
    const ctx = await prepare('stillthere', { mode: { psStillThere: true } });
    const result = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(result.status, EXIT.FAIL, result.stdout + result.stderr);
    const receipt = readReceipt(ctx.receipt);
    const calls = stubCalls(ctx.bin);
    const run = calls.find((c) => c.cmd === 'run');
    const name = run.argv[run.argv.indexOf('--name') + 1];
    assert.equal(receipt.outcome, 'FAIL');
    assert.equal(receipt.cleanup.container_removed, false);
    assert.deepEqual(receipt.failures.map((f) => f.code), ['cleanup-failed'], 'the restore itself was fine; only the cleanup failed');
    assert.ok(receipt.failures[0].message.includes(name), 'the receipt names the container');
    assert.ok(result.stderr.includes(`docker rm -f ${name}`), `stderr names the container and the command: ${result.stderr}`);
    assert.ok(result.stderr.includes('docker ps -a --filter label=bp.restore-rehearsal=1'), 'stderr documents how to list leftovers');
    assert.ok(calls.filter((c) => c.cmd === 'rm' && c.argv.includes(name)).length >= 2, 'removal was retried');
  });

  test('a docker run that fails is an environment error (exit 3) and the chosen name is still removed', { timeout: 60_000 }, async () => {
    const ctx = await prepare('runfail', { mode: { runExit: 125 } });
    const result = await runCli(args(ctx), { env: env(ctx) });
    assert.equal(result.status, EXIT.ENVIRONMENT, result.stdout + result.stderr);
    const receipt = readReceipt(ctx.receipt);
    assert.deepEqual(receipt.failures.map((f) => f.code), ['target-start-failed']);
    const calls = stubCalls(ctx.bin);
    const run = calls.find((c) => c.cmd === 'run');
    const name = run.argv[run.argv.indexOf('--name') + 1];
    assert.ok(calls.some((c) => c.cmd === 'rm' && c.argv.includes('-f') && c.argv.includes(name)), 'the name chosen before docker run is removed');
    assert.equal(receipt.cleanup.container_removed, true);
  });

  /** Start the CLI, wait until the stub has logged `until`, send `signals`, resolve with the exit. */
  async function interrupt(ctx, extraArgs, until, { signals = ['SIGINT'], gapMs = 0 } = {}) {
    const child = spawn(process.execPath, [CLI, ...args(ctx, ['--timeout-sec', '600', ...extraArgs])], {
      env: env(ctx),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (c) => (stderr += c));
    const closed = new Promise((resolveClose) => child.once('close', (status, signal) => resolveClose({ status, signal })));
    try {
      const deadline = Date.now() + 30_000;
      while (!stubCalls(ctx.bin).some(until)) {
        assert.ok(Date.now() < deadline, 'the awaited stub call never happened');
        await new Promise((resolveWait) => setTimeout(resolveWait, 50));
      }
      const sentAt = Date.now();
      for (const [index, signal] of signals.entries()) {
        if (index > 0) await new Promise((resolveWait) => setTimeout(resolveWait, gapMs));
        child.kill(signal);
      }
      const exit = await closed;
      return { ...exit, stderr, ms: Date.now() - sentAt };
    } finally {
      // A failed assertion must never leave the tool (and its stub) running.
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  }

  test('SIGINT while the target is still starting stops at once, never restores, and removes it even with --keep', { timeout: 90_000 }, async () => {
    const ctx = await prepare('sigint-ready', { mode: { readySleepMs: 20_000 } });
    const { status, signal, ms } = await interrupt(ctx, ['--keep'], (c) => c.kind === 'query' && c.name === 'ready');
    assert.equal(signal, null, 'the tool must handle SIGINT itself');
    assert.equal(status, 130);
    assert.ok(ms < 15_000, `the tool must not wait out a 20 s readiness probe (took ${ms} ms)`);
    const calls = stubCalls(ctx.bin);
    const run = calls.find((c) => c.cmd === 'run');
    const name = run.argv[run.argv.indexOf('--name') + 1];
    assert.equal(calls.some((c) => c.kind === 'restore-start'), false, 'a signal during provisioning must never reach the restore');
    assert.ok(calls.some((c) => c.cmd === 'rm' && c.argv.includes(name)), 'the container was removed');
    const receipt = readReceipt(ctx.receipt);
    assert.equal(receipt.outcome, 'FAIL');
    assert.equal(receipt.failures[0].code, 'interrupted');
    assert.equal(receipt.cleanup.container_removed, true);
    assert.equal(receipt.cleanup.kept_container, null, '--keep is ignored when the run is interrupted');
  });

  test('SIGINT while docker run is still in flight removes the name chosen before it', { timeout: 90_000 }, async () => {
    const ctx = await prepare('sigint-run', { mode: { runSleepMs: 20_000 } });
    const { status, signal } = await interrupt(ctx, [], (c) => c.cmd === 'run');
    assert.equal(signal, null);
    assert.equal(status, 130);
    const calls = stubCalls(ctx.bin);
    const run = calls.find((c) => c.cmd === 'run');
    const name = run.argv[run.argv.indexOf('--name') + 1];
    assert.ok(calls.some((c) => c.cmd === 'rm' && c.argv.includes('-f') && c.argv.includes(name)), 'the daemon may have created it: remove by name');
    assert.equal(calls.some((c) => c.kind === 'restore-start'), false);
    assert.equal(readReceipt(ctx.receipt).failures[0].code, 'interrupted');
  });

  test('a second signal during cleanup does not end the process before the container is removed', { timeout: 90_000 }, async () => {
    const ctx = await prepare('sigint-twice', { mode: { restoreSleepMs: 60_000, rmSleepMs: 2_500 } });
    const { status, signal } = await interrupt(ctx, [], (c) => c.kind === 'restore-start', {
      signals: ['SIGINT', 'SIGINT', 'SIGTERM'],
      gapMs: 700,
    });
    assert.equal(signal, null, 'a second signal must not fall through to the default action');
    assert.equal(status, 130);
    const calls = stubCalls(ctx.bin);
    assert.ok(calls.some((c) => c.cmd === 'rm-done'), 'the removal ran to completion');
    assert.equal(readReceipt(ctx.receipt).cleanup.container_removed, true);
  });

  test('a Docker endpoint that is not local is refused before the dump is read, unless the operator allows it', { timeout: 90_000 }, async () => {
    const remote = await prepare('remote', { mode: { endpoint: 'tcp://203.0.113.9:2375' } });
    const refused = await runCli(args(remote), { env: env(remote) });
    assert.equal(refused.status, EXIT.ENVIRONMENT, refused.stdout + refused.stderr);
    assert.match(refused.stderr, /not a local socket, named pipe or loopback address \(remote\)/);
    assert.match(refused.stderr, /--allow-remote-docker/);
    assert.equal(existsSync(remote.receipt), false, 'an environment refusal writes no receipt');
    assert.equal(stubCalls(remote.bin).some((c) => c.cmd === 'run'), false, 'nothing may start on that daemon');
    assert.equal(stubCalls(remote.bin).some((c) => c.cmd === 'image'), false, 'nothing is even inspected');

    const allowedReceipt = track(join(remote.dir, 'receipt-allowed.json'));
    const allowed = await runCli(
      ['--dump', remote.file, '--receipt', allowedReceipt, '--passphrase-env', PASS_ENV_NAME, '--allow-remote-docker'],
      { env: env(remote) },
    );
    assert.equal(allowed.status, EXIT.PASS, allowed.stdout + allowed.stderr);
    assert.equal(readReceipt(allowedReceipt).host.docker_endpoint, 'remote', 'the receipt records that the dump went to a remote daemon');
    assert.doesNotMatch(readFileSync(allowedReceipt, 'utf8'), /203\.0\.113\.9/, 'the receipt records the kind, never the address');

    // the self-test builds its synthetic database on the same daemon: it needs the same consent
    const selftest = await prepare('remote-selftest', { mode: { endpoint: 'tcp://203.0.113.9:2375' } });
    const selftestRefused = await runCli(['--selftest', '--receipt', track(join(selftest.dir, 'selftest.json'))], { env: env(selftest) });
    assert.equal(selftestRefused.status, EXIT.ENVIRONMENT, selftestRefused.stdout + selftestRefused.stderr);
    assert.match(selftestRefused.stderr, /--allow-remote-docker/);
    assert.equal(stubCalls(selftest.bin).some((c) => c.cmd === 'run'), false, 'the self-test starts nothing on a remote daemon either');

    for (const mode of [{ endpoint: 'ssh://user@203.0.113.9' }, { endpointExit: 1 }, { endpoint: '' }]) {
      const other = await prepare('remote-other', { mode });
      const result = await runCli(args(other), { env: env(other) });
      assert.equal(result.status, EXIT.ENVIRONMENT, `${JSON.stringify(mode)}: ${result.stderr}`);
      assert.equal(stubCalls(other.bin).some((c) => c.cmd === 'run'), false);
    }

    const loopback = await prepare('loopback', { mode: { endpoint: 'tcp://127.0.0.1:2375' } });
    const ok = await runCli(args(loopback), { env: env(loopback) });
    assert.equal(ok.status, EXIT.PASS, ok.stdout + ok.stderr);
    assert.equal(readReceipt(loopback.receipt).host.docker_endpoint, 'loopback-tcp');
  });

  test('a dump later than the assumed loss time fails with rpo-invalid before any target starts', { timeout: 60_000 }, async () => {
    const ctx = await prepare('rpo');
    const result = await runCli(args(ctx, ['--target-time', '2026-09-01T00:00:00Z']), { env: env(ctx) });
    assert.equal(result.status, EXIT.FAIL, result.stdout + result.stderr);
    const receipt = readReceipt(ctx.receipt);
    assert.deepEqual(receipt.failures.map((f) => f.code), ['rpo-invalid']);
    assert.equal(receipt.rpo.observed_seconds, null);
    assert.equal(receipt.rpo.observed_hours, null);
    assert.equal(receipt.rpo.dump_at, '2026-09-11T02:16:33.000Z');
    assert.equal(stubCalls(ctx.bin).some((c) => c.cmd === 'run'), false, 'no target is started for a receipt that could not state an RPO');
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
      assert.equal(receipt.artifact.trailer_present, true, 'a real pg_dump ends with the completion line the tool requires');
      assert.ok(['local-socket', 'local-pipe', 'loopback-tcp'].includes(receipt.host.docker_endpoint), receipt.host.docker_endpoint);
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

    test('a real dump cut at a statement boundary is a valid gzip with every table, and still fails without its trailer', { timeout: 180_000 }, async () => {
      const before = labelled();
      const text = synthetic.clean.sql.toString('utf8');
      const cutAt = text.lastIndexOf('-- PostgreSQL database dump complete');
      assert.ok(cutAt > 0, 'the synthetic dump carries the trailer');
      const file = await artifact(work, Buffer.from(text.slice(0, cutAt)), { passphrase: 'e2e-synthetic-passphrase', name: 'cut-real.sql.gz.gpg' });
      const receiptPath = track(join(work, 'e2e-cut.json'));
      const result = await runCli(baseArgs(file, receiptPath), { env: realEnv() });
      assert.equal(result.status, EXIT.INTEGRITY, result.stdout + result.stderr);
      const receipt = readReceipt(receiptPath);
      assert.deepEqual(receipt.failures.map((f) => f.code), ['trailer-missing']);
      assert.equal(receipt.artifact.header_present, true);
      assert.equal(receipt.artifact.create_table_statements, synthetic.clean.expected.createTableStatements, 'every table was there');
      assert.equal(labelled(), before, 'no target for a truncated dump');
    });

    test('SIGINT while the real container exists removes it and exits 130', { timeout: 180_000 }, async () => {
      const before = labelled();
      const file = await artifact(work, synthetic.clean.sql, { passphrase: 'e2e-synthetic-passphrase', name: 'sigint-real.sql.gz.gpg' });
      const receiptPath = track(join(work, 'e2e-sigint.json'));
      const child = spawn(process.execPath, [CLI, ...baseArgs(file, receiptPath)], { env: realEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
      const closed = new Promise((resolveClose) => child.once('close', (status, signal) => resolveClose({ status, signal })));
      try {
        const deadline = Date.now() + 90_000;
        while (labelled() === before) {
          assert.ok(Date.now() < deadline, 'the target container never appeared');
          await new Promise((resolveWait) => setTimeout(resolveWait, 100));
        }
        child.kill('SIGINT');
        const { status, signal } = await closed;
        assert.equal(signal, null);
        assert.equal(status, 130);
        assert.equal(labelled(), before, 'the container must be gone');
        const receipt = readReceipt(receiptPath);
        assert.equal(receipt.failures[0].code, 'interrupted');
        assert.equal(receipt.cleanup.container_removed, true);
      } finally {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      }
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

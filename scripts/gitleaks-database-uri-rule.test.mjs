// INV-SEC-086: the repository gitleaks config MUST flag a PostgreSQL URI that
// carries a password for a non-local host, and MUST NOT flag loopback,
// docker-internal, reserved example/test hosts or interpolation placeholders.
//
// Run: node --test scripts/gitleaks-database-uri-rule.test.mjs   (needs gitleaks on PATH)
//
// Every sample is assembled at runtime from fragments (the scheme is split), so
// this file never contains a URI the rule could match and needs no path
// allowlist. All values are fake: the password is literally "not-a-real-password".
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const RULE = 'database-uri-with-password';
const config = resolve('.gitleaks.toml');
const PW = 'not-a-real-password';
const uri = (scheme, userinfo, host, rest = ':5432/app') =>
  `${scheme}${'://'}${userinfo}@${host}${rest}`;
const PG = 'post' + 'gres';
const PGQL = 'post' + 'gresql';

// Fake remote hosts: a pooler-style name, a direct db host, an IPv6 literal, and
// an example.com prefix that is really a different registrable domain.
const MUST_FIRE = {
  'pooler.txt': `DATABASE_URL=${uri(PGQL, `app.abcdefghijklmnopqrst:${PW}`, 'aws-0-eu-west-9.pooler.fake-db-provider.net', ':6543/postgres')}`,
  'direct.json': `{ "url": "${uri(PG, `app:${PW}`, 'db.fakeprojectref.fake-db-provider.net')}" }`,
  'ipv6.yaml': `url: ${uri(PG, `app:${PW}`, '[2001:db8::5]')}`,
  'suffix.ts': `const u = '${uri(PG, `app:${PW}`, 'db.example.com.fake-attacker.net')}';`,
};

const MUST_NOT_FIRE = {
  'example.txt': uri(PGQL, `app:${PW}`, 'db.example.com'),
  'localhost.txt': uri(PG, `app:${PW}`, 'localhost'),
  'loopback.txt': uri(PG, `app:${PW}`, '127.0.0.1', ':54322/postgres'),
  'ipv6-loopback.txt': uri(PG, `app:${PW}`, '[::1]'),
  'compose-service.txt': uri(PG, `app:${PW}`, 'supabase-db'),
  'docker-host.txt': uri(PG, `app:${PW}`, 'host.docker.internal'),
  'reserved-tld.txt': uri(PG, `app:${PW}`, 'db.staging.test'),
  'no-password.txt': uri(PG, 'app', 'db.fake-db-provider.net'),
  'env-placeholder.sh': uri(PG, 'app:${DB_PASSWORD}', 'db.fake-db-provider.net'),
  'bracket-placeholder.md': uri(PG, 'app:[YOUR-PASSWORD]', 'db.fake-db-provider.net'),
};

function scan(samples) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-gitleaks-dburi-'));
  const src = join(dir, 'src');
  mkdirSync(src);
  for (const [name, body] of Object.entries(samples)) writeFileSync(join(src, name), `${body}\n`);
  const report = join(dir, 'report.json');
  const run = spawnSync(
    'gitleaks',
    ['dir', '--no-banner', '--redact', '--exit-code', '0', '--log-level', 'error',
      '--config', config, '--report-format', 'json', '--report-path', report, src],
    { encoding: 'utf8' },
  );
  assert.equal(run.error, undefined, `gitleaks must be on PATH: ${run.error}`);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const raw = readFileSync(report, 'utf8');
  const findings = JSON.parse(raw).filter((f) => f.RuleID === RULE);
  return { raw, files: new Set(findings.map((f) => f.File.split('/').pop())) };
}

test('fires on every remote database URI that carries a password', () => {
  const { files } = scan(MUST_FIRE);
  assert.deepEqual([...files].sort(), Object.keys(MUST_FIRE).sort());
});

test('does not fire on loopback, docker-internal, reserved or placeholder URIs', () => {
  const { files } = scan(MUST_NOT_FIRE);
  assert.deepEqual([...files], []);
});

test('redacted report never echoes the password', () => {
  const { raw, files } = scan(MUST_FIRE);
  assert.ok(files.size > 0);
  assert.equal(raw.includes(PW), false);
});

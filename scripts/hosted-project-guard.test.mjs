// INV-SEC-270: all transports below are stubs; never contact a hosted project.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { mkdtempSync } from './test-temp-root.mjs';
import { assertOwnerHostedTarget } from './hosted-project-owner-guard.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const scratch = () => mkdtempSync(join(process.env.TMPDIR, 'bp-hosted-guard-'));
const read = (path) => readFileSync(join(root, path), 'utf8');
function environment(cwd, extra = {}) {
  return { PATH: process.env.PATH, HOME: cwd, TMPDIR: cwd, ...extra };
}
function advisorFixture() {
  const cwd = scratch();
  mkdirSync(join(cwd, 'scripts'));
  mkdirSync(join(cwd, 'supabase'));
  mkdirSync(join(cwd, 'bin'));
  for (const file of ['check-supabase-advisor.mjs', 'shrink-only-ratchet.mjs']) {
    writeFileSync(join(cwd, 'scripts', file), read(`scripts/${file}`));
  }
  writeFileSync(join(cwd, 'supabase/advisor-baseline.json'), JSON.stringify({ counts: { ERROR: 0, WARN: 1 } }));
  const log = join(cwd, 'cli.json');
  const cli = join(cwd, 'bin/supabase');
  writeFileSync(cli, `#!${process.execPath}\nimport { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(log)}, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }));\nconsole.log(process.env.ADVISOR_RESULT ?? '[]');\n`, { mode: 0o755 });
  // An extensionless executable is CommonJS unless its package declares ESM.
  writeFileSync(join(cwd, 'bin/package.json'), '{"type":"module"}');
  const run = (extra = {}, args = []) => spawnSync(process.execPath, [join(cwd, 'scripts/check-supabase-advisor.mjs'), ...args], {
    cwd, encoding: 'utf8', env: environment(cwd, { PATH: `${cwd}/bin`, ...extra }),
  });
  return { cwd, log, run };
}
for (const value of [undefined, '', 'true', '1']) {
  test(`advisor refuses opt-in ${String(value)} before spawning CLI`, () => {
    const f = advisorFixture();
    const out = f.run(value === undefined ? {} : { BP_ALLOW_HOSTED_ADVISOR: value });
    assert.equal(out.status, 2, out.stderr);
    assert.match(out.stderr, /reaches the hosted project and is an owner-run step/);
    assert.equal(out.stderr.trim().split('\n').length, 1);
    assert.equal(existsSync(f.log), false);
  });
}
test('advisor owner path sends exact linked arguments to stub CLI and compares result', () => {
  const f = advisorFixture();
  const out = f.run({ BP_ALLOW_HOSTED_ADVISOR: 'owner' });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /Live advisor: ERROR=0 WARN=0 INFO=0/);
  assert.deepEqual(JSON.parse(readFileSync(f.log)), {
    args: ['db', 'advisors', '--linked', '--output', 'json'], cwd: realpathSync(join(f.cwd, 'supabase')),
  });
});
test('advisor findings remain exit 1 with the CLI stubbed', () => {
  const f = advisorFixture();
  const out = f.run({ BP_ALLOW_HOSTED_ADVISOR: 'owner', ADVISOR_RESULT: '[{"level":"ERROR"}]' });
  assert.equal(out.status, 1, out.stderr);
  assert.match(out.stderr, /ERROR-level finding/);
});
for (const target of ['https://example.supabase.co', 'https://api.vercel.com', 'http://localhost.evil.test', 'not-a-url', '']) {
  test(`owner guard refuses nonlocal/unknown target ${target}`, () => {
    assert.throws(() => assertOwnerHostedTarget(target, {}), /REFUSED:/);
    assert.throws(() => assertOwnerHostedTarget(target, { BP_ALLOW_HOSTED_PROJECT: 'true' }), /REFUSED:/);
    assert.doesNotThrow(() => assertOwnerHostedTarget(target, { BP_ALLOW_HOSTED_PROJECT: 'owner' }));
  });
}
for (const target of ['http://localhost:3000', 'http://127.0.0.1:54321', 'http://[::1]:3000']) {
  test(`owner guard preserves loopback ${target}`, () => assert.doesNotThrow(() => assertOwnerHostedTarget(target, {})));
}
const consumers = [
  ['bash', 'scripts/extract-cert-pin.sh', []],
  ['bash', 'scripts/setup-monitoring.sh', []],
  ['bash', 'scripts/security-audit.sh', []],
  ['bash', 'scripts/verify-deployment.sh', ['https://example.vercel.app']],
  ['bash', 'scripts/run-load-tests.sh', []],
  ['bash', 'scripts/security/api-probe.sh', ['https://example.vercel.app']],
  ['bash', 'scripts/security/header-audit.sh', ['https://example.vercel.app']],
  ['bash', 'scripts/security/run-all-security-tests.sh', ['--api-url', 'https://example.vercel.app']],
  ['python3', 'scripts/sprint2_test.py', []],
  ['python3', 'scripts/sprint4_test.py', []],
  [process.execPath, 'scripts/verify-vercel-deployment.mjs', []],
];
for (const [runtime, path, args] of consumers) {
  test(`hosted consumer refuses before transport: ${path}`, () => {
    const cwd = scratch();
    const out = spawnSync(runtime, [join(root, path), ...args], {
      cwd, encoding: 'utf8', env: environment(cwd, { BASE_URL: 'https://example.vercel.app' }),
    });
    assert.equal(out.status, 2, out.stderr);
    assert.match(out.stderr, /REFUSED: .*hosted project.*owner-run step/);
  });
}
test('shell to owner guard forwards the target before curl; owner path uses only stub transport', () => {
  const cwd = scratch();
  const log = join(cwd, 'transport-args');
  const bin = join(cwd, 'curl');
  writeFileSync(bin, `#!/bin/sh\nprintf '%s\\n' "$@" > '${log}'\nexit 73\n`, { mode: 0o755 });
  const run = (extra) => spawnSync('bash', [join(root, 'scripts/security/header-audit.sh'), 'https://example.vercel.app'], {
    cwd, encoding: 'utf8', env: environment(cwd, { PATH: `${cwd}:${process.env.PATH}`, ...extra }),
  });
  assert.equal(run({}).status, 2);
  assert.equal(existsSync(log), false);
  const out = run({ BP_ALLOW_HOSTED_PROJECT: 'owner' });
  assert.equal(out.status, 73, out.stderr);
  assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), ['-s', '-I', 'https://example.vercel.app']);
});
test('advisor workflow opts in explicitly; local gate never opts in or invokes advisor', () => {
  assert.match(read('.github/workflows/schema-validation.yml'), /BP_ALLOW_HOSTED_ADVISOR: owner/);
  const gate = read('scripts/ci-local-gates.sh');
  assert.doesNotMatch(gate, /BP_ALLOW_HOSTED_ADVISOR=/);
  assert.doesNotMatch(gate, /node scripts\/check-supabase-advisor\.mjs(?:\s|$)/);
});

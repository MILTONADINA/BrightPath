import { mkdtemp } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runner = path.join(repoRoot, 'scripts/test-edge-functions.sh');
const allowlistValidator = path.join(repoRoot, 'scripts/validate-mpesa-allowlist.sh');
const expectedDenoVersion = (await readFile(path.join(repoRoot, '.deno-version'), 'utf8')).trim();
const fixture = path.join(repoRoot, 'supabase/functions/_shared/constant-time_test.ts');

async function fakeDenoHarness(version = expectedDenoVersion) {
  const root = await mkdtemp(path.join(tmpdir(), 'brightpath-edge-runner-test-'));
  const bin = path.join(root, 'bin');
  const argsPath = path.join(root, 'args.txt');
  const envPath = path.join(root, 'env.txt');
  await writeFile(path.join(root, 'placeholder'), 'outside functions\n');
  await import('node:fs/promises').then(({ mkdir }) => mkdir(bin));
  const fake = `#!/bin/sh
if [ "\${1:-}" = "--version" ]; then
  printf 'deno ${version} (stable, release, test)\\n'
  exit 0
fi
printf '%s\\n' "$@" > '${argsPath}'
env | sort > '${envPath}'
`;
  const denoPath = path.join(bin, 'deno');
  await writeFile(denoPath, fake, { mode: 0o755 });
  return { root, bin, argsPath, envPath };
}

test('runner freezes dependencies and exposes only declared runtime capabilities', async () => {
  const harness = await fakeDenoHarness();
  try {
    const result = spawnSync('bash', [runner, fixture], {
      cwd: repoRoot,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${harness.bin}:${process.env.PATH ?? ''}`,
        BRIGHTPATH_SECRET_SENTINEL: 'must-not-reach-test',
      },
    });
    assert.equal(result.status, 0, result.stderr ?? '');
    const args = (await readFile(harness.argsPath, 'utf8')).trim().split('\n');
    assert.equal(args[0], 'test');
    assert(args.includes('--frozen'));
    assert(args.includes(`--lock=${path.join(repoRoot, 'deno.lock')}`));
    assert(args.includes('--no-check'));
    assert(args.includes('--no-prompt'));
    assert(args.some((arg) => arg.startsWith('--allow-read=')));
    assert(args.some((arg) => arg.startsWith('--allow-env=')));
    // INV-VERIFY-057: the granted variable names are pinned exactly. Adding a
    // name requires editing this list and the clause together. The seven
    // names added for the connection tests (WHATSAPP_ACCESS_TOKEN,
    // WHATSAPP_PHONE_NUMBER_ID, SUPABASE_PUBLISHABLE_KEY, AFRICASTALKING_API_KEY,
    // AFRICASTALKING_USERNAME, INFOBIP_API_KEY, INFOBIP_BASE_URL) are each read
    // by one handler or verifyUser (INV-VERIFY-057); the runner only grants
    // the names, never a value.
    assert.deepEqual(
      args
        .find((arg) => arg.startsWith('--allow-env='))
        .slice('--allow-env='.length)
        .split(','),
      [
        'SUPABASE_URL',
        'SUPABASE_ANON_KEY',
        'SUPABASE_SERVICE_ROLE_KEY',
        'RESEND_API_KEY',
        'STRIPE_WEBHOOK_SECRET',
        'STRIPE_SECRET_KEY',
        'CRON_SECRET',
        'BACKEND_URL',
        'ENCRYPTION_KEY',
        'SENDGRID_API_KEY',
        'WHATSAPP_ACCESS_TOKEN',
        'WHATSAPP_PHONE_NUMBER_ID',
        'SUPABASE_PUBLISHABLE_KEY',
        'MPESA_CONSUMER_KEY',
        'MPESA_CONSUMER_SECRET',
        'MPESA_ENVIRONMENT',
        'AFRICASTALKING_API_KEY',
        'AFRICASTALKING_USERNAME',
        'INFOBIP_API_KEY',
        'INFOBIP_BASE_URL',
        'TMPDIR',
        'ENVIRONMENT',
      ]
    );
    assert(args.includes(fixture));
    assert(!args.some((arg) => /--allow-(all|net|run|ffi|sys)/.test(arg)));
    const writePermission = args.find((arg) => arg.startsWith('--allow-write='));
    assert(writePermission, 'runner must declare its isolated write directory');
    assert.match(writePermission, /^--allow-write=\/.*\/brightpath-edge-deno\.[^/]+\/tmp$/);
    assert(!writePermission.endsWith('=/tmp'));
    assert(!args.includes('--no-lock'));

    const childEnv = await readFile(harness.envPath, 'utf8');
    assert(!childEnv.includes('BRIGHTPATH_SECRET_SENTINEL'));
    assert(!childEnv.includes('SUPABASE_SERVICE_ROLE_KEY='));
    assert.match(childEnv, /^NO_COLOR=1$/m);
    assert.match(childEnv, /TMPDIR=\/.*\/brightpath-edge-deno\.[^/]+\/tmp/);
  } finally {
    await rm(harness.root, { recursive: true, force: true });
  }
});

test('runner rejects a different Deno version before executing any tests', async (t) => {
  for (const version of ['2.8.0', '0.0.0']) {
    const harness = await fakeDenoHarness(version);
    try {
      const result = spawnSync('bash', [runner, fixture], {
        cwd: repoRoot,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${harness.bin}:${process.env.PATH ?? ''}` },
      });
      assert.equal(result.status, 2);
      assert.equal(
        result.stderr,
        `FAIL: expected Deno ${expectedDenoVersion}, found ${version}.\n` +
          `Pin: ${path.join(repoRoot, '.deno-version')}. Put Deno ${expectedDenoVersion} first on PATH (resolved: ${path.join(harness.bin, 'deno')}).\n`
      );
      await assert.rejects(readFile(harness.argsPath), { code: 'ENOENT' });
      t.diagnostic(`${result.stderr.trim()} (exit ${result.status}; tests not executed)`);
    } finally {
      await rm(harness.root, { recursive: true, force: true });
    }
  }
});

test('allowlist validator freezes dependencies without runtime capabilities or ambient values', async () => {
  const harness = await fakeDenoHarness();
  try {
    const result = spawnSync('bash', [allowlistValidator, '196.201.214.200'], {
      cwd: repoRoot,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${harness.bin}:${process.env.PATH ?? ''}`,
        BRIGHTPATH_SECRET_SENTINEL: 'must-not-reach-validator',
      },
    });
    assert.equal(result.status, 0, result.stderr ?? '');
    const args = (await readFile(harness.argsPath, 'utf8')).trim().split('\n');
    assert.deepEqual(args, [
      'run',
      '--frozen',
      `--lock=${path.join(repoRoot, 'deno.lock')}`,
      '--no-check',
      '--no-prompt',
      path.join(repoRoot, 'supabase/functions/_shared/validate-mpesa-allowlist.ts'),
      '196.201.214.200',
    ]);
    const childEnv = await readFile(harness.envPath, 'utf8');
    assert(!childEnv.includes('BRIGHTPATH_SECRET_SENTINEL'));
    assert(!childEnv.includes('SUPABASE_SERVICE_ROLE_KEY='));
    assert.match(childEnv, /^NO_COLOR=1$/m);
    const workspace = childEnv.match(/^DENO_DIR=(.+)$/m)?.[1];
    assert(workspace, 'validator must declare its isolated cache directory');
    await assert.rejects(stat(workspace), { code: 'ENOENT' });
  } finally {
    await rm(harness.root, { recursive: true, force: true });
  }
});

test('allowlist validator rejects a different Deno version before executing validation', async (t) => {
  const harness = await fakeDenoHarness('0.0.0');
  try {
    const result = spawnSync('bash', [allowlistValidator, '196.201.214.200'], {
      cwd: repoRoot,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${harness.bin}:${process.env.PATH ?? ''}` },
    });
    assert.equal(result.status, 2);
    assert.equal(
      result.stderr,
      `FAIL: expected Deno ${expectedDenoVersion}, found 0.0.0.\n` +
        `Pin: ${path.join(repoRoot, '.deno-version')}. Put Deno ${expectedDenoVersion} first on PATH (resolved: ${path.join(harness.bin, 'deno')}).\n`
    );
    await assert.rejects(readFile(harness.argsPath), { code: 'ENOENT' });
    t.diagnostic(`${result.stderr.trim()} (exit ${result.status}; validation not executed)`);
  } finally {
    await rm(harness.root, { recursive: true, force: true });
  }
});

test('runner rejects flags and paths outside supabase/functions before execution', async () => {
  const harness = await fakeDenoHarness();
  try {
    const common = {
      cwd: repoRoot,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${harness.bin}:${process.env.PATH ?? ''}` },
    };
    const flag = spawnSync('bash', [runner, '--allow-all', fixture], common);
    assert.equal(flag.status, 2);
    assert.match(flag.stderr, /runner flags are fixed/);

    const outside = spawnSync('bash', [runner, 'AGENTS.md'], common);
    assert.equal(outside.status, 2);
    assert.match(outside.stderr, /escapes supabase\/functions/);

    const link = path.join(repoRoot, 'supabase/functions/.outside-test-link');
    await symlink(path.join(harness.root, 'placeholder'), link);
    try {
      const escapedLink = spawnSync('bash', [runner, link], common);
      assert.equal(escapedLink.status, 2);
      assert.match(escapedLink.stderr, /escapes supabase\/functions/);
    } finally {
      await rm(link, { force: true });
    }
  } finally {
    await rm(harness.root, { recursive: true, force: true });
  }
});

test('canonical instructions and executable gates cannot bypass the runner', async () => {
  const governed = [
    'AGENTS.md',
    'CLAUDE.md',
    'docs/CODEX_LOOP_HANDOFF.md',
    '.github/workflows/code-quality-gates.yml',
    'scripts/ci-local-gates.sh',
    'scripts/masterpiece/fix-waves.sh',
    'scripts/loop-graph/nodes.mjs',
    'scripts/loop-graph/README.md',
  ];
  for (const relative of governed) {
    const source = await readFile(path.join(repoRoot, relative), 'utf8');
    assert(
      !/deno\s+test[\s\\]{0,80}(?:--no-lock|--allow-all)/m.test(source),
      `${relative} bypasses the locked least-privilege Edge runner`
    );
  }
});

test('exact JUnit mode literalizes names without expanding permissions or leaking environment', async () => {
  const harness = await fakeDenoHarness();
  try {
    const name = 'scope / [a-z]+ (x|y)? {2} .* ^ $ \\ --allow-all';
    const result = spawnSync('bash', [runner, '--junit-exact', name, fixture], {
      cwd: repoRoot,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${harness.bin}:${process.env.PATH ?? ''}`,
        BRIGHTPATH_SECRET_SENTINEL: 'must-not-leak',
      },
    });
    assert.equal(result.status, 0, result.stderr ?? '');
    const args = (await readFile(harness.argsPath, 'utf8')).trim().split('\n');
    const filter = args[args.indexOf('--filter') + 1];
    assert(filter.startsWith('/^') && filter.endsWith('$/'));
    const expression = new RegExp(filter.slice(1, -1));
    assert(expression.test(name));
    assert(!expression.test(`prefix ${name}`));
    assert(!expression.test(`${name} suffix`));
    assert(!expression.test('scope / a x 2 anything'));
    assert.deepEqual(args.slice(-5), ['--filter', filter, '--reporter', 'junit', fixture]);
    assert(args.includes('--quiet'));
    assert(args.includes('--frozen'));
    assert(args.includes(`--lock=${path.join(repoRoot, 'deno.lock')}`));
    assert(args.includes('--no-prompt'));
    assert(!args.includes('--no-lock'));
    assert(!args.some((arg) => /^--allow-(all|net|run|ffi|sys)(=|$)/.test(arg)));
    const childEnv = await readFile(harness.envPath, 'utf8');
    assert(!childEnv.includes('BRIGHTPATH_SECRET_SENTINEL'));
    const writePermission = args.find((arg) => arg.startsWith('--allow-write='));
    assert.match(writePermission, /^--allow-write=\/.*\/brightpath-edge-deno\.[^/]+\/tmp$/);
    const workspace = path.dirname(writePermission.slice('--allow-write='.length));
    await assert.rejects(stat(workspace), { code: 'ENOENT' });
  } finally {
    await rm(harness.root, { recursive: true, force: true });
  }
});

test('exact JUnit mode rejects ambiguous names, extra arguments and directory targets', async () => {
  const harness = await fakeDenoHarness();
  try {
    for (const args of [
      ['--junit-exact'],
      ['--junit-exact', '', fixture],
      ['--junit-exact', 'line\nbreak', fixture],
      ['--junit-exact', 'line\rbreak', fixture],
      ['--junit-exact', 'x'.repeat(4097), fixture],
      ['--junit-exact', 'name', fixture, '--allow-all'],
      ['--junit-exact', 'name', 'supabase/functions'],
      ['--junit-exact', 'name', 'AGENTS.md'],
      ['--junit-exact', 'name', '--allow-all'],
    ]) {
      const result = spawnSync('bash', [runner, ...args], {
        cwd: repoRoot,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${harness.bin}:${process.env.PATH ?? ''}` },
      });
      assert.equal(result.status, 2, JSON.stringify(args));
      await assert.rejects(readFile(harness.argsPath), { code: 'ENOENT' });
    }
  } finally {
    await rm(harness.root, { recursive: true, force: true });
  }
});

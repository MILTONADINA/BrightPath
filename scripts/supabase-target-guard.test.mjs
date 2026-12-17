// INV-SEC-053: local tooling must refuse a hosted/live Supabase target by default.
// The guard is pure and runs before any network client is created. The consumer
// checks run each script with a hosted URL and no opt-in, so the refusal happens
// before any request; they never run a consumer with a hosted target that is allowed.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, describe, it } from 'node:test';

const HOSTED = 'https://example-project.supabase.co';
const LIVE_REF = 'goyccjlekcczyyjipcqx';
const LIVE_URL = `https://${LIVE_REF}.supabase.co`;
const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

// Loaded lazily so the static source checks below run (and report their own
// failures) even when the guard module is absent.
const guard = {};
before(async () => {
  Object.assign(guard, await import('./supabase-target-guard.mjs'));
});

// Runs a consumer from an empty scratch directory (so no .env file is read) with a
// clean environment. The consumer must exit non-zero before it reaches the network.
function runRefused(rel, env) {
  const cwd = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'bp-guard-'));
  const result = spawnSync(process.execPath, [new URL(`../${rel}`, import.meta.url).pathname], {
    cwd,
    env: { PATH: process.env.PATH, HOME: cwd, ...env },
    encoding: 'utf8',
    timeout: 20000,
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe('isLocalSupabaseUrl (INV-SEC-053)', () => {
  it('accepts loopback hosts only', () => {
    const { isLocalSupabaseUrl } = guard;
    assert.equal(isLocalSupabaseUrl('http://127.0.0.1:54321'), true);
    assert.equal(isLocalSupabaseUrl('http://localhost:54321'), true);
    assert.equal(isLocalSupabaseUrl('http://[::1]:54321'), true);
  });

  it('rejects hosted, unknown-domain, empty and malformed values', () => {
    const { isLocalSupabaseUrl } = guard;
    assert.equal(isLocalSupabaseUrl(HOSTED), false);
    assert.equal(isLocalSupabaseUrl('https://api.example.com'), false);
    assert.equal(isLocalSupabaseUrl('http://localhost.evil.example'), false);
    assert.equal(isLocalSupabaseUrl(''), false);
    assert.equal(isLocalSupabaseUrl(undefined), false);
    assert.equal(isLocalSupabaseUrl('not a url'), false);
  });
});

describe('assertLocalSupabaseTarget (INV-SEC-053)', () => {
  it('returns the local URL unchanged', () => {
    const { assertLocalSupabaseTarget } = guard;
    assert.equal(assertLocalSupabaseTarget('http://127.0.0.1:54321', {}), 'http://127.0.0.1:54321');
  });

  it('refuses a missing URL', () => {
    const { assertLocalSupabaseTarget } = guard;
    assert.throws(() => assertLocalSupabaseTarget(undefined, {}), /REFUSED: /);
  });

  it('refuses a hosted URL unless ALLOW_HOSTED_SUPABASE_TARGET is exactly "true"', () => {
    const { assertLocalSupabaseTarget } = guard;
    assert.throws(() => assertLocalSupabaseTarget(HOSTED, {}), /REFUSED: .*hosted/);
    assert.throws(
      () => assertLocalSupabaseTarget(HOSTED, { ALLOW_HOSTED_SUPABASE_TARGET: '1' }),
      /REFUSED: .*hosted/,
    );
    assert.equal(
      assertLocalSupabaseTarget(HOSTED, { ALLOW_HOSTED_SUPABASE_TARGET: 'true' }),
      HOSTED,
    );
  });

  it('refuses the production project even with the opt-in (no override)', () => {
    const { assertLocalSupabaseTarget } = guard;
    assert.throws(
      () => assertLocalSupabaseTarget(LIVE_URL, { ALLOW_HOSTED_SUPABASE_TARGET: 'true' }),
      /REFUSED: .*production/,
    );
  });
});

describe('tooling consumers use the guard and carry no hosted default (INV-SEC-053)', () => {
  const consumers = ['scripts/verify_rpc.mjs', 'scripts/setup_admin_dashboard.mjs'];

  for (const rel of consumers) {
    it(`${rel} imports the guard and has no hosted literal`, () => {
      const src = read(rel);
      assert.match(src, /supabase-target-guard\.mjs/);
      assert.match(src, /assertLocalSupabaseTarget\(/);
      assert.doesNotMatch(src, /supabase\.co/);
      assert.doesNotMatch(src, new RegExp(LIVE_REF));
    });

    it(`${rel} refuses a hosted URL without the opt-in, before any request`, () => {
      const out = runRefused(rel, { VITE_SUPABASE_URL: HOSTED, SUPABASE_SERVICE_ROLE_KEY: 'x' });
      assert.notEqual(out.status, 0);
      assert.match(out.output, /REFUSED: .*hosted/);
    });
  }

  it('verify_rpc.mjs reads the service key from the environment, not a literal string', () => {
    const src = read('scripts/verify_rpc.mjs');
    assert.doesNotMatch(src, /'process\.env\.SUPABASE_SERVICE_ROLE_KEY'/);
    assert.match(src, /process\.env\.SUPABASE_SERVICE_ROLE_KEY/);
  });

  it('check_db_config.cjs classifies with the guard, not a substring test', () => {
    const src = read('scripts/check_db_config.cjs');
    assert.doesNotMatch(src, /includes\('supabase\.co'\) === false/);
    assert.match(src, /supabase-target-guard\.mjs/);
    assert.match(src, /isLocalSupabaseUrl\(/);
  });

  it('check_db_config.cjs treats a non-Supabase custom host as not local', () => {
    // dotenv is a backend/portal dependency, not a root one; NODE_PATH lets the
    // script resolve it. The scratch cwd holds no .env file.
    const nodePath = new URL('../backend/node_modules', import.meta.url).pathname;
    const out = runRefused('scripts/check_db_config.cjs', {
      VITE_SUPABASE_URL: 'https://api.example.com',
      NODE_PATH: nodePath,
    });
    assert.notEqual(out.status, 0);
    assert.match(out.output, /REFUSED: /);
  });
});

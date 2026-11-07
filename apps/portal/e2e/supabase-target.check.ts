import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';

// INV-SEC-053: E2E must refuse a hosted Supabase project unless the owner opts in,
// and must never fall back to the production project.
const KEY = 'sb_publishable_local_check_key';
const HOSTED = 'https://example-project.supabase.co';
const LIVE_URL = 'https://goyccjlekcczyyjipcqx.supabase.co';
// The resolver module is loaded lazily so the static config checks below still
// run and report their own failures when it is absent.
let mod: typeof import('./supabase-target.ts');
before(async () => {
  mod = await import('./supabase-target.ts');
});
const resolve = (env: Record<string, string | undefined>) => mod.resolveE2ESupabaseTarget(env);

describe('E2E Supabase target resolution (INV-SEC-053)', () => {
  it('defaults to the local stack when no URL is configured', () => {
    const target = resolve({ VITE_SUPABASE_PUBLISHABLE_KEY: KEY });
    assert.equal(target.apiUrl, mod.LOCAL_SUPABASE_API_URL);
    assert.equal(target.apiUrl, 'http://127.0.0.1:54321');
    assert.equal(target.publishableKey, KEY);
    assert.equal(target.projectId, 'local');
  });

  it('refuses a hosted URL without the explicit opt-in', () => {
    assert.throws(
      () => resolve({ VITE_SUPABASE_URL: HOSTED, VITE_SUPABASE_PUBLISHABLE_KEY: KEY }),
      /REFUSED: .*hosted Supabase/,
    );
  });

  it('accepts a hosted URL only when ALLOW_HOSTED_SUPABASE_TARGET is exactly "true"', () => {
    const target = resolve({
      VITE_SUPABASE_URL: HOSTED,
      VITE_SUPABASE_PUBLISHABLE_KEY: KEY,
      ALLOW_HOSTED_SUPABASE_TARGET: 'true',
    });
    assert.equal(target.apiUrl, HOSTED);
    assert.throws(
      () =>
        resolve({
          VITE_SUPABASE_URL: HOSTED,
          VITE_SUPABASE_PUBLISHABLE_KEY: KEY,
          ALLOW_HOSTED_SUPABASE_TARGET: 'yes',
        }),
      /REFUSED: .*hosted Supabase/,
    );
  });

  it('refuses the production project even with the opt-in (no override)', () => {
    assert.throws(
      () =>
        resolve({
          VITE_SUPABASE_URL: LIVE_URL,
          VITE_SUPABASE_PUBLISHABLE_KEY: KEY,
          ALLOW_HOSTED_SUPABASE_TARGET: 'true',
        }),
      /REFUSED: .*production/,
    );
  });

  it('refuses a missing publishable key instead of inventing one', () => {
    assert.throws(() => resolve({}), /REFUSED: VITE_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('refuses an unparseable URL', () => {
    assert.throws(
      () => resolve({ VITE_SUPABASE_URL: 'not a url', VITE_SUPABASE_PUBLISHABLE_KEY: KEY }),
      /REFUSED: .*not a valid URL/,
    );
  });

  it('playwright.config.ts fails to load when the live project is requested', () => {
    // Loads the real config through Playwright's own TypeScript loader, with the
    // production URL and no opt-in. The config must throw before any webServer starts.
    const result = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', "await import('./playwright.config.ts')"],
      {
        cwd: new URL('..', import.meta.url).pathname,
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          VITE_SUPABASE_URL: LIVE_URL,
          VITE_SUPABASE_PUBLISHABLE_KEY: KEY,
        },
        encoding: 'utf8',
        timeout: 60000,
      },
    );
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}${result.stderr}`, /REFUSED: .*production/);
  });
});

describe('playwright.config.ts carries no hosted Supabase default (INV-SEC-053)', () => {
  const config = readFileSync(new URL('../playwright.config.ts', import.meta.url), 'utf8');

  it('imports the resolver instead of inlining values', () => {
    assert.match(config, /from '\.\/e2e\/supabase-target(\.ts)?'/);
    assert.match(config, /resolveE2ESupabaseTarget\(/);
  });

  it('contains no hosted project URL, project ref or publishable key literal', () => {
    assert.doesNotMatch(config, /supabase\.co/);
    assert.doesNotMatch(config, /goyccjlekcczyyjipcqx/);
    assert.doesNotMatch(config, /sb_publishable_[A-Za-z0-9_]{10,}/);
  });
});

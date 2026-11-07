import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

// e2e/ is outside tsconfig.app.json. A static import (even `import type`) pulls
// those files into the portal compile and fails the typecheck ratchet with TS6307,
// so the helper is loaded by computed path and its shape is restated here.
type LocalEnv = {
  apiUrl: string;
  dbUrl: string;
  backendUrl: string;
  portalUrl: string;
  anonKey: string;
  serviceKey: string;
  publishableKey: string;
};
type WebEnvModule = { portalServerEnv(local: LocalEnv): Record<string, string> };
// Resolved from apps/portal (process.cwd()): under jsdom import.meta.url is http:.
const WEB_ENV_MODULE = pathToFileURL(path.join(process.cwd(), 'e2e/seed/web-env.ts')).href;
const { portalServerEnv } = (await import(/* @vite-ignore */ WEB_ENV_MODULE)) as WebEnvModule;

/**
 * The Vite dev proxy target for /api must follow E2E_BACKEND_URL, so the UI
 * journeys and the seeded API assertions reach the same backend.
 *
 * The real vite.config.ts is loaded through Vite's own loader in a plain Node
 * child process: importing 'vite' inside this jsdom environment breaks on a
 * TextEncoder realm check. No dev server is started. Runs from apps/portal,
 * like the other tests that read e2e/ by process.cwd().
 */
const PORTAL_ROOT = process.cwd();
const PROXY_VAR = 'BRIGHTPATH_DEV_API_PROXY_TARGET';
const LOAD_SCRIPT = `
import path from 'node:path';
import { loadConfigFromFile } from 'vite';

const root = process.cwd();
const loaded = await loadConfigFromFile(
  { command: 'serve', mode: 'test' },
  path.join(root, 'vite.config.ts'),
  root,
);
const proxy = loaded?.config.server?.proxy?.['/api'];
process.stdout.write(JSON.stringify({ target: typeof proxy === 'object' ? proxy.target : null }));
`;
const SPAWN_TIMEOUT_MS = 60_000;

const LOCAL: LocalEnv = {
  apiUrl: 'http://127.0.0.1:54321',
  dbUrl: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  backendUrl: 'http://127.0.0.1:3000',
  portalUrl: 'http://localhost:8080',
  anonKey: 'anon-test',
  serviceKey: 'service-test',
  publishableKey: 'publishable-test',
};

/** Returns the /api proxy target, or the config-load error text when Vite refuses to start. */
function devApiProxyTarget(value: string | undefined): { target?: string; error?: string } {
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (value === undefined) Reflect.deleteProperty(env, PROXY_VAR);
  else env[PROXY_VAR] = value;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', LOAD_SCRIPT], {
    cwd: PORTAL_ROOT,
    env,
    encoding: 'utf8',
    timeout: SPAWN_TIMEOUT_MS,
  });
  if (run.status !== 0) return { error: `${run.stderr}${run.stdout}` };
  const parsed = JSON.parse(run.stdout) as { target: string | null };
  return { target: parsed.target ?? undefined };
}

describe('dev /api proxy target follows the e2e backend', () => {
  // The subject is the repository's vite.config.ts (loaded in a child process
  // below); this pins that its dev server takes the /api target from the
  // variable through the loopback validator, not from a literal.
  it('vite.config.ts reads the proxy target from the variable through its validator', () => {
    const config = readFileSync(path.join(PORTAL_ROOT, 'vite.config.ts'), 'utf8');
    expect(config).toContain(`resolveDevApiProxyTarget(env.${PROXY_VAR})`);
  });

  it('defaults to the local backend when the variable is unset', () => {
    expect(devApiProxyTarget(undefined).target).toBe('http://127.0.0.1:3000');
  }, SPAWN_TIMEOUT_MS);

  it('follows a backend on a non-default loopback port', () => {
    expect(devApiProxyTarget('http://127.0.0.1:3001').target).toBe('http://127.0.0.1:3001');
    expect(devApiProxyTarget('http://localhost:4010').target).toBe('http://localhost:4010');
  }, SPAWN_TIMEOUT_MS);

  it('is wired from the validated E2E_BACKEND_URL by portalServerEnv', () => {
    const env = portalServerEnv({ ...LOCAL, backendUrl: 'http://127.0.0.1:3001' });
    expect(env[PROXY_VAR]).toBe('http://127.0.0.1:3001');
    expect(devApiProxyTarget(env[PROXY_VAR]).target).toBe('http://127.0.0.1:3001');
  }, SPAWN_TIMEOUT_MS);

  it('refuses a non-loopback, https or malformed proxy target before serving', () => {
    const hostile = [
      'http://evil.example:3000',
      'http://localhost.evil.com:3000',
      'http://127.0.0.1.evil.com:3000',
      'http://localhost./',
      'http://0.0.0.0:3000',
      'https://127.0.0.1:3000',
      'not a url',
    ];
    for (const url of hostile) {
      const result = devApiProxyTarget(url);
      expect(result.target, url).toBeUndefined();
      expect(result.error, url).toMatch(/BRIGHTPATH_DEV_API_PROXY_TARGET/);
    }
  }, 7 * SPAWN_TIMEOUT_MS);

  it('portalServerEnv still refuses a non-loopback backend', () => {
    expect(() => portalServerEnv({ ...LOCAL, backendUrl: 'https://evil.example' })).toThrow(
      /Backend host is "evil.example"/,
    );
  });
});

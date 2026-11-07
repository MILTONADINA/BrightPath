/**
 * `pnpm run e2e:roles`: local-only per-role suite.
 *
 *   1. resolve the local stack (refuses non-loopback hosts),
 *   2. require the local backend to be up,
 *   3. seed tenants/schools/accounts (seed-roles.ts),
 *   4. run Playwright with playwright.roles.config.ts.
 *
 * It never starts or resets Supabase and never talks to a hosted service.
 */
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { assertLocalHost, resolveLocalEnv, type LocalEnv } from './seed/local-env';
import { seedRoles } from './seed-roles';

/** Everything with a side effect, injectable so run-roles can be checked without a stack (harness.check.ts). */
export type RunDeps = {
  resolveEnv: () => LocalEnv;
  backendHealthy: (backendUrl: string) => Promise<boolean>;
  seed: () => Promise<unknown>;
  playwright: (args: string[]) => number | null;
  report: (message: string) => void;
};

const defaults: RunDeps = {
  resolveEnv: () => resolveLocalEnv(),
  backendHealthy: async (backendUrl) => {
    assertLocalHost('Backend', backendUrl);
    return (await fetch(`${backendUrl}/api/v1/health`, { redirect: 'error', signal: AbortSignal.timeout(5_000) }).catch(() => null))?.ok === true;
  },
  seed: () => seedRoles(),
  playwright: (args) => spawnSync('pnpm', ['exec', ...args], { stdio: 'inherit', env: process.env }).status,
  report: (message) => console.error(message),
};

/** Exit code: 2 when the backend is down (nothing is seeded), else Playwright's code (1 when it died without one). */
export async function runRoles(extraArgs: string[], deps: RunDeps = defaults): Promise<number> {
  const env = deps.resolveEnv();
  if (!(await deps.backendHealthy(env.backendUrl))) {
    deps.report(`Local backend is not reachable at ${env.backendUrl}. Start it first (pnpm --filter backend start:dev).`);
    return 2;
  }
  await deps.seed();
  return deps.playwright(['playwright', 'test', '--config', 'playwright.roles.config.ts', ...extraArgs]) ?? 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runRoles(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    },
  );
}

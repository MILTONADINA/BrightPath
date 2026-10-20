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
import { resolveLocalEnv } from './seed/local-env';
import { seedRoles } from './seed-roles';

async function main(): Promise<number> {
  const env = resolveLocalEnv();
  const health = await fetch(`${env.backendUrl}/api/v1/health`).catch(() => null);
  if (!health?.ok) {
    console.error(`Local backend is not reachable at ${env.backendUrl}. Start it first (pnpm --filter backend start:dev).`);
    return 2;
  }
  await seedRoles();
  const args = ['playwright', 'test', '--config', 'playwright.roles.config.ts', ...process.argv.slice(2)];
  return spawnSync('pnpm', ['exec', ...args], { stdio: 'inherit', env: process.env }).status ?? 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  },
);

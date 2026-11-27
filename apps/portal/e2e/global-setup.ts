import { assertBackendUsesLocalStack } from './seed/backend-guard';
import { assertLocalHost, resolveLocalEnv, type LocalEnv } from './seed/local-env';

/**
 * Runs once before any test, also on a direct `playwright test -c
 * playwright.roles.config.ts` (which skips seedRoles()). The write specs run
 * SQL and API calls of their own, so the same proofs seedRoles() makes must
 * hold here: loopback database AND a backend wired to this same local stack.
 */
export async function verifyLocalStack(
  env: LocalEnv,
  probe: (env: LocalEnv) => Promise<void> = assertBackendUsesLocalStack,
): Promise<void> {
  assertLocalHost('Database', env.dbUrl);
  await probe(env);
}

export default async function globalSetup(): Promise<void> {
  await verifyLocalStack(resolveLocalEnv());
}

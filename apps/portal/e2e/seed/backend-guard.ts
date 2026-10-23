import { randomBytes } from 'node:crypto';
import type { LocalEnv } from './local-env';
import { api, ensureAuthUser, gotrue, q, signIn, sql } from './seed-io';

/**
 * `assertLocalHost` only proves that the URLs WE were given are loopback. Most
 * seed data is written THROUGH the NestJS backend, so a backend on 127.0.0.1
 * whose DATABASE_URL or SUPABASE_URL points at a hosted project would receive
 * the E2E tenants and users. This canary asks the backend itself, before any
 * seed write:
 *
 *   1. create a throw-away Auth user in the LOCAL Auth server and sign in
 *      (a token whose issuer is the local stack);
 *   2. write a `suspended` profile for it into the LOCAL database only;
 *   3. call any authenticated route with that token.
 *
 * The backend verifies the token issuer against its own SUPABASE_URL (a token
 * from the local Auth server is a 401 "Invalid provider session" anywhere else)
 * and then looks the profile up in ITS database, answering 401 "Account is not
 * active" only when that database is the one that holds the profile. Both the
 * Auth and the database wiring are therefore proven local by one exact answer.
 */
export type CanaryVerdict = { local: true } | { local: false; reason: string };

export function classifyCanary(status: number, text: string): CanaryVerdict {
  if (status === 401 && /account is not active/i.test(text)) return { local: true };
  if (status === 401) {
    return {
      local: false,
      reason:
        'the backend rejected a token issued by the local Auth server (its SUPABASE_URL or JWT keys are not the local stack)',
    };
  }
  if (status === 403 || status === 200) {
    return {
      local: false,
      reason:
        'the backend accepted the local token but does not see the profile that exists only in the local database (its DATABASE_URL is not the local stack)',
    };
  }
  return { local: false, reason: `the backend answered the canary with an unexpected HTTP ${status}` };
}

/**
 * Loopback hosts alone do not prove the database and the Auth API belong to
 * one stack (a tunnel to a hosted database also answers on 127.0.0.1). A user
 * just created through the Auth API must be visible in the database we are
 * about to write to; otherwise they are different stacks.
 */
export function assertSameStack(visibleInDatabase: boolean): void {
  if (!visibleInDatabase) {
    throw new Error(
      'Refusing to seed: a user created through the Supabase API is not in the database; the API and the database are not the same local stack.',
    );
  }
}

type CleanupStep = { label: string; run: () => unknown };

/**
 * Run every step even when an earlier one throws, so a failed profile delete
 * cannot leave the canary Auth user behind. Failures are reported together.
 */
export async function runCleanup(steps: CleanupStep[]): Promise<void> {
  const failures: string[] = [];
  for (const step of steps) {
    try {
      await step.run();
    } catch (error) {
      failures.push(`${step.label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failures.length > 0) throw new Error(`Canary cleanup failed (${failures.join('; ')}).`);
}

export async function assertBackendUsesLocalStack(env: LocalEnv): Promise<void> {
  const email = `e2e.canary.${randomBytes(6).toString('hex')}@e2e.brightpath.test`;
  const password = `Cn-${randomBytes(12).toString('base64url')}-9a`;
  let userId: string | undefined;
  let failed = false;
  try {
    userId = await ensureAuthUser(env, email, password);
    assertSameStack(sql(env, `select 1 from auth.users where id = ${q(userId)}`).length === 1);
    sql(
      env,
      `insert into profiles (id, tenant_id, full_name, email, status, onboarding_complete)
       values (${q(userId)}, null, 'E2E canary', ${q(email)}, 'suspended', true)
       on conflict (id) do update set status = 'suspended', tenant_id = null;`,
    );
    const res = await api(env, await signIn(env, email, password), 'GET', '/students');
    const verdict = classifyCanary(res.status, JSON.stringify(res.body));
    if (!verdict.local) {
      throw new Error(`Refusing to seed: ${verdict.reason}. The role E2E seed only writes to the local stack.`);
    }
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    if (userId) {
      const id = userId;
      await runCleanup([
        { label: 'profile delete', run: () => sql(env, `delete from profiles where id = ${q(id)} and tenant_id is null;`) },
        {
          label: 'auth user delete',
          run: async () => {
            const res = await gotrue(env, `/auth/v1/admin/users/${id}`, { method: 'DELETE' });
            if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
          },
        },
      ]).catch((error: unknown) => {
        // Never hide the reason the canary stopped behind a cleanup failure.
        if (!failed) throw error;
        console.error(error instanceof Error ? error.message : String(error));
      });
    }
  }
}

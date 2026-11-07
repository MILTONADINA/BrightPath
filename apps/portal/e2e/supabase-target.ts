/**
 * Which Supabase project the Playwright run talks to (INV-SEC-053).
 *
 * The webServer used to default VITE_SUPABASE_URL, the publishable key and the
 * project id to the LIVE production project, so a bare `pnpm test:e2e` signed
 * into production. This resolver is now the only place those values are chosen:
 *
 *  - no URL          -> the local stack (`supabase start`, http://127.0.0.1:54321);
 *  - loopback URL    -> used as given;
 *  - hosted URL      -> refused unless ALLOW_HOSTED_SUPABASE_TARGET is exactly "true"
 *                       (the owner's opt-in for a non-production hosted project);
 *  - production      -> always refused, by project reference, with no override.
 *
 * A publishable key is required and never invented. The loopback rules mirror
 * scripts/supabase-target-guard.mjs; keep this file free of enum, namespace and
 * parameter-property syntax so Node's type stripping can load it.
 */

export const LOCAL_SUPABASE_API_URL = 'http://127.0.0.1:54321';
export const HOSTED_OPT_IN_VARIABLE = 'ALLOW_HOSTED_SUPABASE_TARGET';

const LOCAL_PROJECT_ID = 'local';
const PRODUCTION_PROJECT_REF = 'goyccjlekcczyyjipcqx';
const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]']);

type Environment = Readonly<Record<string, string | undefined>>;

export type E2eSupabaseTarget = Readonly<{
  apiUrl: string;
  publishableKey: string;
  projectId: string;
}>;

function refuse(reason: string): never {
  throw new Error(`REFUSED: ${reason}`);
}

function present(env: Environment, name: string): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

export function resolveE2ESupabaseTarget(env: Environment): E2eSupabaseTarget {
  const publishableKey = present(env, 'VITE_SUPABASE_PUBLISHABLE_KEY');
  if (!publishableKey) {
    refuse(
      'VITE_SUPABASE_PUBLISHABLE_KEY is not set. Set it to the publishable key of the target project ' +
        '(for the local stack, see `supabase status`).',
    );
  }

  const apiUrl = present(env, 'VITE_SUPABASE_URL') ?? LOCAL_SUPABASE_API_URL;
  let url: URL;
  try {
    url = new URL(apiUrl);
  } catch {
    refuse('VITE_SUPABASE_URL is not a valid URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    refuse('VITE_SUPABASE_URL must be an http(s) URL.');
  }

  const hostname = url.hostname.toLowerCase();
  if (hostname.includes(PRODUCTION_PROJECT_REF)) {
    refuse('VITE_SUPABASE_URL names the production Supabase project. There is no override.');
  }

  const explicitProjectId = present(env, 'VITE_SUPABASE_PROJECT_ID');
  if (LOOPBACK_HOSTNAMES.has(hostname)) {
    return Object.freeze({
      apiUrl,
      publishableKey,
      projectId: explicitProjectId ?? LOCAL_PROJECT_ID,
    });
  }

  if (env[HOSTED_OPT_IN_VARIABLE] !== 'true') {
    refuse(
      `VITE_SUPABASE_URL names a hosted Supabase project (${hostname}). E2E targets the local stack by default; ` +
        `set ${HOSTED_OPT_IN_VARIABLE}=true only for a non-production hosted project.`,
    );
  }
  return Object.freeze({
    apiUrl,
    publishableKey,
    projectId: explicitProjectId ?? hostname.split('.')[0],
  });
}

/**
 * Which Supabase project, and which application and API origins, the Playwright
 * run talks to (INV-SEC-045).
 *
 * The webServer used to default VITE_SUPABASE_URL, the publishable key and the
 * project id to the LIVE production project whenever they were unset, so a bare
 * `pnpm test:e2e` plus a developer's test credentials signed into production.
 * The resolver below is the only place those three values are chosen. The two
 * origins the specs load and probe (APP_URL, API_URL) are judged by
 * assertNotProductionApplicationUrl, called from playwright.config.ts so a live
 * value stops the run before any spec starts. The Supabase rules:
 *
 *  - none set          -> the loopback default (`supabase start` on this
 *                         machine, or no service at all: unauthenticated specs
 *                         need none). A blank value counts as unset, because an
 *                         unset CI variable expands to the empty string.
 *  - loopback explicit -> used as given.
 *  - remote explicit   -> HTTPS only, and only with BRIGHTPATH_E2E_REMOTE_APPROVED=true.
 *  - production        -> always refused, however it is spelled: by host
 *                         (including subdomains and a project-ref label), by
 *                         project id, by key digest, or by a JWT `ref` claim, so
 *                         a custom domain in front of the live project is caught
 *                         by its key. There is deliberately no override.
 *
 * The registry of protected identifiers is apps/portal/scripts/production-targets.mjs,
 * shared with the crawler. Keep this file free of enum, namespace and
 * parameter-property syntax: the .check.ts suites load it through Node's
 * type-stripping, not a compiler.
 */
import {
  isProductionHostname,
  isProductionJwt,
  isProductionPublishableKey,
  mentionsProductionRef,
} from '../scripts/production-targets.mjs';

export const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321';
export const LOCAL_PUBLISHABLE_KEY = 'sb_publishable_local_e2e_placeholder';
export const LOCAL_PROJECT_ID = 'test-project';
export const REMOTE_APPROVAL_VARIABLE = 'BRIGHTPATH_E2E_REMOTE_APPROVED';

const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

type Environment = Readonly<Record<string, string | undefined>>;

export type E2eSupabaseTarget = Readonly<{
  url: string;
  publishableKey: string;
  projectId: string;
  source: 'local-default' | 'explicit-loopback' | 'explicit-remote-approved';
}>;

export class E2eTargetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'E2eTargetError';
  }
}

function guidance(): string {
  return (
    'E2E never targets a production system (INV-SEC-045). Unset VITE_SUPABASE_URL, ' +
    'VITE_SUPABASE_PUBLISHABLE_KEY and VITE_SUPABASE_PROJECT_ID to use the loopback ' +
    `default (${LOCAL_SUPABASE_URL}), point all three at a local stack (supabase start), ` +
    `or at a non-production HTTPS project with ${REMOTE_APPROVAL_VARIABLE}=true.`
  );
}

function refuse(reason: string, advice: string = guidance()): never {
  throw new E2eTargetError(`E2E target refused: ${reason} ${advice}`);
}

function present(env: Environment, name: string): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

/**
 * Throws when any supplied value identifies a production system. Shared by the
 * resolver and by operator tooling that connects with service-role keys.
 */
export function assertNotProductionSupabase(target: {
  url?: string;
  projectId?: string;
  keys?: ReadonlyArray<string | undefined>;
}): void {
  if (target.url) {
    let hostname = '';
    try {
      hostname = new URL(target.url).hostname;
    } catch {
      // An unparsable URL is judged by the caller; fall back to a plain match.
    }
    if (isProductionHostname(hostname) || mentionsProductionRef(target.url)) {
      refuse(`the Supabase URL host "${hostname || target.url}" is a protected production host.`);
    }
  }
  if (target.projectId && mentionsProductionRef(target.projectId)) {
    refuse('the Supabase project id names the production project.');
  }
  for (const key of target.keys ?? []) {
    if (!key) continue;
    if (isProductionPublishableKey(key)) {
      refuse('a Supabase key is the production project publishable key.');
    }
    if (isProductionJwt(key)) {
      refuse('a Supabase key was issued by the production project (its ref claim names it).');
    }
  }
}

/**
 * Refuses an explicit application or API origin that names a live system. The
 * security and tenant-isolation specs load APP_URL and probe API_URL with
 * auth-bypass and cross-tenant requests, so a live value must stop the run before
 * any spec starts, with no override.
 *
 * An unset or blank value is the caller's loopback default, not a value to judge
 * (an unset CI variable expands to the empty string). The host is judged by the
 * registry: a custom domain in front of a live application host is recognised
 * only once it is registered there. The message names the variable and the host
 * and never echoes the whole value, which may carry credentials.
 */
export function assertNotProductionApplicationUrl(name: string, value: string | undefined): void {
  const raw = value?.trim();
  if (!raw) return;
  const advice =
    `Unset ${name} to use its loopback default, or point it at a local or non-production origin; ` +
    'there is no override.';

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    refuse(`${name} is not an absolute URL.`, advice);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    refuse(`${name} must be an http(s) URL.`, advice);
  }
  if (isProductionHostname(url.hostname)) {
    refuse(`${name} names the protected production host "${url.hostname}".`, advice);
  }
  if (mentionsProductionRef(raw)) {
    refuse(`${name} names the production project reference.`, advice);
  }
}

function hostedProjectRef(hostname: string): string | undefined {
  const match = /^([a-z0-9-]+)\.supabase\.co$/.exec(hostname.toLowerCase());
  return match?.[1];
}

export function resolveE2eSupabaseTarget(env: Environment): E2eSupabaseTarget {
  const rawUrl = present(env, 'VITE_SUPABASE_URL');
  const rawKey = present(env, 'VITE_SUPABASE_PUBLISHABLE_KEY');
  const rawProjectId = present(env, 'VITE_SUPABASE_PROJECT_ID');

  if (!rawUrl && !rawKey && !rawProjectId) {
    return Object.freeze({
      url: LOCAL_SUPABASE_URL,
      publishableKey: LOCAL_PUBLISHABLE_KEY,
      projectId: LOCAL_PROJECT_ID,
      source: 'local-default',
    });
  }
  if (!rawUrl) {
    refuse(
      'VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_PROJECT_ID is set without VITE_SUPABASE_URL; ' +
        'set all of them or none of them.',
    );
  }
  if (!rawKey) {
    refuse('VITE_SUPABASE_URL is set without VITE_SUPABASE_PUBLISHABLE_KEY; set all of them or none of them.');
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    refuse('VITE_SUPABASE_URL is not an absolute URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    refuse('VITE_SUPABASE_URL must be an http(s) URL.');
  }
  if (url.username || url.password) {
    refuse('VITE_SUPABASE_URL must not carry credentials.');
  }

  assertNotProductionSupabase({ url: rawUrl, projectId: rawProjectId, keys: [rawKey] });

  const loopback = LOOPBACK_HOSTNAMES.has(url.hostname.toLowerCase());
  if (!loopback) {
    if (url.protocol !== 'https:') {
      refuse(`the non-loopback host "${url.hostname}" must use HTTPS.`);
    }
    if (env[REMOTE_APPROVAL_VARIABLE]?.trim() !== 'true') {
      refuse(
        `the host "${url.hostname}" is not loopback; set ${REMOTE_APPROVAL_VARIABLE}=true to ` +
          'approve a non-production remote project.',
      );
    }
  }

  return Object.freeze({
    url: rawUrl.replace(/\/+$/, ''),
    publishableKey: rawKey,
    projectId: rawProjectId ?? (loopback ? undefined : hostedProjectRef(url.hostname)) ?? LOCAL_PROJECT_ID,
    source: loopback ? 'explicit-loopback' : 'explicit-remote-approved',
  });
}

import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { credentialsOf } from './auth.fixture';
import { parseSeedCredentials, type AuthPrincipal } from './auth-principals';
import { freshTotp } from './totp';

/**
 * Same-origin BFF calls for the P3 journeys (list-p3-guardian.spec.ts), made INSIDE the signed-in page: the
 * browser attaches its own `__Host-bp_session` cookie, and a write carries the session-bound `x-bp-csrf` value the
 * BFF itself returns from GET /auth/web-session/status (apps/portal/src/lib/web-session/csrf-proof.ts), exactly
 * as the portal client does. No cookie, token or CSRF value is read into, stored by or logged from the test.
 */
export type BffAnswer = { status: number; json: unknown };

/** The portal's BFF CSRF header (apps/portal/src/lib/web-session/csrf-proof.ts BFF_CSRF_HEADER). */
const CSRF_HEADER = 'x-bp-csrf';

async function bffCall(
  page: Page,
  method: 'GET' | 'POST',
  url: string,
  body?: unknown,
  headers: Record<string, string> = {}
): Promise<BffAnswer> {
  return page.evaluate(
    async ({ method, url, body, headers }) => {
      // The browser adopts Set-Cookie itself. A caller's proof may predate a
      // verify/challenge/elevation rotation, so derive it from the current jar
      // before EVERY write, just as the portal rederives after ceremonies.
      if (method !== 'GET' || url === '/api/v1/auth/web-session/status') {
        let status: Response;
        for (let attempt = 0; ; attempt += 1) {
          status = await fetch('/api/v1/auth/web-session/status', {
            credentials: 'same-origin',
            cache: 'no-store',
            redirect: 'error',
          });
          if (status.status !== 429 || attempt === 3) break;
          const seconds = Number(status.headers.get('retry-after') ?? '1.5');
          if (!Number.isFinite(seconds) || seconds < 0 || seconds > 60) break;
          // Wait the FULL server window on this session; never retry a write,
          // clear cookies, sign in again or change a server rate counter.
          await new Promise((resolve) => setTimeout(resolve, Math.max(1_500, seconds * 1_000)));
        }
        const envelope: unknown = await status.json();
        const data =
          envelope && typeof envelope === 'object' && 'data' in envelope ? envelope.data : envelope;
        const csrf =
          data && typeof data === 'object' && 'csrfToken' in data ? data.csrfToken : null;
        if (status.status !== 200 || typeof csrf !== 'string' || !csrf) {
          throw new Error(`the current BFF session answered ${status.status} without a CSRF proof`);
        }
        if (method === 'GET') return { status: status.status, json: envelope };
        headers['x-bp-csrf'] = csrf;
      }
      const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      let json: unknown = null;
      try {
        json = JSON.parse(await response.text());
      } catch {
        json = null;
      }
      return { status: response.status, json };
    },
    { method, url, body, headers }
  );
}

/** The payload under the response envelope: `{ data: X }` gives X; a bare body is returned as is. */
export function unwrap(json: unknown): unknown {
  if (typeof json === 'object' && json !== null && !Array.isArray(json) && 'data' in json) {
    return (json as { data: unknown }).data;
  }
  return json;
}

/** The object rows of a list body, whether bare, enveloped once or enveloped twice. */
export function rowsOf(json: unknown): Array<Record<string, unknown>> {
  let node: unknown = json;
  for (let depth = 0; depth < 3 && !Array.isArray(node); depth += 1) node = unwrap(node);
  const list = Array.isArray(node) ? node : [];
  return list.filter(
    (row): row is Record<string, unknown> => typeof row === 'object' && row !== null
  );
}

/** The `items` of a keyset page (`{ items, next_cursor, complete }`), however it is enveloped. */
export function itemsOf(json: unknown): Array<Record<string, unknown>> {
  let node: unknown = json;
  for (let depth = 0; depth < 3; depth += 1) {
    const items = (node as { items?: unknown } | null)?.items;
    if (Array.isArray(items))
      return items.filter(
        (row): row is Record<string, unknown> => typeof row === 'object' && row !== null
      );
    node = unwrap(node);
  }
  return [];
}

/** True when the serialized body names `id` anywhere (a refusal or a filtered list must not). */
export function bodyNames(json: unknown, id: string): boolean {
  return JSON.stringify(json ?? null).includes(id);
}

/** GET /api/v1<path> from the page's own session. */
export function bffGetJson(page: Page, path: string): Promise<BffAnswer> {
  return bffCall(page, 'GET', `/api/v1${path}`);
}

/**
 * The signed-in principal of this page and its session CSRF value, from the BFF's own status answer
 * (BffSessionStatusDto: `{ principal: { userId, ... }, csrfToken }`). The CSRF value stays in this closure.
 */
export async function sessionOf(page: Page): Promise<{ userId: string; csrf: string }> {
  const answer = await bffCall(page, 'GET', '/api/v1/auth/web-session/status');
  const body = unwrap(answer.json) as {
    principal?: { userId?: unknown };
    csrfToken?: unknown;
  } | null;
  const userId = typeof body?.principal?.userId === 'string' ? body.principal.userId : '';
  const csrf = typeof body?.csrfToken === 'string' ? body.csrfToken : '';
  if (answer.status !== 200 || !userId || !csrf) {
    throw new Error(
      `the BFF session status answered ${answer.status} without a principal and CSRF value`
    );
  }
  return { userId, csrf };
}

/** POST /api/v1<path>; ordinary retries use the intent's HTTP identity.
 * A domain-intent read-back may supply a fresh transportId without changing the body.
 */
export function bffPostJson(
  page: Page,
  path: string,
  csrf: string,
  body: Record<string, unknown>,
  transportId?: string
): Promise<BffAnswer> {
  const intent = typeof body.intent_id === 'string' ? body.intent_id : randomUUID();
  return bffCall(page, 'POST', `/api/v1${path}`, body, {
    [CSRF_HEADER]: csrf,
    'Idempotency-Key': transportId ?? intent,
    'X-Request-Id': randomUUID(),
  });
}

/**
 * The ROLE_GRANT elevation ceremony the portal's step-up dialog runs (StepUpDialog -> elevateBffSession:
 * POST /auth/web-session/elevate with purpose, current password, the active factor reference and a fresh TOTP
 * code). There is no portal screen that issues a GUARDIAN invitation (the feature-21 "Invite staff" view is the
 * only invitation screen and the portal IdentityInvitationIssueBody carries no purpose), so the dialog never
 * opens for it; the same ceremony is answered here, once, and only the server's 200 elevates.
 */
export async function elevateRoleGrant(
  page: Page,
  principal: AuthPrincipal,
  csrf: string
): Promise<void> {
  const { password, totpSecret } = credentialsOf(principal);
  if (!totpSecret)
    throw new Error(`${principal} has no enrolled TOTP factor in the local accounts file.`);
  const factors = await bffCall(page, 'GET', '/api/v1/auth/web-session/mfa/factors');
  const factorRef = rowsOf(factors.json)
    .map((row) => row.factor_ref)
    .find((ref): ref is string => typeof ref === 'string');
  if (factors.status !== 200 || !factorRef) {
    throw new Error(
      `the factor list answered ${factors.status} without an active factor reference`
    );
  }
  const elevated = await bffCall(
    page,
    'POST',
    '/api/v1/auth/web-session/elevate',
    { purpose: 'ROLE_GRANT', password, factor_ref: factorRef, code: await freshTotp(totpSecret) },
    { [CSRF_HEADER]: csrf }
  );
  const body = unwrap(elevated.json) as { purpose?: unknown } | null;
  if (elevated.status !== 200 || body?.purpose !== 'ROLE_GRANT') {
    throw new Error(`the ROLE_GRANT elevation answered ${elevated.status}`);
  }
}

const SELFHOST = resolve(dirname(fileURLToPath(import.meta.url)), '../../../deploy/selfhost');
/** The local staging invitation capture (INVITATION_CAPTURE_ENABLED overlay), as seed/e2e-principals.mjs reads it. */
const CAPTURE_FILE = process.env.BP_INVITATION_CAPTURE_FILE || '/tmp/bp-invitations.jsonl';
/** The seeded, non-secret staging values file the other journey helpers read (full-school-ops-b-gate.ts, list-a-gate.ts). */
const FIXTURES_PATH = process.env.BP_E2E_FIXTURES || resolve(SELFHOST, 'e2e-fixtures.local.env');

/**
 * The compose project of the staging stack: COMPOSE_PROJECT_NAME from the process environment wins, then the value
 * seed/e2e-principals.mjs records in the fixtures file for the stack it seeded. Without either `docker compose` in
 * deploy/selfhost would look at the default project, not the running stack, so the caller is told what to set.
 */
export function composeProjectName(
  environment: Record<string, string | undefined>,
  fixturesText: string | null
): string {
  const fromEnvironment = environment.COMPOSE_PROJECT_NAME?.trim();
  if (fromEnvironment) return fromEnvironment;
  const fromFixtures =
    fixturesText === null ? '' : (parseSeedCredentials(fixturesText).COMPOSE_PROJECT_NAME ?? '');
  if (fromFixtures) return fromFixtures;
  throw new Error(
    'no compose project for the staging stack: export COMPOSE_PROJECT_NAME (or BP_BACKEND_CONTAINER), or re-run ' +
      `seed/e2e-principals.mjs with COMPOSE_PROJECT_NAME set so it records it in ${FIXTURES_PATH}`
  );
}

function backendContainer(): string {
  if (process.env.BP_BACKEND_CONTAINER) return process.env.BP_BACKEND_CONTAINER;
  const project = composeProjectName(
    process.env,
    existsSync(FIXTURES_PATH) ? readFileSync(FIXTURES_PATH, 'utf8') : null
  );
  const ps = spawnSync('docker', ['compose', '-p', project, 'ps', '-q', 'backend'], {
    cwd: SELFHOST,
    encoding: 'utf8',
  });
  const id = (ps.stdout ?? '').split('\n')[0].trim();
  if (ps.status !== 0 || !id)
    throw new Error(
      `no backend container: compose service backend of project ${project} is not running`
    );
  return id;
}

/**
 * The single-use token of the invitation `invitationId` delivered to `address`, read from the local staging
 * capture exactly as seed/e2e-principals.mjs invitationTokenFor does (recipient hash + invitation id; only a
 * 64-hex token is accepted). This stands in for the invitee opening the delivered mail on the loopback stack; the
 * token is never logged and lives only in this test's memory.
 */
export async function capturedInvitationToken(
  address: string,
  invitationId: string
): Promise<string> {
  const recipientHash = createHash('sha256').update(address.trim().toLowerCase()).digest('hex');
  const container = backendContainer();
  const until = Date.now() + 20_000;
  while (Date.now() < until) {
    const res = spawnSync('docker', ['exec', container, 'cat', CAPTURE_FILE], { encoding: 'utf8' });
    if (res.status === 0) {
      for (const line of res.stdout.split('\n').filter(Boolean).reverse()) {
        let row: { recipient_hash?: unknown; invitation_id?: unknown; token?: unknown };
        try {
          row = JSON.parse(line) as typeof row;
        } catch {
          continue;
        }
        if (row.recipient_hash !== recipientHash || row.invitation_id !== invitationId) continue;
        if (typeof row.token === 'string' && /^[0-9a-f]{64}$/.test(row.token)) return row.token;
      }
    }
    await new Promise((settle) => setTimeout(settle, 250));
  }
  throw new Error(
    'no captured invitation for the guardian invitee (is INVITATION_CAPTURE_ENABLED set in the local overlay?)'
  );
}

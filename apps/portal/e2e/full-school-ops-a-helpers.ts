import { expect, type Page } from '@playwright/test';

/**
 * Helpers for full-school-ops-a.spec.ts (boarding, clinic, counselling refusal journeys).
 *
 * Reads run INSIDE the page (same-origin fetch to the /api/v1 BFF) so they carry the signed-in
 * session's own HttpOnly cookie; no credential is read, stored or replayed by the test. Only GET
 * reads are issued: a write needs the page's in-memory CSRF proof, and a write refused for a missing
 * proof would prove nothing about the authorization boundary.
 */
export interface BffRead {
  status: number;
  json: unknown;
}

export async function bffRead(page: Page, path: string): Promise<BffRead> {
  return page.evaluate(async (url) => {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    let json: unknown = null;
    try {
      json = JSON.parse(await response.text());
    } catch {
      json = null;
    }
    return { status: response.status, json };
  }, `/api/v1${path}`);
}

/** The registered error code of a refusal: `{ error: { code } }` (BFF) or a bare `{ code }` (Nest). */
export function errorCodeOf(json: unknown): string | null {
  if (typeof json !== 'object' || json === null) return null;
  const body = json as { code?: unknown; error?: unknown };
  if (typeof body.code === 'string') return body.code;
  if (typeof body.error === 'object' && body.error !== null) {
    const code = (body.error as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return null;
}

/** FR-009 / BP-RELEASE-AC-001: the typed release denial, an existence-hiding 404. */
export function isReleaseDisabled(read: BffRead): boolean {
  return read.status === 404 && errorCodeOf(read.json) === 'RELEASE.OPERATION.DISABLED';
}

/** A refusal that is not a success: 401/403/404/503 and no rows of data in the body. */
export function isRefusedWithoutData(read: BffRead): boolean {
  if (![401, 403, 404, 503].includes(read.status)) return false;
  const data = (read.json as { data?: unknown } | null)?.data;
  return !(Array.isArray(data) ? data.length > 0 : typeof data === 'object' && data !== null);
}

/** Every key, at any depth, of a JSON body whose name matches `pattern` (never reads values). */
export function keysMatching(json: unknown, pattern: RegExp, depth = 0): string[] {
  if (depth > 8 || typeof json !== 'object' || json === null) return [];
  const found: string[] = [];
  for (const [key, value] of Object.entries(json)) {
    if (pattern.test(key)) found.push(key);
    found.push(...keysMatching(value, pattern, depth + 1));
  }
  return found;
}

/** Clinical content a general learner profile or finance view must never carry (FR-001, FR-002). */
export const CLINICAL_KEY = /diagnos|medicat|prescri|allerg|treatment|vitals|clinical/i;
/** Welfare, health, conduct or counselling detail a dormitory dashboard must never carry (FR-009). */
export const WELFARE_KEY = /welfare|health|conduct|disciplin|counsel|diagnos|medicat/i;

/** A well-formed id no row carries, so a refusal can only come from the authorization boundary. */
export const UNUSED_ID = '00000000-0000-4000-8000-000000000000';

/**
 * The portal's route guard turned `route` away: RBACRoute either moved the page off it (the soft redirect home) or
 * rendered its "Access Denied" fallback. Waits for that answer, so absence checks after it are not made mid-load.
 */
export async function expectTurnedAway(page: Page, route: string): Promise<void> {
  const denied = page.getByRole('heading', { name: /access denied/i });
  await expect
    .poll(async () => new URL(page.url()).pathname !== route || (await denied.count()) > 0, {
      message: `Expected ${route} to be turned away (moved off the route or Access Denied).`,
      timeout: 15_000,
    })
    .toBe(true);
}

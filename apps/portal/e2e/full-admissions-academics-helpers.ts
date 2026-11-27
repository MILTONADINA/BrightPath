import { expect, type Page, type Response } from '@playwright/test';

/**
 * Helpers for full-admissions-academics.spec.ts (admissions, timetable, report
 * cards, exports and transcripts). Pure functions first (covered by
 * full-admissions-academics-helpers.check.ts), Playwright-facing ones after.
 * Nothing here holds a credential: the fixture values are non-secret seeded ids.
 */

/** Seeded NON-SECRET values the staff admissions journey needs (names only; values come from the environment). */
export const ADMISSIONS_FIXTURE_KEYS = [
  'E2E_ADMISSIONS_APPLICATION_ID',
  'E2E_REPORT_CARD_LEARNER_ID',
  'E2E_REPORT_CARD_TERM_ID',
] as const;
export type AdmissionsFixtureKey = (typeof ADMISSIONS_FIXTURE_KEYS)[number];

type Env = Record<string, string | undefined>;

/** One seeded value each: the process environment value, trimmed; '' when absent. */
export function resolveAdmissionsFixtures(env: Env): Record<AdmissionsFixtureKey, string> {
  const resolved = {} as Record<AdmissionsFixtureKey, string>;
  for (const key of ADMISSIONS_FIXTURE_KEYS) resolved[key] = (env[key] ?? '').trim();
  return resolved;
}

/** A run-unique tag so synthetic reasons and names never collide between runs. */
export function runTag(now: number = Date.now()): string {
  return now.toString(36).toUpperCase();
}

/** True when `url` is (still) on `path`, ignoring a trailing slash and the query. */
export function isOnPath(url: string, path: string): boolean {
  const norm = (value: string) => new URL(value, 'http://localhost').pathname.replace(/\/$/, '') || '/';
  return norm(url) === norm(path);
}

/** The admissions queue row of one application, from a GET /admissions/applications body. */
export interface QueueRow {
  id: string;
  state: string;
}

/** Finds one application in a queue response body (the `{ success, data }` envelope or a bare page). */
export function findQueueRow(body: unknown, applicationId: string): QueueRow | undefined {
  const rows = pageRows(body);
  return rows.find((row) => row.id === applicationId);
}

function pageRows(body: unknown): QueueRow[] {
  if (typeof body !== 'object' || body === null) return [];
  const record = body as Record<string, unknown>;
  const inner = 'data' in record ? record.data : undefined;
  const list = Array.isArray(inner) ? inner : typeof inner === 'object' && inner !== null && Array.isArray((inner as Record<string, unknown>).data) ? (inner as Record<string, unknown>).data : [];
  const out: QueueRow[] = [];
  for (const item of list as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const row = item as Record<string, unknown>;
    if (typeof row.id === 'string' && typeof row.state === 'string') out.push({ id: row.id, state: row.state });
  }
  return out;
}

/**
 * Admin soft-redirect check: the staff admissions/export/transcript screens are not in the
 * administrator's route allowlist, so the page either leaves `path` or shows Access Denied.
 * The screen heading must never mount.
 */
export async function expectScreenNotReachable(page: Page, path: string, heading: RegExp): Promise<void> {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  const denied = page.getByRole('heading', { name: /access denied/i });
  await expect
    .poll(async () => !isOnPath(page.url(), path) || (await denied.count()) > 0, {
      message: `Expected ${path} to be unreachable for the administrator (moved away or Access Denied).`,
      timeout: 15_000,
    })
    .toBe(true);
  await expect(page.getByRole('heading', { name: heading })).toHaveCount(0);
}

/**
 * A screen ABSENT from this build: its route is never registered, so the portal's catch-all serves the not-found
 * page ON the typed path (pages/NotFound.tsx: "404", "Page not found"). This is the denial shape for a feature
 * whose routes are build-gated off (feature-52 OWNER-EXPORT-FILE-SUCCESSORS: exports are "absent from the
 * build"; routes/exports.routes.ts registers /exports only when VITE_FF_COHORT_EXPORTS opens the gate), as
 * opposed to a registered route that the RBAC guard turns away (expectScreenNotReachable). The screen heading
 * never mounts and the screen's own API is never asked.
 */
export async function expectRouteAbsentFromBuild(page: Page, path: string, heading: RegExp, api: RegExp): Promise<void> {
  const asked: string[] = [];
  page.on('request', (request) => {
    const requested = new URL(request.url()).pathname;
    if (requested.startsWith('/api/') && api.test(requested)) asked.push(`${request.method()} ${requested}`);
  });
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: '404', exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Page not found', { exact: true })).toBeVisible();
  expect(isOnPath(page.url(), path), 'the not-found page answers on the typed path itself').toBe(true);
  await expect(page.getByRole('heading', { name: heading })).toHaveCount(0);
  expect(asked, 'the absent screen asks the server for nothing').toEqual([]);
}

/**
 * Runs `action` and returns the JSON body of the first response whose URL path matches `pathPattern`
 * with the given method: the server's own answer behind the screen, used as the read-back.
 */
export async function serverAnswerAfter(
  page: Page,
  method: string,
  pathPattern: RegExp,
  action: () => Promise<void>,
): Promise<{ status: number; body: unknown }> {
  const matches = (response: Response) =>
    response.request().method() === method && pathPattern.test(new URL(response.url()).pathname);
  const [response] = await Promise.all([page.waitForResponse(matches, { timeout: 20_000 }), action()]);
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { status: response.status(), body };
}

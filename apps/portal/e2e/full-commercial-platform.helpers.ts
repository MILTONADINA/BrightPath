import { expect, type Page } from '@playwright/test';

/**
 * Helpers for full-commercial-platform.spec.ts (P7 #48: self-serve sign-up, subscriptions and billing,
 * platform admin, alumni). Nothing here reads, stores or replays a credential: every server read is a same-origin
 * fetch inside the page, which carries the page's own session cookie.
 */

/** The self-service sign-up URLs the portal still answers; release 1 turns them all into a redirect to /auth. */
export const SIGN_UP_PATHS = ['/signup', '/school-admin/signup', '/resume-signup'] as const;

export interface BffResult {
  status: number;
  text: string;
}

/** One BFF read from the page's own session (same-origin /api/v1). */
export async function bffRead(page: Page, path: string): Promise<BffResult> {
  return page.evaluate(async (url) => {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    return { status: response.status, text: await response.text() };
  }, `/api/v1${path}`);
}

/**
 * A protected route the signed-in principal must not be served: RBACRoute either redirects away or paints its
 * "Access Denied" screen, and in both cases the page's own heading must be absent. A heading that is present
 * means the product view was served, which is the failure.
 */
export async function expectRouteDenied(page: Page, route: string, servedHeading: RegExp): Promise<void> {
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  const denied = page.getByRole('heading', { name: /access denied/i });
  await expect
    .poll(async () => (await denied.count()) > 0 || new URL(page.url()).pathname !== route, { timeout: 15_000 })
    .toBe(true);
  await expect(page.getByRole('heading', { name: servedHeading })).toHaveCount(0);
}

/** Text that would present a free plan, a trial or a default plan nobody approved (feature 36 FR-009, FR-012). */
export const INVENTED_PLAN = /free (plan|tier|forever)|free trial|\btrial (ends|period)\b|default plan/i;

import { expect, type Page, type Request } from '@playwright/test';
import { declareListAJourney } from './list-a-gate';
import type { AuthPrincipal } from './auth-principals';

/**
 * Shared pieces of the full HR browser journeys (full-hr.spec.ts): employment (features 16/17), payroll
 * (29), recruitment (32) and staff work, time and leave (43).
 *
 * Every one of those features is OUT of FIRST_SCHOOL_PORTAL_V1 (feature-16 FR-001, feature-17 FR-005,
 * feature-29 O-29-2, feature-32 Release Status, feature-43). Two kinds of journey therefore exist:
 *
 *   denial journeys   true today. They prove the deny-by-default boundary on the local staging stack.
 *   admitted journeys declared only after an owner admits the feature: HR_ADMITTED_FLAG (an explicit
 *                     opt-in, never inferred) plus the seeded values each journey names. Without them one
 *                     NOT VERIFIED line names what is missing; an absent journey is never a passing one.
 */

/** Set to `true` only on a stack whose release profile admits HR AND whose portal was built with the payroll flag. */
export const HR_ADMITTED_FLAG = 'E2E_HR_FEATURES_ADMITTED';

/** A seeded non-secret value (process environment only: the shared fixtures file is another package's). */
export const hrSeed = (name: string): string => process.env[name] ?? '';

/** Declares an admitted-feature journey: list A prerequisites plus the explicit admission flag and its seed values. */
export function declareAdmittedHrJourney(
  title: string,
  principals: readonly AuthPrincipal[],
  seeded: Record<string, string | undefined>,
  declare: () => void
): void {
  declareListAJourney(title, principals, { [HR_ADMITTED_FLAG]: process.env[HR_ADMITTED_FLAG] === 'true' ? 'true' : '', ...seeded }, declare);
}

/** One same-origin BFF read from the page's own session (the cookie the portal itself sends). */
export async function bffGet(page: Page, path: string): Promise<{ status: number; json: unknown }> {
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

/** HR business API paths a denied screen must never call (BFF base /api/v1). */
export const HR_API_PATH = /\/api\/v1\/(payroll|recruitment|staff\/leave|staff\/work-leave|staff\/[^/]+\/(?:employment|exits)|employment)/;

/** Records every HR API request the page sends; call before navigating. */
export function recordHrRequests(page: Page): () => string[] {
  const seen: string[] = [];
  page.on('request', (request: Request) => {
    if (HR_API_PATH.test(request.url())) seen.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  return () => [...seen];
}

/**
 * The portal turns a disabled or unowned HR route away in one of three ways, and never renders the product screen:
 * the shell's own "Access Denied" or a redirect home (RBACRoute: no role capability owns the path), the neutral
 * "Not available" page (FeatureNotAvailablePage) or the payroll gate's disabled notice (PayrollGate).
 */
export async function expectHrRouteDenied(page: Page, path: string, productHeading: RegExp): Promise<void> {
  const calls = recordHrRequests(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  const denied = page
    .getByRole('heading', { name: /access denied|not available/i })
    .or(page.getByTestId('payroll-disabled'))
    .or(page.getByTestId('feature-not-available'));
  await expect
    .poll(
      async () => new URL(page.url()).pathname !== path || (await denied.count()) > 0,
      { message: `${path} neither left the route nor showed a denial`, timeout: 20_000 }
    )
    .toBe(true);
  await expect(page.getByRole('heading', { name: productHeading })).toHaveCount(0);
  expect(calls(), `${path} sent HR API requests although the feature is not admitted`).toEqual([]);
}

/** The BFF refuses the operation itself: never a 2xx, never a server fault (feature-16 FR-001: denied, not advertised). */
export async function expectHrApiRefused(page: Page, path: string): Promise<void> {
  const { status } = await bffGet(page, path);
  expect([401, 403, 404], `GET ${path} answered ${status}`).toContain(status);
}

/** An exact decimal wire value: a JSON string, never a number (Decimal serialises to a string). */
export function expectDecimalString(value: unknown, exact?: string): void {
  expect(typeof value, `money/day value ${String(value)} is not a JSON string`).toBe('string');
  expect(value as string).toMatch(/^-?\d+(\.\d+)?$/);
  if (exact !== undefined) expect(value).toBe(exact);
}

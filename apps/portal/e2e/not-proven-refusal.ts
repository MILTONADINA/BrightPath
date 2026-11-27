import { expect, type Page } from '@playwright/test';
import { bffRead, errorCodeOf, type BffRead } from './full-school-ops-a-helpers';

/**
 * The refusal a NOT_PROVEN journey proves on the first-school profile (FIRST_SCHOOL_PORTAL_V1), in two halves:
 *
 *   what the user sees  the portal's route table (hooks/useCapabilities/roles-*.ts, capabilityRouteOwnsPath) gives the
 *                       path no owner for the principal's label, so ProtectedRoute logs the `route_access` denial and
 *                       sends the user to the home route of their label (useCapabilities.ts getHomeRoute); the screen
 *                       the journey would prove never renders. docs/release/P7_ROUTE_ACCESS_FINDINGS.md pins each path.
 *   what the server says the operation itself is refused; presentation is never authority.
 *
 * A NOT_PROVEN title says the success path is not proven; these helpers assert the one refusal the spec and the
 * findings name, never "any of several outcomes".
 */

/** getHomeRoute for the `admin` / `school_admin` label. */
export const ADMIN_HOME = '/admin/dashboard';
/** getHomeRoute for the `teacher` label. */
export const TEACHER_HOME = '/teacher/home';

/** The user opens `route` and lands on `home`; the product screen (its heading) never renders. */
export async function expectSentHome(page: Page, route: string, home: string, productHeading: RegExp): Promise<void> {
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await expect
    .poll(() => new URL(page.url()).pathname, {
      message: `${route} has no route owner for this label, so the portal must send the user to ${home}`,
      timeout: 20_000,
    })
    .toBe(home);
  await expect(page.getByRole('heading', { name: productHeading })).toHaveCount(0);
}

/**
 * The single registered disabled-operation response (feature-29 O-53-4, the response full-hr-denial.ts asserts):
 * RELEASE.OPERATION.DISABLED, or the RELEASE.AUTHORITY.UNAVAILABLE containment of a release-restricted runtime
 * (ReleaseAdmissionGuard / IctReleaseGuard); clients discriminate by code.
 */
export const RELEASE_DISABLED_CODES = ['RELEASE.OPERATION.DISABLED', 'RELEASE.AUTHORITY.UNAVAILABLE', 'RELEASE_AUTHORITY_UNAVAILABLE'];

/** Each registered disabled code has exactly one status (O-53-4: 404 disabled, 503 authority unavailable). */
const RELEASE_DISABLED_STATUS: Readonly<Record<string, number>> = {
  'RELEASE.OPERATION.DISABLED': 404,
  'RELEASE.AUTHORITY.UNAVAILABLE': 503,
  RELEASE_AUTHORITY_UNAVAILABLE: 503,
};

/**
 * The server answers `path` with the registered disabled response, never data. This is the answer the feature specs
 * name for an operation no profile admits ("disabled and denied at the server"). A runtime whose release gate only
 * REPORTS an unlisted binding (ReleaseOperationGuard outside the release artifact) serves the read instead; that
 * runtime then fails this assertion, which is the finding, not a reason to accept the served read.
 */
export async function expectReleaseDisabled(page: Page, path: string): Promise<BffRead> {
  const read = await bffRead(page, path);
  const code = errorCodeOf(read.json);
  expect(RELEASE_DISABLED_CODES, `GET ${path} answered ${read.status} ${code ?? '(no code)'}`).toContain(code);
  expect(read.status, `GET ${path} answered ${read.status} ${code ?? '(no code)'}`).toBe(RELEASE_DISABLED_STATUS[code ?? '']);
  return read;
}

/** The server refuses `path` with exactly `status` (and `code` when the refusal carries one); no data is returned. */
export async function expectRefused(page: Page, path: string, status: number, code?: string): Promise<BffRead> {
  const read = await bffRead(page, path);
  const got = errorCodeOf(read.json);
  expect(read.status, `GET ${path} answered ${read.status} ${got ?? '(no code)'}`).toBe(status);
  if (code !== undefined) expect(got, `GET ${path} refusal code`).toBe(code);
  return read;
}

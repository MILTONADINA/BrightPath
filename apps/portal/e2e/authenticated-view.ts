import { expect, type Page } from '@playwright/test';
import { shellReadEvidence, type ReadEvidence } from './shell-read-evidence';
import { recoveryWait, THROTTLE_REREADS } from './throttle-pacing';

export function isExpectedProtectedPath(currentUrl: string, expectedPath: string): boolean {
  const actual = new URL(currentUrl, 'http://localhost').pathname.replace(/\/$/, '') || '/';
  const expected = new URL(expectedPath, 'http://localhost').pathname.replace(/\/$/, '') || '/';
  return actual === expected;
}

export async function expectAuthenticatedView(
  page: Page,
  expectedPath: string,
  heading: RegExp,
): Promise<void> {
  await expectViewOnPath(page, expectedPath, heading, shellReadEvidence(page));
}

async function expectViewOnPath(
  page: Page,
  expectedPath: string,
  heading: RegExp,
  failures: ReadEvidence,
): Promise<void> {
  await expect
    .poll(() => isExpectedProtectedPath(page.url(), expectedPath), {
      message:
        `Expected authenticated navigation to remain on ${expectedPath}; ` +
        `a redirect or access-denied route means the product view was not exercised.`,
      timeout: 15_000,
    })
    .toBe(true);
  await retryUnverifiedSetup(page, heading, failures);
  await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible({
    timeout: 15_000,
  });
}

/**
 * A read behind the shell can answer 429 on a fast host (run-192328: /auth/roles), and the shell then shows
 * "Unable to verify account setup" with a Retry button instead of the view. A person waits the server's stated
 * Retry-After and presses Retry; so does the harness, at most THROTTLE_REREADS times, each wait within the cap of
 * throttle-pacing.ts. The decision rests only on the GET /users/me/profile and GET /auth/roles answers of the
 * current document (shell-read-evidence.ts): unrelated requests and mutations never authorise or veto a retry.
 * Only an OBSERVED 429 on those reads is retried: a non-429 or uncorrelated failure, or a wait above the cap,
 * fails visibly with no click, so a broken product is never retried into a pass. It changes no limit.
 */
async function retryUnverifiedSetup(page: Page, heading: RegExp, failures: ReadEvidence): Promise<void> {
  const view = page.getByRole('heading', { name: heading }).first();
  const unverified = page.getByText('Unable to verify account setup');
  for (let attempt = 0; attempt < THROTTLE_REREADS; attempt += 1) {
    const shown = await view
      .or(unverified)
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 })
      .then(() => true, () => false);
    if (!shown || (await view.isVisible()) || !(await unverified.isVisible())) return;
    const decision = recoveryWait(failures.blocking(), attempt);
    if (!decision.retry) {
      throw new Error(`Shell recovery stopped: "Unable to verify account setup" shown and ${decision.message}.`);
    }
    await page.waitForTimeout(decision.waitMs);
    failures.reset();
    await page.getByRole('button', { name: 'Retry' }).first().click();
  }
}

export function realPageErrors(errors: string[]): string[] {
  return errors.filter(
    (error) =>
      !error.includes('ResizeObserver') &&
      !error.includes('Loading chunk') &&
      !error.includes('Failed to fetch') &&
      !error.includes('NetworkError') &&
      !error.includes('AbortError'),
  );
}

import { expect, type Page } from '@playwright/test';
import { THROTTLE_REREADS, throttlePauseMs } from './throttle-pacing';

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
  await expect
    .poll(() => isExpectedProtectedPath(page.url(), expectedPath), {
      message:
        `Expected authenticated navigation to remain on ${expectedPath}; ` +
        `a redirect or access-denied route means the product view was not exercised.`,
      timeout: 15_000,
    })
    .toBe(true);
  await retryUnverifiedSetup(page, heading);
  await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible({
    timeout: 15_000,
  });
}

/**
 * A read behind the shell can answer 429 on a fast host (run-192328: /auth/roles), and the shell then shows
 * "Unable to verify account setup" with a Retry button instead of the view. A person waits and presses Retry; so
 * does the harness, a bounded number of times, after the pause of throttle-pacing.ts. A persistent failure still
 * fails the heading assertion that follows. It reads nothing about the account and changes no limit.
 */
async function retryUnverifiedSetup(page: Page, heading: RegExp): Promise<void> {
  const view = page.getByRole('heading', { name: heading }).first();
  const unverified = page.getByText('Unable to verify account setup');
  for (let attempt = 0; attempt < THROTTLE_REREADS; attempt += 1) {
    const shown = await view
      .or(unverified)
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 })
      .then(() => true, () => false);
    if (!shown || (await view.isVisible()) || !(await unverified.isVisible())) return;
    await page.waitForTimeout(throttlePauseMs(null, attempt));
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

import { expect, type Page, type Response } from '@playwright/test';
import { recoveryWait, THROTTLE_REREADS, type ObservedReadFailure } from './throttle-pacing';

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
  const failures = observeReadFailures(page);
  try {
    await expectViewOnPath(page, expectedPath, heading, failures);
  } finally {
    failures.stop();
  }
}

async function expectViewOnPath(
  page: Page,
  expectedPath: string,
  heading: RegExp,
  failures: ReadFailures,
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

interface ReadFailures {
  last: () => ObservedReadFailure | null;
  clear: () => void;
  stop: () => void;
}

/** Records the latest failing (status >= 400) API read, with its Retry-After, from before the shell renders. */
function observeReadFailures(page: Page): ReadFailures {
  let failure: ObservedReadFailure | null = null;
  const onResponse = (response: Response): void => {
    if (response.status() < 400 || !new URL(response.url()).pathname.startsWith('/api/')) return;
    failure = { status: response.status(), retryAfter: response.headers()['retry-after'] ?? null };
  };
  page.on('response', onResponse);
  return { last: () => failure, clear: () => { failure = null; }, stop: () => { page.off('response', onResponse); } };
}

/**
 * A read behind the shell can answer 429 on a fast host (run-192328: /auth/roles), and the shell then shows
 * "Unable to verify account setup" with a Retry button instead of the view. A person waits the server's stated
 * Retry-After and presses Retry; so does the harness, at most THROTTLE_REREADS times, each wait within the cap of
 * throttle-pacing.ts. Only an OBSERVED 429 is retried: a non-429 or unobserved failure, or a wait above the cap,
 * fails visibly with no click, so a broken product is never retried into a pass. It changes no limit.
 */
async function retryUnverifiedSetup(page: Page, heading: RegExp, failures: ReadFailures): Promise<void> {
  const view = page.getByRole('heading', { name: heading }).first();
  const unverified = page.getByText('Unable to verify account setup');
  for (let attempt = 0; attempt < THROTTLE_REREADS; attempt += 1) {
    const shown = await view
      .or(unverified)
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 })
      .then(() => true, () => false);
    if (!shown || (await view.isVisible()) || !(await unverified.isVisible())) return;
    const decision = recoveryWait(failures.last(), attempt);
    if (!decision.retry) {
      throw new Error(`Shell recovery stopped: "Unable to verify account setup" shown and ${decision.message}.`);
    }
    await page.waitForTimeout(decision.waitMs);
    failures.clear();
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

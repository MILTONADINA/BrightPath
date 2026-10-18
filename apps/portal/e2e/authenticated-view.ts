import { expect, type Page } from '@playwright/test';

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
  await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible({
    timeout: 15_000,
  });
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

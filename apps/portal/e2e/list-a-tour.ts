import type { Page } from '@playwright/test';

/**
 * The in-app onboarding tours (src/components/onboarding/TourProvider.tsx)
 * auto-start about 800 ms after a first visit to a route under their prefix
 * (/dashboard, /attendance, /grades) for a user who has not finished or
 * skipped them; completion is kept per user in this browser's localStorage,
 * so every fresh Playwright context sees them. Their backdrop covers the page.
 * A list A journey dismisses the tour the way a user would: it presses the
 * tour's "Skip tour" button whenever the tour shows up during an action.
 */
const handled = new WeakSet<Page>();

/** Idempotent per page: a helper that navigates may call it before every visit. */
export async function skipToursLikeAUser(page: Page) {
  if (handled.has(page)) return;
  handled.add(page);
  await page.addLocatorHandler(page.getByRole('button', { name: 'Skip tour' }), async (skip) => {
    await skip.click();
  });
}

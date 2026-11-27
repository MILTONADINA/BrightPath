import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journey: school audit search (feature 37
 * US-37.1). The admin first performs one protected mutation through the UI (an
 * attendance policy DRAFT, which never changes the published policy), then
 * finds audit facts of that window through the audit search screen. Metadata
 * only: the screen never shows record contents. Synthetic data only.
 *
 * Not a spec file, for the sign-in budget: the backend charges a durable
 * password-login budget per SUBMITTED identifier (FR-002/FR-006, 5 per 900 s)
 * and Playwright starts a fresh worker process — hence a fresh browser and a
 * fresh sign-in — for every spec file. This journey is the shared school
 * administrator's second attendance-policy journey, so
 * list-a-attendance.spec.ts declares it after its own attendance journeys: the
 * administrator's attendance and audit work then costs ONE sign-in instead of
 * one per file, which keeps every principal inside the budget of a single run.
 */
const pad = (value: number) => String(value).padStart(2, '0');
/** `YYYY-MM-DDTHH:mm` in the local zone, the value a datetime-local input takes. */
const localInput = (at: Date) =>
  `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;

/** Declares the audit search journey (called by list-a-attendance.spec.ts). */
export function declareAuditSearchJourney(): void {
  declareListAJourney('audit search', ['admin'], {}, () =>
    test.describe('list A audit journeys', () => {
      test('BP-AUDIT-SEARCH-001 (reads BP-AUDIT-WRITE-001 facts): a protected mutation made in the portal is findable in the school audit search', async ({
        adminPage: page,
      }) => {
        const from = new Date(Date.now() - 2 * 60_000);
        await skipToursLikeAUser(page);

        await page.goto('/attendance/policy', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/attendance/policy', /attendance policy/i);
        await page.getByLabel('Configured sessions').fill(`e2e-audit-${Date.now().toString(36)}`);
        await page.getByRole('checkbox', { name: 'Present' }).check();
        await page.getByRole('button', { name: 'Save draft' }).click();
        await expect(
          page.getByRole('alert').filter({ hasText: /Draft version \d+ saved/ })
        ).toBeVisible({ timeout: 15_000 });

        await page.goto('/admin/audit-search', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/admin/audit-search', /audit search/i);
        const filters = page.getByRole('search', { name: 'Audit search filters' });
        await filters.getByLabel('From').fill(localInput(from));
        await filters.getByRole('button', { name: 'Search', exact: true }).click();

        await expect(page.getByTestId('state-empty')).toHaveCount(0, { timeout: 15_000 });
        const facts = page.getByRole('table', { name: 'Audit facts' });
        await expect(facts).toBeVisible({ timeout: 15_000 });
        // Header row plus at least one fact written since `from`.
        expect(await facts.getByRole('row').count()).toBeGreaterThan(1);
      });
    })
  );
}

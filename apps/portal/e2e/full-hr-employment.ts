import { test, expect } from './auth.fixture';
import { skipToursLikeAUser } from './list-a-tour';
import { declareAdmittedHrJourney } from './full-hr-support';

/**
 * Admitted protected-employment journey (feature 16, US-16.1): a staff member reports a complaint and finds its status
 * under "My concerns". Declared only when the stack admits the feature-16 operations (full-hr-support.ts); every
 * operation is denied in FIRST_SCHOOL_PORTAL_V1 (FR-001).
 *
 * The complaint reference carries a run marker and no personal data (the form refuses emails, phone and id numbers).
 *
 * NOT_PROVEN: BP-EMPLOYMENT-CASE-ROLES-001 the case workspace (/employment/cases/:caseId) and the exit checklist need
 * seeded case roles and a transition owned by a named case handler; no seed row or principal exists, and the handler
 * versus reporter separation has no decided fixture.
 * NOT_PROVEN: BP-EMPLOYMENT-IDENTITY-LINK-001 / BP-EMPLOYMENT-TERMS-001 (feature 17) need an employment relationship
 * and terms version seeded for a staff member; the portal screens that edit them are not routed (no route owns them).
 */
const RUN = Date.now().toString(36).toUpperCase();

/** Declares the employment journey (called by full-hr.spec.ts). */
export function declareEmploymentJourney(): void {
  declareAdmittedHrJourney('employment concern report', ['teacher'], {}, () =>
    test.describe('full HR employment journeys', () => {
      test('BP-EMPLOYMENT-COMPLAINT-001 (US-16.1): the teacher reports a complaint, the server answers with a status, and My concerns lists it', async ({
        teacherPage: page,
      }) => {
        await skipToursLikeAUser(page);
        await page.goto('/employment/my-concerns', { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name: 'My concerns', exact: true })).toBeVisible({ timeout: 20_000 });
        await page.goto('/employment/report-concern', { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name: 'Report a concern', exact: true })).toBeVisible({ timeout: 20_000 });
        await page.getByRole('radio', { name: /^Complaint\./ }).check();
        await page.getByRole('radio', { name: 'How I have been treated at work' }).check();
        await page.getByLabel('Your reference').fill(`E2E-${RUN} room 4`);

        const sent = page.waitForResponse((r) => r.request().method() === 'POST' && /\/staff\/employment-complaints$/.test(r.url()));
        await page.getByRole('button', { name: 'Send', exact: true }).click();
        expect((await sent).status()).toBeLessThan(300);
        await expect(page.getByRole('heading', { name: 'Your complaint was received' })).toBeVisible({ timeout: 20_000 });

        await page.getByRole('link', { name: 'My concerns' }).click();
        await expect(page.getByRole('heading', { name: 'Complaints', exact: true })).toBeVisible();
        await expect(page.getByRole('list', { name: 'Complaints' }).getByRole('listitem').first()).toBeVisible({ timeout: 15_000 });
      });
    })
  );
  console.warn('NOT_PROVEN: BP-EMPLOYMENT-CASE-ROLES-001: no seeded case roles or handler principal; reporter/handler separation has no decided fixture.');
  console.warn('NOT_PROVEN: BP-EMPLOYMENT-TERMS-001: no employment relationship or terms version is seeded and no portal route owns the editor.');
}

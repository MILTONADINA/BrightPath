import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { declareOpsBJourney, opsBFixture } from './full-school-ops-b-gate';
import type { Page } from '@playwright/test';

/**
 * Transport (feature 38): route versions and seat assignment. Boarding, alighting and incident
 * recording belong to the driver's native flow and are not portal journeys.
 * Copy comes from src/pages/transport and src/lib/api/transport/custody-actions.ts
 * (ASSIGNMENT_REFUSAL_TEXT).
 *
 * The seat assignment tests give a consent reference as free text; whether a guardian custody
 * or transport consent exists on record is the server's decision (US-38.3), so the refusal
 * journey names a seeded learner that has none.
 */
const DRAFT_ROUTE = opsBFixture('E2E_TRANSPORT_DRAFT_ROUTE_NAME');
const TRIP = opsBFixture('E2E_TRANSPORT_TRIP_PURPOSE');
const LEARNER = opsBFixture('E2E_TRANSPORT_LEARNER_ADMISSION');
const NO_CONSENT_LEARNER = opsBFixture('E2E_TRANSPORT_NOCONSENT_ADMISSION');
const RUN = Date.now().toString(36).toUpperCase();

export function declareTransportJourneys(): void {
  declareOpsBJourney('transport route', {}, () =>
    test.describe('school operations B: transport route', () => {
      test('BP-TRANSPORT-ROUTE-001: the administrator adds a route; it reads back in the route list and has no published version and no rider', async ({
        seededAdminPage: page,
      }) => {
        const name = `E2E Route ${RUN}`;
        await page.goto('/transport/routes', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/transport/routes', /^transport management$/i);

        await page.getByRole('button', { name: 'Add Route' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByText('Route Name', { exact: true }).locator('xpath=following::input[1]').fill(name);
        await dialog.getByRole('button', { name: 'Add', exact: true }).click();
        await expect(dialog).toBeHidden({ timeout: 15_000 });

        const row = page.getByRole('row').filter({ hasText: name });
        await expect(row).toBeVisible({ timeout: 15_000 });
        await row.getByRole('button', { name: 'Versions' }).click();
        const versions = page.getByRole('dialog', { name: `Route versions: ${name}` });
        await expect(versions.getByText('This route has not been published.')).toBeVisible({ timeout: 15_000 });
        await expect(versions.getByText('Trips already assigned keep the version they were assigned.')).toBeVisible();
      });
    })
  );

  declareOpsBJourney('transport route publication', { E2E_TRANSPORT_DRAFT_ROUTE_NAME: DRAFT_ROUTE }, () =>
    test.describe('school operations B: transport route publication', () => {
      test('BP-TRANSPORT-ROUTE-001: publishing a draft adds one immutable version at the top of the history; the draft itself shows stops and times and no learner', async ({
        seededAdminPage: page,
      }) => {
        await page.goto('/transport/routes', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/transport/routes', /^transport management$/i);
        await page.getByRole('row').filter({ hasText: DRAFT_ROUTE }).getByRole('button', { name: 'Versions' }).click();

        const dialog = page.getByRole('dialog', { name: `Route versions: ${DRAFT_ROUTE}` });
        const draft = dialog.getByTestId('route-draft');
        await expect(draft).toBeVisible({ timeout: 15_000 });
        await expect(draft.getByText('A draft shows stops and times only. It shows no learner and enrolls no rider.')).toBeVisible();
        const history = dialog.getByTestId('route-history');
        const before = await history.locator('[data-testid^="route-version-"]').count();

        await dialog.getByRole('button', { name: 'Publish new version' }).click();
        await expect(history.locator('[data-testid^="route-version-"]')).toHaveCount(before + 1, { timeout: 15_000 });
        await expect(history.getByText(new RegExp(`^Version ${before + 1}, published `))).toBeVisible();
      });
    })
  );

  declareOpsBJourney(
    'transport seat assignment',
    { E2E_TRANSPORT_TRIP_PURPOSE: TRIP, E2E_TRANSPORT_LEARNER_ADMISSION: LEARNER },
    () =>
      test.describe('school operations B: transport seat assignment', () => {
        test('BP-TRANSPORT-ASSIGN-001: the officer assigns a learner with consent on record to a trip with a free seat; the seat is an assignment, not boarding', async ({
          seededAdminPage: page,
        }) => {
          const dialog = await openAssignDialog(page);
          await chooseOption(dialog, 'Trip', TRIP);
          await chooseOption(dialog, 'Learner', `(${LEARNER})`);
          await dialog.getByLabel('Consent reference').fill(`E2E-CONSENT-${RUN}`);
          await dialog.getByRole('button', { name: 'Assign seat' }).click();
          await expect(dialog.getByTestId('assignment-confirmed')).toHaveText(
            'Seat assigned. An assignment is not boarding; the driver records boarding on the trip.',
            { timeout: 20_000 }
          );
        });
      })
  );

  declareOpsBJourney(
    'transport seat refusal',
    { E2E_TRANSPORT_TRIP_PURPOSE: TRIP, E2E_TRANSPORT_NOCONSENT_ADMISSION: NO_CONSENT_LEARNER },
    () =>
      test.describe('school operations B: transport seat refusal', () => {
        test('BP-TRANSPORT-ASSIGN-001: a learner whose guardian custody or transport consent is not on record is refused with "Not assigned" and no seat is shown as assigned', async ({
          seededAdminPage: page,
        }) => {
          const dialog = await openAssignDialog(page);
          await chooseOption(dialog, 'Trip', TRIP);
          await chooseOption(dialog, 'Learner', `(${NO_CONSENT_LEARNER})`);
          await dialog.getByLabel('Consent reference').fill(`E2E-NOCONSENT-${RUN}`);
          await dialog.getByRole('button', { name: 'Assign seat' }).click();
          await expect(dialog.getByTestId('assignment-refusal')).toHaveText(
            'Not assigned: the guardian custody or transport consent on record is missing.',
            { timeout: 20_000 }
          );
          await expect(dialog.getByTestId('assignment-confirmed')).toHaveCount(0);
        });
      })
  );
}

async function openAssignDialog(page: Page) {
  await page.goto('/transport/custody', { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, '/transport/custody', /^transport custody$/i);
  await page.getByRole('button', { name: 'Assign learner' }).click();
  const dialog = page.getByRole('dialog', { name: 'Assign a learner to a trip' });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Picks the native option whose text contains `text` (the seeded trip purpose or learner admission number). */
async function chooseOption(dialog: ReturnType<Page['getByRole']>, label: string, text: string): Promise<void> {
  const select = dialog.getByLabel(label, { exact: true });
  const option = select.locator('option', { hasText: text }).first();
  await expect(option).toBeAttached({ timeout: 15_000 });
  const value = await option.getAttribute('value');
  expect(value, `no ${label} option contains ${text}`).toBeTruthy();
  await select.selectOption(value as string);
}

import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys: the school's grading policy version
 * (BP-ASSESSMENT-POLICY-001, list A row 20) and an assessment definition bound
 * to it (BP-ASSESSMENT-DEFINE-001, row 29). Behaviour: features/
 * feature-02-academic-structure.md FR-001 and FR-002. Both operations are held
 * by school_administrator only (backend first-school-role.catalogue.ts), so
 * both journeys run as the shared `admin` principal.
 *
 * Every test drives the real portal screen and asserts the screen's own answer
 * read back from the server. Nothing here calls the API directly to fake a step.
 *
 * Portal reachability (presentation only; the backend authorizes every call):
 * /academic/assessment-policies and /academic/assessment-definitions are admin
 * routes (roles-admin.ts) and are bound to their operations for a grant-only
 * administrator (navOperationBindings.ts).
 *
 * Every request each screen sends was re-checked against backend/openapi.json
 * on this tree: the policy screen lists GET /academic/assessment-policies
 * (organization_id, limit) and publishes POST /academic/assessment-policies or
 * supersedes POST /academic/assessment-policies/:id/supersede with
 * base_version, each with an Idempotency-Key and the body's intent_id; the
 * definition screen reads its pickers from GET
 * /academic/assessment-assignments/school when the projection admits
 * BP-ASSESSMENT-DEFINE-001 (the caller's own assignment route is role-gated to
 * teaching labels), the responsible people from GET
 * /academic/assessment-assignments/holders, defines POST /academic/assessments
 * and lists GET /academic/assessments (organization_id, period_id, limit).
 *
 * Synthetic data only. The component key is unique to the run, so a rerun never
 * collides (409 COLLISION) with an earlier run's definition. Each run publishes
 * one new policy version: the first run publishes version 1; every later run
 * supersedes the current version with an effective date one day after it
 * (FR-001: a successor starts strictly after the current version). Grades made
 * under an earlier version keep it (feature-02 FR-001).
 *
 * Not a spec file, for the sign-in budget: harness.check.ts allows at most three
 * list A spec files to sign the shared administrator in (FR-002/FR-006, 5
 * sign-ins per identifier per 900 s, one fresh sign-in per spec file), and three
 * already do. list-a-learners.spec.ts declares these journeys after its own, so
 * the administrator's academic-record work costs no extra sign-in.
 */
const RUN = Date.now().toString(36).toLowerCase();
const COMPONENT = `e2e_${RUN}`;
const MAX_SCORE = '20';
const UNIT = 'marks';
const WEIGHT = '100';

/**
 * Seeded non-secret names of deploy/selfhost/seed/synthetic-seed.sql (step 5b):
 * class_subjects bp_uuid(20, 1) teaches subject bp_uuid(19, 1) "Mathematics" to
 * class bp_uuid(5, 1) "Synthetic Grade 7 A" in term bp_uuid(18, 1)
 * "Synthetic Term 1", held by the seeded teacher. Stable across a rerun.
 */
const SEEDED = {
  pair: 'Mathematics - Synthetic Grade 7 A',
  period: 'Synthetic Term 1',
} as const;

/** Opens one assessment screen as the signed-in principal and asserts the product view. */
async function openAssessmentScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

/** Picks one option of an MUI select (TextField select) by its accessible name. */
async function choose(page: Page, label: string, option: string | RegExp): Promise<void> {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option }).first().click();
}

/**
 * A refusal of these screens: their error alert carries the visible copy of
 * assessment-screen-shared.ts REFUSAL_COPY or refusalMessage (codes are never shown).
 */
const refusal = (page: Page) =>
  page.getByRole('alert').filter({
    hasText: /not saved|permission|changed|clashes|overlap|must be|Enter |Choose |no treatment|no subject/,
  });

/** The calendar day after `iso` (YYYY-MM-DD), computed in UTC so no zone shifts it. */
function nextDay(iso: string): string {
  const at = new Date(`${iso}T00:00:00.000Z`);
  at.setUTCDate(at.getUTCDate() + 1);
  return at.toISOString().slice(0, 10);
}

/** The effective date this run publishes; the definition journey dates its assessment on it. */
let effectiveFrom = '';

function requireEffectiveFrom(): string {
  expect(effectiveFrom, 'the grading policy journey published no version').toMatch(/^\d{4}-\d{2}-\d{2}$/);
  return effectiveFrom;
}

/** Declares the assessment policy and definition journeys (called by list-a-learners.spec.ts). */
export function declareAssessmentJourneys(): void {
  declareListAJourney('assessment policy and definition', ['admin'], {}, () =>
    test.describe('list A assessment journeys', () => {
      test.describe.configure({ mode: 'serial' });

      test('BP-ASSESSMENT-POLICY-001: the school administrator publishes a grading policy version with exact decimal weights, a named rounding rule and an explicit treatment for every status; it reads back as the one current version', async ({
        adminPage: page,
      }) => {
        await openAssessmentScreen(page, '/academic/assessment-policies', /grading policy/i);
        const form = page.getByRole('heading', { level: 2, name: /^Publish (the first version|version \d+)$/ });
        await expect(form).toBeVisible({ timeout: 15_000 });

        const versions = page.getByRole('table', { name: 'Grading policy versions' });
        const currentRow = versions.getByRole('row').filter({ hasText: '(current)' });
        const superseding = (await versions.count()) > 0 && (await currentRow.count()) > 0;
        let nextVersion = 1;
        if (superseding) {
          await expect(currentRow).toHaveCount(1);
          const cells = currentRow.getByRole('cell');
          const priorVersion = Number.parseInt(((await cells.nth(0).textContent()) ?? '').trim(), 10);
          const priorFrom = ((await cells.nth(1).textContent()) ?? '').trim();
          expect(priorFrom, 'the current version shows no effective date').toMatch(/^\d{4}-\d{2}-\d{2}$/);
          nextVersion = priorVersion + 1;
          effectiveFrom = nextDay(priorFrom);
          await expect(form).toHaveText(`Publish version ${nextVersion}`);
        } else {
          effectiveFrom = new Date().toISOString().slice(0, 10);
          await expect(form).toHaveText('Publish the first version');
        }

        await page.getByLabel('Effective from').fill(effectiveFrom);
        await choose(page, 'Rounding policy', 'HALF_UP_2DP');
        await page.getByLabel('Required weight total').fill('100');
        // Exact: the row's "Remove component 1" button carries the same words.
        await page.getByLabel('Component 1', { exact: true }).fill(COMPONENT);
        await page.getByLabel('Weight 1 (percentage points)').fill(WEIGHT);
        // FR-001: missing, absent, exempt, accommodated and not-assessed work each need an explicit treatment.
        for (const status of ['Absent', 'Exempt', 'Accommodated', 'Not assessed']) {
          await choose(page, `${status} work`, 'Excluded from the total');
        }

        if (superseding) {
          await page.getByRole('button', { name: 'Review new version' }).click();
          const dialog = page.getByRole('dialog', { name: 'Supersede the grading policy?' });
          await expect(dialog).toContainText('Grades already made keep the version they were made under.');
          await dialog.getByRole('button', { name: 'Publish new version' }).click();
        } else {
          await page.getByRole('button', { name: 'Publish policy' }).click();
        }

        await expect(page.getByRole('status').filter({ hasText: 'Grading policy saved.' })).toBeVisible({
          timeout: 15_000,
        });
        await expect(refusal(page)).toHaveCount(0);
        // Read back from the server: exactly one current version, this run's, with the exact decimal weight.
        const current = versions.getByRole('row').filter({ hasText: '(current)' });
        await expect(current).toHaveCount(1, { timeout: 15_000 });
        await expect(current).toContainText(`${nextVersion} (current)`);
        await expect(current).toContainText(effectiveFrom);
        await expect(current).toContainText('HALF_UP_2DP');
        await expect(current).toContainText(`${COMPONENT}: ${WEIGHT}`);
        // The superseded version is kept, closed rather than edited.
        if (superseding) {
          const prior = page.getByRole('cell', { name: String(nextVersion - 1), exact: true });
          await expect(versions.getByRole('row').filter({ has: prior })).toHaveCount(1);
        }
        await expect(page.getByRole('heading', { level: 2, name: `Publish version ${nextVersion + 1}` })).toBeVisible();
      });

      test('BP-ASSESSMENT-DEFINE-001: the school administrator defines an assessment for a seeded subject, cohort and period bound to the current policy version, with its maximum, unit, weight, date and a responsible teacher; it reads back as version 1', async ({
        adminPage: page,
      }) => {
        const date = requireEffectiveFrom();
        await openAssessmentScreen(page, '/academic/assessment-definitions', /define an assessment/i);
        const define = page.getByRole('form', { name: 'Define assessment' });
        await expect(
          define,
          'no subject/cohort assignment or no current grading policy is offered to the administrator',
        ).toBeVisible({ timeout: 15_000 });

        await choose(page, 'Subject and cohort', SEEDED.pair);
        await choose(page, 'Academic period', SEEDED.period);
        await define.getByLabel('Component', { exact: true }).fill(COMPONENT);
        // Only the current version is offered: the definition binds to it (FR-002, POLICY_STALE otherwise).
        await page.getByRole('combobox', { name: 'Grading policy version' }).click();
        await expect(page.getByRole('option')).toHaveCount(1);
        await page.getByRole('option').first().click();
        await define.getByLabel('Maximum score').fill(MAX_SCORE);
        await define.getByLabel('Unit', { exact: true }).fill(UNIT);
        await define.getByLabel('Weight (percentage points)').fill(WEIGHT);
        await define.getByLabel('Assessment date').fill(date);
        // Responsible people are only the live holders of this subject, cohort and period.
        const people = page.getByRole('combobox', { name: 'Responsible people' });
        await expect(people).toBeEnabled({ timeout: 15_000 });
        await people.click();
        const holder = page.getByRole('option').first();
        await expect(holder, 'the seeded subject/cohort/period has no live holder').toBeVisible({ timeout: 15_000 });
        await holder.click();
        await page.keyboard.press('Escape');
        await define.getByRole('button', { name: 'Save assessment' }).click();

        await expect(page.getByRole('status').filter({ hasText: 'Assessment defined.' })).toBeVisible({
          timeout: 15_000,
        });
        await expect(refusal(page)).toHaveCount(0);

        // Read back from the server: the period's definitions list this run's assessment as version 1.
        await choose(page, 'Show assessments for period', SEEDED.period);
        const table = page.getByRole('table', { name: 'Assessments' });
        await expect(table).toBeVisible({ timeout: 15_000 });
        const row = table.getByRole('row').filter({ hasText: COMPONENT });
        await expect(row).toHaveCount(1);
        const cells = row.getByRole('cell');
        await expect(cells.nth(1)).toHaveText('1');
        // feature-02 UX table: numeric display is the exact decimal string from the
        // wire (@db.Decimal keeps its scale, e.g. "20.0000"), so match the value
        // at any scale rather than a rounded rendering.
        await expect(cells.nth(2)).toHaveText(new RegExp(`^${MAX_SCORE}(\\.0+)? ${UNIT}$`));
        await expect(cells.nth(3)).toHaveText(new RegExp(`^${WEIGHT}(\\.0+)?$`));
        await expect(cells.nth(4)).toHaveText(date);
      });
    })
  );
}

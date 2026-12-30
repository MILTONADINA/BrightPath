import { randomUUID } from 'node:crypto';
import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import { bffPostJson, sessionOf } from './list-p3-bff';
import { journeyRecord, journeyUuid, requireMembership } from './enrolment-journey-evidence';

interface PublishedPlacementTarget {
  cohortName: string;
  cohortVersionId: string;
  calendarVersionId: string;
}

/**
 * Declared inside the academic setup serial group of list-a-learners.spec.ts: its own published
 * calendar/cohort, a fresh learner and fresh prerequisite/placement intents on every run. No consumed seed row.
 * The published synthetic policy (e2e-principals-p7.sql:204-226) admits EXISTING_LEARNER_RECORD.
 * There is no portal placement form or membership GET. The two placement commands therefore use the real
 * browser BFF/CSRF helper, NOT a provider/DB call. Durable same-intent POST replay re-reads the membership
 * (enrolment-create.service.ts:43-48); prerequisite replay independently proves its consumption.
 */
export function declareEnrolmentCreationJourney(target: () => PublishedPlacementTarget): void {
  test('BP-ENROLMENT-CREATE-001: an administrator authorizes a prerequisite for a fresh learner, places it in this run\'s published cohort and reads the same active membership back by durable intent replay', async ({
    adminPage: page,
  }) => {
    // Keep the original work budget plus the full long-tier read windows.
    test.setTimeout(480_000);
    const placement = target();
    const run = randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase();
    const number = `E2E-PLACE-${run}`;
    const effectiveFrom = new Date().toISOString().slice(0, 10);
    await skipToursLikeAUser(page);
    // The setup group has just exercised many shell reads. Let its entire
    // 60 s long-tier window expire on THIS session before the new document's
    // initial status read; never replace a throttled session with a login.
    await page.waitForTimeout(60_000);
    await page.goto('/students/onboard', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(page, '/students/onboard', /add one learner/i);
    await page.getByLabel('Learner number').fill(number);
    await page.getByLabel('First name').fill('E2E');
    await page.getByLabel('Last name').fill(`Placement${run}`);
    await page.getByLabel('Class').selectOption({ label: placement.cohortName });
    await page.getByLabel('Start date').fill(effectiveFrom);
    await page.getByRole('button', { name: 'Check details' }).click();
    const outcome = page.getByTestId('learner-onboard-outcome');
    await expect(outcome).toContainText('The details passed every check. Nothing has been saved yet.', { timeout: 30_000 });

    const pending = page.waitForRequest((request) => {
      if (request.method() !== 'POST' ||
        !/^\/api\/v1\/schools\/[^/]+\/learner-onboarding$/.test(new URL(request.url()).pathname)) return false;
      const body: unknown = request.postDataJSON();
      return body !== null && typeof body === 'object' && 'mode' in body && body.mode === 'commit';
    });
    const [request] = await Promise.all([pending, page.getByRole('button', { name: 'Save learner' }).click()]);
    const response = await request.response();
    expect(response?.status()).toBe(200);
    if (!response) throw new Error('No learner creation response');
    const learner = journeyRecord(await response.json());
    expect(learner.outcome).toBe('CREATED');
    const learnerId = journeyUuid(learner.learner_id);
    const organizationId = journeyUuid(new URL(request.url()).pathname.split('/')[4]);
    await expect(outcome).toContainText('The learner record was created.', { timeout: 30_000 });
    await expect(outcome).toContainText('Placing this learner in a class is done through enrolment, not here.');

    const { csrf } = await sessionOf(page);
    const prerequisiteBody = {
      organization_id: organizationId,
      learner_id: learnerId,
      prerequisite_kind: 'EXISTING_LEARNER_RECORD',
      intent_id: randomUUID(),
    };
    const authorized = await bffPostJson(page, '/enrolment-prerequisites', csrf, prerequisiteBody);
    expect(authorized.status, 'the configured school policy must authorize this prerequisite').toBe(201);
    const prerequisite = journeyRecord(authorized.json);
    expect(prerequisite).toMatchObject({
      organization_id: organizationId, learner_id: learnerId,
      prerequisite_kind: prerequisiteBody.prerequisite_kind, consumed: false,
    });
    const membershipBody = {
      organization_id: organizationId,
      learner_id: learnerId,
      cohort_version_id: placement.cohortVersionId,
      effective_from: effectiveFrom,
      prerequisite_record_id: journeyUuid(prerequisite.id),
      intent_id: randomUUID(),
    };
    const expected = { ...membershipBody, calendar_version_id: placement.calendarVersionId };
    const created = await bffPostJson(page, '/enrolment-memberships', csrf, membershipBody);
    expect(created.status).toBe(201);
    const membership = requireMembership(created.json, expected);

    // Fresh HTTP identities bypass the completed-response cache; domain intents stay unchanged.
    await page.reload({ waitUntil: 'domcontentloaded' });
    const replay = await bffPostJson(page, '/enrolment-memberships', csrf, membershipBody, randomUUID());
    expect(replay.status).toBe(201);
    expect(requireMembership(replay.json, expected)).toEqual(membership);
    const consumed = await bffPostJson(page, '/enrolment-prerequisites', csrf, prerequisiteBody, randomUUID());
    expect(consumed.status).toBe(201);
    expect(journeyRecord(consumed.json)).toEqual({ ...prerequisite, consumed: true });
  });
}

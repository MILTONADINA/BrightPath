import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import type { Page, Response } from '@playwright/test';
import {
  auditFactsFromResponse,
  matchesAuditMutation,
  mutationFromExchange,
  type AuditedJourneyMutation,
  type AuditMutation,
} from './audit-correlation';
import {
  attendancePolicyFromExchange,
  requirePolicyAuditFacts,
  type AttendancePolicyObservation,
} from './attendance-policy-audit';

/**
 * FIRST_SCHOOL_PORTAL_V1 school audit search (feature 37 US-37.1). Learner
 * commit and grade submit journeys capture their own authoritative request,
 * then an administrator finds that exact fact through the UI. No direct writes,
 * guessed draft audit names, credentials or business payloads in the evidence.
 *
 * Not a spec file, for the sign-in budget: the backend charges a durable
 * password-login budget per SUBMITTED identifier (FR-002/FR-006, 5 per 900 s)
 * and Playwright starts a fresh worker process — hence a fresh browser and a
 * fresh sign-in — for every spec file. This journey is the shared school
 * administrator's attendance audit-search check, so
 * list-a-attendance.spec.ts declares it after its own attendance journeys: the
 * administrator's attendance and audit work then costs ONE sign-in instead of
 * one per file, which keeps every principal inside the budget of a single run.
 */
const pad = (value: number) => String(value).padStart(2, '0');
/** `YYYY-MM-DDTHH:mm` in the local zone, the value a datetime-local input takes. */
const localInput = (at: Date) =>
  `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;

/** Read only the verified principal id out of the browser's own BFF session. */
async function actorOf(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const response = await fetch('/api/v1/auth/web-session/status', { credentials: 'same-origin' });
    const root: unknown = await response.json();
    const body = root && typeof root === 'object' && 'data' in root ? root.data : root;
    const principal =
      body && typeof body === 'object' && 'principal' in body ? body.principal : null;
    const id =
      principal && typeof principal === 'object' && 'userId' in principal ? principal.userId : null;
    if (!response.ok || typeof id !== 'string' || !id)
      throw new Error('No verified BFF actor for audit correlation');
    return id;
  });
}

/** Observe the real UI request, never an extra mutation issued by the harness. */
export async function captureAuditMutation(
  page: Page,
  kind: AuditedJourneyMutation,
  act: () => Promise<void>
): Promise<AuditMutation> {
  const actorId = await actorOf(page);
  const requestPromise = page.waitForRequest(
    (request) => {
      const path = new URL(request.url()).pathname;
      return (
        request.method() === 'POST' &&
        (kind === 'learner-commit'
          ? /^\/api\/v1\/enrollments\/batches\/[^/]+\/commit$/.test(path)
          : path === '/api/v1/academic-publication/grades/submissions')
      );
    },
    { timeout: 60_000 }
  );
  const [request] = await Promise.all([requestPromise, act()]);
  // Bind the response to that exact request, not an older in-flight response on the same route.
  const response = await request.response();
  const completedAt = Date.now();
  if (!response) throw new Error(`${kind} request received no response`);
  expect(response.ok(), `${kind} must succeed before its audit can count`).toBe(true);
  return mutationFromExchange(kind, actorId, {
    path: new URL(response.url()).pathname,
    requestBody: request.postDataJSON(),
    responseBody: await response.json(),
    requestedAt: request.timing().startTime,
    completedAt,
  });
}

/** Search via the UI, correlate precise wire time, then require that SAME row on screen. */
export async function expectAuditSearchFindsMutation(
  page: Page,
  mutation: AuditMutation
): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto('/admin/audit-search', { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, '/admin/audit-search', /audit search/i);
  const filters = page.getByRole('search', { name: 'Audit search filters' });
  await filters.getByLabel('Actor (user ID)', { exact: true }).fill(mutation.actorId);
  await filters.getByLabel('Action', { exact: true }).fill(mutation.action);
  await filters.getByLabel('Resource type', { exact: true }).fill(mutation.resourceType);
  await filters.getByLabel('Resource ID', { exact: true }).fill(mutation.resourceId);
  // The UI stores minutes. Widen ONLY the search, never the precise correlation window.
  await filters
    .getByLabel('From', { exact: true })
    .fill(localInput(new Date(mutation.requestedAt)));
  await filters
    .getByLabel('To', { exact: true })
    .fill(localInput(new Date(mutation.completedAt + 60_000)));
  const answer = page.waitForResponse((response: Response) => {
    const url = new URL(response.url());
    return (
      response.request().method() === 'GET' &&
      url.pathname === '/api/v1/audit/search' &&
      url.searchParams.get('actor_id') === mutation.actorId &&
      url.searchParams.get('action') === mutation.action &&
      url.searchParams.get('entity_type') === mutation.resourceType &&
      url.searchParams.get('entity_id') === mutation.resourceId
    );
  });
  await filters.getByRole('button', { name: 'Search', exact: true }).click();
  const response = await answer;
  expect(response.status()).toBe(200);
  const match = auditFactsFromResponse(await response.json()).find((row) =>
    matchesAuditMutation(row, mutation)
  );
  expect(
    match,
    'this request must have its own successful actor/action/resource/time-bound audit fact'
  ).toBeDefined();
  if (!match || typeof match.id !== 'string') throw new Error('No correlated audit fact');
  await expect(page.getByTestId('state-empty')).toHaveCount(0, { timeout: 15_000 });
  const facts = page.getByRole('table', { name: 'Audit facts' });
  await expect(facts).toBeVisible({ timeout: 15_000 });
  const exactRow = facts.locator('tbody tr').filter({ hasText: mutation.resourceId });
  await expect(exactRow).toHaveAttribute('data-row-id', match.id);
  await expect(exactRow.getByRole('cell').nth(1)).toHaveText(mutation.action);
  await expect(exactRow.getByRole('cell').nth(2)).toHaveText(
    `${mutation.resourceType} ${mutation.resourceId}`
  );
  await expect(exactRow.getByRole('cell').nth(3)).toHaveText(mutation.actorId);
  await expect(exactRow.getByRole('cell').nth(5)).toHaveText('success');
}

async function captureAttendancePolicy(
  page: Page,
  phase: AttendancePolicyObservation['phase'],
  act: () => Promise<void>
): Promise<AttendancePolicyObservation> {
  const actorId = await actorOf(page);
  const pending = page.waitForRequest(
    (request) =>
      request.method() === 'POST' &&
      (phase === 'draft'
        ? new URL(request.url()).pathname === '/api/v1/attendance/policies'
        : /^\/api\/v1\/attendance\/policies\/[^/]+\/publish$/.test(new URL(request.url()).pathname))
  );
  const [request] = await Promise.all([pending, act()]);
  const response = await request.response();
  const completedAt = Date.now();
  if (!response || !response.ok()) throw new Error(`Attendance policy ${phase} did not succeed`);
  return attendancePolicyFromExchange(phase, actorId, {
    path: new URL(request.url()).pathname,
    requestBody: request.postDataJSON(),
    responseBody: await response.json(),
    requestedAt: request.timing().startTime,
    completedAt,
  });
}

async function expectPolicyAuditSearch(
  page: Page,
  policy: AttendancePolicyObservation
): Promise<void> {
  await page.goto('/admin/audit-search', { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, '/admin/audit-search', /audit search/i);
  const filters = page.getByRole('search', { name: 'Audit search filters' });
  await expect(filters.getByRole('button', { name: 'Search', exact: true })).toBeEnabled();
  // Search ALL events/actors/types on this fresh policy, so a wrong/duplicate draft fact cannot hide.
  for (const label of ['Actor (user ID)', 'Action', 'Resource type']) {
    await filters.getByLabel(label, { exact: true }).fill('');
  }
  await filters.getByLabel('Resource ID', { exact: true }).fill(policy.policyId);
  await filters.getByLabel('From', { exact: true }).fill(localInput(new Date(policy.requestedAt)));
  await filters
    .getByLabel('To', { exact: true })
    .fill(localInput(new Date(policy.completedAt + 60_000)));
  const pending = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      response.request().method() === 'GET' &&
      url.pathname === '/api/v1/audit/search' &&
      url.searchParams.get('entity_id') === policy.policyId &&
      ['actor_id', 'action', 'entity_type'].every((key) => !url.searchParams.get(key))
    );
  });
  await filters.getByRole('button', { name: 'Search', exact: true }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  const fact = requirePolicyAuditFacts(policy, await response.json());
  if (policy.phase === 'draft') {
    await expect(page.getByTestId('state-empty')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('table', { name: 'Audit facts' })).toHaveCount(0);
  } else {
    if (!fact || typeof fact.id !== 'string')
      throw new Error('No authoritative attendance audit fact');
    await expect(page.getByTestId('state-empty')).toHaveCount(0, { timeout: 15_000 });
    const facts = page.getByRole('table', { name: 'Audit facts' });
    await expect(facts).toBeVisible({ timeout: 15_000 });
    const row = facts.locator('tbody tr');
    await expect(row).toHaveCount(1);
    await expect(row).toHaveAttribute('data-row-id', fact.id);
    await expect(row.getByRole('cell').nth(1)).toHaveText('workflow.transition.committed');
    await expect(row.getByRole('cell').nth(2)).toHaveText(
      `attendance_policy_version ${policy.policyId}`
    );
    await expect(row.getByRole('cell').nth(3)).toHaveText(policy.actorId);
    await expect(row.getByRole('cell').nth(5)).toHaveText('success');
  }
}

/** Declares the audit search journey (called by list-a-attendance.spec.ts). */
export function declareAuditSearchJourney(): void {
  declareListAJourney('audit search', ['admin'], {}, () =>
    test.describe('list A audit journeys', () => {
      test('BP-AUDIT-WRITE-001 BP-AUDIT-SEARCH-001: draft has no audit fact; publication writes exactly one actor/resource/time-bound fact found by audit search (NOT_PROVEN on pre-batch-74 staging: requires #894 audit dual write)', async ({
        adminPage: page,
      }) => {
        await skipToursLikeAUser(page);
        // CTO-ATTENDANCE-AUDIT-001: draft creation is not an authoritative mutation.
        await page.goto('/attendance/policy', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/attendance/policy', /attendance policy/i);
        await page.getByLabel('Configured sessions').fill(`e2e-audit-${Date.now().toString(36)}`);
        await page.getByRole('checkbox', { name: 'Present' }).check();
        const draft = await captureAttendancePolicy(page, 'draft', () =>
          page.getByRole('button', { name: 'Save draft' }).click()
        );
        await expect(
          page.getByRole('alert').filter({ hasText: /Draft version \d+ saved/ })
        ).toBeVisible({ timeout: 15_000 });
        await expectPolicyAuditSearch(page, draft);
        await page.goto('/attendance/policy', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/attendance/policy', /attendance policy/i);
        const published = await captureAttendancePolicy(page, 'publish', () =>
          page
            .getByTestId(`policy-version-${draft.versionNo}`)
            .getByRole('button', { name: 'Publish' })
            .click()
        );
        expect(published.policyId).toBe(draft.policyId);
        await expect(
          page.getByRole('alert').filter({
            hasText: `Version ${draft.versionNo} is now the published attendance policy.`,
          })
        ).toBeVisible({ timeout: 15_000 });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(page.getByTestId('current-policy')).toContainText(
          `Version ${draft.versionNo}`,
          { timeout: 15_000 }
        );
        await expect(page.getByTestId(`policy-version-${draft.versionNo}`)).toContainText(
          'published'
        );
        // #894 writes the searchable fact atomically with the publication and TransitionRecord.
        await expectPolicyAuditSearch(page, published);
      });
    })
  );
}

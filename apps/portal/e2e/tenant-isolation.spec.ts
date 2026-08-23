import { test, expect } from '@playwright/test';
import { requireApi } from './require-api';
import {
  STUDENT_DATA_LOCATOR,
  STUDENT_DATA_LOCATOR_CLAUSES,
  evaluateUnauthenticatedStudentRoute,
} from './tenant-isolation-verdict';

// `||`, NOT `??`. A GitHub `${{ vars.X }}` for an UNSET repository variable
// expands to the empty string, and `'' ?? fallback` is `''` — which turned
// every absolute API probe below into a request relative to playwright's
// baseURL (the Vite dev server on :8080). Vite answers the SPA html fallback
// with 200, so `requireApi(response)` saw a truthy response and ran the
// security assertions against the wrong server instead of reporting NOT
// VERIFIED. An empty URL is absence, not a value.
const API_URL = process.env.API_URL || 'http://localhost:3000/api/v1';

/**
 * Tenant Isolation E2E Tests
 *
 * Verifies that cross-tenant data access is blocked at both the UI and API
 * layers. These tests use fabricated UUIDs that should never belong to the
 * current user's tenant context.
 */
test.describe('Tenant Isolation', () => {
  const FAKE_TENANT_STUDENT_UUID = '00000000-aaaa-bbbb-cccc-000000000099';

  test('navigating to a student from another tenant shows 403 or redirects', async ({ page }) => {
    // Clear auth to ensure we're unauthenticated (simulates no tenant context)
    await page.context().clearCookies();
    await page.goto('/');
    await page.evaluate(() => {
      try { window.localStorage.clear(); } catch { /* ignore */ }
      try { window.sessionStorage.clear(); } catch { /* ignore */ }
    });

    await page.goto(`/students/${FAKE_TENANT_STUDENT_UUID}`);

    // SPA returns 200 for HTML shell. Wait for React to check auth and redirect.
    await page.waitForTimeout(5000);

    const finalPath = new URL(page.url()).pathname;
    const renderedTextLength = (
      await page.locator('body').innerText()
    ).trim().length;

    // Presence control: prove the exact absence locator can see each of its
    // shapes in this browser's live DOM before trusting a zero count from it.
    await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.dataset.testid = 'tenant-isolation-locator-probe';
      probe.hidden = true;

      const table = document.createElement('table');
      table.insertRow().insertCell().textContent = 'table-cell probe';
      probe.append(table);

      const card = document.createElement('div');
      card.className = 'StudentCard__tenantIsolationProbe';
      probe.append(card);

      const testId = document.createElement('div');
      testId.dataset.testid = 'student-tenant-isolation-probe';
      probe.append(testId);
      document.body.append(probe);
    });
    const probe = page.getByTestId('tenant-isolation-locator-probe');
    const probeMatchCount = await probe.locator(STUDENT_DATA_LOCATOR).count();
    await probe.evaluate((element) => element.remove());

    const studentDataCount = await page.locator(STUDENT_DATA_LOCATOR).count();
    const verdict = evaluateUnauthenticatedStudentRoute({
      finalPath,
      studentId: FAKE_TENANT_STUDENT_UUID,
      probeMatchCount,
      studentDataCount,
      renderedTextLength,
    });

    // Unconditional: every redirect/stay/crash/leak branch reaches this exact
    // assertion, and a dead absence selector is itself a failure.
    expect(
      verdict.pass,
      `Locator presence control ${probeMatchCount}/${STUDENT_DATA_LOCATOR_CLAUSES}. ${verdict.reason}`,
    ).toBe(true);
  });

  test('API call to GET /students/:fake-uuid returns 401 or 404 (not 200)', async ({ request }) => {
    // Make an unauthenticated API request for a student from another tenant
    const response = await request.get(
      `${API_URL}/students/${FAKE_TENANT_STUDENT_UUID}`,
      { failOnStatusCode: false },
    ).catch(() => null);

    if (!requireApi(response, test.info().title)) return;

    const status = response.status();

    // Must NOT return 200 with data — that would be a tenant isolation breach
    expect(
      status,
      `API returned ${status} for cross-tenant student. Expected 401, 403, or 404.`,
    ).not.toBe(200);

    // Acceptable: 401 (unauthenticated), 403 (forbidden), 404 (scoped query found nothing)
    expect([401, 403, 404]).toContain(status);
  });

  test('API call with auth token to wrong tenant student returns 403 or 404', async ({ request }) => {
    // Craft a fake JWT to simulate an authenticated user from a different tenant
    const fakeHeader = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const fakePayload = btoa(
      JSON.stringify({
        sub: 'e2e-tenant-test-user',
        tenant_id: '00000000-0000-0000-0000-tenant000001',
        role: 'teacher',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    );
    const fakeJwt = `${fakeHeader}.${fakePayload}.invalidsignature`;

    const response = await request.get(
      `${API_URL}/students/${FAKE_TENANT_STUDENT_UUID}`,
      {
        headers: { Authorization: `Bearer ${fakeJwt}` },
        failOnStatusCode: false,
      },
    ).catch(() => null);

    if (!requireApi(response, test.info().title)) return;

    const status = response.status();
    expect(
      status,
      `API returned ${status} for forged tenant token. Expected 401, 403, or 404.`,
    ).not.toBe(200);
    expect([401, 403, 404]).toContain(status);
  });
});

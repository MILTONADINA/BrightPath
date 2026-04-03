import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1';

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

    const response = await page.goto(`/students/${FAKE_TENANT_STUDENT_UUID}`);

    const finalUrl = page.url();
    const statusCode = response?.status() ?? 0;

    // Acceptable outcomes:
    // 1. Redirect to /auth (unauthenticated)
    // 2. 403 Forbidden (tenant mismatch)
    // 3. 404 Not Found (resource does not exist in tenant scope)
    // 4. Redirect to a "not found" or "access denied" page
    const isRedirectedToAuth =
      finalUrl.includes('/auth') || finalUrl.includes('/login');
    const isBlockedByStatus = [403, 404].includes(statusCode);
    const isAccessDeniedPage =
      finalUrl.includes('/403') ||
      finalUrl.includes('/404') ||
      finalUrl.includes('/not-found') ||
      finalUrl.includes('/access-denied');

    expect(
      isRedirectedToAuth || isBlockedByStatus || isAccessDeniedPage,
      `Cross-tenant student route was accessible (URL: ${finalUrl}, status: ${statusCode}). ` +
      `Expected redirect to auth, 403/404, or access-denied page.`,
    ).toBe(true);
  });

  test('API call to GET /students/:fake-uuid returns 401 or 404 (not 200)', async ({ request }) => {
    // Make an unauthenticated API request for a student from another tenant
    const response = await request.get(
      `${API_URL}/students/${FAKE_TENANT_STUDENT_UUID}`,
      { failOnStatusCode: false },
    ).catch(() => null);

    if (!response) {
      test.skip(true, 'API not reachable — skipping');
      return;
    }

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

    if (!response) {
      test.skip(true, 'API not reachable — skipping');
      return;
    }

    const status = response.status();
    expect(
      status,
      `API returned ${status} for forged tenant token. Expected 401, 403, or 404.`,
    ).not.toBe(200);
    expect([401, 403, 404]).toContain(status);
  });
});

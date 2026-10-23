import { expect, test } from '@playwright/test';
import { defineRoleSuite, type RoleConfig } from './suite';
import { getLocal } from './support';

const cfg: RoleConfig = {
  role: 'principal',
  allowed: [{ path: '/principal/dashboard', text: /Principal Dashboard/ }, { path: '/principal/approvals', text: /Approvals/ }, { path: '/principal/reports', text: /Academic Performance/ }, { path: '/principal/courses', text: /Courses Management/ }, { path: '/secondary', text: /Secondary School Dashboard/ }],
  uiRefused: ['/finance/dashboard', '/teacher/home', '/admin/dashboard'],
};

defineRoleSuite(cfg);

// Anonymous callers: nothing of this role's area is reachable without a session.
test.describe(`role ${cfg.role} without a session`, () => {
  test('[refused] API without a bearer token is 401', async ({ request }) => {
    const res = await request.get(`${getLocal().backendUrl}/api/v1/students`);
    expect(res.status()).toBe(401);
  });

  test(`[refused] UI ${cfg.allowed[0].path} without a session leaves the page`, async ({ page }) => {
    await page.goto(cfg.allowed[0].path, { waitUntil: 'domcontentloaded' });
    await expect
      .poll(() => new URL(page.url()).pathname, { timeout: 40_000 })
      .toMatch(/^\/(auth.*)?$/);
    await expect(page.locator('body')).not.toContainText(cfg.allowed[0].text ?? /e2e/i);
  });
});

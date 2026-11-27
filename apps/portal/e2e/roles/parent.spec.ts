import { expect, test } from '@playwright/test';
import { defineRoleSuite, type RoleConfig } from './suite';
import { getLocal } from './support';
import { invoiceNumberOf } from '../seed/names';

const cfg: RoleConfig = {
  role: 'parent',
  allowed: [{ path: '/parent/home', text: /E2E Student A/ }, { path: '/parent/child-grades', text: /E2E Student A/ }, { path: '/parent/child-attendance', text: /My Child.s Attendance/ }, { path: '/parent/child-fees', text: /Outstanding Balance/, data: new RegExp(invoiceNumberOf('A', 's1')) }, { path: '/parent/messages', text: /Messages/ }, { path: '/parent/profile', text: /My Profile/ }],
  uiRefused: ['/admin/dashboard', '/finance/dashboard', '/teacher/home'],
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

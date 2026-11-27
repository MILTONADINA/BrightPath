import { expect, test } from '@playwright/test';
import { classNamePattern } from '../seed/names';
import { defineRoleSuite, type RoleConfig } from './suite';
import { getLocal } from './support';

const cfg: RoleConfig = {
  role: 'teacher',
  allowed: [{ path: '/teacher/home', text: /Teacher Dashboard/ }, { path: '/teacher/my-classes', text: classNamePattern('s1') }, { path: '/teacher/attendance', text: /Select Date and Class/ }, { path: '/teacher/assessments', text: /Assessments/ }, { path: '/teacher/timetable', text: /My Timetable/ }, { path: '/teacher/materials', text: /Course Materials/ }],
  uiRefused: ['/finance/dashboard', '/admin/dashboard', '/principal/dashboard'],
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

import { expect, test } from '@playwright/test';
import { defineRoleSuite, type RoleConfig } from './suite';
import { getLocal } from './support';
import { invoiceNumberOf } from '../seed/names';

const cfg: RoleConfig = {
  role: 'student',
  allowed: [{ path: '/student/home', text: /Welcome back, E2E Student A/ }, { path: '/student/grades', text: /My Grades/ }, { path: '/student/attendance', text: /My Attendance/ }, { path: '/student/timetable', text: /My Timetable/ }, { path: '/student/fees', text: /My Fees/, data: new RegExp(invoiceNumberOf('A', 's1')) }, { path: '/student/announcements', text: /Announcements/ }],
  uiRefused: ['/admin/dashboard', '/finance/dashboard', '/parent/home'],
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

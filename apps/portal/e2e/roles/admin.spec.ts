import { expect, test } from '@playwright/test';
import { defineRoleSuite, type RoleConfig } from './suite';
import { classNamePattern, learnerFirstName, teacherName } from '../seed/names';
import { getData, getLocal } from './support';

const cfg: RoleConfig = {
  role: 'admin',
  allowed: [
    { path: '/admin/dashboard', text: /Admin Dashboard/ },
    { path: '/admin/classes', text: classNamePattern('s1') },
    { path: '/admin/users-roles', text: new RegExp(teacherName('A')) },
    { path: '/students', text: new RegExp(learnerFirstName('A', 's1')) },
    { path: '/staff', text: new RegExp(teacherName('A')) },
    { path: '/finance/dashboard', text: /Finance Dashboard/ },
    { path: '/admin/school-settings', text: /School Settings/ },
  ],
  uiRefused: ['/owner/console', '/teacher/home', '/parent/home'],
  extraApi: [
    {
      // The student is already placed by the seed. The service replays an existing
      // placement (returns the stored row, no 409 branch), so a working endpoint
      // answers 201 and nothing else is acceptable. A fresh placement is asserted
      // in writes.spec.ts.
      id: 'enrollment-create',
      method: 'POST',
      path: () => '/academic/enrollment',
      body: () => {
        const s1 = getData().tenants.A.schools.s1;
        return { student_id: s1.studentId, class_id: s1.classId };
      },
      oneOf: [201],
    },
  ],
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

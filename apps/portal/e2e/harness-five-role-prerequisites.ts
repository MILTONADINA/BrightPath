import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';
import {
  portalRouteInBuild,
  PORTAL_RELEASE_PROFILE_ROUTES,
} from '../src/routes/release-profile-routes.ts';
import { resolvePrincipalCredentials } from './auth-principals.ts';

/** INV-VERIFY-075/085: classify prerequisites, never count an offline check as a browser execution. */
export function checkFiveRolePrerequisites(code: (file: string) => string): void {
  describe('five-role skip dispositions (classification only)', () => {
    it('D1: staff dashboards require the right principal, not merely an administrator credential', () => {
      const dashboard = code('e2e/multi-role-dashboard.spec.ts');
      for (const principal of ['seededAdmin', 'teacher', 'finance'] as const) {
        assert.match(
          dashboard,
          new RegExp(
            `test\\.skip\\(!authRequirements\\.${principal}\\.available, authRequirements\\.${principal}\\.notVerified\\)`
          )
        );
        assert.equal(resolvePrincipalCredentials({})[principal], null);
      }
      const environment = {
        E2E_ADMIN_EMAIL: 'invited@example.invalid',
        E2E_ADMIN_PASSWORD: 'fixture-password',
      };
      assert.ok(resolvePrincipalCredentials(environment).admin);
      assert.equal(
        resolvePrincipalCredentials(environment).seededAdmin,
        null,
        'E2E_ADMIN does not supply the role-holding administrator'
      );
      const seed = {
        SYNTH_ADMIN_EMAIL: 'seeded@example.invalid',
        SYNTH_ADMIN_PASSWORD: 'fixture-password',
        SYNTH_ADMIN_TOTP_SECRET: 'fixture-factor',
      };
      assert.ok(resolvePrincipalCredentials(environment, seed).seededAdmin);
      for (const key of Object.keys(seed)) {
        assert.equal(
          resolvePrincipalCredentials(environment, { ...seed, [key]: '' }).seededAdmin,
          null,
          `seededAdmin needs ${key}`
        );
      }
      assert.match(
        dashboard,
        /test\('renders for a real admin session', async \(\{ seededAdminPage \}\)/
      );
      for (const [principal, fixture, route] of [
        ['admin', 'seededAdminPage', '/admin/dashboard'],
        ['teacher', 'teacherPage', '/teacher/home'],
        ['finance', 'financePage', '/finance/dashboard'],
      ]) {
        assert.match(
          dashboard,
          new RegExp(
            `test\\('renders for a real ${principal} session', async \\(\\{ ${fixture} \\}\\) => \\{\\s*await assertDashboard\\(${fixture}, '${route}',`
          ),
          `${principal} must render its own dashboard with its own principal`
        );
      }
      for (const [role, prefix] of [
        ['TEACHER', 'TEACHER'],
        ['FINANCE', 'PREPARER'],
      ] as const) {
        const principal = role === 'TEACHER' ? 'teacher' : 'finance';
        assert.ok(
          resolvePrincipalCredentials({
            [`E2E_${role}_EMAIL`]: 'staff@example.invalid',
            [`E2E_${role}_PASSWORD`]: 'fixture-password',
          })[principal]
        );
        assert.ok(
          resolvePrincipalCredentials(
            {},
            {
              [`SYNTH_${prefix}_EMAIL`]: 'staff@example.invalid',
              [`SYNTH_${prefix}_PASSWORD`]: 'fixture-password',
            }
          )[principal]
        );
        assert.equal(
          resolvePrincipalCredentials({ [`E2E_${role}_EMAIL`]: 'staff@example.invalid' })[
            principal
          ],
          null
        );
      }
    });

    it('D2: parent/student positive dashboards are non-release tests; release checks prove absence only', () => {
      const dashboard = code('e2e/multi-role-dashboard.spec.ts');
      for (const principal of ['parent', 'student'] as const) {
        assert.match(
          dashboard,
          new RegExp(
            `test\\.skip\\(!authRequirements\\.${principal}\\.available, authRequirements\\.${principal}\\.notVerified\\)`
          )
        );
        const route = `/${principal}/home`;
        assert.equal(PORTAL_RELEASE_PROFILE_ROUTES[route], 'ABSENT');
        for (const mode of ['development', 'test'])
          assert.equal(portalRouteInBuild(route, mode), true);
        for (const mode of ['production', 'staging', ''])
          assert.equal(portalRouteInBuild(route, mode), false);
        assert.match(dashboard, new RegExp(`await assertDashboard\\(${principal}Page, '${route}'`));
      }
      const seed = {
        SYNTH_LEARNER_EMAIL: 'learner@example.invalid',
        SYNTH_LEARNER_PASSWORD: 'fixture-password',
        SYNTH_LEARNER_TOTP_SECRET: 'fixture-factor',
        SYNTH_GUARDIAN_EMAIL: 'guardian@example.invalid',
        SYNTH_GUARDIAN_PASSWORD: 'fixture-password',
        SYNTH_GUARDIAN_TOTP_SECRET: 'fixture-factor',
      };
      assert.equal(
        resolvePrincipalCredentials({}, seed).parent,
        null,
        'guardian seed is not the parent fixture'
      );
      assert.ok(
        resolvePrincipalCredentials({
          E2E_PARENT_EMAIL: 'parent@example.invalid',
          E2E_PARENT_PASSWORD: 'fixture-password',
        }).parent
      );
      assert.ok(resolvePrincipalCredentials({}, seed).student);
      for (const key of [
        'SYNTH_LEARNER_EMAIL',
        'SYNTH_LEARNER_PASSWORD',
        'SYNTH_LEARNER_TOTP_SECRET',
      ]) {
        assert.equal(
          resolvePrincipalCredentials({}, { ...seed, [key]: '' }).student,
          null,
          `seeded student needs ${key}`
        );
      }
      const explicit = {
        E2E_STUDENT_EMAIL: 'other@example.invalid',
        E2E_STUDENT_PASSWORD: 'fixture-password',
      };
      assert.deepEqual(resolvePrincipalCredentials(explicit, seed).student, {
        email: explicit.E2E_STUDENT_EMAIL,
        password: explicit.E2E_STUDENT_PASSWORD,
      });
      assert.match(
        dashboard,
        /process\.env\.E2E_SERVE_BUILD === 'true' \|\| process\.env\.E2E_REQUIRE_SERVICE_WORKER === 'true'/
      );
      const buildMode = dashboard.match(/const E2E_BUILD_MODE\s*=[\s\S]*?;/)?.[0];
      assert.ok(buildMode, 'the dashboard declares its inferred build mode');
      // Evaluate the actual initializer, not a duplicate of its flag expression.
      for (const serveBuild of [undefined, '', 'false', 'true']) {
        for (const serviceWorker of [undefined, '', 'false', 'true']) {
          const env = {
            E2E_SERVE_BUILD: serveBuild,
            E2E_REQUIRE_SERVICE_WORKER: serviceWorker,
          };
          assert.equal(
            runInNewContext(`${buildMode}\nE2E_BUILD_MODE`, { process: { env } }, { timeout: 100 }),
            serveBuild === 'true' || serviceWorker === 'true' ? 'production' : 'development',
            `inferred mode for ${JSON.stringify(env)}`
          );
        }
      }
      assert.match(
        dashboard,
        /const absentFromBuild = !portalRouteInBuild\(route, E2E_BUILD_MODE\)/
      );
      assert.match(dashboard, /getByRole\('heading', \{ name: '404', exact: true \}\)/);
      assert.match(dashboard, /expect\(new URL\(page\.url\(\)\)\.pathname,[^\n]*\)\.toBe\(route\)/);
      assert.match(dashboard, /page\.locator\('#password'\)[^\n]*\.toHaveCount\(0\)/);
      assert.match(
        code('playwright.config.ts'),
        /const productionBuildRequired = serviceWorkerRequired \|\| process\.env\.E2E_SERVE_BUILD === 'true'/
      );
    });

    it('D3: the four enrolment route checks need both admin principals and keep their distinct fixtures', () => {
      const enrollment = code('e2e/student-enrollment.spec.ts');
      assert.match(
        enrollment,
        /!authRequirements\.admin\.available \|\| !authRequirements\.seededAdmin\.available/
      );
      assert.match(
        enrollment,
        /authRequirements\.admin\.available \? authRequirements\.seededAdmin\.notVerified : authRequirements\.admin\.notVerified/
      );
      assert.match(
        enrollment,
        /test\('student list renders for a real admin session', async \(\{ adminPage \}\)/
      );
      for (const title of ['enrollment manager', 'admin enrollment', 'student bulk import']) {
        assert.match(
          enrollment,
          new RegExp(
            `test\\('${title} renders for a real admin session', async \\(\\{ seededAdminPage \\}\\)`
          )
        );
      }
    });

    it('D4: the three backend form checks need admin credentials AND an explicit backend URL', () => {
      const enrollment = code('e2e/student-enrollment.spec.ts');
      const backend = enrollment.slice(
        enrollment.indexOf("test.describe('Student Enrollment Flow (authenticated backend)'")
      );
      assert.match(
        enrollment,
        /const BACKEND_AVAILABLE = Boolean\(process\.env\.E2E_BACKEND_URL\)/
      );
      assert.match(
        backend,
        /test\.skip\(!authRequirements\.admin\.available, authRequirements\.admin\.notVerified\)/
      );
      assert.match(backend, /test\.skip\(!BACKEND_AVAILABLE, NEEDS_BACKEND\)/);
      for (const title of [
        'add student button is visible on students page',
        'student enrollment form renders required fields',
        'student enrollment form validates required fields',
      ]) {
        assert.match(backend, new RegExp(`test\\('${title}', async \\(\\{ adminPage: page \\}\\)`));
      }
      assert.match(
        code('e2e/auth.fixture.ts'),
        /available: PRINCIPAL_CREDENTIALS\[principal\] !== null/
      );
      assert.match(
        code('vite.config.ts'),
        /const devApiProxyTarget = resolveDevApiProxyTarget\(env\.BRIGHTPATH_DEV_API_PROXY_TARGET\)/
      );
    });
  });
}

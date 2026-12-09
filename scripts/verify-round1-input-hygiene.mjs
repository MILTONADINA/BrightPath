#!/usr/bin/env node
// Bounded SEC-049/050/051 module battery. The full backend suite belongs to the orchestrator.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const suites = [
  'src/app-setup.cov.spec.ts',
  'src/app-setup.spec.ts',
  'src/auth/auth-identity.controller.spec.ts',
  'src/common/guards/school-scoped-resource.guards.spec.ts',
  'src/common/guards/school-scoped-resource.route.spec.ts',
  'src/common/guards/school-scoped-resource.wiring.spec.ts',
  'src/common/health-release-authority.readiness.spec.ts',
  'src/common/health.controller.spec.ts',
  'src/common/interceptors/response.interceptor.spec.ts',
  'src/common/response-format.spec.ts',
  'src/common/validation/route-id.pipe.spec.ts',
  'src/common/validation/route-id-bindings.http.spec.ts',
  'src/finance/billing-rate-limit.controller.spec.ts',
  'src/finance/billing.controller.spec.ts',
  'src/finance/finance-dashboard.controller.spec.ts',
  'src/finance/finance-gateway-payments.controller.spec.ts',
  'src/finance/finance-invoices.controller.spec.ts',
  'src/finance/finance-payments-extra.controller.spec.ts',
  'src/finance/finance-payments.controller.spec.ts',

  'src/finance/finance-reconciliation.controller.spec.ts',
  'src/finance/finance-students.controller.spec.ts',
  'src/finance/finance-subscriptions.controller.spec.ts',
  'src/financial/financial.controller.spec.ts',
  'src/grades/grades-teacher-stats.controller.spec.ts',
  'src/grades/grades.controller.spec.ts',
  'src/grades/transcript-issuance.controller.response-shape.spec.ts',
  'src/grades/transcript-issuer-key.controller.delegation.spec.ts',
  'src/onboarding/invitations.controller.spec.ts',
  'src/organization/organization-config.controller.spec.ts',
  'src/platform/platform-settings-items.controller.spec.ts',
  'src/platform/platform.controller.spec.ts',
  'src/platform/platform.service.spec.ts',
  'src/production-exposure.http.spec.ts',

  'src/settings/admission-number.http.spec.ts',
  'src/settings/settings-integrations-ext.controller.spec.ts',
  'src/settings/settings.service.spec.ts',
  'src/staff/payroll.aggregate.controller.response-shape.spec.ts',
  'src/staff/payroll.controller.response-shape.spec.ts',
  'src/staff/payroll.correction.controller.response-shape.spec.ts',
  'src/staff/payroll.payslip.controller.response-shape.spec.ts',
  'src/staff/payroll.recovery.controller.response-shape.spec.ts',
  'src/staff/payroll.return.controller.response-shape.spec.ts',
  'src/students/student-id-input.http.spec.ts',
  'src/students/students.controller.spec.ts',
  'src/teacher/teacher.controller.spec.ts',
  'src/teacher/teacher-request-identity.controllers.spec.ts',
  'src/teacher/teacher-class-counts.controller.spec.ts',
];
const result = spawnSync('npx', ['jest', '--runTestsByPath', ...suites, '--maxWorkers=2'], {
  cwd: fileURLToPath(new URL('../backend/', import.meta.url)),
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_PATH: fileURLToPath(
      new URL('../node_modules/.pnpm/tslib@2.8.1/node_modules', import.meta.url)
    ),
  },
});
console.log(
  `round1 impacted module battery: suites=${suites.length} exit_code=${result.status ?? 1}`
);
process.exitCode = result.status ?? 1;

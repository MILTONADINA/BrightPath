#!/usr/bin/env node
/** Exact touched-journey preservation suites; local browser fixtures, three workers. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const tests = [
  'src/tests/lib/auth/supabase-client.test.ts',
  'src/tests/lib/auth/browser-store-migration.test.ts',
  'src/tests/lib/auth/browser-store-preservation.test.ts',
  'src/tests/components/CookieConsent.test.tsx',
  'src/tests/components/gdpr/CookieConsent.test.tsx',
  'src/tests/components/accessibility/HighContrastToggle.test.tsx',
  'src/tests/components/dashboard/SetupChecklist.test.tsx',
  'src/tests/components/help/GuidedTour.test.tsx',
  'src/tests/components/onboarding/ContinueSetupBanner.test.tsx',
  'src/tests/components/onboarding/FeatureTour.test.tsx',
  'src/tests/components/onboarding/TourProvider.test.tsx',
  'src/tests/w002/PreferencesStep.w002.test.tsx',
  'src/tests/components/setup/EnvironmentSetupBanner.test.tsx',
  'src/tests/components/theme-provider.test.tsx',
  'src/tests/hooks/useAccessibility.test.ts',
  'src/tests/hooks/useAccessibilityEffects.test.ts',
  'src/tests/hooks/useColorMode.test.ts',
  'src/tests/pages/AccessibilitySettings.test.tsx',
  'src/tests/lib/analytics.test.ts',
  'src/tests/lib/us-04-9-product-analytics-disabled.test.ts',
  'src/tests/lib/utils/correlationId.test.ts',
  'src/tests/components/import/bulk-import/useImportWizard.test.tsx',
  'src/hooks/onboarding-state-helper.test.ts',
  'src/tests/hooks/useOnboardingState.test.ts',
  'src/tests/lib/api/student-import.test.ts',
  'src/tests/lib/auth/securityAuditLogger.test.ts',
  'src/lib/payments/stripe-refund-operation.test.ts',
  'src/tests/hooks/queries/useRefundsContinuation.test.ts',
  'src/tests/lib/offline/no-offline-queue.test.ts',
  'src/tests/lib/offline/offline-purge.test.ts',
  'src/tests/lib/offline/portal-offline-custody.test.ts',
  'src/tests/lib/offline/feature-27-fr-006-007-portal-custody.row-proofs.test.ts',
  'src/tests/lib/offline/feature-27-fr-008-portal-queue-retirement.row-proofs.test.ts',
  'src/tests/features/feature-57/FR-029.portal-offline-purge.test.ts',
  'src/pages/tertiary/exams-results/__tests__/US-87.12.test.tsx',
  'src/lib/bff/legacy-session-purge.test.ts',
  'src/lib/auth/fr-016-disabled-ceremony-controls.test.ts',
  'src/tests/lib/auth/impersonation.test.ts',
  'src/tests/security/browser-credential-custody.test.ts',
  'src/tests/lib/web-session/g5-8-shared-device-purge.test.tsx',
  'src/lib/web-session/fr-018-revocation-purge.test.ts',
  'src/components/web-session/sessions/fr-018-sign-out-everywhere-clears-state.test.tsx',
  'src/tests/hooks/finance-query-state.test.ts',
  'src/tests/contexts/useProfileManager.roles.bff.test.ts',
  'src/tests/contexts/principal-scope-stores.test.ts',
  'src/tests/contexts/AuthContext.test.tsx',
  'src/tests/contexts/AuthContext.part-2.test.tsx',
  'src/tests/contexts/AuthContext.part-3.test.tsx',
  'src/tests/contexts/AuthContext.part-4.test.tsx',
  'src/tests/contexts/AuthContext.refresh-snapshot.test.tsx',
  'src/tests/pages/attendance/FR-017.configured-session-mark.test.tsx',
  'src/tests/pages/attendance/g52-commit-receipt.test.tsx',
  'src/pages/employment/__tests__/US-16.6.exit-checklist.test.tsx',
  'src/pages/students/roster-batch/feature96-FR-004.roster-batch-intent.test.ts',
  'src/tests/pages/students/roster-batch/feature96-US-96.1.roster-batch-screen.test.tsx',
  'src/routes/__tests__/finance-payment-plans.route.test.tsx',
  'src/tests/a11y/comprehensive-accessibility.test.tsx',
  'src/tests/a11y/route-accessibility.test.tsx',
  'src/tests/a11y/tables-accessibility.test.tsx',
  'src/tests/a11y/dashboard-accessibility.test.tsx',
];
const cwd = path.resolve('apps/portal');
for (const file of tests)
  assert.ok(existsSync(path.join(cwd, file)), `Missing selected test ${file}`);
assert.equal(new Set(tests).size, tests.length);
const result = spawnSync(
  'pnpm',
  ['exec', 'vitest', 'run', '--maxWorkers=3', '--no-coverage', ...tests],
  {
    cwd,
    stdio: 'inherit',
    timeout: 1_800_000,
  }
);
assert.ifError(result.error);
console.log(`P35_TOUCHED_TESTS exit=${result.status} selected_files=${tests.length} maxWorkers=3`);
process.exitCode = result.status ?? 1;

# Comprehensive Test Fix Plan - Small Incremental Tasks

## Overview
This plan breaks down all test fixes into very small, manageable tasks that can be executed and verified one at a time, without long-running background processes.

## Phase 1: Code Quality (Lint) - 0 errors, 0 warnings

### Task 1.1: Run lint on specific directories
- Run: `npm run lint -- src/pages/`
- Fix any errors found
- Verify: Re-run lint on that directory

### Task 1.2: Run lint on components
- Run: `npm run lint -- src/components/`
- Fix any errors found
- Verify: Re-run lint

### Task 1.3: Run lint on hooks
- Run: `npm run lint -- src/hooks/`
- Fix any errors found
- Verify: Re-run lint

### Task 1.4: Run lint on lib
- Run: `npm run lint -- src/lib/`
- Fix any errors found
- Verify: Re-run lint

### Task 1.5: Run lint on tests
- Run: `npm run lint -- src/tests/`
- Fix any errors found
- Verify: Re-run lint

### Task 1.6: Final lint check
- Run: `npm run lint`
- Should show 0 errors, 0 warnings

## Phase 2: Unit Tests - 100% passing

### Task 2.1: Run unit tests for specific test file
- Run: `npm run test -- src/tests/acceptance/user-scenarios.test.ts --run`
- Fix any failures
- Verify: Re-run that test file

### Task 2.2: Run unit tests for hooks
- Run: `npm run test -- src/tests/hooks/ --run`
- Fix any failures
- Verify: Re-run

### Task 2.3: Run unit tests for components
- Run: `npm run test -- src/tests/components/ --run`
- Fix any failures
- Verify: Re-run

### Task 2.4: Run unit tests for lib
- Run: `npm run test -- src/tests/lib/ --run`
- Fix any failures
- Verify: Re-run

### Task 2.5: Run all unit tests
- Run: `npm run test -- --run`
- Fix any remaining failures
- Verify: All tests pass

## Phase 3: Accessibility Tests - 100% passing

### Task 3.1: Run a11y test for routes
- Run: `npm run test:a11y -- src/tests/a11y/route-accessibility.test.tsx`
- Fix any violations
- Verify: Re-run

### Task 3.2: Run a11y test for forms
- Run: `npm run test:a11y -- src/tests/a11y/forms-accessibility.test.tsx`
- Fix any violations
- Verify: Re-run

### Task 3.3: Run a11y test for tables
- Run: `npm run test:a11y -- src/tests/a11y/tables-accessibility.test.tsx`
- Fix any violations
- Verify: Re-run

### Task 3.4: Run a11y test for dashboard
- Run: `npm run test:a11y -- src/tests/a11y/dashboard-accessibility.test.tsx`
- Fix any violations
- Verify: Re-run

### Task 3.5: Run all a11y tests
- Run: `npm run test:a11y`
- Fix any remaining violations
- Verify: All pass

## Phase 4: E2E Tests - One file at a time

### Task 4.1: Test auth.spec.ts
- Run: `npx playwright test e2e/auth.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.2: Test critical-paths.spec.ts
- Run: `npx playwright test e2e/critical-paths.spec.ts --workers=1`
- Fix any failures (likely authentication/navigation issues)
- Verify: Re-run until passing

### Task 4.3: Test dashboard.spec.ts
- Run: `npx playwright test e2e/dashboard.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.4: Test dialog-accessibility.spec.ts
- Run: `npx playwright test e2e/dialog-accessibility.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.5: Test mobile.spec.ts
- Run: `npx playwright test e2e/mobile.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.6: Test mobile-forms.spec.ts
- Run: `npx playwright test e2e/mobile-forms.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.7: Test mobile-navigation.spec.ts
- Run: `npx playwright test e2e/mobile-navigation.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.8: Test navigation.spec.ts
- Run: `npx playwright test e2e/navigation.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.9: Test offline.spec.ts
- Run: `npx playwright test e2e/offline.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.10: Test onboarding.spec.ts
- Run: `npx playwright test e2e/onboarding.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.11: Test payments.spec.ts
- Run: `npx playwright test e2e/payments.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.12: Test pwa-install.spec.ts
- Run: `npx playwright test e2e/pwa-install.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.13: Test role-dashboards.spec.ts
- Run: `npx playwright test e2e/role-dashboards.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.14: Test student-management.spec.ts
- Run: `npx playwright test e2e/student-management.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.15: Test verify-config.spec.ts
- Run: `npx playwright test e2e/verify-config.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.16: Test visual-regression.spec.ts (if exists)
- Run: `npx playwright test e2e/visual-regression.spec.ts --workers=1`
- Fix any failures
- Verify: Re-run until passing

### Task 4.17: Final E2E verification
- Run: `npx playwright test --workers=1`
- All tests should pass
- Verify: No failures

## Execution Strategy

1. **One task at a time** - Complete each task fully before moving to the next
2. **Fix immediately** - When a test fails, fix it right away, don't accumulate failures
3. **Verify after each fix** - Re-run the test to confirm the fix worked
4. **No background processes** - All commands run synchronously
5. **Small scope** - Each task targets a specific file or small directory

## Success Criteria

- ✅ `npm run lint`: 0 errors, 0 warnings
- ✅ `npm run test`: 100% passing, no flaky tests
- ✅ `npm run test:a11y`: 100% passing, no violations
- ✅ `npm run test:e2e`: 100% passing, stable across multiple runs


# Visual Regression Test Analysis

## Summary

**Date:** 2025-11-30
**Status:** 85/184 baselines present (46.2%)
**Tests:** 18 tests across 8 projects = 144 test runs

## Findings

### 1. CI Environment Check ✅
- **CI environment variable:** Not set
- **Test skip condition:** `test.skip(!!process.env.CI)` evaluates to `false`
- **Result:** Tests are **RUNNING** (not skipped)

### 2. Test Configuration ✅
- **Projects configured:** 8 projects when CI is not set:
  - chromium (Desktop Chrome)
  - firefox (Desktop Firefox)
  - webkit (Desktop Safari)
  - Mobile Chrome - Pixel 5
  - Mobile Chrome - Small (Galaxy S9+)
  - Mobile Safari - iPhone 14
  - Tablet Chrome - iPad
  - Tablet Safari - iPad Mini

### 3. Test List ✅
**18 tests total:**
1. Landing page visual regression
2. Auth page visual regression
3. Dashboard visual regression (authenticated) ⚠️
4. Button component visual states (3 screenshots: normal, hover, focus)
5. Mobile viewport visual regression
6. Tablet viewport visual regression
7. Dark mode visual regression
8. Form elements visual regression (3 screenshots: empty, filled, error)
9. Loading states visual regression
10. Accessibility indicators visual regression
11. Card component variations
12. Alert component variations (2 screenshots: success, error)
13-18. Responsive Design Visual Tests (6 viewports)

**Total expected baselines:** 184
- Some tests generate multiple screenshots (button: 3, form: 3, alert: 2)
- 18 tests × 8 projects = 144 test runs
- Multiple screenshots per test = 184 total baselines

### 4. Baseline Status ⚠️
- **Present:** 85 baselines (46.2%)
- **Missing:** 99 baselines (53.8%)
- **Created successfully:**
  - `landing-page-chromium-win32.png`
  - `auth-page-chromium-win32.png`
  - `button-normal-chromium-win32.png`
  - And 82 others

### 5. Dashboard Test Issue ⚠️
- **Test:** Dashboard visual regression (authenticated)
- **Requires:** Authentication with `admin@test.schoolhub`
- **Status:** Baseline not created
- **Possible causes:**
  1. Test users don't exist in database
  2. Authentication failing silently
  3. Test being skipped due to auth failure

### 6. Configuration Issue ⚠️
- **`screenshot: 'only-on-failure'`** in `playwright.config.ts`
- This setting might prevent baseline creation when tests pass
- **Note:** With `--update-snapshots`, Playwright should still create baselines, but this might interfere

## Recommendations

### Immediate Actions

1. **Create Test Users**
   ```bash
   npx tsx scripts/create-test-users.ts
   ```
   - Requires `VITE_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in environment
   - Creates all test users including `admin@test.schoolhub`

2. **Run Dashboard Test Individually**
   ```bash
   npx playwright test e2e/visual-regression.spec.ts:71 --update-snapshots --project=chromium --reporter=line
   ```
   - Check if authentication succeeds
   - Verify baseline is created

3. **Check HTML Report**
   ```bash
   npx playwright show-report
   ```
   - Review which tests passed/failed/skipped
   - Check for authentication errors

4. **Generate All Missing Baselines**
   ```bash
   npx playwright test e2e/visual-regression.spec.ts --update-snapshots
   ```
   - This will run all 18 tests across all 8 projects
   - Should generate all 184 baselines

### Potential Fixes

1. **Fix Dashboard Test Authentication**
   - Ensure test users exist
   - Improve error handling (already done)
   - Add retry logic for auth failures

2. **Review Screenshot Configuration**
   - Consider changing `screenshot: 'only-on-failure'` to `screenshot: 'on'` for visual regression tests
   - Or use test-specific configuration

3. **Verify Test User Creation**
   - Check if `scripts/create-test-users.ts` has correct environment variables
   - Verify users are created in Supabase

## Next Steps

1. ✅ Check CI environment variable (not set, tests running)
2. ✅ List all tests (18 tests found)
3. ✅ Verify test user script exists
4. ⏳ Create test users (if needed)
5. ⏳ Run dashboard test individually
6. ⏳ Check HTML report for detailed results
7. ⏳ Generate all missing baselines

## Files Modified

- `e2e/visual-regression.spec.ts` - Improved dashboard test with better auth error handling
- `analyze-visual-tests.js` - Created analysis script
- `VISUAL-REGRESSION-ANALYSIS.md` - This document


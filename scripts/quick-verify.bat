@echo off
REM Quick verification script - runs each test suite once
REM For full verification, run multiple times manually or use verify-tests.bat

echo ============================================================
echo Quick Test Verification
echo ============================================================
echo.

echo [1/4] Unit Tests...
call npm run test:quick
if errorlevel 1 (
    echo ❌ Unit Tests FAILED
) else (
    echo ✅ Unit Tests PASSED
)
echo.

echo [2/4] Lint...
call npm run lint
if errorlevel 1 (
    echo ❌ Lint FAILED
) else (
    echo ✅ Lint PASSED (0 errors, 0 warnings)
)
echo.

echo [3/4] Accessibility Tests...
call npm run test:a11y
if errorlevel 1 (
    echo ❌ Accessibility Tests FAILED
) else (
    echo ✅ Accessibility Tests PASSED
)
echo.

echo [4/4] E2E Tests...
call npm run test:e2e
if errorlevel 1 (
    echo ❌ E2E Tests FAILED
) else (
    echo ✅ E2E Tests PASSED
)
echo.

echo ============================================================
echo Verification Complete!
echo ============================================================
echo.
echo To verify stability, run this script multiple times:
echo   for /L %i in (1,1,5) do @call scripts\quick-verify.bat
echo.


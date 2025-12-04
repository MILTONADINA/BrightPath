@echo off
echo ============================================================
echo Comprehensive Test Verification
echo ============================================================
echo.

setlocal enabledelayedexpansion

echo [1/4] Running Unit Tests 5 times...
echo ----------------------------------------
for /L %%i in (1,1,5) do (
    echo.
    echo Run %%i/5: Unit Tests
    call npm run test:quick > test-run-%%i.log 2>&1
    findstr /C:"Test Files" /C:"Tests" /C:"passed" /C:"failed" test-run-%%i.log
    if errorlevel 1 (
        echo Run %%i: FAILED or no output
    ) else (
        echo Run %%i: Completed
    )
)
echo.

echo [2/4] Running Lint 5 times...
echo ----------------------------------------
for /L %%i in (1,1,5) do (
    echo.
    echo Run %%i/5: Lint
    call npm run lint > lint-run-%%i.log 2>&1
    if errorlevel 1 (
        echo Run %%i: FAILED
        type lint-run-%%i.log | findstr /C:"error" /C:"warning" /C:"✖"
    ) else (
        echo Run %%i: PASSED (0 errors, 0 warnings)
    )
)
echo.

echo [3/4] Running Accessibility Tests 5 times...
echo ----------------------------------------
for /L %%i in (1,1,5) do (
    echo.
    echo Run %%i/5: Accessibility Tests
    call npm run test:a11y > a11y-run-%%i.log 2>&1
    findstr /C:"Test Files" /C:"Tests" /C:"passed" /C:"failed" a11y-run-%%i.log
    if errorlevel 1 (
        echo Run %%i: FAILED or no output
    ) else (
        echo Run %%i: Completed
    )
)
echo.

echo [4/4] Running E2E Tests 3 times (this may take a while)...
echo ----------------------------------------
for /L %%i in (1,1,3) do (
    echo.
    echo Run %%i/3: E2E Tests
    call npm run test:e2e > e2e-run-%%i.log 2>&1
    if errorlevel 1 (
        echo Run %%i: FAILED
    ) else (
        echo Run %%i: Completed
    )
)
echo.

echo ============================================================
echo Verification Complete!
echo ============================================================
echo.
echo Check the log files for detailed results:
echo   - test-run-*.log (Unit Tests)
echo   - lint-run-*.log (Lint)
echo   - a11y-run-*.log (Accessibility)
echo   - e2e-run-*.log (E2E)
echo.


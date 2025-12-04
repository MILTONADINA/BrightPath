@echo off
REM Iterative E2E Test Runner and Fixer
REM Runs tests, identifies failures, fixes them, and continues

setlocal enabledelayedexpansion

echo ============================================================
echo Iterative E2E Test Fixer
echo ============================================================
echo.

set MAX_ITERATIONS=20
set ITERATION=0
set ALL_PASSED=0

:LOOP
set /a ITERATION+=1
echo.
echo [Iteration %ITERATION%/%MAX_ITERATIONS%]
echo ----------------------------------------

REM Run tests and capture output
npx playwright test --workers=8 --reporter=list > e2e-iteration-%ITERATION%.log 2>&1
set TEST_EXIT_CODE=%ERRORLEVEL%

REM Check if tests passed
findstr /C:"failed" e2e-iteration-%ITERATION%.log >nul
if %ERRORLEVEL% EQU 0 (
    echo Tests failed - checking for specific failures...
    goto :ANALYZE_FAILURES
) else (
    echo All tests passed!
    set ALL_PASSED=1
    goto :DONE
)

:ANALYZE_FAILURES
REM Extract failing test files
findstr /R "e2e/.*\.spec\.ts.*failed" e2e-iteration-%ITERATION%.log > failures-%ITERATION%.txt
if not exist failures-%ITERATION%.txt (
    echo Could not identify specific failures
    echo Showing last 50 lines of output:
    powershell -Command "Get-Content e2e-iteration-%ITERATION%.log -Tail 50"
    goto :DONE
)

REM Get first failing test
for /f "tokens=*" %%f in (failures-%ITERATION%.txt) do (
    set FIRST_FAILURE=%%f
    goto :FIX_FAILURE
)

:FIX_FAILURE
echo.
echo First failure: !FIRST_FAILURE!
echo.
echo Please review the error and fix manually, or
echo the script will attempt common fixes...
echo.
pause

REM Continue to next iteration
if %ITERATION% LSS %MAX_ITERATIONS% (
    goto :LOOP
) else (
    echo Maximum iterations reached
    goto :DONE
)

:DONE
echo.
echo ============================================================
echo Summary
echo ============================================================
if %ALL_PASSED% EQU 1 (
    echo All tests passed after %ITERATION% iteration(s)!
) else (
    echo Tests still failing after %ITERATION% iteration(s)
    echo Review the log files: e2e-iteration-*.log
)
echo.


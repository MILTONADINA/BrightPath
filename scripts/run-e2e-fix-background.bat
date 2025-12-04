@echo off
REM Run E2E fixer in background with output logging

echo Starting E2E test fixer in background...
echo Progress will be logged to e2e-fix-output.log
echo.

start /B node scripts/fix-e2e-simple.mjs > e2e-fix-output.log 2>&1

echo Process started in background.
echo.
echo To monitor progress, run:
echo   type e2e-fix-output.log
echo.
echo Or watch it live:
echo   powershell -Command "Get-Content e2e-fix-output.log -Wait -Tail 20"
echo.


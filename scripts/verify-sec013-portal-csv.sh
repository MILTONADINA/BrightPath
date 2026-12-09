#!/usr/bin/env bash
# INV-SEC-126: bounded portal CSV regressions and preservation checks.
set -euo pipefail
cd "$(dirname "$0")/.."
node --test scripts/check-portal-csv-encoding.test.mjs
node scripts/check-portal-csv-encoding.mjs
pnpm --filter @brightpath/portal exec vitest run \
  src/tests/security/portal-csv-sweep.test.ts \
  src/tests/security/portal-csv-guard.test.ts \
  src/tests/security/portal-export-boundary.test.ts \
  src/tests/security/finance-csv-serialization.test.tsx \
  src/lib/csv/serializeCsv.test.ts \
  src/tests/lib/spreadsheet-safe.test.ts \
  src/tests/hooks/useFinanceExport.test.ts \
  src/tests/hooks/useBillingExport.test.ts \
  src/tests/hooks/useExport.test.ts \
  src/tests/components/attendance/AttendanceReports.test.tsx \
  src/tests/pages/support/stores/storesReports.test.ts \
  src/tests/lib/import/idempotency.test.ts \
  src/tests/lib/timetable-csv.test.ts \
  src/tests/components/settings/AuditLogViewer.test.tsx \
  src/tests/import/buildErrorsCSV.test.ts \
  src/tests/pages/platform/SecurityAuditLog.test.tsx \
  src/tests/pages/platform/DatabaseBrowser.test.tsx \
  src/tests/pages/platform/CustomReportBuilder.test.tsx \
  src/tests/components/csv/CSVImportWizard.test.tsx \
  src/tests/components/onboarding/steps/imports/CourseUnitsImport.test.tsx \
  src/tests/components/shared/ImportDialog.test.tsx \
  src/tests/components/onboarding/steps/imports/CourseImport.test.tsx \
  src/tests/components/onboarding/steps/imports/ClassesImport.test.tsx \
  src/tests/components/onboarding/steps/imports/templateWorkbookDownload.test.tsx \
  src/tests/components/onboarding/steps/DataImportStep.test.tsx \
  src/tests/lib/analytics/exportReports.test.ts \
  src/tests/lib/api/reports.test.ts \
  src/tests/components/finance/payment-history-csv.test.ts \
  src/tests/exports/cohort-export-fr-008.test.ts \
  src/tests/exports/cohort-export-fr-008-fr-010-sweep.test.ts \
  --no-coverage --maxWorkers=2 --reporter=dot

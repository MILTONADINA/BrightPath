# b86 cloud: Invoice and fee screens: failed option or total reads look like empty lists

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-invoice-form-read-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found on the base or among the lanes open today; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/components/fees/BulkInvoiceDialog.tsx:46-48` (terms, fee profiles, fee totals), `apps/portal/src/components/finance/CreateInvoiceDialog.tsx:84-92` (students, academic years), `apps/portal/src/pages/finance/InvoicesManagement.tsx:40` (students) and `apps/portal/src/pages/finance/FeesManagement.tsx:22` (fee totals) take only `data` from their queries.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. Bulk invoice dialog: when any of its three reads fails it shows "Could not load. Try again." with a retry and the submit control is disabled. The test fails before the code.

AC2. Create invoice dialog: the same for the student and academic-year reads; no invoice can be submitted. The test fails before the code.

AC3. Invoices page and fees page: a failed read shows the error with a retry, and no zero total or empty selector stands in for it. One test per page; each fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/components/fees/BulkInvoiceDialog.tsx`
- `apps/portal/src/components/finance/CreateInvoiceDialog.tsx`
- `apps/portal/src/pages/finance/InvoicesManagement.tsx`
- `apps/portal/src/pages/finance/FeesManagement.tsx`
- `apps/portal/src/tests/components/fees/BulkInvoiceDialog.test.tsx`
- `apps/portal/src/tests/components/finance/CreateInvoiceDialog.test.tsx`
- `apps/portal/src/tests/components/finance/CreateInvoiceDialog.validation.test.tsx`
- `apps/portal/src/tests/pages/finance/InvoicesManagement.test.tsx`
- `apps/portal/src/tests/pages/finance/FeesManagement.test.tsx`
- `apps/portal/src/tests/cloud-invoice-form-read-errors/**`
- `docs/evidence/cloud-invoice-form-read-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-invoice-form-read-errors/`.

`components/common/RetryError.tsx` is the existing error-with-retry component: use it, do not edit it. Do not change any amount, currency or payment logic, and nothing under `lib/api/` or `hooks/`.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/components/fees/BulkInvoiceDialog.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/finance/CreateInvoiceDialog.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/finance/CreateInvoiceDialog.validation.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/finance/InvoicesManagement.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/finance/FeesManagement.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-invoice-form-read-errors --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal typecheck
```

Run one at a time; the type check once, at the end. If another existing test covers a file you changed, run it too.

## Must not

- No secrets, no `.env` files, no Docker.
- No pin, baseline, generated file, script, workflow or inventory change.
- No cast or suppression (`as any`, `as unknown as`, `eslint-disable`, `@ts-ignore`, `skip`, `only`).
- No enabling or admitting of any operation; no backend change.
- MUI only; every portal file under 300 lines.

## Report

Commit `docs/evidence/cloud-invoice-form-read-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/components/fees/BulkInvoiceDialog.tsx:46
- apps/portal/src/components/finance/CreateInvoiceDialog.tsx:84

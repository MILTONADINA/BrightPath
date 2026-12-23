# b86 cloud: Settings screens: an outage looks like "not configured" (email, SSO, admission numbers, country preset, onboarding state)

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-settings-read-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/lib/api/settings/integrations.ts:165-172` (email) and `:213-220` (SSO) return `null` on any failure; `apps/portal/src/lib/api/settings/extended.ts:86-94` (SMS), `:130-139` (admission numbers), `:165-172` (two-factor status) do the same.
- `apps/portal/src/components/integrations/EmailConfigDialog.tsx:47-57`, `SSOConfigDialog.tsx:60-69` and `apps/portal/src/pages/settings/AdmissionNumberSettings.tsx:23-29` then show a blank or default form; saving the SSO or admission number form after such a failure can overwrite the stored settings (email saving is switched off by `EMAIL_INTEGRATION_AVAILABLE`, `integrations.ts:161`: leave that flag alone).
- `apps/portal/src/lib/api/settings/country-and-signup.ts:65,82,123,151` do the same for country presets, signup intents and onboarding state. `apps/portal/src/components/auth/SetupWizard.tsx:115` then says the country configuration was "not found"; `apps/portal/src/pages/SetupRequired.tsx:121-136` diagnoses "no school" and offers setup recovery.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. Each of those reads rejects when the request fails and returns `null` only when the server answered with no record. One rejection test per function; each fails before the code.

AC2. The email dialog, the SSO dialog and the admission number page show "Could not load. Try again." with a retry, and their save controls are disabled until a read succeeds. The tests fail before the code.

AC3. The setup wizard reports a failed preset read as a load failure the user can retry, not as "not found". The test fails before the code.

AC4. The setup-required page shows a "could not check" state with a retry when the onboarding-state read fails, and offers no setup recovery action in that state. The test fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/settings/integrations.ts`
- `apps/portal/src/lib/api/settings/extended.ts`
- `apps/portal/src/lib/api/settings/country-and-signup.ts`
- `apps/portal/src/components/integrations/EmailConfigDialog.tsx`
- `apps/portal/src/components/integrations/SSOConfigDialog.tsx`
- `apps/portal/src/components/auth/SetupWizard.tsx`
- `apps/portal/src/pages/settings/AdmissionNumberSettings.tsx`
- `apps/portal/src/pages/SetupRequired*.tsx`
- `apps/portal/src/hooks/useTwoFactor.ts`
- `apps/portal/src/tests/lib/api/settings.test.ts`
- `apps/portal/src/tests/components/integrations/EmailConfigDialog.test.tsx`
- `apps/portal/src/tests/components/integrations/SSOConfigDialog.test.tsx`
- `apps/portal/src/tests/pages/SetupRequired.test.tsx`
- `apps/portal/src/tests/cloud-settings-read-errors/**`
- `docs/evidence/cloud-settings-read-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-settings-read-errors/`.

`SetupRequired.tsx` is at 289 lines: move new view code to a new file beside it (`pages/SetupRequired*.tsx`). `lib/api/analytics/tracking.ts` has a similar reader that is not yours.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/settings.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/integrations/EmailConfigDialog.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/integrations/SSOConfigDialog.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/SetupRequired.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-settings-read-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-settings-read-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/settings/integrations.ts:165
- apps/portal/src/lib/api/settings/extended.ts:86
- apps/portal/src/pages/SetupRequired.tsx:121

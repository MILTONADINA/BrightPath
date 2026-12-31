# Portal self-signup and trial candidate — 2026-12-22

## Round 2 continuation — current result

OUT-OF-LANE: apps/portal/src/routes/public.routes.tsx and the school shell need practice mounting; canonical generated-operation bindings and authorized export retrieval remain integration-owner work. Do not build or enable those here.

Bounded continuation completed: the two newly authorized legacy test files now exercise the server-quote contract. Overall journey verdict remains PARTIAL because a mounted, generated-contract-bound practice journey and completed export retrieval are not this lane's deliverables. No release readiness or production status is claimed. The round-1 section below is historical evidence, including its then-red legacy tests; it is superseded by round 2 for their current status.

Start command: `git status --short && git branch --show-current && git log -3 --oneline`.
Start output: `feature/portal-signup-trial-20261222` and `a273a9b237 fix(portal): replace fixed signup quotes with BFF trial views; prove 44 journey and accessibility checks`.
Read that commit and this full predecessor evidence before editing. Read trace rows P01/P13/P14 and G01/G16/G20, BLUEPRINT.md:879-918 and features/feature-93-workflow-account-release-recovery.md:199-225. No already-proven UI implementation was redone. Source patterns remain CustomPlanStep.tsx:17-43 (quote scope and independent confirmation), CustomPlanPriceSummary.tsx:4-16 (exact wire amounts), and fixtures.test-helper.ts:4-11 (test-only contract fixture).

### Numbered deliverables and files

1. Existing BFF registration, email-confirmation, school-description and server-held resume are unchanged. Their page and transport tests ran in the same final focused invocation as the migrated tests. Actual generated bindings, served route/session landing and cross-browser recovery remain integration work.
2. Migrated apps/portal/src/tests/components/onboarding/CustomPlanStep.test.tsx and CustomPlanPriceSummary.test.tsx from numeric estimates, fixed KES fees, optional modules and storage/seat charges to the existing typed server quote. Tests render the real MUI components; no mocked price-summary component, global icon injection, UI-component mocks, numeric calculation or obsolete JSX props remain. No runtime source changes remain after restoring the deliberate mutations.
3. Existing trial reminders, early payment, retained read-only/export-request and verified-payment readback tests ran unchanged in the final invocation. Export retrieval/provider effects and backend enforcement remain integration work, not simulated completion.
4. No route, catalogue, generated source, enabled-screen list or module registration changed. Exact candidate entries are in the preserved handoff below.
5. Retained screen axe/keyboard checks ran; the migrated summary now additionally checks axe on populated and missing-quote states. Back is activated by keyboard; Continue is checked during loading and after server readback. This is jsdom evidence, not real-browser or assistive-device certification.

### Assertion-by-assertion replacement ledger

Each original assertion has a `Replaces` or `Preserves` comment immediately beside its executable replacement in the test. All original test cases remain, identified S01-S14 and P01-P11. No assertion was dropped without a replacement.

CustomPlanStep.test.tsx:

| ID | Original assertion | Replacement |
|---|---|---|
| S01 | Build Your Custom Plan heading | Accessible All modules included heading |
| S02 | Features card | Server price and region version |
| S03 | Capacity & Limits card | Quoted expected count and country |
| S04 | Mock price-summary test id | Real labelled server quote |
| S05 | Back text | Back accessible button |
| S06 | Continue to Payment text | Continue button; disabled until quote resolves |
| S07 | onBack called | Keyboard activation calls onBack exactly once |
| S08 | onNext called | Exact quote handed off, with independent second country/count request |
| S09a | Core checkbox checked | All modules included heading |
| S09b | Core checkbox disabled | No entitlement-changing checkbox exists |
| S10 | SMS checkbox unchecked | Server trial length and SMS allowance |
| S11 | Fixed KES 2,000 monthly base fee | Server unit price/minimum; no base fee |
| S12 | Student Seats input | Exact expected-student/country quote request |
| S13 | Storage input | Server subtotal; no capacity spinbutton |
| S14 | Select the modules you need | Unjoined published-price refusal; disabled Continue and no handoff |

CustomPlanPriceSummary.test.tsx:

| ID | Original assertion(s), in original order | Replacement(s), same order |
|---|---|---|
| P01 | No Selected Features; no SMS Communications; Student Seats (200 units); +5,000 KES; Storage (10 units); +1,000 KES; 6,500 KES | Same two absence assertions; expected count/country; server rate/minimum; all modules included; server subtotal; exact server total/period |
| P02 | Total Monthly Cost heading | Accessible all-modules heading |
| P03 | Estimated 5,000 KES | Exact USD 64.000000 server decimal total |
| P04 | Base Platform Fee; at least one 2,000 KES | No setup fee/expiry; non-default server rate/minimum |
| P05 | per month | Server term then month on rerender, no stale total |
| P06 | Selected Features; SMS Communications | All-modules heading; changed server trial/SMS allowance |
| P07 | No Selected Features | Same absence assertion |
| P08 | Capacity Charges; Student Seats | Server zero subtotal; zero active-student basis; server minimum total |
| P09 | Subject to approval | Immutable price/region versions plus expiry |
| P10 | +1,000 KES optional feature | Exact server tax; null-tax refusal to assume a rate |
| P11 | Mock card container | Real labelled summary; populated/empty axe; missing quote has alert and no summary |

### Round-2 commands and exact results

R0 dependency synchronization (before tests):
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
Output: `Already up to date`
Last line: `Done in 49.4s`

R1 EXPECTED failing mutation proof:
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/tests/components/onboarding/CustomPlanStep.test.tsx src/tests/components/onboarding/CustomPlanPriceSummary.test.tsx --reporter=verbose`
Temporary mutations: summary displayed subtotal instead of server total; handoff replaced the confirmed quote's total with '0.00'. P03/P05/P08 and S08 failed, respectively. The failures detect the class of local substitution of authoritative quote amounts at display and handoff, including minimum-due vs zero-subtotal cases.
Output: `      Tests  4 failed | 21 passed (25)`
Exact error: `TestingLibraryElementError: Unable to find an element with the text: USD 64.000000 per term, prepaid. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.`
Last line: ` ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run --no-coverage --maxWorkers=3 src/tests/components/onboarding/CustomPlanStep.test.tsx src/tests/components/onboarding/CustomPlanPriceSummary.test.tsx --reporter=verbose`
Both mutations restored with targeted patches before R2. `git diff -- apps/portal/src/components/onboarding/CustomPlanStep.tsx apps/portal/src/components/onboarding/CustomPlanPriceSummary.tsx` returned no output, confirming no runtime-source delta.

R2 restored passing run — all six affected journey/quote files in ONE invocation, no test-name filter, run once passing:
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/tests/components/onboarding/CustomPlanStep.test.tsx src/tests/components/onboarding/CustomPlanPriceSummary.test.tsx src/lib/api/self-signup/client.test.ts src/pages/signup/SelfSignupPage.test.tsx src/components/onboarding/TrialStandingBanner.test.tsx src/components/onboarding/CustomPlanStep.self-signup.test.tsx --reporter=verbose`
Output: ` Test Files  6 passed (6)`
Output: `      Tests  69 passed (69)`
Last line: `   Duration  8.48s (transform 832ms, setup 1.78s, import 6.19s, tests 9.36s, environment 4.39s)`

R3 (from apps/portal):
`pnpm exec eslint src/tests/components/onboarding/CustomPlanStep.test.tsx src/tests/components/onboarding/CustomPlanPriceSummary.test.tsx --no-warn-ignored --max-warnings=0 && printf 'PASS migrated onboarding test eslint\n'`
Last line: `PASS migrated onboarding test eslint`

R4 focused strict TypeScript (not whole-project):
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal exec tsc -p /Users/milton/.hermes/cache/scratch/portal-signup-r2-typecheck-1222.json --noEmit --incremental false && printf 'PASS focused signup and migrated legacy TypeScript check\n'`
Last line: `PASS focused signup and migrated legacy TypeScript check`
Scratch config extends the portal tsconfig, disables composite/incremental output and selects both migrated legacy files, existing signup client/page tests, quote/trial tests and existing Vite/axe/matcher declarations. No repository type-check configuration or baseline changed.

R5:
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node scripts/check-backend-jest-mount-scope.mjs`
Last line: `PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)`

R6:
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test scripts/script-tests-registered.test.mjs`
Output: `ℹ pass 15`
Output: `ℹ fail 0`
Last line: `ℹ duration_ms 287.977542`
R5/R6 source inspected before execution; neither selected invocation contacts a hosted service. Memory guards returned OK. No Docker, application server, full suite, full-project type check or release gate run was performed.

### Current ports and remaining integration

SelfSignupPort, SignupBffBindings and onOpenSchool are unchanged; details and candidate catalogue entries remain in the round-1 handoff below. No new approver policy or grant family is involved; A1-A4 do not require an invented policy value or grant here. A6 is applied by leaving release admission untouched.

```json
{
  "verdict": "PARTIAL",
  "commits": [],
  "built": [
    { "point": 1, "tests": ["SelfSignupPage.test.tsx", "client.test.ts"], "scope": "existing candidate BFF and resume checks rerun" },
    { "point": 2, "tests": ["CustomPlanStep.test.tsx", "CustomPlanPriceSummary.test.tsx", "CustomPlanStep.self-signup.test.tsx"], "scope": "legacy assertion contract migration complete; restored mutation proof" },
    { "point": 3, "tests": ["TrialStandingBanner.test.tsx"], "scope": "existing trial/read-only checks rerun" },
    { "point": 4, "tests": [], "scope": "admission unchanged; owner entries retained below" },
    { "point": 5, "tests": ["CustomPlanPriceSummary.test.tsx", "CustomPlanStep.test.tsx", "SelfSignupPage.test.tsx", "TrialStandingBanner.test.tsx", "CustomPlanStep.self-signup.test.tsx"], "scope": "component axe/keyboard, not real-browser certification" }
  ],
  "not_built": [
    { "point": 1, "why": "generated-operation binding, route mounting and authorized session landing belong to integration owner" },
    { "point": 3, "why": "authorized completed export retrieval and actual backend/provider enforcement belong to integration owner" },
    { "point": 5, "why": "real-browser/assistive-device and adverse-network acceptance remains" }
  ],
  "ports": ["SelfSignupPort", "SignupBffBindings", "onOpenSchool"],
  "catalogue_entries_needed": ["owner-assigned register/confirm/resume/founder/quote/standing/pay/export operations", "signup/verification/resume and school-standing screens"],
  "module_registration_needed": [],
  "migrations": [],
  "follow_ups": ["join canonical generated operations and pre-school custody", "mount practice routes and school shell", "complete authorized export retrieval", "integrated backend and real-browser acceptance" ]
}
```

### LESSONS — round 2

Anomaly | Instance fix | Tool/source cause | Class check | Proof
Legacy tariff expectations masked the real quote contract | Migrated every assertion beside its replacement, removing obsolete component mocks | Original CustomPlanStep.test.tsx:34-37 mocked numeric estimatedPrice, CustomPlanPriceSummary.test.tsx:33-42 encoded obsolete tariffs | Render real components against typed server fixtures and assert exact display/handoff fields | R1 fails on both local-amount substitutions; R2 passes all selected files after restoration.

## Round 1 — historical predecessor record (not current legacy-test status)

OUT-OF-LANE: apps/portal/src/tests/components/onboarding/CustomPlanStep.test.tsx and CustomPlanPriceSummary.test.tsx require contract migration; routes, generated API bindings and school-shell mounting require the integration owner.

Verdict: PARTIAL. The in-lane candidate components and BFF transport are implemented and exercised. This is not a served practice deployment, release admission, a real email delivery, a real school activation, or a downloaded export. The existing fixed-price component tests are red after the requested commercial-model replacement, not inherited red. They cannot be edited within this job's lane.

Source: base 6260fbb9ddc872518091235970770d3698b9e831, branch feature/portal-signup-trial-20261222 (git status --short; git branch --show-current; git rev-parse HEAD at start).

## Authority and source reconciliation

- Read the complete assigned prompt and the complete self-signup trace. Trace rows P01, P13 and P14 / gaps G01, G16 and G20 are addressed as dormant candidate UI, never by interpreting a generic 503 as an unpaid-school signal.
- BLUEPRINT.md:879-918 requires server-owned idempotent progress and no client-created entitlement. The job's 2026-12-22 order supersedes the trace's older no-trial price direction for this candidate only.
- features/feature-93-workflow-account-release-recovery.md:199-225 requires loading, unavailable, indeterminate and minimum-rights states; exact decimal amounts and no queued billing writes.
- Existing transport: apps/portal/src/lib/api/auth/web-session-helpers.ts:92-144. Reused without modification: same-origin /api/v1, cookie include, no-store, redirect error, same-origin mode, CSRF and idempotency header, generic HTTP failure classification and bounded fetch.
- BP-SAAS-TRIAL-001 source: backend/src/tenancy-lifecycle/tenant-trial.service.ts:17-36,68-87. Its persisted active/expired/cancelled state and server window remain server authority. The UI does not call its operator-only start route or calculate a new trial. The joining backend projects its trial standing into this lane's contract; the mapping is not implemented here.
- The first-school profile and PlanStepAdapter remain unchanged. No catalogue, enabled-screen list, signed file, generated API file, invariant baseline or migration was edited. Existing ADR-005 custody, exact-money and server-authority invariants are applied, not replaced with new authority.

## Deliverables by numbered point

1. SelfSignupPage and SignupStageForm: register email/password, confirm email code, name/country/institution type/expected-student count, server readback, opening/unknown states, explicit enter-school handoff. MUI only, labelled required inputs, keyboard submission and focused step headings. No phone/social controls, provider SDK fallback, client tenant selection, localStorage, IndexedDB or generic offline replay. Resume reads server-held progress and restores school fields. An opaque failure never creates an unpaid or open state. The onOpenSchool callback is an integration port for the existing BFF/MFA school session; no fake dashboard is rendered.

2. CustomPlanStep and CustomPlanPriceSummary replace the old KES base-fee/module/seat arithmetic with a typed, versioned server quote. Exact amount strings are displayed without numeric coercion: currency, country, expected/active basis, quantity, unit rate, minimum, subtotal, tax-or-unknown, total, period, expiry, price/region versions, trial length and SMS allowance. Unjoined/empty pricing refuses with no fallback; country/count mismatches refuse. Continue re-reads and requires review of a changed quote. Expiring data is removed using server-relative validity and monotonic elapsed time, never the browser wall clock. Pending handoff from a previous school is discarded. The old feature-priced CustomPlanConfig is now a SignupQuote alias; there are no runtime callers outside these components in the source search, but the legacy tests require migration.

3. TrialStandingBanner: server days-left and 7/3/1 reminders, exact active-student quote, pay early, server-supplied paid-period start, grace/paid/restricted/read-only states, retention notice, export request and pay-to-reopen controls. Pending/indeterminate/lost payment answers never reopen access. Even a verified payment reply triggers a fresh standing read; only that read displays paid access. Restriction is never presented as lifted by payment. Stable request intents survive retry within the mounted journey and payment intents are bound to quote/version. Freshness is bounded by snapshot validity, quote expiry and (during trial) trial end. Revalidation drops previous private data; owner replacement fences late replies. Browser focus, online and pageshow trigger revalidation. No UI boolean grants backend write authority.

4. Enabled-screen lists and routes remain untouched. See catalogue_entries_needed and follow_ups below. The candidate is importable/mountable in an isolated practice host, but the existing public routes still redirect and release admission remains closed.

5. New tests run axe plus keyboard checks for register, confirm-email, school-details, opening, open-school, data-backed quote, trial reminders and read-only export/payment. Unavailable signup and empty quote also have axe checks. This is jsdom component/keyboard evidence, not real-browser/assistive-device or WCAG certification.

## Files

- apps/portal/src/components/auth/signup/SignupStageForm.tsx
- apps/portal/src/pages/signup/SelfSignupPage.tsx
- apps/portal/src/pages/signup/SelfSignupPage.test.tsx
- apps/portal/src/lib/api/self-signup/contract.ts
- apps/portal/src/lib/api/self-signup/client.ts
- apps/portal/src/lib/api/self-signup/client.test.ts
- apps/portal/src/lib/api/self-signup/use-signup-resource.ts
- apps/portal/src/lib/api/self-signup/fixtures.test-helper.ts
- apps/portal/src/components/onboarding/CustomPlanStep.tsx
- apps/portal/src/components/onboarding/CustomPlanPriceSummary.tsx
- apps/portal/src/components/onboarding/CustomPlanStep.self-signup.test.tsx
- apps/portal/src/components/onboarding/TrialStandingBanner.tsx
- apps/portal/src/components/onboarding/TrialStandingBanner.test.tsx
- docs/evidence/portal-signup-trial-20261222.md

## Executed verification

Before tests: CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Output: Already up to date
Last line: Done in 50.8s
Memory guard ran before heavy checks; every executed guard returned OK, not HIGH. Test parallelism was capped at --maxWorkers=3. No Docker or server was started.

C1 (restored final focused tests, run once passing):
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/lib/api/self-signup/client.test.ts src/pages/signup/SelfSignupPage.test.tsx src/components/onboarding/TrialStandingBanner.test.tsx src/components/onboarding/CustomPlanStep.self-signup.test.tsx --reporter=verbose
Output lines:
 Test Files  4 passed (4)
      Tests  44 passed (44)
Last line:
   Duration  14.94s (transform 2.04s, setup 2.68s, import 12.85s, tests 15.41s, environment 4.82s)

C1 includes an end-to-end rendered register/confirm/create flow through the actual BFF client and a fetch transport stub. It asserts exact school fields arriving at /api/v1/candidate/school, cookie mode, CSRF, and independent progress readbacks. Candidate paths occur only in tests; production paths have no default. The client test independently covers every port operation's exact wire fields and every operation's response after a custody rotation. No hosted service was contacted by those stubs.

C2 (focused TypeScript, not whole-project type checking):
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal exec tsc -p /Users/milton/.hermes/cache/scratch/portal-signup-typecheck-1222.json --noEmit --incremental false && printf 'PASS focused signup TypeScript check\n'
Last line: PASS focused signup TypeScript check
The scratch config extends apps/portal/tsconfig.app.json, disables composite/incremental output, and selects this lane's changed source/tests plus existing Vite/axe/matcher declarations. It does not select the incompatible legacy tests or assert global type convergence.

C3 (from apps/portal):
pnpm exec eslint src/lib/api/self-signup src/pages/signup src/components/auth/signup/SignupStageForm.tsx src/components/onboarding/CustomPlanStep.tsx src/components/onboarding/CustomPlanPriceSummary.tsx src/components/onboarding/TrialStandingBanner.tsx src/components/onboarding/TrialStandingBanner.test.tsx src/components/onboarding/CustomPlanStep.self-signup.test.tsx --no-warn-ignored --max-warnings=0 && printf 'PASS portal signup touched-file eslint\n'
Last line: PASS portal signup touched-file eslint

C4:
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node scripts/check-backend-jest-mount-scope.mjs
Last line: PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)

C5:
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test scripts/script-tests-registered.test.mjs
Output: ℹ pass 15
Output: ℹ fail 0
Last line: ℹ duration_ms 273.487125
Both checker sources were inspected for remote/hosted calls before execution.

C6 (required follow-up, NOT passing and NOT inherited):
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/tests/components/onboarding/CustomPlanStep.test.tsx src/tests/components/onboarding/CustomPlanPriceSummary.test.tsx --reporter=dot
Output:       Tests  23 failed | 2 passed (25)
Exact representative error:
TestingLibraryElementError: Unable to find an element with the text: Base Platform Fee. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.
Last line:
 ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run --no-coverage --maxWorkers=3 src/tests/components/onboarding/CustomPlanStep.test.tsx src/tests/components/onboarding/CustomPlanPriceSummary.test.tsx --reporter=dot
These assert the removed fixed monthly base fee, optional paid modules, local capacity arithmetic and the old mocked component API. Preserving those assertions' old outputs would reintroduce the defect. They are outside this lane, left intact, and explicitly block a DONE/convergence claim. The legacy summary JSX props also need updating before whole-project type checking; that broader check was forbidden here.

## Break-and-restore proofs

M1 used the same command as C1 before restoring four deliberate source mutations: inverted custody comparison, inverted confirmation stage, extended resource lifetime to the timer ceiling, inverted quote equality. Expected mutation outputs included:
 × src/lib/api/self-signup/client.test.ts > candidate self-signup BFF contract > fences resume replies after a custody rotation 8ms
 × src/components/onboarding/TrialStandingBanner.test.tsx > trial and retained read-only standing > drops trial data and payment controls at trial end even when snapshot validity is longer 26ms
 × src/components/onboarding/CustomPlanStep.self-signup.test.tsx > data-backed all-module onboarding quote > changed quote must be reviewed and confirmed again before handoff 1035ms
Aggregate:       Tests  18 failed | 24 passed (42)
Raw log: /Users/milton/.hermes/cache/terminal-output/out-1797932147-7238-d940.log
This run also exposed test selector and async-rejection defects, recorded below; it is not claimed as a clean four-failure-only mutation run.

M2 isolated the confirmation mutation after fixing the required-MUI-label test selectors:
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/pages/signup/SelfSignupPage.test.tsx -t 'registers, confirms' --reporter=verbose
Expected error: TestingLibraryElementError: Unable to find role="heading" and name "Add your school"
Output:       Tests  1 failed | 9 skipped (10)
The skipped count is the command's test-name filter, not a .skip annotation. All source mutations were restored; additional transport and in-flight handoff tests were then added. C1 runs all final files with no test-name filter and no skips and is the independent restored passing evidence.

## Ports

SelfSignupPort (contract.ts) is a small candidate projection with fakeSignupPort used only in tests. It is explicitly not a generated wire contract and cannot manufacture authority.

- resume/register/confirm/createSchool: backend-owned stage and durable pre-school progress; no caller tenant, role, owner id, plan, trial length or total fields.
- quote: country and expected count in; immutable price/region/quote identifiers and exact-decimal projection out. No price calculation in the browser.
- standing: current server clock/validity, trial standing/days/reminder, active-enrolment quote, independent paid/grace/read-only/restricted state and allowed billing/export presentation actions.
- pay: quote id/version plus stable intent only; pending/indeterminate/verified result. No browser redirect is interpreted as settlement.
- requestExport: authorized server export request only. A completed export/download viewer is not implemented by this port.
- SignupBffBindings: canonical relative operation paths, current CSRF proof, custodyRevision that changes on every pre-school custody or school-session replacement, optional fetch injection for tests. No default/guessed URL or direct provider access. The integration owner must connect this to the canonical generated API and pre-principal CSRF/custody ceremony. Missing CSRF refuses mutations.
- onOpenSchool: authorized school-session/MFA landing handoff owned by route/shell integration, not a client entitlement grant.

## Catalogue and integration handoff

catalogue_entries_needed:
- Owner-assigned exact operation ids/contracts for registration, mailbox confirmation, durable pre-school resume/status, verified-founder school opening, expected-count price-list quote, active-student billing standing, early/reopen payment initiation and authorized retained-data export.
- Candidate screens: /signup, /verify-email, /school-admin/signup, /resume-signup and a school-shell standing/billing surface. Existing route redirects at public.routes.tsx:74-75,138-139 must be deliberately replaced only in the authorized practice composition; release enabled-screens remain separately governed.
- No operation id is invented here; BP-SAAS-TRIAL-001 is reused as the server trial requirement, not mislabeled as a public start operation.

module_registration_needed: none in this portal lane; backend builders/integration own their module registrations.
migrations: none.
rows_not_built: existing data migration/mapping and SMS sending; this lane only displays versioned allowance data.

follow_ups:
1. Migrate both out-of-lane legacy component tests to the data-backed quote contract without suppressions, assertion deletion or ratchet changes; run them and the full owner-controlled portal checks. The new focused tests are not a substitute for fixing that red.
2. Bind the candidate port to actual backend generated contracts and server-held pre-school cookie/CSRF custody; prove restart and cross-browser resume/recovery and institution/country admission against those controllers.
3. Mount signup/resume routes and the trial banner in the practice school shell; wire onOpenSchool through existing BFF hydration/MFA and approved empty-school landing. Keep release profiles/catalogue/signatures closed pending owner admission.
4. Wire authorized export preparation, status and completed-file retrieval; no downloaded export is claimed by this change.
5. Prove real backend trial start/one-school-and-email eligibility, metered prices, reminders, expiry read-only write refusal, retained reads/export, provider-verified reopen and restriction preservation. Browser controls are not those backend proofs.
6. Real-browser axe/keyboard/assistive-device and low-end/adverse-network evidence; no server/Playwright/Docker/full build or full-project type check was run here.

## LESSONS

Machine-readable bounded-task handoff (commit id is supplied by the final git log, not self-bound here):

```json
{
  "verdict": "PARTIAL",
  "commits": [],
  "built": [
    { "point": 1, "tests": ["SelfSignupPage.test.tsx", "client.test.ts"], "scope": "candidate BFF journey and server resume; landing callback only" },
    { "point": 2, "tests": ["CustomPlanStep.self-signup.test.tsx"], "scope": "server quote replaces local tariffs" },
    { "point": 3, "tests": ["TrialStandingBanner.test.tsx", "client.test.ts"], "scope": "trial/read-only/payment/export-request presentation" },
    { "point": 4, "tests": [], "scope": "admission unchanged; entries listed for owner" },
    { "point": 5, "tests": ["SelfSignupPage.test.tsx", "CustomPlanStep.self-signup.test.tsx", "TrialStandingBanner.test.tsx"], "scope": "axe and keyboard component checks" }
  ],
  "not_built": [
    { "point": 1, "why": "route/shell and generated backend bindings are outside the lane; no served school/MFA landing or cross-browser recovery proof" },
    { "point": 2, "why": "legacy tariff tests outside the lane remain red and require contract migration" },
    { "point": 3, "why": "backend enforcement/provider effects and completed export download are not this UI port; integration remains" },
    { "point": 5, "why": "real-browser/assistive-device and adverse-network acceptance remains" }
  ],
  "ports": ["SelfSignupPort", "SignupBffBindings", "onOpenSchool"],
  "catalogue_entries_needed": ["owner-assigned register/confirm/resume/founder/quote/standing/pay/export operations", "signup/verification/resume and school-standing screens"],
  "module_registration_needed": [],
  "migrations": [],
  "follow_ups": ["migrate both legacy onboarding component tests", "join canonical backend/generated contracts and pre-school custody", "mount practice routes/school shell", "complete authorized export retrieval", "run integrated backend and real-browser acceptance"]
}
```

Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof
- Synchronous parse threw before a promised mutation rejection | Made input-validating client methods async | client.ts input validation must preserve SelfSignupPort's Promise rejection contract | client.test.ts privilege-injection check asserts rejection before fetch | M1 exposed the thrown ZodError; C1 passes the same refusal assertion.
- Exact label-text queries included MUI's required asterisk | Query accessible textbox/spinbutton names instead | SelfSignupPage.test.tsx originally used getByLabelText with exact raw label text | rendered keyboard journey and axe checks | M1 exposed the selector mismatch; M2 reaches the real confirmation mutation; C1 passes all screens.
- Effect cleanup triggered exhaustive-deps ref warning | Extracted stable invalidate callback | use-signup-resource.ts cleanup incremented a ref inline | touched-file eslint plus late-owner-response tests | initial eslint output: ESLint found too many warnings (maximum: 0). C3 passes with no suppression.
- Fixture discriminants widened to string through vi.fn | Typed mock signatures from SelfSignupPort | fixtures.test-helper.ts lacked contextual mock function signatures | focused strict TypeScript | initial TS2322 diagnostics; C2 passes.
- Shell TMPDIR differed from the documented scratch location | Used explicit scratch config path and included Vite declarations | verification recipe assumed environment TMPDIR matched the tool scratch directory | focused compiler path resolution and strict checking | initial TS5058 path-does-not-exist; C2 passes with the explicit path. No repository config was weakened.
- Tool kernel eviction lost imported file helper | Reinitialized imports / used direct tools | execute_code reported state_lost, not a repo defect | do not rely on earlier tool-kernel imports | subsequent direct V4A patches and checks succeeded.
- Legacy tests encode replaced tariffs | Left them intact and reported exact red and out-of-lane migration | legacy tests' fixed base-fee/component mocks conflict with the new all-module quote model | C6 plus C1 no-fallback/changed-quote tests | C6 reports 23 failures; do not claim convergence or restore fabricated local fees to make them green.

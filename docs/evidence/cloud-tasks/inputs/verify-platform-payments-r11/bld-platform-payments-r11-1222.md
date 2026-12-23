# Task: Continue, with the answers below: Continue, with the answers below: Continue, with the answers below: Continue, with the answers below: Continue, with the answers below: Continue, with the answers below: One payment-provider interface with Stripe and M-Pesa adapters, sandbox only (gaps G12, G13)

Class: build (continuation). Clone: this checkout, on its current branch `feature/platform-payments-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-114228-sonnet-bld-platform-payments-r10-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: CTO 12-22: round 10 is kept. The second read-only verifier returned FIX; read its result first: <MAC>/Library/Application Support/BrightPath/reviews/verify-platform-payments-r10-1222.json (findings V1 to V9 with locations, scenarios and repairs; its probe is /private/tmp/claude-501/s/613042728385/scratchpad/verify-platform-payments-r10-1222/probe.mjs). F1 to F9 are closed as written. Round 10 introduced V1 and worsened V2; both are high. Your round 10 narrowed a clause to fit the code: this round the code is made to fit the clause. Nothing is live (the module is unregistered and takes sandbox keys only). The school-finance cleanup and subscription helper files under backend/src/finance are in your lanes this round ONLY for the smallest change V1 and V4 need; their existing specs change by additions only. New migrations this round use only timestamps starting 20261223212 (additive only; an existing migration is never edited).

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-MONEY-002, INV-MONEY-271, INV-TENANCY-030
AC1. V1 (high): a platform collection never makes the school-finance cleanup fail a row whose platform intent is still payable: keep the marker on the reservation row at bind, or make the cleanup skip platform-journalled rows (pick the one that touches less shared code and say why); test on the in-process PostgreSQL: bind, run the cleanup read as the verifier's probe does, the row is still pending and no second reservation can be made while the first intent is payable; the probe that showed paid in the journal with a failed row now shows them agreeing
AC2. V2 (high): a failure where nothing was sent (M-Pesa OAuth failure) or a definitive provider rejection does not use up the school's claim: the attempt is released or retired in the same transaction that records the failure, and the school can pay that invoice again; an outcome that is truly unknown still holds the claim; one test per case, each failing before the fix
AC3. V3 and V5: an account read that fails after the claim, and a lost reply older than 24 hours, no longer lock the platform path for ever: each ends in a recorded state from which the school can pay again or an operator action is named in the response code; nothing is charged twice; tests
AC4. V4: a school-finance card request already in flight for the same reservation is detected before the platform path posts: only one path can post for one reservation; the test starts the finance intent first, then the platform claim, and neither is left unable to collect
AC5. V6, V7, V8: a stale quote caught at dispatch answers QUOTE_STALE and journals nothing, as the clause says; a provider reference held by a failed finance row of the same invoice answers its own code and binds nothing; the mismatch-guard trigger reads keep their tenant and school predicates, proven by a mutant that removes each and fails a test
AC6. The clause is restored to what the product needs: the two sentences round 10 narrowed ("refused before the claim", "backend/src/finance") are rewritten so that a school is never left charged, or with its claim used up, without a payment going out; say which code now enforces each sentence. If one cannot be met inside your lanes, say exactly what is missing instead of narrowing the sentence
AC7. P8-72, the roadmap item still with no code: "A school's fee collection from parents proven separate from what it pays the platform": a test on the in-process PostgreSQL shows that a platform collection writes no school fee table and a school fee collection writes no platform payment table, with separate provider accounts, separate idempotency scopes and separate ledgers, and a census test fails when a file under backend/src/platform-payments imports a school fee writer or the reverse
AC8. V9 is for the integration owner: write the exact change that settles a platform-paid payment onto its invoice (file and line), do not build it outside your lanes; the report lists every V id as CLOSED with its test, or OPEN with the reason

## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

Added to your lane for this round: `backend/src/finance/payment-cleanup-subscriptions.helper.ts`, `backend/src/finance/payment-cleanup-subscriptions.helper.spec.ts`, `backend/src/finance/subscription-mpesa-provider.helper.ts`, `backend/src/finance/subscription-mpesa-provider.helper.spec.ts`, `backend/src/finance/payment-provider-query-http.helper.ts`, `supabase/migrations/202612230120*`, `supabase/migrations/20261223212*`.

## The original task (unchanged; still binding)


Class: build (continuation). Clone: this checkout, on its current branch `feature/platform-payments-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-085847-sonnet-bld-platform-payments-r9-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: CTO 12-22: the read-only verifier returned FIX on f7059a7007; its report is <MAC>/Library/Application Support/BrightPath/reviews/verify-platform-payments-r9-1222.json (read it first: findings F1 to F9 with file and line). The three earlier faults are confirmed repaired. My picks on its questions: the code follows the clause (a mismatch is held as indeterminate with a reconciliation record); a failed-before-send request must not burn the claim; outstanding is checked at collection. The forward-recovery notes are yours to add as comment lines: these migrations exist on this branch only. Regenerating the two security inventories and moving the G3.4 pin are mine at the join.

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)


## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

## The original task (unchanged; still binding)


Class: build (continuation). Clone: this checkout, on its current branch `feature/platform-payments-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-083323-sonnet-bld-platform-payments-r8-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: round 8 is committed (4dc2f369da): keep it. Your two questions are decided (CTO): (a) the two finance helpers accept exact decimal text; no justified comment and no change to the separation test. In backend/src/finance you may change only those two helper files and their tests. And yes, add the tenant_id index. The G3.4 table-count pin, restore notes, migration review declarations and security inventories stay with their owners: give the measured value and the command for each. New migrations this round use only timestamps starting 20261222231 (additive only; an existing migration is never edited).

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)


## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

Added to your lane for this round: `backend/src/finance/**`, `supabase/migrations/20261222231*`.

## The original task (unchanged; still binding)


Class: build (continuation). Clone: this checkout, on its current branch `feature/platform-payments-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-080944-sonnet-bld-platform-payments-r7-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: round 7 is committed (a43959cc0a): keep it. This round clears what blocks this branch from joining: the Semgrep invariant findings and the missing row-level security policies. The restore notes, migration review declarations and security inventories are written by the regeneration owner afterwards: list them. New migrations this round use only timestamps starting 20261222223 (additive only; an existing migration is never edited).

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)


## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

Added to your lane for this round: `supabase/migrations/20261222223*`.

## The original task (unchanged; still binding)


Class: build (continuation). Clone: this checkout, on its current branch `feature/platform-payments-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-064343-sonnet-bld-platform-payments-r6-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: round 6 is committed (c3d61c0085): keep it. An independent read-only verifier judged it FIX with one finding, now AC1 and AC2: the Stripe lost-reply recovery compares JSON.stringify of the stored quote with JSON.stringify of the journal record (backend/src/platform-payments/stripe-sandbox-subscription.ts:105; only caller platform-payment.service.ts:69); the journal column is jsonb, which reorders keys, so on the real store every recovery throws PLATFORM_PAYMENT_EXPECTATION_MISMATCH before reaching the provider. It fails closed, so nothing is marked paid, but the recovery claim was proven only on an in-memory journal that keeps key order. The verifier held everything else (the earlier two findings, AC9 to AC11, the four behaviour changes) with twelve mutations. Its follow-ups are AC3 to AC5. Its reproduction script is described in its report; write your own database section rather than relying on it. New migrations this round use only timestamps starting 20261222222 (additive only; an existing migration is never edited).

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)


## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

Added to your lane for this round: `supabase/migrations/20261222222*`.

## The original task (unchanged; still binding)


Class: build (continuation). Clone: this checkout, on its current branch `feature/platform-payments-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-053512-codex-bld-platform-payments-r4-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: round 4 is committed (f2373fef18): keep it. The read-only money verifier judged it FIX with two findings, now AC1 and AC2 below; its two disputed mutation proofs did reproduce. The provider question is decided (CTO pick under the rule 'open only on a payment the server verified with the provider'): M-Pesa settlement authority is the server's own M-Pesa Express Query for the CheckoutRequestID in its own initiation record; the callback never is; the verified amount is the server's own initiation amount; the receipt number from the callback is stored as provider-reported and unverified. Stripe: a lost initiation reply is recovered with the same idempotency key. SOURCES: you have no network. Take the wire contract from the simulators on the archived branch feature/provider-simulators-20261222 (commit a51e5d558e; read with git show from <MAC>/Projects/BrightPath) and cite their recorded source lines; list every field you could not trace to a provider's own page under fields_unconfirmed in your report (they are checked against the provider sandbox at deployment wiring) and do not present a simulator as the provider's documentation. New migrations this round use only timestamps starting 20261222215 (additive only; an existing migration is never edited).

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)


## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

Added to your lane for this round: `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, `supabase/migrations/20261222215*`.

## The original task (unchanged; still binding)


Class: build. Clone: this checkout, on branch `feature/platform-payments-20261222`, cut from the corrected batch head. Stay on that
branch, commit there in small commits, do not push.

Earlier work: the sign-up trace job (read-only) delivered the file named below; it ended done, with owner questions that
do not block building in the practice runtime.
PREDECESSOR-ANSWERED: the trace's owner questions (founder identity, commercial terms, mail, release admission) are
answered for building by the orders summarised below; signatures come at deployment and block no building.
LIST-C-AUTHORIZED: SUPERVISOR-20261222-0307 (the supervising session named the operation itself: "Reuse the trial state and
BP-SAAS-TRIAL-001 where they fit"; it is built in the practice runtime only, and the first-school profile still does not enable it)

## The target these jobs build (orders of 2026-12-22; a direction, not a signature)

The whole platform is deployed and any school signs up by itself: a person registers, confirms their email and adds
their school. A 30-day free trial starts and the school opens at once, with every module and no payment details asked.
- Trial: 30 days by the server clock from the moment the school opens; the length is versioned data beside the price
  list. Reuse the existing trial state and `BP-SAAS-TRIAL-001` where they fit. The guard and the per-request snapshot
  must agree, and no cache may outlive the trial end. During the trial the school sees the days left and the exact
  price for its active students and country; reminders in the app at 7, 3 and 1 days (by email once sending is on). A
  school can pay early; its paid period then starts when the trial ends. Trial end without payment: read-only with
  export, nothing deleted; a payment the server verified with the provider reopens it at once (never a browser
  redirect). One trial per school and per verified owner email; a second trial needs an operator's recorded decision;
  a capped SMS allowance in the trial, as data.
- Prices (versioned data, never constants in code; per active student, prepaid, all modules, no setup fee, SMS at
  cost): Kenya KES 100 per term, minimum KES 7,500 per term; rest of Africa USD 0.80 per term, minimum USD 60 per term;
  everywhere else USD 2 per month, minimum USD 100 per month. Region = the school's country; the region map is versioned
  data too. Operators cannot edit a version in place; a new version applies from a school's next billing period. A
  tax field exists; assume no rate.
- Paid schools: active students are counted from the enrolment store; added students are charged from the next period.
  A missed renewal gives reminders and 14 days of full access, then read-only with export. Data is never deleted for
  non-payment. Payments are idempotent, reconciled and audited.
- Providers: M-Pesa for Kenya, Stripe (cards) elsewhere, behind one interface that stays open for more methods. No
  account or key blocks building: integrations are built completely and tested against simulators written from each
  provider's official documents (signatures, retries, duplicates, failures); with no key the feature refuses safely.
  Email sending stays off before launch. A school's fee collection from parents stays separate from what it pays us.

The source trace of what exists and what a release runtime refuses today, with gap ids G01 to G28, is at
`<MAC>/Library/Application Support/BrightPath/tools/session-20261127/relaunch-20261206-2135/notes/signup/self-signup-trace-20261222.md`. Read its rows for your gaps before you write code.

## Rules common to these jobs

- Build in the practice runtime only. Nothing here is admitted in a release runtime: do not edit the release catalogue,
  its pins, enabled-screen lists, baselines or any generated file; list what the owner job must add under
  `catalogue_entries_needed`. Do not edit a signed file or any file under `docs/product/receipts/`.
- Other builders are writing the neighbouring parts at the same time, each in its own folder. Where you need
  something another part provides, define a small port (an interface with a fake for tests) inside your own lane and
  say so under `ports` in the report; an integration job wires the ports later.
- Module registration (`backend/src/app.module.ts`) has one owner: list `module_registration_needed`.
- Migrations: only new files with timestamps starting with your reserved block, additive only, row-level security
  enabled, `tenant_id` on tenant data; platform-level tables say so in a comment with their catalogue class. Prisma
  schema: additive lines only. Restore notes and review declarations are regenerated by the owner job.
- Tests: focused tests that fail without the change, and one break-and-restore proof per behaviour. Run each test file
  once when it passes; a check that failed is always rerun after its fix. No Docker, nothing on port 8080, no whole
  test suite, no whole-project type check (a pre-flight may be running).
- Never print or commit a credential-shaped value, even a fake one: assemble such test values at run time.

## What to deliver

1. One interface for "collect a platform payment and tell me, verified, what happened", open for more methods later.
2. A Stripe adapter (cards) and an M-Pesa adapter (Kenya), each: creating the payment, verifying the provider's
   callback signature or confirmation exactly as the provider's official documents describe, checking amount,
   currency and reference against what was expected, idempotent handling of duplicates and replays, retries, and a
   reconciliation read. With no key configured every entry point refuses safely with a stable code.
3. A ledger of platform payments (append-only, audited), separate from every table and credential the school fee
   collection uses: prove the separation with a test that lists the shared symbols (there must be none).
4. Tests against simulators you write from the official documents (signature schemes, retries, duplicates, failures,
   late and out-of-order callbacks). Name the document sections you followed in the evidence file.

Write `docs/evidence/platform-payments-20261222.md`: what you built per numbered point, files, tests with their last line, the proofs,
your ports, and anything not built with the reason.

## Lane (the only files you may change)

- `backend/src/platform-payments/**`
- `backend/prisma/schema.prisma`
- `docs/evidence/platform-payments-*`


## Report

Final JSON: `verdict` (DONE or PARTIAL), `commits`, `built` (point, tests), `not_built` (point, why), `ports`,
`catalogue_entries_needed`, `module_registration_needed`, `migrations`, `follow_ups`.

## RAG hits (bp-rag.py ask, 2026-12-22 13:29 CST)

Earlier work, decisions and lessons on this item, from the local index. Read the ones that bear on your task before you start. `$BP` is `<MAC>/Library/Application Support/BrightPath`; other paths are in this repository.
Queries: "payment cleanup fails pending subscription row intent"; "mpesa claim released on rejection"

- [spec] docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:10509  INV-SEC-125 — Tenant- or provider-influenced outbound HTTP calls MUST
  (each MTN/Airtel status call aborts a never-ending trickle with the typed timeout, destroys the request, clears timers and preserves [pending] [payment]/invoice state through the real query service and [cleanup] resolver), `backend/src/finance/momo-request-dea
- [spec] features/feature-93-workflow-account-release-recovery.md:185  API Requirements
  … [intent] for the due term | Idempotent by `([subscription], term_no)`; wrong tenant/merchant callback rejected | | `POST` | `/platform/[subscriptions]/:id/past-due` and `/past-due/clear` (proposed) | Control plane / scheduled job; evidence required | Body: p
- [spec] features/feature-93-workflow-account-release-recovery.md:532  Test Coverage Map
  | US-93.5 Ambiguous [payment], skew, dispute and outage never fabricate settlement or remove minimum rights | `PRODUCT-D3-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-PAST-DUE-001` | `BP-SAAS-PAST-DUE-AC-001` | `JEST-CASE backend/src/[subscriptions]/subsc
- [spec] features/feature-93-workflow-account-release-recovery.md:538  Test Coverage Map
  … [pending] renewal and a lost response conserves money and keeps the tenant | `PRODUCT-D4-BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `BP-SAAS-CANCEL-001` | `BP-SAAS-CANCEL-AC-001` | `JEST-CASE backend/src/[subscriptions]/subscription-cache.service.spec.ts::Subs
- [spec] docs/audit/R100_DEFERRED_BACKLOG.md:6  portal (12)
  … an already-aggregated value grouped by issue date; the portal has no [payment] [rows] from whi - `CODE` **[Subscription] revenue uses record creation instead of processing date** — [Subscription] [payment] responses omit the processing timestamp required for
- [spec] features/feature-19-finance-collection.md:283  Existing operations in the live repository (current-state inventory, r
  | `GET` | `/finance/[mpesa]/status/:checkoutRequestId` | `mpesaStatus` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES | | `POST` | `/finance/stripe/create-intent` | `stripe` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROL
- [job] $BP/workers/jobs/20261208-045027-codex-gate-verify-b65-r2/last.txt:131
  }, { "kind": "pass", "[claim]": "Backend production type checking exited zero.", "evidence_command": "cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit", "evidence_log_line": "B65_R2_TSC_EXIT=0" }, { "kind": "pass", "
- [security] <MAC>/Projects/BrightPath-runtime/security-lab/evidence/20261211/round3/findings/money.md:26  1. RETEST
  | SEC-027 | High | synth_payer POST /finance/[mpesa]/initiate camelCase, snake_case alias, tenant-B invoice; /payments/mtn/initiate; preparer [mpesa] | [mpesa]: 403 FEATURE_NOT_ENTITLED (mobile_money) for all, including the snake alias and the cross-tenant inv
- [memory] memory/api_drift_roadmap_2026-06-05.md:492  /integrations — 9 (3 high)
  ## /integrations — 9 (3 high) - [H·used] GET /integrations/[mpesa] (PATH_MISMATCH) - [H·used] POST /integrations/[mpesa] (PATH_MISMATCH) - [H·used] POST /integrations/bank-accounts (MISSING_ENDPOINT) - [M·used] GET /integrations/[mpesa]/status (MISSING_ENDPOIN
- [memory] memory/finance_grind_2026-06-05.md:58
  … 2. **BLOCKED [ON] PROVIDER CREDENTIALS / INFRA (~20) — external blocker, do NOT stub (honesty>[claims])**: payments/{[mpesa],stripe,mtn,airtel}/initiate + stripe/create-intent (need gateway API keys), receipts/pdf + invoices/pdf + pdf-data (PDF infra), recei

## Rules for this job (CTO, 2026-12-12)
- Before any heavy command (tsc, jest over a folder, swagger export, docker, a gate run) run `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`; if it still says HIGH, stop and report.
- Prefix heavy commands with `nice -n 10`. Backend tsc needs `NODE_OPTIONS=--max-old-space-size=16384` (8 GB ran out of heap on this tree).
- Never run the whole `scripts/ci-local-gates.sh` or `final-run.sh` (another lane owns full runs on this Mac). Run only the named sections/tests.
- Docker: only containers/projects you create, named `bp-job-<label>-*`, removed with their volumes at the end. Inside a stack you own you ARE authorized, without asking, to apply the repository's migrations, seed synthetic data, start, stop and rebuild it, and to back up, restore and roll back its own database (CTO 12-13: two jobs stopped to ask this). Never touch bp-v1b-20261127 (staging B) except exactly as this task's own Authorization section allows; never touch bp-v1-20261120 (staging A), trader-test-db or another job's containers.
- Never print, copy or commit a secret, token or .env value. Never read .env files or ~/.ssh.
- No casts (`as unknown as`, `as any`), no suppressions, no lowered baselines/floors, no gate weakening. God-file caps: *.service.ts <=200 lines, *.controller.ts <=150, portal src <=300 (extract to -helper.ts).
- A new or changed invariant gets its clause in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md in the same commit; find the next free id with grep, never reuse one.
- If you change an endpoint or DTO: `cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export`, then `node scripts/shared-ts-projection.mjs --write`, `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write`, `bash scripts/mobile-dart-sdk.sh --write`, and commit the regenerated files.
- Commit to your branch only; never push, merge, rebase or amend. Leave nothing uncommitted at the end.
- If your change adds or changes a controller route, a DTO or a release-catalogue entry, before you commit also run, each by itself: `cd backend && npx jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts` and `node scripts/generate-operation-catalogue.mjs --check` and `node scripts/check-release-catalogue.mjs` (a new route needs its typed release-catalogue entry: unmapped_new must be 0) and `cd backend && npx jest -c jest.repo-contract.config.js` and `node --test supabase/migrations/tests/preflight_g3_4_*.test.mjs`. Move census counts and FR-007 pins only for the bindings you add; never raise a ratchet ceiling. (CTO 2026-12-12: items 20 and 39 passed their own tests and broke these shared suites at batch assembly.)
- Before you commit, self-check like the verifier will: run eslint on every file you changed under backend/ and apps/portal/ (from that package: there is NO root eslint config, so eslint on scripts/** or deploy/** crashes; for those run `node --check <file>` plus every test that names the file), and for every script you changed under scripts/ run every test that names it (`grep -rl "<script basename>" scripts apps/portal/e2e backend/src --include="*.test.*" --include="*.spec.*" --include="test_*.py"`). Paste the last line of each in your report; a red one is yours to fix before committing. (CTO 2026-12-12: gate-speed round 2 was rejected for an eslint error and a stale wiring pin its own tests would have shown.)
- Before running any test, make node_modules match the lockfile: run `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` (never the bare command: without CI=true it can wait at a prompt forever in an agent shell) from the repository root (instant when already in sync). A worktree with an older install gives false failures (CTO 2026-12-12: a verifier reported 5 failing tests that came from @nestjs/throttler 6.7.1 left over in a worktree whose lockfile pins 6.8.0).
- If you add or change a Prisma query, a signing/crypto call or a gated route, run the gate checkers it can trip before committing: `node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs` (debt may not rise; never touch its baseline), and `node scripts/security-inventories.mjs --check` (regenerate with --write only after your code is final). (CTO 2026-12-12: P4 round 2 was rejected for a new tenancy debt identity and a stale crypto inventory that these two commands show in seconds.)
- Audit writes (freeze of 12-12 LIFTED 12-13 16:06, decision AUDIT-WRITER-FREEZE-LIFTED: SEC-102's fix is on dev): when a spec says an operation writes the same audit record kind as an existing operation, reuse that operation's writer; do not stop to ask about the old freeze.
- A change that adds a release-catalogue entry must move the G3.4 whole-chain census pin (supabase/migrations/tests/preflight-g3-4.helper.mjs, census.operations.length) in the same commit, and say so in the report.

## Coverage for the touched module (supervisor 2026-12-12 18:15, decision PREFLIGHT-JEST-COVERAGE)
The backend gate is 99/99/99/81 (lines/statements/functions/branches) over the WHOLE backend. One PR that leaves new code
uncovered can turn the final batch red: #909's full run failed at 98.99% statements, 11 statements short, all in new code.
For every backend module the change touches (backend/src/<module>), run (jest's rootDir is src, so paths start at the module):

    cd backend && NODE_PATH=$(ls -d ../node_modules/.pnpm/tslib@2.8.1/node_modules) npx jest src/<module> --coverage \
      --coverageDirectory="$TMPDIR/cov-<module>-$$" --coverageReporters=json --coverageReporters=text-summary \
      --collectCoverageFrom='<module>/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' \
      --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Requirements:
- every statement and function the change adds or modifies in a non-test file is covered by a test that asserts behaviour (read
  coverage-final.json for the changed lines). A changed line only an integration spec (*.integration.spec.ts, needs the database)
  covers must be named with that spec;
- the module's statement coverage is not lower than on the base commit: report both numbers.
Report the command, the text-summary lines and the list of uncovered changed lines (expected: none).
A VERIFIER runs the same and returns FIX when a changed source line is uncovered without a named reason or the module's
coverage dropped. Never edit a threshold, a jest config or a coverage exclusion to pass.

## Two causes of 'stopped to ask' (CTO 2026-12-12 19:28 CST)
- A task that runs Flutter or Dart tests may run the repository's canonical generation: ignored generated sources and build
  caches under apps/flutter/** and packages/dart-sdk/** may be written; tracked changes stay inside the task's own lanes.
- "Never sign / never set signing config" applies to this working repository, the owner's key and global/repo config. A test
  that must exercise a signing tool does so only in a temporary repository with a throwaway key it generates, as
  scripts/sign-owner-receipt.test.mjs does.

- Failing-first rule: when the brief asks for a failing test committed first, make TWO commits: the first holds only the new test(s) and fails for the stated reason (quote the failure); every later commit must pass. This overrides "commit only passing tests" for that one commit. Do not stop to ask about it.
- Lanes: a stale pin, count or citation (scripts/, docs/, supabase/migrations/tests/ census helpers) that your own change makes stale is yours to update when the checker's message names it a reviewed update; quote before/after. Anything that would weaken a gate or baseline is not.
- Type-check: run backend tsc as `npx tsc --noEmit --incremental false` (an incremental cache can report a false pass).

- Any change touching supabase/migrations, backend/prisma/schema.prisma or bff_*/session tables: run `bash scripts/run-r124-finance-postgres-regression.sh` (real Postgres) and quote its PASS lines; verifiers must not exclude it.

- INHERITED RED (do not stop to ask): a check that fails only because of a file your branch does not change, and that also fails
  on your branch's base commit, is an inherited red owned by another job. Prove both facts (the file is not in `git diff <base>..HEAD`
  and the same failure line on the base), record the failure line in your report, exclude it from your pass criteria, and keep
  working. A Docker/stack startup failure in a test you did not change: retry once, then record and continue. Stop only for a red
  your own change causes or for a decision your brief does not answer.

- VERIFIER DELTA (verifiers): judge the change under review. A red on the assembled branch in a file the change does not touch,
  that is also red on the change's base, is listed as INHERITED with both proofs and does not by itself make the verdict FIX.

- GATE [84] AND REGISTRATION (builders, before reporting done): run `node scripts/check-backend-jest-mount-scope.mjs` (no backend jest
  test may read outside backend/; the canonical runner mounts only backend/) and `node --test scripts/script-tests-registered.test.mjs`
  (every new scripts/**/*.test.mjs must be registered in a gate). Both were missed by six batch-76 builders.
- Module coverage comparisons (base vs your tree): use ONE identical jest selector on both sides that runs the touched modules' *.spec.ts AND *.repo-contract.test.ts files; never change a threshold, exclusion or coverage config; quote both commands and summaries. The canonical whole-backend coverage (99/99/99/81) is authoritative and the CTO runs it after your commit, so do not stop to ask about coverage selection (CTO 12-13: a job stopped to ask this).
- A new file under deploy/selfhost/tests must be added to section [71] of scripts/ci-local-gates.sh by its literal path, with its real test-count floor, in the same commit (two 12-13 full runs failed on an unregistered self-host test).
- (CTO 2026-12-15 07:50 CST) A fresh clone with no node_modules, an ungenerated Prisma client or a stale partial artifact of your OWN run is an environment
  problem, not a blocker: run the repository's own command (`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` (never the bare command: without CI=true it can wait at a prompt forever in an agent shell), `npx prisma generate`), or move
  your own partial files into a new `mktemp -d` folder, record the command and its output, and retry the step once. Stop only for a product
  or specification defect. (Two rehearsal launches on 12-15 stopped to ask exactly this.)
- Scratch copies of the repo, coverage output and temporary files go under `$TMPDIR`, never inside this checkout (the auditor rejects any untracked path outside your lanes).
- Pre-answered: if your task's new operation needs its value added to an existing allowed-values CHECK or enum (for example an intent-store `operation` list), one additive migration that only extends that list is authorized; any other schema change still needs the CTO.
- A new test file under `deploy/selfhost/tests/` must be named in your report's first line ("NEW SELFHOST TEST: <path> <count>"): gate [71] refuses an unregistered file and the CTO registers it there.
- Pre-answered: a security-inventory gate that asks for a regenerated `docs/security/inventories/*` file: run its canonical generator and commit the output (lane `docs/security/inventories/**`); never hand-edit an inventory.
- Never stop for a path outside your lanes: finish and commit all in-lane work, then put every out-of-lane need on your report's FIRST line ("OUT-OF-LANE: <path> <why>"); the CTO applies or authorizes it.

## Real persistence and handoff proof before you commit (CTO, 2026-12-15 18:30 CST)
Independent verifiers returned FIX on 5 of 7 branches in the last 6 hours, each time on something the builder's own unit tests
could not see. Before committing, prove these yourself, because the verifier will:
- Every new or changed database write: replay the committed supabase/migrations chain in PGlite (in-process) and perform the write;
  a CHECK, FK, RLS or trigger refusal is a defect in your branch. Show the probe's output line.
- Every new or changed handoff between processes or tools (CLI -> CLI, custodian -> rehearsal -> smoke, client -> BFF -> backend):
  one end-to-end test with a spawn or transport stub that asserts the exact fields that arrive on the other side.
- Every new guard or check: mutate it (remove or invert), show a test fails, restore, show it passes.
- Concurrency in client session code: an interleaving test for every in-flight request that can complete after a rotation.
- If you change docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md, run `node scripts/check-spec-traceability.mjs` before committing and quote its last line in your report; an Enforced by field cites only gates, executed scripts or collected tests, never a Markdown file (CTO 2026-12-17).
- Long suites (the 54-test masterpiece/wiring suite, `node --test scripts/masterpiece/*.test.mjs` and similar): run each ALONE in the foreground with a long timeout and quote its own last line. Never report "timed out in a combined run, passed on a standalone retry" from a background process: the auditor rejects that claim as ungrounded (three builders, 12-17).
- If your change makes the SERVER require something new from a caller (a bound step-up, an entitlement, a new header, a new refusal code), update every client that calls it in the same commit: deploy/selfhost/seed/**, deploy/selfhost/practice/**, staging fixture scripts, apps/portal/e2e/**, and add a transport-stub test of the exact wire fields. Put any client you cannot reach on the FIRST line of your report (two batch-79 server changes broke staging onboarding and the tenant-B fixture, 12-17).
- Self-improving (owner 2026-12-17): for every anomaly you hit, do four things before moving on: fix the instance; name or fix the cause in the tool/script/template/doc (file:line); add the earliest test or refusal that catches the whole class and prove it both ways; and list it under a `LESSONS` heading in your report as: anomaly | instance fix | tool cause | class check | proof.
- scripts/ci-local-gates.sh: every `node_test_floor ...` call is IMMEDIATELY followed by its own `[ $? -ne 0 ] && fail=1`. Never insert a line between a floor call and its status check (an Opus agent did on 12-17 and made the previous floor fail-open; caught by the commit security review).
- Flutter in a fresh checkout: generated Drift files are gitignored; run `cd apps/flutter && nice -n 15 dart run build_runner build --delete-conflicting-outputs` before `flutter test`.
- The hook refuses `rm -rf` on a variable target even under $TMPDIR (e.g. `rm -rf "$D"`): use the literal path, or move the folder to ~/.Trash/<dated folder>.
- NEVER run anything that reaches the hosted Supabase project: no `supabase ... --linked`, `--project-ref`, `db push/pull`, `functions deploy`, `secrets`, `link`; never `node scripts/check-supabase-advisor.mjs` (it calls `supabase db advisors --linked` = the production project). Before running any checker for evidence, read it for `--linked`, remote hosts or network calls. A hook now denies these (2026-12-17 23:45 CST, after an agent made one read-only call).
- Stack-ops override (CTO, 2026-12-20): an ops job that rebuilds an existing stack (staging B, the practice stack) overrides the rule above FOR THAT STACK's own containers and its compose commands; the CTO still names the override in the brief.
- Lanes (CTO, 2026-12-21): compute them from `git diff --name-only <base>..<head>` on the cited head at launch; never hand-write lanes narrower than the diff they must cover.
- Scope pre-answers (CTO, 2026-12-21): a brief carries a CTO-authorisation section answering the standing-rule conflicts it knows it will hit (stack containers, scope preflight, policy-vs-capacity) BEFORE launch; a job that stops to ask has a brief defect, not a hard question.
- Brief paths (CTO, 2026-12-21): every cross-reference and script path inside a brief is absolute (a worker's cwd is its clone); every recipe's script must exist at launch.
- Verifier lint step (CTO, 2026-12-21): per-package commands only - backend `npm run lint:ci`; portal `pnpm exec eslint <files> --no-warn-ignored --max-warnings=0`; root gate [15c] `pnpm exec eslint scripts deploy --max-warnings=0`. Root ESLint ignores backend/ and apps/portal/ files; its ignore-notices are not findings.
- Batch pre-flight (CTO, 2026-12-21): a worker does not run `batch-preflight.sh`, or a copy of it. The orchestrator runs the original on the batch head, and that log is the merge bar's evidence; an edited copy is not. A worker that needs one gate section runs that section's own command from the head's `scripts/ci-local-gates.sh`, with the parallelism caps of the job preamble.
- "Once" applies to passing runs only (CTO 2026-12-22, defect D0025: two jobs fixed a failing test or type check and then did not run it again because the brief said 'once'). A check that failed is always run again after its fix, and the report gives both results. A type check that failed is repaired and rerun until it passes or you report why it cannot.

- MASTERPIECE BAR (supervisor 2026-12-22; `docs/architecture/MASTERPIECE_WORKFLOW.md`: DETECT, CLASSIFY, SPECIFY, FIX, VERIFY,
  RECORD): fix the root cause and sweep for its siblings; build the whole path your lane allows, from database to
  screen, with loading, empty, error and refusal states, accessibility and tenant isolation; every test must fail
  without the change. No stubs, no fake success, no skipped tests, no loosened checks. Incomplete work is reported as
  incomplete: the final JSON says PARTIAL and lists exactly what is left. One blocked row never stops your other rows.
- SPEC FIRST (the owner and the supervising session, 2026-12-22 06:27 CST). Order of every build job: spec, then acceptance
  criteria and tests, then code, then test.
  (1) SPEC: this brief's `SPEC:` line names the clause or requirement you implement and the file that owns it. If no
  clause covers a behaviour you build, write the clause first in that owning spec file, in the file's own format,
  before any code (the SPECIFY step). A requirement only the owner or counsel can decide is not yours to write:
  report it and build nothing for that row.
  (2) CRITERIA AND TESTS: the brief's numbered acceptance criteria (AC1, AC2, ...) are your contract; add numbered
  criteria for a clause you wrote. Write at least one test for each criterion, including the refusals and tenant
  isolation. Run the tests BEFORE the code exists and keep the failing output.
  (3) CODE. (4) Run the same tests and keep the passing output.
  For behaviour that is already in the tree (a continuation, or a repair of tests) the failing output comes from a
  mutation: remove the behaviour, run the test, keep the failure, restore the file exactly, run again.
  REPORT: the final JSON carries `spec_map`, one entry per criterion: {"criterion": "AC1", "clause": "<id and
  file>", "test": "<file> :: <test name>", "red": "<the failing line>", "green": "<the passing line>", "code":
  "<file>"}. A report with no red and green line for a criterion is sent back for that part only.
- REFERENCES, in this order: `BLUEPRINT.md`, the feature specs under `features/` and `docs/architecture/specs/`, then the
  repository's own existing patterns (cite file:line). An outside product may inform ideas about workflow and
  behaviour only: copy no code, text or assets from anywhere, and name no other product in code, comments, commits or
  reports.
- TOOLS AND PACKAGES: read official documents first. A new package comes only from its official registry, with a pinned
  version and a licence compatible with this private commercial codebase, and is named in your report with both.
  Nothing paid, no new account, and never run a script you have not read.
- THE FINAL REPORT IS REQUIRED: end with the JSON report the task asks for. A job that ends on any other message is
  treated as PARTIAL and sent back.

- STANDING ENGINEERING ANSWERS (CTO, 2026-12-22 03:25 CST, from the supervisor's decisions "each school names its own
  approvers", "nobody appoints themselves" and "a new policy applies to later evaluations only"). Do not stop on these
  questions; build with these answers and say which one you applied:
  A1 Policy values: build the mechanism, never the values. A policy family (vocabulary, limits, rules, defaults) is
     published by the school or institution as an immutable version through the repository's existing
     published-policy-version pattern (find it, cite file:line). Where no version is published, the dependent
     operation refuses with a stable code and the screen says it is not available until the institution publishes its
     policy. Invent no numeric default, vocabulary or rule in code or seed.
  A2 Who may publish, approve, appoint, verify or waive: a person the school or institution has named as an approver
     for that family, through the existing school-named approver grant (cite it; if the family is missing from its
     closed list, add it additively). Administrators and platform operators get nothing automatically. Nobody acts on
     themselves: actor and subject must differ, and the server refuses otherwise.
     A decision page may mark such a row `owner` only because "who approves" looked undecided when the page was
     written. It is decided (supervisor, 2026-12-22 01:36 and 02:13 CST: "each school names its own approvers", "the
     same rule holds for institutions"): a row whose only open point is who appoints, approves, publishes, verifies or
     waives inside a school or institution is built under this answer. The grant itself is issued by an
     administrator of that school or institution to another person, never to themselves, through the repository's
     existing issuer. If you cannot find a ready approver-grant check for your family in the repository (two builders
     could not, 2026-12-22 03:46 CST), do not stop and do not invent an issuer: define in your own folder a small port,
     `isNamedApprover(schoolOrInstitutionId, family, personId)`, with a fake for tests and a default binding that
     refuses, build your whole lifecycle against it, and report the port under `ports`. One shared builder
     (`bld-approver-grants-1222`) builds the real grant, its issuer and the binding for every family.
     Decided 2026-12-22 04:15 CST: where a step needs an approval and no approver is named yet (a one-person school),
     refuse that step only, with a stable code, and give the screen what it needs to show a prompt to invite and name
     an approver at that point. Nobody approves their own work. Everything that needs no approval works normally.
  A3 Records: every such decision is append-only, with actor, reason, effective window and the evidence the approver
     recorded with its provenance. A correction supersedes; nothing is edited or deleted. "Unknown" is a different
     state from "clear". No outside verification service is assumed.
  A4 In-flight work: what was evaluated under version N stays on version N; nothing is re-evaluated automatically.
  A5 Not built, and reported under `rows_not_built`: anything that would move, rewrite, map or import rows that already
     exist; and the rows that wait for the owner or counsel (thesis counts and queue, tertiary hostels, competency and
     employment reads, which legacy actions retire, the four PDFs, discussion holds and retention, SMS, USSD, video,
     public lead capture, child-data retention and lawful-import authority). Leave a visible "not available" answer.
  A6 Release: new operations stay refused in a release runtime until catalogued; list them, never edit the catalogue.

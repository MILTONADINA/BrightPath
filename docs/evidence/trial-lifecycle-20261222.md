# Trial lifecycle candidate — 2026-12-22

OUT-OF-LANE: backend/src/common/guards/subscription.guard.ts; backend/src/auth/request-authorization-snapshot.helper.ts; backend/src/auth-ceremonies/authorization-snapshot.service.ts; backend/src/app.module.ts; docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md — practice wiring, catalogue/contract integration and clause ownership remain with the integration job. The first-school profile is not enabled by this change.

## Scope and completion

Verdict: PARTIAL for the complete served journey; implemented and exercised as an isolated persistence-backed candidate. No controller, DTO, generated client, release catalogue, enabled screen, signed receipt, deployment or hosted provider was changed. The existing global SubscriptionGuard and authorization snapshot still use their old sources until the owner integrates this adapter. Consequently this is NOT proof that a served BFF/MFA/business/export journey works.

Baseline: c7c32c54214f0daa2f82996bf11e9f066de443e5. The checkout initially reported fix/b84-restore-note-20261222; `git switch -c feature/trial-lifecycle-20261222` created the assigned branch from that head. The final commit identity is reported by the final handoff, not self-embedded in this file.

Authority: the task's SUPERVISOR-20261222-0307 practice-only authorization and orders of 2026-12-22. Source trace rows P11/G13, P12/G14 and P14/G19 were read before implementation. Existing BP-SAAS-TRIAL-001 / feature 36 FR-011/FR-012 and INV-AUTHZ-006/017 inform the candidate; this evidence is not a new release decision. Any new normative clause and its canonical test citations must be added by the specification owner outside this lane.

## Built by numbered deliverable

1. Opening and stored trial

   TrialLifecycleService.open receives a server-verified owner and a versioned policy through TrialOpeningPort. It locks the real tenant/school pair, requires a new pending, active, standalone school with no subscription, reads its approved commercial offer, then writes the existing tenant_trials row, immutable school_trial_lifecycle policy/eligibility row, pending-to-active tenant transition and audit in one transaction. The existing trialStateAt function, tenant_trials state/window, commercial_offers.trial_days, and BP-SAAS-TRIAL-001 vocabulary are reused. The operator-only TenantTrialService and its controller are unchanged; the candidate does not impersonate an operator or call that controller.

   Duration is the stored offer's trial_days, not a code constant. The fixture supplies 30; a separate unit case supplies 12 to detect hard-coded duration. Policies carry a version, grace length, reminder points and SMS allowance. No numeric SMS cap was approved by the brief, so the fixture's 20 is synthetic, not a proposed production allowance. School and verified-email eligibility are durable unique constraints. The founder adapter must supply one stable canonical verified-mailbox identity across equivalent registrations; raw email is not persisted here. Both start and payment audit writes reuse writeLifecycleAudit through a minimal same-transaction database interface; there is no second audit-record builder.

2. Shared access decision

   trialAccessAt derives a single trial/paid/grace/read_only/restricted decision. TrialLifecycleAccess shares one frozen, in-flight decision between its request snapshot reader and write check. It has no cross-request positive OR negative cache. Its deadline is the trial end, paid end or grace end; requireTrialWrite rechecks that deadline even when holding an earlier request snapshot. A mismatched tenant or school cannot reuse it.

   The clock tests cover day 30 minus one second, exact expiry, held-request expiry, and the next request after verified payment. This adapter must replace the old guard/snapshot subscription calculations together, with the authenticated scope resolver, not be added as an independent disagreeing cache. Existing capability, tenant restriction, release and effect-generation boundaries remain required.

3. Expiry, retention, grace

   At unpaid trial expiry the candidate refuses writes with HTTP 402 and existing stable code SUBSCRIPTION.INACTIVE while its billing projection permits authorized reads/exports. No deletion or retention mutation is implemented. A stored paid start/end grants full access inside that period, followed by the policy's 14-day fixture grace interval, with a strict exclusive grace end. Missing dates never manufacture grace. Cancellation/suspension and independent tenant restrictions are not lifted by the access decision.

   An export permission projection is not an executed export download. Real export routes and the ordinary reads must be wired and exercised by the integration owner.

4. Server-verified reopening

   ServerVerifiedSchoolPaymentPort is the only payment intake. It must establish provider collection, immutable quote, tenant/school, merchant, amount, currency, offer version and effect identity on the server. Missing configuration returns no paid result through UnconfiguredSchoolPayment. There is no browser-return activation method.

   Under the tenant row lock, the candidate compares the immutable stored offer's amount/currency/version, rejects nonpositive payments and independent cancelled/suspended subscriptions, stores an append-only receipt, sets the existing tenant_subscription period, updates only tenants.subscription_status, and writes its audit in the same transaction. Early payment anchors at the trial end; later payment anchors at server time or the existing paid end. The current paid start is preserved when extending an existing period. Unique provider/merchant/payment, quote and effect identities prevent a second effect. A replay writes no subscription or audit. A forced audit-write failure in PGlite rolls the entire payment transition back; retry then reopens.

   Provider adapters and calendar/price resolution are another builder's responsibility. periodDurationMs is an adapter-provided, accepted-version/calendar-resolved term, not a client field or an authorization to use a fixed-length month. The integration must bind it to the exact allocated billing-period anchor. Retired offers currently refuse new application through the shared offer reader; payments for retired accepted terms need an explicit reconciliation contract before admission.

5. Portal read and reminders

   read returns daysLeft, exact trialEndsAt, policyVersion, mode, read/write/export flags, remaining trial SMS and durable in-app reminder records. Trial reminders use policy data [7,3,1]; missed-renewal fixture reminders use [0,7,13] days after the paid end. Due records are materialized on a read with database deduplication, including catch-up after intermittent connectivity. There is no background scheduler or email sender here. Early payment suppresses unpaid-trial reminders. SMS reservation is serialized and capped before a communication adapter may send; no provider is called.

## Files

- backend/src/tenancy-lifecycle/trial-lifecycle.service.ts: opening/read/payment/SMS orchestration; practice-runtime assertion before every entry point.
- trial-lifecycle.port.ts: founder/policy, server-verified payment, SQL database, clock and practice-runtime contracts; unconfigured payment refusal.
- trial-lifecycle-state.helper.ts and trial-lifecycle-access.helper.ts: shared clock decision and request/write adapter.
- trial-lifecycle-sql.helper.ts: parameterized, scoped SQL and Prisma transaction adapter.
- tenancy-lifecycle-intent.helper.ts: narrow the existing writeLifecycleAudit database dependency to its actual create method so the SQL transaction adapter reuses the canonical writer without unsafe casts; existing Prisma callers remain valid.
- trial-lifecycle-payment.helper.ts: durable payment replay fence and atomic paid period/audit.
- trial-lifecycle-reminders.helper.ts: in-app reminder materialization/read.
- trial-lifecycle-state.spec.ts, trial-lifecycle.service.spec.ts, trial-lifecycle-storage.spec.ts and trial-lifecycle.spec-helper.ts: focused behavioral/transport/SQL unit proofs.
- supabase/migrations/20261223221700_school_trial_lifecycle.sql: additive candidate tables, scoped foreign keys, owner/school uniqueness, RLS, browser grant revocation, immutable policy and append-only receipts/reminders.
- backend/prisma/schema.prisma: additive scalar models only. No generated client was hand-edited.
- docs/evidence/trial-lifecycle-persistence-20261222.test.mjs: whole-chain PGlite proof executing the actual service and actual SQL; intentionally outside backend Jest's backend-only mount.
- docs/evidence/trial-lifecycle-verification-20261222.mjs: structured coverage, Jest-result and inventory-delta verification.
- docs/evidence/trial-lifecycle-handoff-20261222.json: requested lane handoff fields; the final response supplies the post-commit identity.

## Executed tests and raw evidence

Heavy commands were preceded by the supplied mem-guard and used nice -n 10. Jest used --maxWorkers=3. The required frozen install ran first:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
    Done in 38s

Whole-chain proof, final run:

    nice -n 10 node --import tsx --test docs/evidence/trial-lifecycle-persistence-20261222.test.mjs
    TRIAL_CHAIN PASS migrations=736 failures=0
    TRIAL_PERSISTENCE PASS start=30d replay=unchanged boundary=read_only export=allowed retained=1
    TRIAL_REMINDERS PASS points=7,3,1 unique=3 sms_capped=20 policy=immutable
    TRIAL_PAYMENT PASS verified=reopened replay=unchanged audit=1 rollback=atomic restriction=preserved grace=14d
    TRIAL_EARLY_PAYMENT PASS paid_start=trial_end full_trial=retained
    TRIAL_ISOLATION PASS owner_once=true school_swap=refused rollback=no_orphan rls=enabled browser=denied receipts=append_only
    ℹ tests 6
    ℹ pass 6
    ℹ fail 0
    ℹ duration_ms 20838.70725

The behavioral PGlite subtests cover every new database write, including actual receipt/subscription/audit rollback and SMS policy updates. PGlite cannot establish contention between independent PostgreSQL connections. No real PostgreSQL concurrency claim is made.

Base and final module coverage used the same Jest selector and collection patterns (there are no module repo-contract test files):

    cd backend
    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 pnpm exec jest src/tenancy-lifecycle --testPathIgnorePatterns='\.integration\.spec\.ts$' --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/<base-or-final>" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='tenancy-lifecycle/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base output on the untouched base tree:

    Statements   : 96.63% ( 2472/2558 )
    Branches     : 83.9% ( 1183/1410 )
    Functions    : 97.85% ( 365/373 )
    Lines        : 96.84% ( 2273/2347 )
    Test Suites: 1 failed, 58 passed, 59 total
    Tests:       1 failed, 444 passed, 445 total

Final command additionally used --json --outputFile="$TMPDIR/trial-lifecycle-jest-final.json". Final output:

    Statements   : 96.85% ( 2651/2737 )
    Branches     : 85.19% ( 1324/1554 )
    Functions    : 98.02% ( 397/405 )
    Lines        : 97.06% ( 2444/2518 )
    Test Suites: 1 failed, 61 passed, 62 total
    Tests:       1 failed, 495 passed, 496 total
    Ran all test suites matching src/tenancy-lifecycle.

The one remaining failure is inherited, NOT a passing full-module result:

    at Object.<anonymous> (tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts:511:55)
    Expected length: 1
    Received length: 0

It failed on the untouched base run and again in the final run. The test and inventory-related source inputs are unchanged from the cited base, checked with git diff --exit-code; the command printed:

    TRIAL_INHERITED_INPUTS unchanged from c7c32c54214f0daa2f82996bf11e9f066de443e5

Structured result/coverage commands:

    node docs/evidence/trial-lifecycle-verification-20261222.mjs tests /Users/milton/.hermes/cache/scratch/trial-lifecycle-jest-final.json
    TRIAL_RESTORED_PASS new_suites=3 new_tests=51 failures=0
    TRIAL_MODULE_INHERITED v1-effect-fence.G2-6.spec.ts:511 Expected length: 1; Received length: 0

    node docs/evidence/trial-lifecycle-verification-20261222.mjs coverage /Users/milton/.hermes/cache/scratch/cov-trial-lifecycle-base/coverage-final.json /Users/milton/.hermes/cache/scratch/cov-trial-lifecycle-final/coverage-final.json
    TRIAL_COVERAGE base_statements=96.64% current_statements=96.86%
    TRIAL_CHANGED_COVERAGE PASS files=8 statements=197/197 functions=37/37 uncovered_changed_lines=none

The JSON checker rounds to nearest while Istanbul prints truncated percentages; the counters above are the authoritative comparison. All added production statements/functions are covered; there are no uncovered changed lines requiring an integration-only exemption. This is module evidence, not the canonical whole-backend 99/99/99/81 gate. The task-prescribed CLI coverageThreshold={} is diagnostic; no checked-in threshold/exclusion was changed.

Focused storage suite after correcting the zero-payment bug:

    pnpm exec jest src/tenancy-lifecycle/trial-lifecycle-storage.spec.ts --maxWorkers=3 --coverage --coverageDirectory="$TMPDIR/cov-trial-lifecycle-storage" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='tenancy-lifecycle/trial-lifecycle-payment.helper.ts' --collectCoverageFrom='tenancy-lifecycle/trial-lifecycle-sql.helper.ts' --collectCoverageFrom='tenancy-lifecycle/trial-lifecycle-reminders.helper.ts' --coverageThreshold='{}'
    Statements   : 100% ( 63/63 )
    Branches     : 98% ( 49/50 )
    Functions    : 100% ( 13/13 )
    Lines        : 100% ( 59/59 )
    Test Suites: 1 passed, 1 total
    Tests:       23 passed, 23 total
    Ran all test suites matching src/tenancy-lifecycle/trial-lifecycle-storage.spec.ts.

## Break-and-restore proof

Before the restored run, seven deliberate changes were applied locally: ignore offer trial length; ignore a held snapshot's deadline; make grace end inclusive; accept missing payment verification; start early payment immediately; ignore a single replay receipt; and defer a reminder at its exact threshold. The dedicated assertions failed for each affected behavior. None of these mutations is in the delivered tree.

    cd backend
    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 pnpm exec jest src/tenancy-lifecycle/trial-lifecycle-state.spec.ts src/tenancy-lifecycle/trial-lifecycle.service.spec.ts src/tenancy-lifecycle/trial-lifecycle-storage.spec.ts --maxWorkers=3 --testNamePattern=mutation --no-coverage
    Test Suites: 3 failed, 3 total
    Tests:       7 failed, 43 skipped, 1 passed, 51 total

The 43 filtered cases were not skipped in source; the final unfiltered module run executes them. The separate restored evidence is `TRIAL_RESTORED_PASS new_suites=3 new_tests=51 failures=0` above. No assertion was deleted or weakened.

## Other checks

    cd backend && pnpm exec eslint src/tenancy-lifecycle/trial-lifecycle*.ts src/tenancy-lifecycle/tenancy-lifecycle-intent.helper.ts --max-warnings=0
    TRIAL_ESLINT PASS changed backend TypeScript files

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 pnpm exec tsc --noEmit --incremental false -p /Users/milton/.hermes/cache/scratch/trial-lifecycle-tsconfig.json
    TRIAL_TYPECHECK PASS changed sources and specs with transitive dependencies

The temporary config extends backend/tsconfig.json and selects only this lane's TypeScript sources/specs, with their transitive dependencies; no whole-project type check or production build is claimed.

    cd backend && pnpm exec prisma validate
    The schema at prisma/schema.prisma is valid 🚀

    node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs
    selftest OK: 38 probe and ratchet cases hold
    tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 7074 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs
    ℹ tests 15
    ℹ pass 15
    ℹ fail 0
    ℹ duration_ms 344.40075

    node --check docs/evidence/trial-lifecycle-persistence-20261222.test.mjs && node --check docs/evidence/trial-lifecycle-verification-20261222.mjs
    TRIAL_NODE_CHECK PASS evidence scripts

Security inventory is an inherited red, not a passing claim:

    node scripts/security-inventories.mjs --check
    docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write

A base-source reconstruction temporarily moved only this job's untracked new TypeScript files to owned scratch storage with an EXIT trap restoring them. All original source files and the inventory remained unchanged. The same checker printed the same stale line and:

    TRIAL_INVENTORY_BASE_HEAD=c7c32c54214f0daa2f82996bf11e9f066de443e5
    TRIAL_INVENTORY_BASE_EXIT=1

The inventory-delta checker identifies only unchanged pre-existing files: backend/src/assets/journeys/asj-alerts-page.helper.ts, apps/portal/src/lib/api/academic-publication/policy.ts, apps/portal/src/lib/api/identity/administrator-invitation-api.ts, apps/portal/src/pages/identity/AdministratorInvitationPage.tsx; its findings delta is empty. No inventory or baseline was edited.

## ports

- TrialOpeningPort.verifiedOwner(scope): verified founder subject plus stable canonical verified-mailbox identity, resolved by the founder builder; no raw request-body identity.
- TrialOpeningPort.policy(scope): immutable, approved offer id/version plus grace, SMS and reminder data from the pricing builder. No production policy is seeded by this lane.
- ServerVerifiedSchoolPaymentPort.verify(scope,paymentRef): conclusive provider/quote/merchant/amount/currency/effect evidence from the payments builder. Null means safely unavailable, never a browser success redirect.
- TrialDatabasePort / PrismaTrialDatabase: actual Prisma parameterized SQL/transaction bridge; PGlite uses the same queries through an in-process transport.
- TrialClock: server clock; tests advance it explicitly.
- TrialRuntimePort.assertPractice(): owner must bind a fail-closed practice-only runtime check, never a release bypass.
- TrialLifecycleAccess: common request snapshot/write-check adapter for the integration owner. Authenticated tenant/school and existing authorization/effect fences remain mandatory.

## catalogue_entries_needed

Reuse BP-SAAS-TRIAL-001 for the new approved founder-to-open effect where the catalogue owner admits it. The owner must classify and name the school-scoped trial/status/reminder read, provider-verified collection-to-subscription child effect, and any SMS reservation/worker path. This lane invents no release ids, enables no operation, changes no manifest and exposes no route. The new tenant-scoped tables, migration restore notes/review declarations and canonical schema drift/conformance checks also belong in the owner's packet. Any new controller/DTO then requires that owner's OpenAPI and pinned client regeneration.

## module_registration_needed

In the practice composition root only, construct/export TrialLifecycleService, TrialLifecycleAccess and PrismaTrialDatabase with explicit founder/policy/payment/runtime/clock ports. Wire both the existing global subscription guard and request authorization snapshot to this same decision source for candidate schools, classifying reads/exports from reviewed operation metadata rather than assuming every GET is safe. Do not register a second competing APP_GUARD, admit pending-school sessions, weaken mandatory MFA, or enable the first-school profile. Production registration remains separately gated.

## migrations

One new additive migration: supabase/migrations/20261223221700_school_trial_lifecycle.sql. No existing migration was edited or applied to a stack. The proof replay is in-process PGlite only. Additive Prisma models cover school_trial_lifecycle, school_trial_payments and school_trial_reminders.

## not_built and follow_ups

- Actual shared global-guard/snapshot/BFF/MFA/portal/export wiring and first usable session: outside the lane and reserved to the integration/surface owners. This is why the complete journey verdict is PARTIAL.
- Founder registration, canonical mailbox verification/normalization, quote/active-student/country pricing, all-module entitlements and provider simulators: neighboring builders, accessed here through explicit ports. No price is calculated or displayed by this candidate.
- Operator-recorded exception for a second trial: not implemented. The candidate safely refuses repeats and preserves tenant_trials' existing one-trial-per-tenant constraint. An explicit reviewed override/history operation needs its own contract; no undocumented exception is created.
- Existing group tenants: candidate opening is deliberately refused; the current canonical trial is tenant-scoped and a standalone founder aggregate is the supported handoff. An explicit per-school/group entitlement contract is needed before widening it.
- Scheduled/email reminders: only lazy durable in-app materialization is built. Email stays off. The scheduler/communication owner must add an admitted worker and durable delivery contract if needed.
- SMS delivery: a conservative, durable capped reservation is built; provider sending, delivery reconciliation and retry/idempotent reservation intent custody are not. The communication owner must not send before its reservation and provider-action grant.
- Real PostgreSQL multi-connection races and `bash scripts/run-r124-finance-postgres-regression.sh`: not run because this task explicitly prohibits Docker. Inspection of that runner shows it owns Docker PostgreSQL containers. The owner must run it before accepting schema integration; PGlite is not substituted as concurrency proof.
- Canonical backend verification, full CI, production build, release contract/schema pins, catalogue registration, governed clause updates and release signatures: owner jobs, not performed here.
- Retired accepted-offer callback handling and anchor-exact calendar periods: payments/pricing integration must settle these before admission rather than treating a server-verified amount alone as an unlimited entitlement.
- Register docs/evidence/trial-lifecycle-persistence-20261222.test.mjs in the integration owner's appropriate CI section; the backend-only Jest mount must not import the repository migration tree.
- Repair the inherited G2.6 route-pin mismatch and regenerate the inherited crypto inventory in their owning lanes. No baseline/floor is to be raised.

## LESSONS

Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof
--- | --- | --- | --- | ---
Wrong launch branch | Created the assigned new feature branch from the actual head | Worker launch did not pre-create the named branch; prompt.md:19 assumed it existed | git branch --show-current before edits | `Switched to a new branch 'feature/trial-lifecycle-20261222'`
Zero considered positive | Use Decimal.greaterThan(0) | Decimal.isPositive includes positive zero; trial-lifecycle-payment.helper.ts:45 originally used it | Zero-money unit case in trial-lifecycle-storage.spec.ts | Original run: `Received promise resolved instead of rejected`; restored storage: `Tests:       23 passed, 23 total`
Ambiguous UUID/text fixture parameter | Explicit UUID casts before text conversion | PostgreSQL deduced incompatible types for a reused fixture placeholder; persistence proof fixture | Whole-chain service-write test before claiming persistence | First run: `error: inconsistent types deduced for parameter $1`; restored: `TRIAL_PERSISTENCE PASS start=30d replay=unchanged boundary=read_only export=allowed retained=1`
Formatting output lost final newline / chain changed after signature fix | Preserve final newline and apply the package formatter's chain layout | Terminal string output trims trailing whitespace; signature edits invalidate prior formatting | Per-package ESLint on every changed TypeScript file | First lint: `32 errors and 0 warnings potentially fixable with the --fix option.`; final: `TRIAL_ESLINT PASS changed backend TypeScript files`
Over-wide Prisma test dependency cast | Narrow adapter dependency to the two methods actually used | Test double was incorrectly asserted to full PrismaService; storage spec / SQL adapter | Focused tsc includes tests rather than relying on ts-jest transpilation | Original `error TS2352`; final `TRIAL_TYPECHECK PASS changed sources and specs with transitive dependencies`
Coverage JSON truncated by file-tool text budget | Parse the complete structured files in the committed verifier | One-line coverage JSON exceeded read_file output; Python parser failed at char 2000 | Verify a nonempty exact file set and every statement/function counter | `TRIAL_CHANGED_COVERAGE PASS files=8 statements=197/197 functions=37/37 uncovered_changed_lines=none`
Runtime TMPDIR differed from required scratch | Moved this job's temporary config/base coverage to the designated scratch directory; explicitly export TMPDIR for subsequent output | Shell/kernel inherited macOS temporary-directory environment rather than the runtime block's scratch path | Print/explicitly set scratch before temporary output | `TRIAL_SCRATCH=/Users/milton/.hermes/cache/scratch`
Inherited census/inventory reds | Preserve source-bound evidence; owner-lane follow-up, not gate weakening | Existing unmatched route pin and stale generated crypto inventory | Exact same checker on base/current plus unchanged-input git proof | `TRIAL_INHERITED_INPUTS unchanged from c7c32c54214f0daa2f82996bf11e9f066de443e5`

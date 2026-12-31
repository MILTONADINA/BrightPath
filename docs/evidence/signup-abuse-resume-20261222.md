OUT-OF-LANE: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (candidate signup clauses and their enforcement mapping); backend/src/app.module.ts (practice-only factories/port bindings); release catalogue/profile/authority and canonical verification ownership remain with the integration owner. No such file was changed.

# Signup safeguards: candidate implementation and evidence, 2026-12-22

Scope: G16, G17, G18, G20 and G23. Base: b2ccc8539c3b0dac56021865f7f0c7c1436d7992, feature/signup-abuse-resume-20261222. This is an unregistered, practice-only backend component, not release admission, production readiness or a served signup journey. The final handoff identifies the single finished commit; this document cannot contain its own commit hash.

## Ground truth and falsifiable requirements

The job's 2026-12-22 direction and SUPERVISOR-20261222-0307 authorize building the candidate trial safeguard, not signing or admitting it. The predecessor trace was read in full, particularly P13/P14 and sections 2.A/2.C and J04. The newer direction supersedes the trace's older no-trial commercial target for this build only.

Candidate acceptance criteria (integration owner must reconcile these into the normative invariant specification; no new invariant identifier is claimed here):

- SA-1: a version-pinned reservation must check address, normalized mailbox, trustworthy server device identity and the global budget atomically, before expensive work. Replays cannot change their meaning, refresh their expiry or charge again.
- SA-2: one trial eligibility receipt per canonical school identity and verified owner mailbox. Repetition requires a live-operator-authorized, exact-scope, actor/reason audited, single-use exception. SMS allowance is versioned and finite, with scoped, idempotent spending.
- SA-3: pre-school unconfirmed and confirmed registrations expire according to their pinned policy and the database clock. A reaper processes at most 100 rows, supports non-writing preview, audits each applied action and never deletes school or provider data.
- SA-4: continuation request responses do not reveal mailbox presence or transport/store failure. Only a private delivery port receives the random continuation. Storage holds a domain-separated digest. Consumption is single-use, expiring, sibling-invalidating and returns exactly the persisted step/revision/quote/payment references, never business authority.
- SA-5: no new component runs when its trusted runtime configuration is non-practice or release-restricted. The first-school profile, old reusable signup-intent route and existing operator trial service remain unchanged.

Falsifiers include oversubscription, scope swaps, replayed or expired continuations, a repeated trial without an audited exception, a reaper touching school-bound state and exposing an existence-dependent error. The mutation runner exercises these classes; normal focused tests restore the passing behavior.

## Built by numbered delivery point

### 1. Versioned budgets, trial eligibility and SMS allowance

Files: signup-policy.helper.ts, signup-budgets.service.ts, signup-trial.service.ts, signup-sms.helper.ts and signup-safeguards.ports.ts under backend/src/signup-safeguards/.

- Immutable policy data contains the four independent limits, their window, the two abandonment lifetimes, the continuation lifetime and trialSmsAllowance. There are no production quota/retention defaults or automatically activated versions. Test numbers are synthetic practice data.
- Reservations atomically check all four dimensions, increment all or none and record their semantic fingerprint. They are mailbox- and purpose-bound (registration versus continuation), expire at their database-clock budget-window end and cannot create multiple registrations. Denials do not partially spend other dimensions. Failed downstream work conservatively retains the reservation; no refund can amplify work.
- Device identity is a mandatory server-authority port, not a trusted browser-supplied fingerprint. The shared-NAT test permits distinct mailbox/device registrations under the same address budget.
- Trial eligibility derives owner proof and the attached school from server ports. Canonical school identity is provided by the school builder; display-name matching does not prove school identity. A verified mailbox and a canonical school identity each independently prevent a repeat.
- A second-trial decision calls the live operator authorization port before recording its actor, reason and exact school/mailbox scope. Consumption and the trial receipt share a transaction. Database eligibility checks and unique exception use independently constrain the write.
- claimInTransaction accepts the school builder's transaction, so an opening/entitlement failure rolls back eligibility and its audit together. It is an eligibility reservation for BP-SAAS-TRIAL-001, not a replacement trial activation/entitlement implementation. Replaying an existing receipt after signup completion returns that receipt without permitting a new claim.
- Trial SMS spending carries explicit authorized tenant/school predicates on both first spend and replay. A composite foreign key binds every ledger row to that exact trial receipt. The allowance is copied from immutable policy and cannot be overspent by retries or interleavings.

Tests: signup-budgets-progress.spec.ts (20 tests) and signup-trial-postgres.spec.ts (15 tests). The latter also checks caller/tenant/school swaps, operator refusal, transaction rollback, SMS ceiling/replay and private-schema permissions.

### 2. Abandonment and bounded, non-destructive reaping

Files: signup-progress.service.ts, signup-progress.helper.ts and signup-reaper.service.ts.

Registration takes a matching, unexpired, single-registration reservation. Confirmation verifies proof bound to that exact registration and mailbox, stores the provider subject reference and changes the deadline once using the confirmed-without-school lifetime. Replays do not extend it.

The reaper selects expired, pending, unbound registrations in stable expiry/id order with LIMIT and FOR UPDATE SKIP LOCKED. It marks them expired, invalidates outstanding continuations and writes signup.unconfirmed_expired or signup.confirmed_expired in the same transaction. Preview returns one proposed audit line per candidate without state changes. School-bound registrations are excluded; no DELETE or provider account deletion is implemented. Attachment locks the same registration and obtains its tenant/school from a trusted readback port; a database trigger independently checks that school belongs to that tenant.

Tests: signup-continuation-reaper.spec.ts (13 tests), plus registration/confirmation/attachment cases in signup-budgets-progress.spec.ts. Dry-run, bounded work, both expiry kinds, repeat reaping, preserved school records and immutable audit history are asserted.

### 3. Exact-step, single-use, non-enumerating continuation

Files: signup-continuation.service.ts and signup-progress.service.ts.

The frozen response is {accepted:true} for existing, absent, completed, expired, duplicate, wrong-reservation and undeliverable requests; store/issuance/audit failures also do not disclose account existence. A cost reservation is spent once even for an absent mailbox. The private delivery adapter alone receives the random value and expiry. Retries do not send another link for the same reservation. A new issuance invalidates older outstanding siblings; only digests are persisted.

Consumption checks format, digest, expiry, invalidation, registration liveness and atomic single-use spend. The deadline is capped by the pre-school registration deadline; attached-school progress is retained without extending an abandoned pre-school identity. The result contains only registrationId, step, revision and checkpoint. It does not create a session, hydrate a school principal, grant an entitlement, interpret a generic 503 or change tenant status. Quote/payment references are opaque correlations, not payment verification or client-selected authority. Checkpoints use optimistic revision checks and a closed field/step vocabulary.

Existing reusable legacy signup-intent endpoints are not modified or enabled. A continuation lost after successful consumption must be requested again; safely single-use does not mean replaying a credential after a lost response. Private-delivery failure requires a new budgeted issuance.

Tests: signup-continuation-reaper.spec.ts, including service reconstruction, exact quote/payment continuation, concurrent consumption, sibling replacement, malformed/unknown/expired values, a spend-time expiry race and opaque dependency outages. Comparisons do not print private continuation values.

### 4. Explicit builder ports, not neighboring-lane rewrites

All implementation is inside backend/src/signup-safeguards/. Production callers are intentionally not wired here.

Ports:

- SignupDatabase.transaction / SignupSql.query: parameterized SQL and caller-owned transactions. SignupPostgresDatabase wraps an injected pg pool with BEGIN/COMMIT/ROLLBACK and release in finally. It opens no connection at construction.
- SignupIdentityPort.digest: a keyed, domain-separated address/mailbox/device/school digest; the integration owner supplies key custody and stable rotation/retention policy. The fake unkeyed digest exists only in test/practice proof code, never as a default production adapter.
- SignupIdentityPort.device: verify/resolve a server-issued stable device handle; do not accept arbitrary headers or silently trust a client fingerprint. Missing identity fails before reservation.
- SignupIdentityPort.verifiedOwner: current registration-bound mailbox proof plus provider subject, not account adoption by email equality.
- SignupIdentityPort.schoolBinding: independently read back this founder's exact tenant, school and canonical school identity. It must preserve the school lane's duplicate-school policy.
- SignupDeliveryPort.deliver: private practice transport/custody only; do not place the value in an HTTP response, URL query, access log or general provider fallback. Actual sending remains off. BFF integration owns approved continuation delivery, origin/CSRF, cookie custody and timing/response-size measurements.
- SignupOperatorPort.authorize: live operator authority and a bound fresh proof; actor labels are not authorization. Its fake is deliberately local to tests/proof.
- SignupPractice: trusted server-derived practice/release-restricted facts, not request inputs. All service entry points check these before effects. No default release binding is installed.
- SignupTrialService.claimInTransaction: call in the same transaction as school opening and canonical BP-SAAS-TRIAL-001 entitlement effects. Trial length, guard/snapshot agreement, cache expiry and billing terms remain with the trial/billing owner.
- SignupTrialService.spendSms: called by the authorized SMS sender with server-derived tenant/school scope; caller owns sending idempotency/provider delivery and trial-end enforcement. This port authorizes a cost reservation, not a duplicate send.

## Persistence and migrations

New files only:

1. supabase/migrations/20261223221500_signup_safeguards.sql
2. supabase/migrations/20261223221600_signup_sms_scope.sql

No existing migration or Prisma schema was edited. A private signup_safeguards schema holds policies, budgets, reservations, registrations, continuations, trial_decisions, trial_claims, sms_spends and append-only audit. All tables enable RLS. Browser roles have neither schema access nor table grants. The service role has only the necessary table operations, with immutable policy/audit triggers and explicit tenant/school scope on bound transactional data. The migration comment names candidate PRE_PRINCIPAL and CONTROL_PLANE classes; this is not catalogue admission or independent authorization approval.

Backend-only SQL fixtures mirror the two committed migration texts (ignoring final whitespace); the standalone whole-chain proof checks that equality, replays every repository migration and executes the real TypeScript services against the resulting database. It writes every new path as service_role, checks authenticated schema refusal and independently reads back a still-pending tenant and preserved school. It is PGlite evidence, not multiple PostgreSQL connections or a deployed database.

## Verification run in this session

Dependency prerequisite:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Observed: "Lockfile is up to date, resolution step is skipped" and "Done in 1m 2.4s". Prisma's existing postinstall generation ran; no generated source was edited or staged.

Before heavy commands the job's mem-guard was run; Jest used --maxWorkers=3 and nice -n 10. No Docker, listening service, hosted provider, migration deployment or whole-backend suite/typecheck was run.

### Restored focused tests and coverage (final source)

    nice -n 10 pnpm --filter backend exec jest src/signup-safeguards --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --coverage --coverageDirectory="$TMPDIR/cov-signup-safeguards-final-scoped" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='signup-safeguards/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Exact output:

    Statements   : 100% ( 267/267 )
    Branches     : 100% ( 135/135 )
    Functions    : 100% ( 44/44 )
    Lines        : 100% ( 258/258 )
    Test Suites: 3 passed, 3 total
    Tests:       48 passed, 48 total
    Ran all test suites matching src/signup-safeguards.

The last line is the suite selection, not an invented per-file reporter line. All three named test files ran together once on the final scoped source. coverage-final.json was parsed separately: "COVERAGE_UNCOVERED_CHANGED_LINES=[]". Every new production statement and function is covered; there are no database-only uncovered changed lines to excuse. The scoped TypeScript check is separate because ts-jest is not a typechecker.

Base comparison: the identical Jest selector and collection flags were run in an archived b2ccc8539c3b0dac56021865f7f0c7c1436d7992 tree. It returned "No tests found, exiting with code 1" and "Pattern: src/signup-safeguards - 0 matches". This module did not exist on the base, so base coverage is N/A, not a fabricated 0% or 100%; current module statement coverage is 100%. No passWithNoTests, threshold change or exclusion/config edit was used. The authoritative whole-backend floor is not claimed here.

### Mutation and restore proof

    nice -n 10 node backend/src/signup-safeguards/signup-mutations.mjs

Final output:

    PASS mutation falsifiers: 26/26 expected failing runs; scratch sources restored
    MUTATION_LOG_DIRECTORY=/Users/milton/.hermes/cache/scratch/signup-mutations.V0oYpE

Each mutation edits a fresh scratch copy of the real source/SQL fixture, runs the real focused test selector, requires an expected assertion failure and restores that copy. The checkout and existing migrations are never mutated. Name filtering accounts for the runner's skipped test counts; there are no skipped or exclusive test declarations. Examples of the EXPECTED failing evidence:

    MUTATION_EXPECTED_FAILURE four-dimension-budget: Tests:       4 failed, 16 skipped, 20 total
    MUTATION_EXPECTED_FAILURE resume-single-use: Tests:       1 failed, 12 skipped, 13 total
    MUTATION_EXPECTED_FAILURE reaper-school-retention: Tests:       1 failed, 12 skipped, 13 total
    MUTATION_EXPECTED_FAILURE operator-proof: Tests:       1 failed, 14 skipped, 15 total
    MUTATION_EXPECTED_FAILURE sms-tenant-school-replay: Tests:       1 failed, 14 skipped, 15 total

Falsifiers cover practice-only entry, positive policy data, all four budgets, reservation identity and expiry, independent mailbox ownership, checkpoint CAS/whitelist, registration expiry, database school scope, continuation single use/sibling replacement/expiry/opaque outage, reaper school retention/bounds/dry-run/audit, operator proof, independent database trial eligibility, SMS ceiling/replay/scope, canonical school identity and PostgreSQL rollback. The restored passing run is the separate 48-test run above, not the intentionally red mutant run.

### Whole-chain real-write and exact-field handoff proof

    nice -n 10 node --import tsx backend/src/signup-safeguards/signup-chain-proof.mjs

Final exact output includes:

    PASS whole-chain replay: 737 migrations, 0 failures
    PASS persistence: policy, four budgets, reservations, registration, confirmation, school binding, checkpoint, continuation issue/consume, trial claim/override, SMS spend and audited reaper
    PASS handoff: exact saved payment step and quote/payment references; replay denied; school data retained and tenant still pending

The last authorization line also passed but the session renderer redacted a word; no unredacted line is reconstructed here. The script's assertions exercise service_role writes, authenticated schema refusal and lack of a new entitlement.

### Static and source guards

- Scoped, non-incremental TypeScript: `nice -n 10 pnpm --filter backend exec tsc --project "$TMPDIR/signup-safeguards-tsconfig.json" --noEmit --incremental false`. The scratch config extends backend/tsconfig.json and includes only this module's production entry files and their imports. Output: "PASS signup safeguards scoped TypeScript (non-incremental)". No whole-project typecheck was run.
- Per-package ESLint over every new TypeScript file, plus node --check on signup-chain-proof.mjs, signup-mutations.mjs and signup-pglite.spec-helper.mjs: "PASS signup safeguards ESLint and three executable syntax checks".
- Backend-only test mount check: "PASS: 7074 backend jest specs read only inside backend/ (INV-VERIFY-097)".
- `node --test scripts/script-tests-registered.test.mjs`: "ℹ pass 15", "ℹ fail 0", last line "ℹ duration_ms 213.741125". No scripts/**/*.test.mjs was added.
- Tenancy selftest: "selftest OK: 38 probe and ratchet cases hold". Actual scanner output: "tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned". No baseline changed.
- Service line-cap inspection: budgets 118, continuation 140, progress 145, reaper 58, trial 162, all below 200.
- git diff --check and the final staged scope review are recorded by the final handoff commands.

### Inherited red and explicit non-runs

`node scripts/security-inventories.mjs --check` reports:

    docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write

The same command on the archived base at /Users/milton/.hermes/cache/scratch/signup-base.ivVfdF reports that identical line. The new inventory files are existing base files: backend/src/assets/journeys/asj-alerts-page.helper.ts; apps/portal/src/lib/api/academic-publication/policy.ts; apps/portal/src/lib/api/identity/administrator-invitation-api.ts; apps/portal/src/pages/identity/AdministratorInvitationPage.tsx. `git diff <base> --name-only -- <those four files>` was empty; the command emitted "INHERITED_INVENTORY_FILES_UNCHANGED_FROM_BASE". This inherited red is not waived or presented as passing, and its inventory was not edited.

The real PostgreSQL regression runner was read and requires Docker. This task explicitly forbids Docker, so it was not executed. Exact recorded status:

    NOT_RUN real PostgreSQL regression: task forbids Docker; owner must run scripts/run-r124-finance-postgres-regression.sh

PGlite interleavings demonstrate persisted predicates and transaction behavior, not independent-session advisory-lock contention. The integration owner must run the real PostgreSQL and canonical whole-backend batteries before convergence/release claims.

## Not built / integration ownership

- No HTTP endpoint, DTO, generated API projection, module registration, scheduler registration, public screen or signed catalogue/profile change. Those are explicitly outside this lane and belong to the integration owner. No old reusable continuation credential is accepted by this new component.
- No automatic deletion of provider subjects, pending schools or business records. Expiry is non-destructive; physical purge/provider compensation requires the identity lane's owned-subject/uncertainty contract and approved retention.
- No production quota/retention/device-attestation policy, timing-resistance measurement, trusted digest-key adapter, hosted mail transport or delivery claim. Publishing test values never activates production capacity or retention policy.
- No canonical trial activation, 30-day offer data, school-opening entitlement/cache change, subscription snapshot, provider payment, SMS delivery or business login. The trial/billing and school builders consume these ports; their effects must use claimInTransaction atomically and enforce trial-end limits on sending.
- No multi-connection PostgreSQL contention, full CI, production build or deployed-runtime claim. No owner question blocks the local port implementation; the outstanding items are integration/admission/verification acts.

## Owner handoff fields

catalogue_entries_needed (candidate names only; owner must reconcile final IDs/classes and review authority):

- Registration/work reservation and durable progress/confirmation children: PRE_PRINCIPAL, server-owned registration correlation.
- Continuation request and consume: PRE_PRINCIPAL, generic public request answer, exact private delivery purpose and single-use consume semantics. Never use a pending-school business profile or generic 503 as continuation authority.
- Abandonment reaper: closed CONTROL_PLANE scheduled child, bounded batch and audit contract.
- Budget-policy publication and second-trial decision: CONTROL_PLANE, current operator proof and immutable/audited data.
- BP-SAAS-TRIAL-001 candidate safeguard and trial-SMS reservation child: exact school/owner scope, common opening transaction and independent policy/entitlement admission. Existing operator trial authority is not widened by this build.

module_registration_needed:

- The module-registration owner must add practice-only factory/value providers for SignupBudgetsService, SignupProgressService, SignupContinuationService, SignupReaperService and SignupTrialService, with injected database, identity, delivery, operator and trusted-runtime ports. Nothing was added to backend/src/app.module.ts.
- Register the bounded reaper only after its scheduler/authority is admitted. Keep releaseRestricted and non-practice bindings refused.
- Register the standalone whole-chain and mutation commands in the owning verification battery; no shared gate was edited here.

follow_ups:

1. Reconcile SA-1 through SA-5 into the authoritative invariant specification and cite the real tests/gates, without allocating/reusing an unreviewed invariant ID.
2. Bind the neighboring registration, school, trial/billing and SMS lanes; verify exact BFF/private-mail fields and adverse-response timing in the actual practice transport.
3. Run scripts/run-r124-finance-postgres-regression.sh in its authorized owned PostgreSQL environment and the canonical backend verification after batch assembly.
4. Refresh the inherited crypto inventory through its canonical generator in the owner lane; do not hand-edit it or lower a ratchet.
5. Keep production admission, owner signatures, legal/retention/device policy and hosted mail sending separate from this local completion.

## LESSONS

Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof

- Mailbox-proof mutant initially survived | Changed the test's wrong-mailbox fixture to retain the correct subject, separately from the existing wrong-subject assertion; no assertion removed | signup-budgets-progress.spec.ts's coupled subject/mailbox change let one condition conceal the other's absence | Isolate independent authority predicates in negative fixtures | Initial runner: "Mutation not detected: owner-mailbox-proof"; final runner detects it; restored 48 tests pass.
- Whole-chain fixture missed tenant country and split a deferred school aggregate | Supply country/currency/timezone and null subscription tier explicitly; create tenant/organization/school in one transaction | signup-chain-proof.mjs fixture was initially weaker than tenant-provisioning-aggregate.helper.ts's actual contract | Replay the full chain and execute writes before declaring the lane complete | Initial errors: `null value in column "country_code" of relation "tenants" violates not-null constraint` and `non-group organization must have exactly one school profile`; final 737-migration real-write proof passes.
- Initial SMS ledger lacked explicit tenant/school fields | Add a second additive migration, explicit read/write predicates and composite scope FK; do not rewrite the first migration | Trial SMS ledger was initially treated like a platform cost record instead of tenant transactional data | Wrong-scope first-spend/replay and independent FK tests, with both scope predicates mutated | Final sms-tenant-school-write and sms-tenant-school-replay mutants fail as expected; restored tests and service_role whole-chain writes pass.
- Type-checked fixture arrows were marked async without awaiting | Return Promise.resolve from the fake ports | signup-fixture.spec-helper.ts must meet production ESLint rules despite being test support | Run package-scoped ESLint on helpers as well as *.spec.ts | Initial four require-await errors; final ESLint/syntax command passes.
- Formatted trial service exceeded the 200-line cap | Move the public receipt contract to the ports file and cohesive SMS logic to signup-sms.helper.ts | Public contract and unrelated spending logic shared one service | Explicit service-size inspection before staging | Final trial service is 162/200 and all service caps pass.
- Host TMPDIR/cwd differed from the launch description | Relocate this job's scratch outputs, set TMPDIR to the declared Hermes scratch directory, use absolute file-tool paths/workdir thereafter | Terminal cwd/environment and file-tool cwd were not interchangeable after the archived-base run | Inspect actual TMPDIR and use explicit absolute paths for scratch/base work | INITIAL_TMPDIR and SCRATCH_TMPDIR were logged; absolute reads resolved the repo and the final scratch artifacts are under /Users/milton/.hermes/cache/scratch.
- Initial base archive listed nonexistent marketing directories and pipeline status hid the archive error | Retry with discovered existing paths and set -o pipefail | A guessed path list and unchecked left side of a pipeline are not a base proof | The documented base recipe uses real tracked directories, pipefail and the scanner's actual exit | First archive failed; the corrected archived-base scanner produced the same exact inherited inventory error as this tree.
- One bulk patch had ambiguous brace-only context | Re-read the relevant files and apply unique enclosing context | Insufficient patch context after formatting | Do not retry a stale/ambiguous patch; bind the hunk to its actual declaration | The failed patch changed no files; the corrected contract and proof-script changes passed focused checks.

Completion: local candidate implementation and focused evidence only. These results do not assert code convergence, graph admission, signed approval, production readiness or live status.

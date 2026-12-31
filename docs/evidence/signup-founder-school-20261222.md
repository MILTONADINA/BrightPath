# Verified-founder school aggregate — practice candidate, 2026-12-22

OUT-OF-LANE: docs/security/inventories/crypto-inventory.json needs its canonical regeneration; backend/src/app.module.ts needs owner wiring; docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md needs the authority owner's founder-contract reconciliation. No release admission is claimed. Verdict: PARTIAL (implemented in-lane application/persistence boundary; integration and the prohibited real-Postgres battery remain outstanding).

## Authority and scope

Task source: worker job 20261222-031919-codex-bld-signup-founder-school-1222/prompt.md. Its 2026-12-22 trial direction supersedes the predecessor trace's older paid-before-opening direction for this build. The predecessor's G07–G10, G24 and G26 rows and atomicity/isolation discussion were read before implementation. Source base: b2ccc8539c3b0dac56021865f7f0c7c1436d7992, feature/signup-founder-school-20261222.

This is a dark NestJS application service and a Prisma transaction adapter, not a mounted HTTP endpoint. No controller, decorated wire DTO, OpenAPI projection, release catalogue, profile, receipt, signed artifact, legacy initializer, Edge Function, or operator provision path was changed. The runtime guard accepts only explicitly enabled trusted PRACTICE wiring. The integration owner must provide the BFF/session/CSRF/throttle transport and the new exact pre-principal authority; callers cannot send a tenant, subject, grant, role, plan or trial term in the school description.

Existing constraints preserved: backend-only business writes and ADR-006 leaf scope; INV-TENANCY-001/002 and immutable primary-profile binding (INV-TENANCY-027); no self-granted access_grants row; current closed school-administrator capability vocabulary. This candidate does not widen the first-school role catalogue to every product module or weaken the operator provisioning step-up rule.

## Numbered deliverables

1. School, administrator membership and grant in one transaction.
   - school-signup.service.ts validates a closed school description and receives the subject from a server-session integration, never the body. The default provider identity adapter re-reads the live confirmed provider email in the transaction.
   - tenant-provisioning-self-store.helper.ts obtains subject, email and normalized-name resource locks, server-mints identifiers, resolves the country catalogue, and creates tenant + standalone root/leaf or group root + one leaf + school. Institution type is the existing closed taxonomy; expected count is a nonnegative signed-32-bit integer, not an active-enrolment measurement.
   - The existing primary profile is first-bound by CAS with a transaction-local binding reason. An existing primary profile is never reparented. An explicit tenant/leaf membership records each approved additional school.
   - school-signup-grant.helper.ts creates one SCHOOL grant, its ISSUED event, the founder's public-user mirror where possible, and the existing lifecycle audit writer's fact. Capabilities come from ROLE_CAPABILITIES.school_administrator, not a body role/rank/wildcard. A mandatory transaction-bound authority port supplies an existing authorized NON-founder grantor. It has no permissive default and creates no operator/system identity.
   - Subject + idempotency key uniquely identify a durable committed result. Exact serialized semantic request mismatch refuses. Replay rechecks current confirmation and returns only that subject's result. No failed intent survives rollback; a lost commit acknowledgement is recovered by the same subject/key.

2. Duplicate policy is versioned immutable data.
   - Version 1 defaults to one school per person and one per verified email; exceeding either requires a recorded, unexpired decision bound to that exact subject/email/key. The decision is consumed by a unique committed reference, not by deleting it. Existing profile and administrator-grant tenant ownership also count; this is not limited to schools created through the new path.
   - The default duplicate-name action is flag. Names normalize with NFKC, whitespace collapse and lowercasing; punctuation and accents are not stripped. Same normalized name + country checks the signup register AND canonical existing schools. It creates a distinct school with duplicateReviewRequired, never merges or exposes an existing identifier.
   - Policy/decision records are platform CONTROL_PLANE data; committed signup own-subject lookup is a PUBLICATION/PRE_PRINCIPAL candidate with deny/flag-only global collision reads. No applicant can insert a decision. A reviewed operator writer, its authorization/audit and its narrowly granted insert custody remain integration work.

3. Trial handoff, not an invented billing implementation.
   - SignupTrialPort.open receives the SAME transaction connection, all server-minted scope, confirmed subject/email, country, expected count, duplicate flag and optional operator decision. There is no nested transaction, external provider call or after-commit activation in this lane. Invalid/nonpositive returned windows refuse and roll back.
   - The adjacent trial builder must persist BP-SAAS-TRIAL-001's existing trial state, versioned duration and all-module entitlement and update tenant status/subscription state coherently before returning. It must enforce one trial per school/email independently of the second-school decision, and align guard/snapshot/cache expiry. No production trial adapter is fabricated here.
   - The PGlite proof supplies a clearly synthetic trial port that updates tenant status=trial/subscription_status=trialing and returns a 30-day fixture window. It does NOT claim to persist real tenant_trials, tariffs, reminders, SMS allowance, pricing or billing periods.

4. Creation isolation/concurrency.
   - SignupFake uses per-resource locks and independent private write sets, not a global transaction mutex. An interleaving test pauses founder A in its transaction, commits founder B under distinct scope, then resumes A. Each trial handoff is asserted with the exact fields, each committed membership/grant has its own tenant, and same-person concurrent replay/second-school requests cannot create an extra aggregate.
   - The complete-chain PGlite probe exercises the actual application/store/grant functions through a small Prisma-shaped SQL bridge. It checks persisted founder/tenant/leaf/grant mappings, standalone and group topology, replay, recorded exception, immutable primary profile, denied browser access, RLS enablement and retained facts. It also detects a canonical existing school absent from the signup register, including full-width-name normalization.
   - This is NOT a Prisma wire-protocol proof, independent-connection advisory-lock contention proof, HTTP/BFF journey or production isolation receipt. Those belong to the journey/integration job and real PostgreSQL battery.

## Transaction steps and compensation

| Step | Effect | Failure/compensation |
| --- | --- | --- |
| Existing registration/confirmation | Read the already-created subject's confirmed provider fact | No provider creation/deletion here. Retain the confirmed person for retry; the registration builder owns its independent provider saga. Never delete by email. |
| Scope reservation and school aggregate | New tenant, root, optional child leaf, school | Same database transaction rolls everything back; no externally visible pending aggregate or compensating remote delete. |
| Membership | Primary-profile first-bind CAS plus explicit tenant membership | Rollback restores the prior profile and removes the new membership. Additional membership never reparents a pre-existing primary profile. |
| Founder grant/mirror/event/audit | Exact leaf grant under independently supplied authority | Any authority/grant/event/mirror/audit failure rolls back membership and the entire aggregate; no self-grant exception or operator-path relaxation. |
| Trial | Trial builder's transaction-local school-open effect | Any refusal, indeterminate/invalid window or write failure rolls back all earlier effects AND the trial writes. A port that commits independently or calls a remote provider violates this contract and must not be wired. |
| Commit receipt | Retained subject/key/request/policy/decision/result fact | Receipt-write failure rolls back all effects. Lost acknowledgement after commit replays the committed receipt, without another school/grant/trial or destructive compensation. |

## Files

- backend/src/school-signup/school-signup.ports.ts
- backend/src/school-signup/school-signup-input.helper.ts
- backend/src/school-signup/school-signup-practice.guard.ts
- backend/src/school-signup/school-signup.service.ts
- backend/src/school-signup/school-signup-grant.helper.ts
- backend/src/school-signup/school-signup.spec-helper.ts
- backend/src/school-signup/school-signup.spec.ts
- backend/src/school-signup/school-signup-persistence.spec.ts
- backend/src/school-signup/school-signup.persistence-runner.cjs
- backend/src/school-signup/school-signup.persistence.repo-contract.test.ts
- backend/src/domain-persistence/tenant-provisioning-self-store.helper.ts
- backend/prisma/schema.prisma (additive models only)
- supabase/migrations/20261223221400_school_signup_founder.sql (new only)
- this evidence file

## Executed checks and exact output

Commands below ran in this worker session. Memory guard ran before heavy commands; test workers were capped at 3. Dependencies were synchronized with `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`. No whole-backend suite, whole-project type check, Docker, stack start/reset, migration-apply command, hosted service or GitHub write ran.

Focused coverage selector, identical on base and current:

    NODE_PATH=<checkout>/node_modules/.pnpm/tslib@2.8.1/node_modules nice -n 10 node <checkout>/backend/node_modules/jest/bin/jest.js src/school-signup src/domain-persistence --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --maxWorkers=3 --coverage --coverageDirectory=<scratch>/signup-founder-{base,current}-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='school-signup/**/*.ts' --collectCoverageFrom='domain-persistence/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.test.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

The empty threshold object is the brief's diagnostic module recipe, not an edited gate or lowered repository threshold. The whole-backend gate remains 99/99/99/81 and is owned by the canonical runner.

Base b2ccc8539c, extracted into scratch with frozen workspace context:

    Statements   : 96.88% ( 840/867 )
    Branches     : 90.61% ( 454/501 )
    Functions    : 100% ( 133/133 )
    Lines        : 97.7% ( 766/784 )
    Test Suites: 22 passed, 22 total
    Tests:       269 passed, 269 total
    Ran all test suites matching src/school-signup|src/domain-persistence.

Current coverage run after restoring application mutations:

    Statements   : 97.24% ( 952/979 )
    Branches     : 91.62% ( 514/561 )
    Functions    : 100% ( 157/157 )
    Lines        : 97.98% ( 877/895 )
    Test Suites: 1 failed, 24 passed, 25 total
    Tests:       1 failed, 302 passed, 303 total

Do not misread that last run as wholly green. Its ONLY failure was the new persistence fixture expecting the retained trigger before the FK's TRUNCATE refusal. The fixture was corrected to exercise TRUNCATE ... CASCADE; the failed file was rerun after repair. An additional canonical-school fixture initially violated the existing deferred one-school-per-leaf trigger by writing organization and school in separate transactions; those fixture writes were put in one transaction and the same failed file was rerun again. No database trigger/assertion was weakened or deleted.

Final persistence command, from backend/:

    NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 node node_modules/jest/bin/jest.js --config jest.repo-contract.config.js src/school-signup/school-signup.persistence.repo-contract.test.ts --maxWorkers=3

Exact final output:

    REPLAY files=736 substrate_failures=0 new_migration_failures=0
    PASS persistence: real chain writes, eight rollback boundaries, replay, group leaf, recorded decision, scoped grants, immutable policy and RLS
    Test Suites: 1 passed, 1 total
    Tests:       1 passed, 1 total
    Ran all test suites matching src/school-signup/school-signup.persistence.repo-contract.test.ts.

Eight injected persisted rollback boundaries: tenants, organizations, schools, profile CAS, grant, grant event, audit and trial. The separate service fake also tests final receipt failure and lost commit acknowledgement. Each spec file's last applicable executed output is the selector line above (unit files: the combined selector; persistence repo-contract: its isolated selector). Passing unchanged files were not needlessly rerun to manufacture an all-green aggregate.

Coverage JSON was read and calculated by `node "$TMPDIR/signup-founder-coverage-check.cjs"` (scratch analysis script, not a repository gate):

    COVERED school-signup/school-signup-grant.helper.ts: statements=14/14 functions=1/1 uncovered_lines=[]
    COVERED school-signup/school-signup-input.helper.ts: statements=10/10 functions=4/4 uncovered_lines=[]
    COVERED school-signup/school-signup-practice.guard.ts: statements=6/6 functions=2/2 uncovered_lines=[]
    COVERED school-signup/school-signup.service.ts: statements=37/37 functions=3/3 uncovered_lines=[]
    COVERED domain-persistence/tenant-provisioning-self-store.helper.ts: statements=45/45 functions=14/14 uncovered_lines=[]
    MODULE domain-persistence base: statements=96.89% (840/867)
    MODULE domain-persistence current: statements=97.04% (885/912)
    MODULE school-signup base: statements=N/A (module absent) (0/0)
    MODULE school-signup current: statements=100.00% (67/67)
    PASS changed source statement/function coverage: no uncovered changed lines

The script rounds percentages; Jest's text summary truncates them. The unchanged-domain uncovered debt is not claimed fixed. No new statement/function is uncovered; the new ports contain types only.

Additional commands and exact output:

- Targeted tsc: `NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 node node_modules/typescript/bin/tsc --noEmit --incremental false -p "$TMPDIR/signup-founder-tsconfig.json"` (six changed source roots, transitive imports; not whole-project tsc): `PASS targeted founder TypeScript (six source roots, no incremental cache)`.
- Changed TypeScript lint from backend/: `pnpm exec eslint src/school-signup/*.ts src/domain-persistence/tenant-provisioning-self-store.helper.ts --fix --max-warnings=0`; runner syntax `node --check src/school-signup/school-signup.persistence-runner.cjs`: `PASS final changed-file lint and runner syntax`. Initial control-regex and formatter errors were fixed and this check reran; no suppressions added.
- `node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs`: `selftest OK: 38 probe and ratchet cases hold`; `tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9293 tenant-scoped calls scanned`.
- `node scripts/check-backend-jest-mount-scope.mjs`: `PASS: 7073 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 15`; `ℹ fail 0`; final line `ℹ duration_ms 275.367791`.
- `git diff --check`: no diagnostics; wrapper output `PASS diff whitespace`.
- `git diff --numstat -- backend/prisma/schema.prisma`: `63\t0\tbackend/prisma/schema.prisma` (tabs in command output).
- `node scripts/security-inventories.mjs --check`: FAILED, exact line `docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write`. This change's new helper needs canonical inventory regeneration by the owner; it is NOT inherited red and is NOT a passing gate. The strict worker path list excludes that output path, so it was not silently edited.

## Break-and-restore proofs

1. Combined temporary application mutation disabled founder confirmation, reversed semantic replay comparison and decision requirement, omitted membership, disabled trial-window refusal, weakened practice admission and unknown-field rejection, and disabled missing/self grantor refusal. The command used the two new unit spec files with `--maxWorkers=3`. Expected failing output: `Tests:       20 failed, 13 passed, 33 total` and `mutation_battery_exit=1`. The failures specifically included membership atomicity, confirmation, receipt recovery, person/email quotas, invalid trial windows, privilege injection, runtime admission and grantor refusal. All temporary edits were restored before the covered run (the 302 passing unit/domain tests above). This is a combined mutation battery, not a claim of independent mutation-score convergence.
2. Separate leaf-isolation mutation changed only the persisted founder grant's organization_id to the group root. The whole-chain repo-contract proof failed at its exact persisted leaf assertion; output `isolation_mutation_exit=1`. The correct leaf was restored, and the final isolated proof above passed. The existing no-self-grant SQL CHECK was preserved throughout.

## LESSONS

- PGlite parent connection inside an active transaction stalled the first probe (exit 99) | SQL bridge now uses the callback's scoped connection and restores its parent in finally | school-signup.persistence-runner.cjs transaction adapter | real writes plus child timeout and exact success assertions prevent a vacuous replay-only pass | final persisted probe passes.
- Direct founder-as-grantor failed with `new row for relation "access_grants" violates check constraint "access_grants_not_self_granted"` | mandatory independent grant-authority port plus explicit missing/self-grantor refusal | grant helper and original principal-capabilities migration CHECK | unit refusal assertion and actual persisted grant under an independently supplied fixture grantor | mutation battery kills removed refusal; restored source/unit and persistence checks pass. Never weaken that CHECK or invent a production system actor.
- Unqualified relation under restricted schema visibility produced `relation "school_signup_commits" does not exist` rather than the intended permission denial | negative fixture names public.school_signup_commits and public.school_signup_operator_decisions explicitly | persistence fixture's role-switch section | exact permission-denied assertion, RLS catalogue assertion | final probe passes.
- TRUNCATE's FK refusal hid the retained trigger | exercise CASCADE to reach the trigger; keep the exact retained-refusal assertion | persistence fixture retained-history section | exact retained error expectation | initial failed repo-contract rerun repaired; final proof passes.
- Canonical legacy-school fixture was split across transactions and hit `non-group organization must have exactly one school profile` | fixture now creates leaf + school together | persistence fixture canonical-school insertion | the unchanged deferred trigger is the earliest class refusal | failed fixture run followed by final passing repo-contract run.
- Scratch clone lacked workspace manifests and pnpm attempted an unsolicited install | restored root frozen workspace dependencies, included base workspace manifest/lock, used the installed Jest binary directly | scratch archive/test recipe, not a production-code defect | exact frozen install before tests and direct binary invocation | final base selector passed 269 tests with no auto-install attempt.
- Shell TMPDIR differed from the runtime description | moved this job's own scratch base/coverage into /Users/milton/.hermes/cache/scratch and explicitly exported that root | local shell context | print and pin scratch root before further temporary output | `scratch_root=/Users/milton/.hermes/cache/scratch`.
- A scratch `cd` persisted into file-tool relative resolution | re-established checkout cwd; subsequent edits use absolute paths | local command context | explicit checkout cwd/absolute edit paths | `PASS precommit branch and whitespace inspection`; the failed patch changed no file.
- Plain formatter and ESLint's test-file formatter disagreed on mock-call wrapping; control-character regex also violated no-control-regex | used a code-point control-character check and the package's final eslint formatter | school-signup-input.helper.ts and the test formatter | changed-file lint | initial lint errors followed by `PASS final changed-file lint and runner syntax`.

## Owner/integration handoff (machine-readable)

The commit id is supplied by the final worker report; this pre-commit document cannot name its own containing hash.

```json
{
  "verdict": "PARTIAL",
  "commits": [],
  "built": [
    {"point": 1, "tests": ["school-signup.spec.ts", "school-signup-persistence.spec.ts", "school-signup.persistence.repo-contract.test.ts"], "outcome": "Transactional candidate aggregate, membership, closed scoped grant, durable idempotency and rollback; no mounted transport"},
    {"point": 2, "tests": ["school-signup.spec.ts", "school-signup.persistence.repo-contract.test.ts"], "outcome": "Immutable duplicate policy, person/email quotas, exact recorded exception, canonical-school name flag"},
    {"point": 3, "tests": ["school-signup.spec.ts", "school-signup.persistence.repo-contract.test.ts"], "outcome": "Exact same-transaction trial port and synthetic open-state proof; real trial adapter belongs to adjacent builder"},
    {"point": 4, "tests": ["school-signup.spec.ts", "school-signup.persistence.repo-contract.test.ts"], "outcome": "Two-founder fake transaction interleaving, persisted scope checks and leaf-corruption mutation"}
  ],
  "not_built": [
    {"point": "serving transport and module", "why": "app.module.ts, BFF/session/CSRF/rate-limit and release-catalogue registration have separate owners; no unadmitted route was added"},
    {"point": "real trial and founder grant-authority bindings", "why": "mandatory narrow ports await adjacent builder and authority-owner integration; no permissive production fake or invented system principal"},
    {"point": "all-module capability widening and new-school release admission", "why": "governed role catalogue/profile authority are outside this lane; trial entitlement is not a wildcard grant"},
    {"point": "recorded-decision writer and additional-school BFF selection", "why": "reviewed control-plane writer and multi-membership session selection are integration work; primary profiles are never reparented"},
    {"point": "canonical crypto inventory and invariant reconciliation", "why": "owner must update out-of-lane generated inventory and reconcile the candidate authority contract; inventory gate remains red"},
    {"point": "real PostgreSQL finance/lock regression and HTTP journey", "why": "task explicitly forbids Docker and whole suites; run-r124-finance-postgres-regression.sh requires Docker; PGlite does not substitute for it"}
  ],
  "ports": [
    "SignupIdentityPort<Tx>.confirmedEmail: transaction-local server-session subject confirmation; provider-backed implementation included",
    "SignupTrialPort<Tx>.open: same transaction, scope/subject/email/country/count/duplicate/decision; real BP-SAAS-TRIAL-001 adapter required",
    "SignupGrantAuthorityPort<Tx>.authorize: transaction-bound founder authorization and existing independently authorized non-founder grantor; no default",
    "SignupAdmissionPort.assertPractice: trusted runtime configuration, never request/profile-derived",
    "SchoolSignupStore<Tx>/SignupTransaction<Tx>: transaction boundary; Prisma implementation and independent-write-set fake included"
  ],
  "catalogue_entries_needed": [
    "candidate school.signup.create: PUBLICATION/PRE_PRINCIPAL exact founder authority, server-minted tenant/leaf, own-subject intent replay, deny/flag-only collision reads, no release enablement inferred",
    "reviewed operator second-school-decision writer, exact grantor authority and audit; no applicant write access",
    "trial operation authority reusing BP-SAAS-TRIAL-001 and accepted data-backed terms; separate new-school release/profile/cohort admission"
  ],
  "module_registration_needed": [
    "owner factory for SchoolSignupService<Prisma.TransactionClient> using prismaSchoolSignupStore(prisma, founderAuthority), confirmed identity, actual trial port and trusted practice guard",
    "separately reviewed validated BFF transport/DTO/OpenAPI projections and exact catalogue bindings; none generated by this route-free lane"
  ],
  "migrations": [
    {"path": "supabase/migrations/20261223221400_school_signup_founder.sql", "kind": "new additive only", "tables": ["school_signup_policy_versions", "school_signup_operator_decisions", "school_signup_memberships", "school_signup_commits"], "proof": "whole-chain in-process replay and actual writes; no migration-apply command or hosted system touched"}
  ],
  "follow_ups": [
    "Canonically regenerate crypto inventory; retain its current red result until then",
    "Reconcile founder candidate authority under the invariant/spec owner without widening the operator path",
    "Wire actual trial and independently authorized founder grantor ports before exposing the candidate transport",
    "Regenerate restore/review declarations through the owner process",
    "Run real PostgreSQL lock/finance regression and journey HTTP two-founder isolation under separately authorized stack ownership",
    "Canonical full-backend coverage/build and release convergence remain the orchestrator's checks"
  ]
}
```

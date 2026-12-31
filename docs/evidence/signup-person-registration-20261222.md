# Person registration and email confirmation — 2026-12-22

OUT-OF-LANE: backend/src/app.module.ts (practice runtime composition); backend/operation-catalogue.json and backend/openapi.json plus canonical TS/Dart/mobile projections (integration-owner generation); docs/security/inventories/crypto-inventory.json (canonical inventory refresh/review); release/pre-principal/mail definitions and binding pins (authority-owner integration, never admission by this build).

## Boundary and result

Launch base: b2ccc8539c3b0dac56021865f7f0c7c1436d7992. Branch: feature/signup-person-registration-20261222. This is the bounded G02/G05/G06 candidate build authorized by the job, not a release, live provider delivery, code-convergence receipt or founder/school activation implementation. The source trace's P02/P05/G02/G05/G06/J02 and the job's numbered deliverables are the acceptance inputs. Existing INV-SEC-057, INV-SEC-062, ADR-005 and the backend-only/data-scope rules remain the containment constraints.

The candidate Nest module has a default null runtime. AppModule/AuthModule are unchanged. SelfSignupModule.forPractice refuses release-restricted environments; the controller, service, resolver and local receiver also recheck runtime restrictions. Production-mode practice is NOT disguised as development. A future production-mode practice authority pack is separate integration work; do not remove these refusals to make a rehearsal pass.

## Built against the four numbered points

1. Email/password registration through NestJS

   SelfSignupController exposes candidate POST register/resend/confirm handlers under auth/self-signup. The existing BFF request policy supplies duplicate-header checks, exact Origin/Fetch Metadata checks and refusal of a pre-existing session/bearer. Input DTOs are closed/validated in the HTTP proof, response DTOs have explicit projection metadata, and responses contain no provider credential, subject, tenant, grant or session cookie. A registration reply is always fresh opaque acceptance, never a claim of delivery or account existence. Invalid method/password/mailbox and exhausted budgets refuse before provider creation.

   SignupStore commits a normalized, unique-mailbox registration and a server-reserved provider subject UUID before the remote effect. SignupAdminProvider uses only the backend admin API, with email_confirm=false, redirect:error, credentials:omit, no-store, bounded JSON and a timeout. It never invokes public provider signup or provider mail. The password is not stored in BrightPath; a domain-separated keyed creation fingerprint exists only to enforce same-input effect recovery, not login. Crash-before-create can retry only the original fingerprint and reserved UUID; crash-after-create/lost acknowledgement reads back that UUID. Duplicate/pending/confirmed registration never overwrites a password or adopts another subject by email equality.

   No tenant, organization, school, profile binding or access grant is created by the candidate. The persistence proof also exercises provider auth.users insertion through the full committed trigger chain and independently checks no school/tenant/organization/access-grant addition for the first completed registration.

2. Registration-bound mailbox proof and local system email

   A challenge is stored on its registration, with a keyed challenge-bound digest, server-clock expiry, policy-pinned attempt ceiling and cooldown. A row lock plus state/expiry/attempt predicates consumes a valid proof into confirming before the provider effect. Wrong guesses increment the durable counter; resend replaces the challenge and makes the old challenge unusable. Confirmed/confirming proofs cannot replay. Before confirming, the service re-reads the exact reserved subject/mailbox; readback after the effect proves confirmation. Changed/missing/foreign provider identity is quarantined without attempting provider confirmation. Indeterminate outcomes remain consumed and can finish only through the internal reconcile port, never by replaying a public code.

   SignupSystemMail uses the existing EmailService-compatible system context and SystemEmailBoundaryService path. The new isolated resolver reloads the exact pending registration, derives recipient/expiry from it and uses template signup-person-confirmation-v1. The code is held only during delivery and released in finally. No response echo, code persistence, log, generic queue or direct SMTP/provider fallback was added.

   SignupPracticeMailbox implements the existing system-email provider interface using bounded memory only and reserved .test recipients. The transport proof runs resolver -> reserve -> re-resolve -> CAS -> local receiver and consumes the actual received message out of band. The persistence battery uses the real new registration SQL/provider adapter but an explicitly fake existing system-email persistence port. It does NOT claim new verification of the already-existing system-email store. No real mailbox, sending domain or hosted provider was contacted.

3. Phone/social refusal

   Both methods retain explicit SELF_SIGNUP_METHOD_DISABLED refusals in the candidate service/HTTP boundary. No phone/SMS/social/OAuth registration adapter, route activation or client fallback was added. Existing phone/social code is untouched.

4. Data-defined registration/confirmation budgets

   Immutable practice-v1 policy data supplies registration, confirmation and resend controls. Defaults: 600-second challenge, 86400-second registration usability, 3 attempts/challenge, 60-second resend cooldown, 3600-second counter window; registration address/mailbox/global ceilings 20/3/500 and confirmation ceilings 60/15/2000. These are provisional practice values, not approved capacity. Resend shares the registration budget rather than obtaining a separate issuance allowance.

   All three dimensions are charged in one transaction before a provider/mail effect; denied requests retain charges. Identifiers are keyed, address normalization reuses the existing anonymous tracker (including IPv6 /64 aggregation), and database upserts increment atomically with saturation. The full-chain proof independently exercises all six action/dimension combinations and denied direct anonymous/authenticated access. No in-memory rate limiter is represented as shared persistence.

## Files

- backend/src/auth/dto/signup-intent-person.dto.ts
- backend/src/auth/self-signup/signup.contract.ts
- backend/src/auth/self-signup/signup.controller.ts
- backend/src/auth/self-signup/signup.module.ts
- backend/src/auth/self-signup/signup.service.ts
- backend/src/auth/self-signup/signup.store.ts
- backend/src/auth/self-signup/signup-prisma.database.ts
- backend/src/auth/self-signup/signup-crypto.helper.ts
- backend/src/auth/self-signup/signup-registration.helper.ts
- backend/src/auth/self-signup/signup-provider.helper.ts
- backend/src/auth/self-signup/signup-mail.helper.ts
- backend/src/auth/self-signup/signup-practice.helper.ts
- backend/src/auth/self-signup/signup-practice-mailbox.helper.ts
- backend/src/auth/self-signup/signup.spec-helper.ts
- backend/src/auth/self-signup/signup.service.spec.ts
- backend/src/auth/self-signup/signup.store.spec.ts
- backend/src/auth/self-signup/signup-recovery.spec.ts
- backend/src/auth/self-signup/signup-boundaries.spec.ts
- backend/src/auth/self-signup/signup.controller.spec.ts
- backend/src/communication/email/system-email/resolvers/signup-person-confirmation.resolver.ts
- backend/src/communication/email/system-email/resolvers/signup-person-confirmation.template.ts
- backend/prisma/schema.prisma (50 additive lines, no deletions)
- supabase/migrations/20261223221200_self_signup_person_registration.sql
- supabase/migrations/20261223221300_self_signup_creation_recovery.sql
- docs/evidence/signup-person-registration-persistence-20261222.mjs
- docs/evidence/signup-person-registration-coverage-20261222.mjs
- this report

## Executed focused tests and coverage

Workspace dependencies were reconciled with CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline; final output included Done in 43s and generated the lockfile-pinned Prisma client. No passing claim below uses the invalid intermediate scratch dependency installation described under LESSONS.

Final combined diagnostic command, from backend/:

    nice -n 10 node node_modules/jest/bin/jest.js --config package.json --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --testPathPatterns='auth/(self-signup/|signup-intents)|communication/email/system-email/resolvers/(signup-|onboarding-verification-code)' --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/signup-person-final-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/signup-intents*.ts' --collectCoverageFrom='auth/self-signup/**/*.ts' --collectCoverageFrom='auth/dto/signup-intent*.ts' --collectCoverageFrom='communication/email/system-email/resolvers/signup-*.ts' --collectCoverageFrom='communication/email/system-email/resolvers/onboarding-verification-code*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --coverageThreshold='{}'

Last result lines:

    Test Suites: 15 passed, 15 total
    Tests:       172 passed, 172 total
    Ran all test suites matching auth/(self-signup/|signup-intents)|communication/email/system-email/resolvers/(signup-|onboarding-verification-code).

This includes all five new spec files listed above and existing signup-intent/resume, signup verification/resume resolver/provider and onboarding verification resolver/provider preservation tests. No passed result is inferred from the transpile-only runner to mean type safety.

The identical selector/config/collect patterns were executed against launch-base sources archived under /Users/milton/.hermes/cache/scratch/signup-person-base.OpTFPY, with the pinned live Jest binary invoked directly (not pnpm inside the archive). Base result: Test Suites: 10 passed, 10 total; Tests: 80 passed, 80 total.

Base summary:

    Statements   : 91.53% ( 238/260 )
    Branches     : 81.81% ( 126/154 )
    Functions    : 90% ( 36/40 )
    Lines        : 93.07% ( 215/231 )

Final summary:

    Statements   : 96.45% ( 571/592 )
    Branches     : 88.82% ( 318/358 )
    Functions    : 97.24% ( 106/109 )
    Lines        : 97.19% ( 520/535 )

The executable coverage checker reads complete coverage-final.json files and refuses missing/uncovered new sources:

    node docs/evidence/signup-person-registration-coverage-20261222.mjs /Users/milton/.hermes/cache/scratch/signup-person-base-coverage/coverage-final.json /Users/milton/.hermes/cache/scratch/signup-person-final-coverage/coverage-final.json
    PASS new production coverage: 15 files; 332/332 statements; 69/69 functions; uncovered changed statements/functions: 0
    PASS bounded-selector statement coverage did not drop: base 91.53% (238/260); final 96.45% (571/592)

This is bounded signup-submodule coverage, NOT whole auth/communication coverage or the canonical whole-backend 99/99/99/81 gate. Those broader runs belong to the owner; this job prohibits whole-suite runs. No threshold, exclusion, floor or baseline was edited.

## Real persistence and handoff proof

Command:

    nice -n 10 node docs/evidence/signup-person-registration-persistence-20261222.mjs

Last run's output:

    PASS whole-chain replay: 737 migrations; 0 failures
    PASS new Prisma models: 3 tables; 31 scalar columns; 0 drift
    PASS persisted registration + provider readback + single-use confirmation; 0 schools/tenants/organizations/grants added
    PASS crash-before/after-provider recovery: same keyed input and reserved UUID only; changed credentials never create or overwrite
    PASS persisted attempt ceiling, cooldown, sibling binding and resend replacement; lost create response reconciled by reserved UUID
    PASS server-clock expiry and durable proof after service restart; expired source cannot deliver
    PASS indeterminate provider confirmation remains consumed; internal reconciliation completes exact reserved identity
    PASS provider mailbox changed after issuance: proof is quarantined and no provider confirmation is attempted
    PASS interleaved duplicate registration and confirmation: one durable subject and one confirmation winner (single PGlite backend, not multi-connection load)
    PASS durable data-defined address/mailbox/global budgets for registration and confirmation: all 6 dimensions refuse over limit
    PASS immutable policy versions, RLS on all 3 tables and denied anonymous/authenticated direct reads
    PASS person registration persistence battery complete; no external network or Docker used

The HTTP spec uses real Nest/Express validation, the candidate module and actual BFF policy with database/provider doubles. The provider transport spec asserts the exact reserved UUID, email, password, email_confirm:false and request policy arriving at the transport. The full-chain probe executes the production registration SQL and actual provider adapter against an explicit transport simulator that writes auth.users, including response-loss faults. PGlite interleaving is a single backend, not independent PostgreSQL connections or a capacity benchmark.

## Break-and-restore evidence

Each source mutation below was applied locally, observed failing, and restored. All are followed by the final 172-test passing run above. Selectors are supplied with --maxWorkers=3 and the memory guard; the command log retains the exact invocation and assertion output.

| Removed/inverted behavior | Focused command selector | Expected failing output line |
|---|---|---|
| practice-runtime refusal | signup.service.spec.ts -t 'fails closed outside explicit local practice' | Tests:       4 failed, 28 skipped, 32 total |
| phone/social refusal | signup.service.spec.ts -t 'registration explicitly refused' | Tests:       2 failed, 30 skipped, 32 total |
| canonical password rejection | signup.service.spec.ts -t 'enforces the canonical password policy' | Tests:       1 failed, 30 skipped, 1 passed, 32 total |
| durable budget decision | signup.store.spec.ts -t 'admits only charges within' | Tests:       1 failed, 20 skipped, 21 total |
| reserved-provider-subject binding | signup.service.spec.ts -t 'never adopts a missing' | Tests:       1 failed, 28 skipped, 3 passed, 32 total |
| challenge binding in the keyed proof | signup.service.spec.ts -t 'keyed proof is challenge-bound' | Tests:       1 failed, 31 skipped, 32 total |
| single-use claim state | signup.store.spec.ts -t 'single-use claim refuses' (complete counterfactual SQL responses) | Tests:       2 failed, 18 skipped, 1 passed, 21 total |
| code-expiry SQL predicate | persistence probe with code expiry removed | AssertionError [ERR_ASSERTION]: Missing expected rejection. |
| attempt-limit SQL predicate | persistence probe with attempt ceiling removed | AssertionError [ERR_ASSERTION]: Missing expected rejection. |
| system-email source lifecycle | signup-boundaries.spec.ts -t 'loses code custody on failure' | Tests:       1 failed, 12 skipped, 13 total |
| anonymous same-origin intake | signup.controller.spec.ts -t 'rejects unsafe origin' | Tests:       2 failed, 11 skipped, 2 passed, 15 total |
| same-input creation recovery | signup-recovery.spec.ts -t 'refuses changed-credential recovery' | Tests:       1 failed, 6 skipped, 7 total |
| provider mailbox recheck before confirmation (failing-before-fix proof) | signup.service.spec.ts -t 'rechecks the reserved mailbox before' | Tests:       3 failed, 32 skipped, 35 total |

Skipped counts in this table are Jest -t deselection during intentional failing mutation runs, not committed skips. No .skip/.only, assertion removal or suppression was added.

## Other checks actually run

- Scoped production TypeScript: pnpm exec tsc --noEmit --incremental false --project /Users/milton/.hermes/cache/scratch/signup-person-tsconfig-20261222.json (all new production entry files and their imported dependencies, not a whole-project check). Conditional last line: PASS scoped production TypeScript: noEmit; incremental=false.
- Focused backend ESLint on every changed/new .ts path: PASS focused ESLint: all changed backend TypeScript files; zero warnings.
- pnpm exec prisma validate: The schema at prisma/schema.prisma is valid.
- node --check on both evidence .mjs scripts: exit 0.
- python3 scripts/code-quality-subgates.py god-files: PASS: 8232 source files scanned with four per-tree floors.
- node scripts/check-tenancy-invariants.mjs --selftest: selftest OK: 38 probe and ratchet cases hold. Current scan retained 114 current / 114 recorded identities and 310 triaged BASELINE; no debt identity was added.
- node scripts/check-backend-jest-mount-scope.mjs: PASS: 7076 backend jest specs read only inside backend/ (INV-VERIFY-097).
- node --test scripts/script-tests-registered.test.mjs: pass 15, fail 0.
- git diff --check: PASS git diff whitespace check.

## Non-green checks, explicitly not passing claims

Own integration work deferred by the lane contract:

- node scripts/generate-operation-catalogue.mjs --check: STALE: backend/operation-catalogue.json does not match source. The initial unregistered-controller refusal was repaired in-lane by adding the unimported candidate module; no exception/baseline was widened. The integration owner must generate/review the new bindings and projections.
- node scripts/security-inventories.mjs --check: docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write. The job forbids generated/out-of-lane edits; refresh and review belong to the owner. This is NOT inherited and is NOT represented as passing.

Inherited reds proved on both launch base and this tree:

- node scripts/check-release-catalogue.mjs: UNRECOGNIZED_BINDING publication.policy.current.read -> GET /api/v1/academic-publication/policy/current and UNRECOGNIZED_BINDING asset.stock.lot.quarantine_expired -> POST /api/v1/assets/stores/lots/quarantine-expired. Both copies report entries=176 failures=2 catalogue_unmapped_binding_total=3066 unmapped_new=0 against the unchanged committed inventory. This does not mean the new candidate routes have been catalogued.
- Named release/response-projection/separation-of-duty command: Test Suites: 2 failed, 36 passed, 38 total; Tests: 2 failed, 457 passed, 459 total. Only release-catalogue-rows-views.spec.ts:330 (Expected: ArrayContaining [Any<String>], Received: undefined) and release-catalogue-list-paging.census.spec.ts:209 (four existing attendance reads: NO_MODE) failed. The same two files were run against base and produced the same failure assertions: 2 failed, 53 passed, 55 total. No touched file belongs to these code paths.
- node --test supabase/migrations/tests/preflight_g3_4_*.test.mjs: fail 3, with AssertionError [ERR_ASSERTION]: GET /api/v1/academic-publication/policy/current. The correctly materialized base archive repeats that exact assertion in all three cases. The probe's new migrations still replayed successfully independently above.
- git diff --exit-code b2ccc8539c3b0dac56021865f7f0c7c1436d7992 -- backend/src/release-catalogue backend/src/finance-students backend/src/attendance scripts/lib/preflight-g3-4-census.mjs supabase/migrations/tests/preflight-g3-4.helper.mjs backend/operation-catalogue.json backend/release-catalogue-unmapped.baseline produced PASS inherited-red inputs unchanged from base.

Not executed: Docker/real-PostgreSQL R124 regression (explicit no-Docker constraint), whole repository-contract suite, whole auth/communication coverage, whole backend suite, production build/typecheck and Swagger/TS/Dart/mobile generation. These are owner integration checks, not implicit passes. No hosted Supabase, Vercel, Stripe, signing, deployment or migration application was performed.

## Ports and integration handoff

- SignupDatabase/SignupSql: narrow transaction/tagged-SQL port; SignupPrismaDatabase is the real Prisma adapter. Only the new platform ceremony tables are queried. Tests supply capturing SQL and a PGlite transaction adapter.
- SignupProvider: create exact unconfirmed subject / read exact subject / confirm exact subject. SignupAdminProvider is implemented with the existing principal-tagged provider request and bounded JSON helpers. Transport tests and the full-chain simulator assert exact wire fields. Do not bind invitation setup's auto-confirming create adapter.
- SignupMail: source id/recipient/expiry plus in-process code; SignupSystemMail uses the existing system-email path. The practice receiver is concrete; only the existing email persistence boundary is faked in the new combined persistence probe. Production composition must retain the existing durable issuance store, effect CAS, audit and admission gates.
- SelfSignupRuntime/SELF_SIGNUP_RUNTIME: service, existing BFF HTTP policy and trusted server environment getter. Import SelfSignupModule.forPractice only through an explicitly local practice composition. Default null runtime must remain fail-closed.
- SelfSignupService.reconcile(registrationId): internal consumed-confirmation recovery only. It must never become an anonymous HTTP method or a founder-access lookup. No verified-email boolean or caller-supplied registration id is itself founder authority. The founder/session integration job must supply its own authenticated pre-school actor contract, not reuse the legacy invitation or a public read of these rows.

## Not built and operational limits

- Public/release route activation, new pre-principal authority definitions, first-school/profile admission, production-mode practice authority, real mail sending and provider configuration are deliberately not built or enabled here. Sending stays off.
- Phone/social registration is deliberately not built (point 3); explicit refusals are implemented/tested.
- Founder membership, school creation, trial, commercial terms, billing, browser UI and pre-school session issuance are neighboring lanes, not side effects of registration.
- Automatic deletion/reaping, address recycling after expired registration, provider compensation/deletion, counter retention and a scheduler for indeterminate confirmations are not invented. Expiry stops usability, not physical retention. The retention/recovery owner must define those operations and ownership evidence.
- Production provider-email mutation exclusion/serialization must be reviewed at integration; the candidate checks exact mailbox before the provider effect and again on readback, but this is not an independent multi-connection race proof of the provider's internal update semantics.
- Reversal is containment: leave the module unimported/default-null and retain records for forward repair. Do not drop tables, clear credentials or mutate an immutable policy version. Restore notes and review declarations are regenerated by the migration owner; no destructive rollback was attempted.

## LESSONS

| Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof |
|---|---|---|---|---|
| Creation can crash on either side of remote user creation | Added subject/input-bound recovery without storing a password or adopting by mailbox | signup-registration.helper.ts:5 and signup-crypto.helper.ts:28 | Changed credentials cannot reach provider read/create; same-input retry uses recorded UUID | Intentional input-binding mutant failed; persistence battery prints PASS crash-before/after-provider recovery |
| Provider mailbox could change after challenge issuance | Added exact-subject/mailbox recheck before confirmation and retained post-effect readback | signup.service.ts:73 | Three mismatched/missing provider cases assert zero confirmation calls | Before-fix test: 3 failed; final test run: 172 passed; persisted swapped-mailbox proof passes |
| First replay-state mutant died because a fake had no counterfactual replies | Supplied complete policy/update replies so the mutant reaches an actual wrongly accepted result | signup.store.spec.ts single-use case | Assert null result and one query, not merely an exception | Corrected mutant shows Received state confirming; final suite passes |
| Role-switch persistence probe used an unqualified relation under the hardened search path | Qualified public.self_signup_registrations | persistence evidence script direct-access case | Require permission denied after verifying table existence/RLS, never accept relation-not-found | Initial relation-does-not-exist assertion failed; corrected persistence battery passes |
| Kernel TMPDIR differed from the advertised scratch directory | Moved the one temporary config to the explicit Hermes scratch directory and used absolute scratch paths afterward | Worker/tool environment mismatch, not product code | Explicit scratch destination rather than the kernel default | Command output: Scratch directory: /Users/milton/.hermes/cache/scratch |
| pnpm in a partial scratch archive attempted dependency reconciliation through a linked node_modules | Re-ran the required root frozen-lockfile install and invoked the pinned Jest binary directly for base comparisons | pnpm --dir archive lacks workspace install settings | Verify pinned Prisma load and use direct Node for scratch tests | PASS lockfile Prisma client loads from the 7.10.0 workspace path; base 80 and final 172 tests pass |
| Partial base archive omitted required inputs; one archive command used the scratch cwd and its pipeline hid the git failure | Materialized missing source/schema from absolute git -C root, with pipefail and test -s before rerunning | Evidence preparation recipe, not an inherited product failure | Source-bound prerequisite succeeds before comparison | PASS base Prisma schema materialized from launch commit, then the exact same G3.4 assertion as current |
| File-tool preview truncated long one-line coverage JSON | Added a complete-JSON verification artifact that refuses uncovered sources | Preview is not a complete machine-readable evidence stream | Parse full JSON and fail on missing/zero-count new statements/functions | PASS new production coverage: 15 files; 332/332 statements; 69/69 functions; uncovered changed statements/functions: 0 |
| Candidate controller initially had no declared module | Added a default-denied unimported module and tested practice construction/production refusal | Operation generator requires every source controller to have an explicit module or reviewed withholding | Canonical operation generator refuses unregistered controllers | Unregistered-controller error changed to expected generated-inventory STALE; no withholding/baseline exception added |

## Structured handoff

```json
{
  "verdict": "DONE",
  "scope": "practice-only candidate implementation and local proofs; not wired into the application or admitted for release",
  "commits": [],
  "built": [
    { "point": 1, "tests": ["signup.service.spec.ts", "signup-recovery.spec.ts", "signup.controller.spec.ts", "signup.store.spec.ts", "signup-boundaries.spec.ts", "signup-person-registration-persistence-20261222.mjs"] },
    { "point": 2, "tests": ["signup.service.spec.ts", "signup.store.spec.ts", "signup-boundaries.spec.ts", "signup.controller.spec.ts", "signup-person-registration-persistence-20261222.mjs"] },
    { "point": 3, "tests": ["signup.service.spec.ts", "signup.controller.spec.ts"] },
    { "point": 4, "tests": ["signup.service.spec.ts", "signup.store.spec.ts", "signup-person-registration-persistence-20261222.mjs"] }
  ],
  "not_built": [
    { "point": "production/release and production-mode practice activation", "why": "outside the build lane; existing production refusals remain" },
    { "point": "phone/social registration", "why": "explicitly excluded by point 3; refusal is built" },
    { "point": "retention/reaping, founder/session/school/billing handoff", "why": "neighboring jobs own these contracts; no unapproved deletion or school authority is inferred" }
  ],
  "ports": ["SignupDatabase/SignupSql + SignupPrismaDatabase", "SignupProvider + SignupAdminProvider", "SignupMail + SignupSystemMail + SignupPracticeMailbox", "SelfSignupRuntime/SELF_SIGNUP_RUNTIME", "internal SelfSignupService.reconcile"],
  "catalogue_entries_needed": [
    "POST /api/v1/auth/self-signup/register: exact new approved PRE_PRINCIPAL/PUBLICATION definition",
    "POST /api/v1/auth/self-signup/resend: exact new approved PRE_PRINCIPAL/PUBLICATION definition",
    "POST /api/v1/auth/self-signup/confirm: exact new approved PRE_PRINCIPAL/PUBLICATION definition",
    "registration-bound SIGNUP_VERIFICATION_CODE system-mail source/child and practice transport authority; do not reuse onboarding verification admission"
  ],
  "module_registration_needed": ["backend/src/app.module.ts owner must compose the practice runtime and import SelfSignupModule.forPractice; no default production import"],
  "migrations": ["20261223221200_self_signup_person_registration.sql", "20261223221300_self_signup_creation_recovery.sql"],
  "follow_ups": [
    "Canonical operation/OpenAPI/TS/Dart/mobile generation and exact reviewed release binding/pin integration",
    "Canonical crypto inventory regeneration/review; stale check is outstanding, not inherited",
    "Migration restore/review declarations and owned real-PostgreSQL R124 regression",
    "Canonical whole-backend and whole touched-module coverage, production build and repository-contract suite",
    "Resolve the separately proved inherited release rows/paging/catalogue/G3.4 failures",
    "Define authenticated pre-school founder/session scope, retention, reconciliation scheduling and provider-email mutation exclusion before production admission"
  ]
}
```

The commit id is supplied in the final worker handoff, not self-bound into this pre-commit report. No production approval is inferred from the structured candidate verdict.

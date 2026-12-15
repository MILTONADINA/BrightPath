# Practice publication driver — current investigation

## Current result: operator-input prerequisite blocked; no stack proof claimed

The CTO's 00:35 answer is applied: PUBLICATION DISABLED -> STAGED -> ENABLED;
SCHOOL DISABLED -> STAGED only. The generator and its byte-identical canonical
mount fixture no longer emit a SCHOOL enable receipt. The repo-contract test
now also asserts that receipt is absent. COHORT_CANNOT_BE_BASELINE and its
existing refusal assertion are unchanged.

New tests cover installed-set boot success, both per-member digest-binding
refusals, unchanged bootstrap exact-operation/response-proof guards, admission
validation defenses, and transition re-verification with no matching scope.
The latter asserts TAGGED_SCOPE_MISMATCH, unchanged activation/fence and no
audit write. Contract isolation and mutation proofs were rerun this session.

Part B adds the bounded P CLI `deploy/selfhost/practice/rehearsal.mjs` and its
served-only orchestration helper. PUBLICATION admission/STAGE, old baseline
REVOKE, PUBLICATION ENABLE and SCHOOL admission/STAGE each obtain fresh
operation-bound elevation and separately elevated served intent readback.
Provisioning uses its distinct lifecycle proof, same-intent replay readback,
and the existing in-memory invitation/setup/fresh-sign-in/status driver. The
CLI logs only method/path/status/code, refuses foreign scope, and reads no
private captures. Local orchestration tests use explicit transport doubles;
they are not P HTTP observations. Runbooks describe this order and the set.
Recovery has a distinct served subcommand requiring supplied signed receipts.

Actual prerequisite attempt, from repo/:

    node deploy/selfhost/practice/rehearsal.mjs /Users/milto/Projects/BrightPath-runtime/work/bp-job-p-92b7e80ed9-IHIora preflight; result=$?; printf 'PRACTICE_PREFLIGHT_EXIT=%s\n' "$result"; exit "$result"

Exit 1:

    PRACTICE_OPERATOR_INPUTS_MISSING names=EMAIL,PASSWORD,SUBJECT,FACTOR_REF,TOTP_KEY private_file_reads=refused
    PRACTICE_PREFLIGHT_EXIT=1

The existing operator inputs were not injected into this worker. This task
forbids reading *.private*, secrets.json and operator-session.private.json;
the old runtime helper eagerly reads secrets.json. No prohibited capture was
opened to work around the refusal. Stop here for custodian injection through
BP_PRACTICE_OPERATOR_{EMAIL,PASSWORD,SUBJECT,FACTOR_REF,TOTP_KEY}, without
values in argv/history or returning them to the worker transcript.

Part C remains unexecuted: no memory-guard admission, image build, root/version
replacement, container recreation, served P request, seed/e2e-principals run,
invitation 201, setup or administrator sign-in observation in this session.
There is therefore no served-request ledger to manufacture. The full academic
section-14 smoke and hosted-producer execution are also not established by the
local tests. In particular, an existing-target root upgrade still needs proof
that the predecessor is the actually admitted old baseline, not merely the
newly generated bootstrap document, and that the provisioned tenant/leaf is
exactly the signed SCHOOL scope. No relaxed scope or SQL activation is offered
as a substitute. These are remaining verification obligations, not guessed
live failures. This is not canonical backend convergence.

### This-session test commands and results

All Jest commands below ran from repo/, with TMPDIR="$PWD/../scratch" and
--maxWorkers=3. No whole backend suite was run; the selected suites are only
release-authority. S = this exact command prefix:

    TMPDIR="$PWD/../scratch" pnpm --filter backend exec jest --maxWorkers=3 --testPathPatterns=release-authority --testPathIgnorePatterns='\.integration\.spec\.ts$'

C = these exact appended flags (the final invocation used the absolute
$PWD/../scratch/final-contract-coverage output directory instead):

    --coverage --collectCoverageFrom=release-authority/profile-contract-set.helper.ts --collectCoverageFrom=release-authority/manifest-admission.helper.ts --collectCoverageFrom=release-authority/release-authority-store-transition.helper.ts --collectCoverageFrom=release-authority/boot-runtime-inputs.helper.ts --coverageDirectory=../../scratch/contract-coverage

U = unit selection command:

    TMPDIR="$PWD/../scratch" pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/release-authority/profile-contract-set.spec.ts

F = U with `src/release-authority/release-auth-ac-003.state-machine.spec.ts`
also appended to --runTestsByPath.

Chronological actual runs (exit and verbatim summary):

- Initial S + C used an erroneous `src/` prefix on all four collectCoverageFrom
  patterns and `--coverageDirectory=../scratch/contract-coverage`: exit 0,
  `Test Suites: 98 passed, 98 total`, `Tests:       2241 passed, 2241 total`;
  coverage was `All files |       0 |        0 |       0 |       0 |` and is
  explicitly INVALID as coverage evidence, not a passing coverage gate.
- Corrected S + C, before new tests: exit 1,
  `Test Suites: 98 passed, 98 total`, `Tests:       2241 passed, 2241 total`;
  `Jest: Coverage for statements (97.07%) does not meet "global" threshold (99%)`.
- F, first test-development attempt: exit 1,
  `Test Suites: 1 failed, 1 passed, 2 total`,
  `Tests:       1 failed, 87 passed, 88 total`;
  `Received message:   "ARTIFACT_BUILD_OBSERVATION_MISSING"`.
- F, second attempt: exit 1,
  `Test Suites: 1 failed, 1 passed, 2 total`,
  `Tests:       1 failed, 89 passed, 90 total`;
  `Received message:   "PREDECESSOR_UNKNOWN"`.
  Fixed the new fixture's actual observed build and first-version predecessor;
  no production guard or existing assertion was weakened.
- S + C after new tests: exit 0, `Test Suites: 98 passed, 98 total`,
  `Tests:       2246 passed, 2246 total`.
- U with selectProfileContract mutated to `return installed.contracts[0]`:
  EXPECTED exit 1, `Tests:       4 failed, 6 passed, 10 total`. Containment,
  scope refusal, binding isolation and evidence isolation assertions failed.
- U with duplicate guard mutated to `return scopes.length > 0`:
  EXPECTED exit 1, `Tests:       2 failed, 8 passed, 10 total`. Validator and
  boot exact-refusal assertions failed. Each mutation was restored in finally.
- U restored: exit 0, `Tests:       10 passed, 10 total`.
- `node --test --test-concurrency=2 deploy/selfhost/tests/publication-driver.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs`:
  first run exit 0, `ℹ tests 8`, `ℹ pass 8`; final expanded run exit 0,
  `ℹ tests 10`, `ℹ pass 10`, `ℹ fail 0`.
- `TMPDIR="$PWD/../scratch" pnpm --filter backend exec jest -c jest.repo-contract.config.js --maxWorkers=3 --runTestsByPath src/release-authority/profile-contract-set.repo-contract.test.ts`:
  both runs exit 0, `Test Suites: 1 passed, 1 total`,
  `INV-SEC-265_GENERATOR publication=5 school_contains=5 recovery=unlisted bind=unlisted admission=both`.
- Final S + C, with `--coverageDirectory="$PWD/../scratch/final-contract-coverage"`:
  exit 0, `FINAL_RELEASE_AUTHORITY_COVERAGE_EXIT=0`,
  `Test Suites: 98 passed, 98 total`, `Tests:       2246 passed, 2246 total`.

Final focused coverage, unchanged 99/99/99/81 floors (not the canonical runner):

    All files                                     |   99.09 |    96.68 |     100 |   99.74 |
    boot-runtime-inputs.helper.ts                |   98.36 |    94.11 |     100 |   98.14 | 80
    manifest-admission.helper.ts                 |   99.59 |    98.23 |     100 |     100 | 212-214,473
    profile-contract-set.helper.ts               |     100 |      100 |     100 |     100 |
    release-authority-store-transition.helper.ts |   98.13 |    93.33 |     100 |     100 | 59,67-77,112,122

The remaining uncovered defenses are visible above. No 100% claim over all
four files or canonical backend receipt is made. The new TAGGED_SCOPE_MISMATCH
throw is exercised, and the set helper itself is 100% in every metric.

Typecheck, twice, exit 0:

    NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter backend exec tsc --noEmit -p tsconfig.json --pretty false
    BACKEND_TYPECHECK_PASS

Lint on profile-contract-set.spec.ts and release-auth-ac-003.state-machine.spec.ts
initially passed. Adding profile-contract-set.repo-contract.test.ts found one
new wrapping error (`126:75  error  Replace `false` with ... prettier/prettier`).
After formatting that assertion, final command exit 0:

    pnpm --filter backend exec eslint src/release-authority/profile-contract-set.spec.ts src/release-authority/profile-contract-set.repo-contract.test.ts src/release-authority/release-auth-ac-003.state-machine.spec.ts --max-warnings=0
    TOUCHED_BACKEND_LINT_PASS

Driver syntax and canonical fixture identity, exit 0:

    node --check deploy/selfhost/practice/rehearsal.mjs && node --check deploy/selfhost/practice/publication-driver.mjs && cmp deploy/selfhost/practice/practice-root-core.cjs backend/test/fixtures/canonical-mount/deploy/selfhost/practice/practice-root-core.cjs && printf 'GENERATOR_MIRROR_AND_DRIVER_SYNTAX_PASS\n'
    GENERATOR_MIRROR_AND_DRIVER_SYNTAX_PASS

## Follow-up from the PR #913 review (2026-12-15)

The automated review of PR #913 found two defects that the unit fakes hid. Both
would have stopped the driver against the real backend; neither had run live,
because the live proof above is still blocked on operator input.

1. Profile admission readback. `auditAdmission` records a profile admission as
   `DISABLED` and an artifact admission as `ADMITTED`, and the intent lookup
   returns that audited state. The driver expected `ADMITTED` for both, so
   `publication()` and `cohort()` would refuse right after their first
   admission. The driver now expects the state by admission kind. The test fake
   now records the state the way the backend does, and a new test covers both
   kinds.
2. Session cookie on reads. The P client attached the session cookie only when
   a caller passed `write()`, so the administrator status read in
   `provision-onboard` went out without the cookie. `practiceHeaders` now sends
   the cookie on every request once it is set, as a browser does; a write still
   adds its CSRF header. A new test covers a read with a cookie, a request
   before sign-in, and a write.

Checks, exit 0 on two runs:

    node --test --test-concurrency=2 deploy/selfhost/tests/publication-driver.test.mjs deploy/selfhost/tests/first-school-onboarding.test.mjs
    tests 12, pass 12, fail 0

Mutation proof: restoring the old `'ADMITTED'` readback makes the driver tests
fail (rc=1); removing the cookie default makes them fail (rc=1); restoring each
file passes again (rc=0). Driver syntax and the generator mirror still pass
(`GENERATOR_MIRROR_AND_DRIVER_SYNTAX_PASS`).

Sweep of the same class against `release-authority-control.controller.ts` and
the control service: admissions answer 201 (no `@HttpCode`), transitions,
recovery and lookups answer 200; admission and lookup both key on
`deploymentTargetKey` of the deployment target, so PUBLICATION and SCHOOL
admissions read back under the same key; the lookup requires the audit row's
`actor_ref` to equal the session principal, which `assertControlActor` already
enforces at write time. The lookup response DTO keeps `state` (activation
states plus `ADMITTED`). No other mismatch found.

## Earlier-session history (superseded assumptions retained for audit)

## Historical prior-run stop (superseded by CTO answer at 00:35)

The earlier run implemented the contract set, INV-SEC-265, the five-operation
PUBLICATION generator and initial tests. It then stopped on the mistaken
assumption that the SCHOOL cohort needed ENABLE. The CTO clarified that the
cohort never leaves STAGED; its DISABLED -> STAGED is go-live, after the
cohort-free PUBLICATION baseline is ENABLED. The unchanged
`release-authority-transition.helper.ts:87-88` COHORT_CANNOT_BE_BASELINE guard
and its refusal assertion are correct. The old diagnostic command/output below
are historical evidence of the guard, not a current product blocker.

Decisive command (repository root):

    TMPDIR="$PWD/../scratch" pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/release-authority/release-auth-ac-003.state-machine.spec.ts --testNamePattern='refuses an unknown state and a cohort move onto the baseline' && pnpm --filter backend exec ts-node --transpile-only -e "const {decideTransition}=require('./src/release-authority/release-authority-transition.helper'); console.log('PUBLICATION_DRIVER_BLOCKED cohort_STAGED_to_ENABLED=' + decideTransition('STAGED','ENABLED','practice-cohort'));"

Output:

    PUBLICATION_DRIVER_BLOCKED cohort_STAGED_to_ENABLED=COHORT_CANNOT_BE_BASELINE

Partial verification (diagnostic, not canonical convergence):

    TMPDIR="$PWD/../scratch" pnpm --filter backend exec jest --maxWorkers=3 --testPathPatterns=release-authority --testPathIgnorePatterns='\.integration\.spec\.ts$'
    Test Suites: 98 passed, 98 total
    Tests:       2241 passed, 2241 total

That full release-authority run preceded the generator edits. The new generator
repo-contract test was subsequently exercised with:

    TMPDIR="$PWD/../scratch" pnpm --filter backend exec jest -c jest.repo-contract.config.js --maxWorkers=3 --runTestsByPath src/release-authority/profile-contract-set.repo-contract.test.ts
    INV-SEC-265_GENERATOR publication=5 school_contains=5 recovery=unlisted bind=unlisted admission=both
    Test Suites: 1 passed, 1 total

Mutation proofs (same unit-test command below, temporarily patching only the
specified production expression, then restoring in a finally block):

    TMPDIR="$PWD/../scratch" pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/release-authority/profile-contract-set.spec.ts

First-contract selection mutation: `Tests:       4 failed, 2 passed, 6 total`.
Removed duplicate-scope check: `Tests:       2 failed, 4 passed, 6 total`.
Restored implementation: `Tests:       6 passed, 6 total`.
The first mutation failed both containment and no-borrowing cases; the second
failed duplicate validation and boot refusal. The focused coverage run reported
`profile-contract-set.helper.ts |     100 |      100 |     100 |     100` but its
combined two-file coverage gate failed (96.2% lines, unchanged 99% floor).
No canonical backend coverage result is claimed.

Typecheck initially exhausted Node's default heap; retry with
`NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter backend exec tsc --noEmit -p tsconfig.json --pretty false`
returned exit 0. The initial test TMPDIR inside the ESM repository caused
`exports is not defined in ES module scope`; an outside-repository scratch
directory inside this job resolved that fixture execution issue. Touched
backend lint returned `TOUCHED_BACKEND_LINT_PASS` before generator/test support
edits; final verification is recorded separately below when run.

Not completed: full new-branch coverage closure, hosted-producer execution,
served driver subcommands, sections 11-14 rehearsal, stack rebuild/root upgrade,
invitation/setup/sign-in/e2e-principals proof. There are no new served requests
to enumerate and no stack success claim. The earlier two commits and evidence
remain history below. The subsequent CTO answer resolves the earlier
misunderstanding: SCHOOL stays STAGED; the assertion is preserved.

## Final partial-tree verification

After the generator edits, the same release-authority command was rerun:

    Test Suites: 98 passed, 98 total
    Tests:       2241 passed, 2241 total

The final typecheck command above returned `BACKEND_TYPECHECK_PASS` using a
success-only printf. Final touched-file eslint (`--max-warnings=0`) returned
`TOUCHED_BACKEND_LINT_PASS`. `node --check` for hosted-release-root.mjs,
practice-root-core.cjs and gen-practice-release-root.mjs returned the success-only
marker `TOUCHED_TOOLING_SYNTAX_PASS`. These prove local partial-tree checks,
not the missing served workflow or canonical coverage acceptance.

## Prior-session history (superseded contract boundary)


## Current result: BLOCKED-PRODUCT at the admission-contract boundary

The CTO's PRACTICE-PUBLICATION-SCOPE decision (2026-12-14 23:57 CST)
supersedes the historical scope blocker below: admit exactly the exact-three
baseline plus invitation issue and setup-complete. Recovery start/complete and
identity.principal.bind remain unlisted and refused. The separate accept route
is not used. No catalogue entries, adapters or backend implementation changes
are authorized. Real-target owner signing instructions remain unchanged.

A new boundary prevents the required PUBLICATION and SCHOOL profiles from
both being admitted under one installed boot:

- boot-runtime-inputs.helper.ts:100-103 reads the single normal
  profile-contract.json against its signed pin. The separate bootstrap
  contract (:109-112) is used only for bootstrap admission (:123-139).
- release-authority-control-context.helper.ts:47-59 passes
  boot.profile_contract unchanged into the served admission context.
- profile-evidence-admission.helper.ts:185-186 compares candidate scope to
  contract scope exactly, returning TAGGED_SCOPE_MISMATCH otherwise.
- deploy/selfhost/practice/practice-root-core.cjs:313 and :374-378 use SCHOOL
  scope in the existing normal contract; :404 writes it and :413 pins it.

All backend filenames above are under backend/src/release-authority/.
Keeping the SCHOOL contract rejects PUBLICATION admission. Replacing its
scope with PUBLICATION rejects the required SCHOOL admission. Mutating the
contract after boot does not select a different contract; it invalidates the
signed pin. Adding a generated file does not create a runtime selector.

The new practice-publication-contract-boundary.spec.ts calls the existing
profile evidence verifier with explicit PUBLICATION and SCHOOL scopes and
asserts TAGGED_SCOPE_MISMATCH in both cross-scope directions. It preserves
the guard. This is helper-level evidence, not a served HTTP refusal or full
signed-manifest integration proof.

A backend contract-selection change appears necessary to support both
profiles under the same boot. Per the task's explicit backend-change stop
condition, implementation stopped. No backend implementation was changed.
Product decision needed: how should the signed installed contract authorize
both scopes without relaxing exact scope matching? This report does not
invent or authorize a new contract format.

### Commands executed in this session (repository root)

`pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/release-authority/practice-publication-contract-boundary.spec.ts src/release-authority/adr007-evidence-compatibility-scope.spec.ts src/release-authority/boot-runtime-bootstrap.spec.ts`

Exit 0; decisive output:

    Test Suites: 3 passed, 3 total
    Tests:       63 passed, 63 total

`pnpm --filter backend exec jest --maxWorkers=3 --verbose --runTestsByPath src/release-authority/practice-publication-contract-boundary.spec.ts`

Exit 0; decisive output:

    Test Suites: 1 passed, 1 total
    Tests:       1 passed, 1 total

These are diagnostic tests, not canonical backend verification or live-stack
proof. No served route was attempted, so live route/status/code observations
are unavailable. No root was regenerated, no backend was recreated, no P
volume or service was changed, and P was not stopped. No invitation 201,
setup completion, administrator sign-in, acceptance smoke or e2e-principals
success is claimed. Steps 2 and 3 remain unimplemented. The remaining Step 1
analysis, including the owner-document receipt audit, was not completed after
this boundary was identified; no BLOCKED-OWNER finding is made and no receipt
was created or imitated.

## Historical report (superseded scope blocker; prior-session evidence)

Status: BLOCKED-PRODUCT. The requested operation set includes the other A5
pre-principal ids, not only invitation issue and setup-complete. Implementing
that set requires backend catalogue/adapter and product work prohibited by the
assignment's backend-change stop condition. No generator, driver, runbook or
backend change was made. No stack P command was attempted; there are no new
HTTP status observations, invitation, setup, administrator-login or
e2e-principals results in this report.

## First blocker

ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md:33-38 names
recovery_start, recovery_complete, setup_complete and identity.principal.bind.
The same document at :101-112 requires their catalogue entries and measured
pre-principal vocabulary and explicitly leaves principal binding unimplemented.

backend/src/common/release-pre-principal-ids.ts:49-67 installs only setup_complete
in addition to the original exact-three baseline. Its comment at :50-52 says:

    Only setup is implemented for first-school activation; the other A5 ids
    remain unmapped until their own conformance work. A trusted non-boot signed
    PUBLICATION manifest and owner receipts are still required to admit setup.

The other three ids have no entries under backend/src/release-catalogue.
backend/src/identity/identity-account.controller.ts:61-75 declares the
principal-bindings handler as always refused, with documented HTTP 404 and
RELEASE.OPERATION.DISABLED (a source contract, not a new P HTTP observation).
backend/src/identity/identity-account.service.ts:66-72 unconditionally throws
operationDisabled after its requirement gate. A signed manifest cannot supply
this missing success path. Adding entries/adapters or implementing that path
would require the prohibited backend/product change. Do not substitute a
setup-only operation set without an explicit scope decision.

## Relevant runtime observations from source

- Invitation issue is PUBLICATION, manifest-admission, not a boot bypass:
  backend/src/release-catalogue/release-catalogue.entries.ts:2859-2897.
- Setup-complete is PUBLICATION / PRE_PRINCIPAL, non-boot manifest admitted:
  the same file :2900-2939.
- Execution identity fixes publication scope to the deployment-target key and
  PORTAL/web-production: release-authority-execution-registry.helper.ts:92-124,
  :127-169. Definition installation is not activation.
- The served profile admission route admits DISABLED; transitions are separate:
  release-authority-control.controller.ts:83-117. The full paths are
  POST /api/v1/release-authority/manifests/admit-profile and
  POST /api/v1/release-authority/manifests/transitions.
- A5 :86-94 requires a non-boot, in-window ENABLED PUBLICATION manifest retaining
  the original three. The generator already illustrates signed WIDEN receipts
  for DISABLED -> STAGED and STAGED -> ENABLED, with practice root signing:
  deploy/selfhost/practice/practice-root-core.cjs:421-455. Practice profile signer
  roles and root OWNER_APPROVER are declared at :202-224.
- The runtime document acceptance helper reads the fixed A4 receipt/signature
  paths, not an A5 document: release-control-acceptance.helper.ts:35-43,
  :161-193. The marked, verified practice path returns before requiring owner
  amendment acceptance: release-control-runtime-admission.helper.ts:63-69.
  This is not a BLOCKED-OWNER finding and creates no owner receipt or approval.

## Session command evidence

Repository-root command:

    git grep -n -F -e 'Only setup is implemented for first-school activation' -e 'remain unmapped until their own conformance work' -- backend/src/common/release-pre-principal-ids.ts; git grep -n -F -e 'throw operationDisabled();' -- backend/src/identity/identity-account.service.ts; git grep -n -F -e 'auth.bff.recovery_start' -e 'auth.bff.recovery_complete' -e 'identity.principal.bind' -- backend/src/release-catalogue; result=$?; if [ "$result" = 1 ]; then printf '%s\n' 'BLOCKED-PRODUCT: A5 recovery_start, recovery_complete and principal.bind have no release-catalogue entries'; else exit 1; fi

Exit status: 0 (source inspection, not a passing runtime gate).
Decisive output lines:

    backend/src/common/release-pre-principal-ids.ts:50: * Only setup is implemented for first-school activation; the other A5 ids
    backend/src/common/release-pre-principal-ids.ts:51: * remain unmapped until their own conformance work. A trusted non-boot signed
    backend/src/identity/identity-account.service.ts:72:    throw operationDisabled();
    BLOCKED-PRODUCT: A5 recovery_start, recovery_complete and principal.bind have no release-catalogue entries

Required product decision: authorize a narrower practice publication covering
only installed onboarding operations, or assign the missing A5 backend
conformance/implementation separately. Neither decision is made by this report.

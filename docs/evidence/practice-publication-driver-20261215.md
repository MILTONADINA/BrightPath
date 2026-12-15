# Practice publication driver — current investigation

## Current result: BLOCKED-PRODUCT at cohort ENABLE (2026-12-15)

CONTRACT-SET-BY-SCOPE authorizes the installed contract-set change. The partial
implementation adds exact canonical-scope selection, closed set validation,
duplicate-scope refusal and byte-pinned boot loading, retaining the separate
bootstrap contract. It adds INV-SEC-265 and unit/repo-contract tests. The
practice generator option is `--profile-contract-set publication-school` with
`--boot-policy v2` or `v3`; it writes the five-operation non-boot PUBLICATION
manifest, its containing SCHOOL cohort and generation-time WIDEN signatures.
The hosted producer validates the set using the same backend validator.

The next requested behavior conflicts with an existing assertion:
`backend/src/release-authority/release-authority-transition.helper.ts:87-88`
returns `COHORT_CANNOT_BE_BASELINE` whenever a cohort transitions to ENABLED
(or SUSPENDED). The existing
`release-auth-ac-003.state-machine.spec.ts:235-237` explicitly requires that
STAGED -> ENABLED refusal. This is separate from the authorized admission
contract-set selection. No guard or assertion was weakened. Per the task's
assertion stop condition, driver implementation and stack proof stopped here.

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
remain history below. A product decision must reconcile cohort ENABLE with the
existing assertion before dependent implementation continues.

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

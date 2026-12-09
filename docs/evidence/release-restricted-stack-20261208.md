# Release-restricted asymmetric stack rehearsal — 2026-12-08

## Current continuation: after the 13:40 CTO ruling

Status: BLOCKED after integrating hosted-bootstrap commit `9a597b835c`, before
Docker provisioning. The old first-operator gap is partially superseded: a
protected production-mode bootstrap CLI now exists. The next required steps
still lack runtime release-control sources, exact catalogue bindings and
production invitation delivery. This is a missing-code finding, not a request
for another owner procedure decision. No successful stack, URL or tester session
is claimed.

The exact terminal commands, process limits, hook refusal and TMPDIR discrepancy
are retained in
[the current command catalogue](release-restricted-stack-20261208-commands.md).

Starting state was clean on `ops/release-restricted-stack-20261208`, HEAD
`6e29892d6e` (the earlier blocked-report commit). The mandated read-only fetch
from the other clone was followed by `git merge --no-commit --no-ff FETCH_HEAD`.
It returned `hosted-bootstrap-merge exit_code=0`. The merge remains part of this
continuation's single final commit; no previous work was discarded. The optional
bucket branch lookup returned 1, so that absent branch was not merged.

### Current blocker, executed after the merge

The actual `controlAuthorityFrom(undefined, undefined)` provider was passed to
the actual `ReleaseAuthorityControlService`, with store access made fatal.
Artifact admission, profile admission and the first widening transition each
refused before accessing any store:

    post-merge-release-control artifact outcome=REFUSED code=OPERATOR_SESSION_REQUIRED stores_accessed=0
    post-merge-release-control profile outcome=REFUSED code=OPERATOR_SESSION_REQUIRED stores_accessed=0
    post-merge-release-control transition outcome=REFUSED code=OPERATOR_SESSION_REQUIRED stores_accessed=0
    post-merge-release-control exit_code=0

The command itself succeeds because it asserts the expected refusals. These are
service results, NOT HTTP status codes or a real operator session. The source
remains `release-authority-control.providers.ts:37-51,59-70`, wired at
`release-authority.module.ts:80`, refusing at
`release-authority-control.service.ts:77-78,98-99,109-110`. The exact token
search in `backend/src` still finds only their declarations and optional
injections in the provider file, not registrations. Boot inputs and a PLATFORM
grant do not replace these two missing runtime providers.

Exact-binding inspection of the actual post-merge catalogue returned:

    post-merge-catalogue binding=POST /api/v1/release-authority/manifests/admit-artifact matches=0
    post-merge-catalogue binding=POST /api/v1/release-authority/manifests/admit-profile matches=0
    post-merge-catalogue binding=POST /api/v1/release-authority/manifests/transitions matches=0
    post-merge-catalogue binding=POST /api/v1/platform/tenants/provision matches=0
    post-merge-catalogue exit_code=0

The controller routes are at `release-authority-control.controller.ts:64,83,102`
and `tenant-platform-lifecycle.controller.ts:75`. The release-control catalogue
instead binds `/release-control/admissions` and `/release-control/activations`
at `release-catalogue.entries.ts:693,722`.

The actual invitation factory was given a mail port, a valid HTTPS portal
origin, `NODE_ENV=production` and the exact practice marker. It still selected
the unconfigured port (`invitation-setup-link-delivery.adapter.ts:138-139`):

    post-merge-practice-invitation delivery=failed mail_calls=0 database_accessed=0
    post-merge-practice-invitation exit_code=0

This is an offline binding probe, not a failed network send. It establishes that
adding mail/origin configuration cannot complete the first-administrator
ceremony under the existing production binding. No containment check was
removed. The hosted integration itself lists these remaining gaps in
`docs/deployment/HOSTED_BOOTSTRAP.md:290-299`.

### Guide corrections in this continuation

1. `deploy/selfhost/README.md` now distinguishes the new protected
   production-mode first-operator CLI and boot/artifact shipping from profile
   activation. The earlier blanket claim that no production bootstrap exists is
   no longer the current finding; `seed.sh` itself still uses the local CLI.
2. The same prerequisite section now names the unregistered session/context
   sources, controller/catalogue mismatch, missing provisioning binding and
   production invitation containment, rather than implying another boot input or
   signature is sufficient.
3. The staging description no longer says development is the only runtime
   capable of serving product routes; it distinguishes staging admission from
   the production boot/profile authority which this task needs to exercise.
4. `deploy/selfhost/practice/README.md` distinguishes the available practice
   contract-test mechanism from a deployed activation driver. A test-held
   authority is not presented as an unattended stack procedure.
5. `deploy/selfhost/practice/RELEASE_RESTRICTED_REHEARSAL.md` records the exact
   missing paths, the owner-only offline root/public-key commands, separate
   boot/artifact/profile/widening signature commands, and the missing
   profile/receipt preparation/submission command. These signing instructions
   were NOT executed. No real owner key, owner's SIGN mode, test authority in a
   runtime, development capture, SQL activation or relaxed practice-target check
   was used.

### Secure assertion replacements retained from the mandated merge

- `backend/src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts:84`:
  revoked historical operators permitted a successful bootstrap ->
  `BOOTSTRAP_ALREADY_USED` with no new audit write.
- `backend/src/auth/role-grants/grant-review.GRANT-REV-F3-F5.spec.ts:320`:
  disabling every historical operator permitted a successful bootstrap ->
  `BOOTSTRAP_ALREADY_USED`, unchanged grant count and no new audit write.

These are the hosted-bootstrap branch's secure-outcome replacements, retained
and rerun here, not tests edited by this continuation to make a stack pass. The
added standalone-school test still uses persistence/delivery fixtures. No
mutation run from the imported branch's historical verification document is
represented as executed in this session.

### Verification performed in this continuation

All listed PASS results below have exit code 0 in THIS session. These are
focused diagnostic/contract checks, not canonical backend convergence,
deployment approval or end-to-end product evidence.

| Command group                                                                           | Verbatim result                                                                                                                                                                                                | Exit | Captured timing                         |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------- |
| Practice path, production-signin and release-root repo contracts, Jest `--maxWorkers=3` | `Tests:       30 passed, 30 total`                                                                                                                                                                             | 0    | `Time:        18.495 s, estimated 26 s` |
| Hosted operator SQL hostile cases, Node `--test-concurrency=2`                          | `ℹ pass 7`                                                                                                                                                                                                     | 0    | `ℹ duration_ms 28178.888958`            |
| Nine focused backend suites, Jest `--maxWorkers=3`                                      | `Tests:       139 passed, 139 total`                                                                                                                                                                           | 0    | `Time:        11.946 s, estimated 32 s` |
| Backend build type check                                                                | `post-merge-typecheck exit_code=0`                                                                                                                                                                             | 0    | Not separately captured                 |
| Spec traceability                                                                       | `spec traceability: 423 clauses, 104 gates, 408 mechanical, 13 PROCESS, 0 UNENFORCED, 421 falsifiable / 0 not, 421 justified`                                                                                  | 0    | 10.08 s                                 |
| Tenancy invariants                                                                      | `tenancy invariants: 534 findings (TENANCY-001=527, TENANCY-002=7); 207 current / 207 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9249 tenant-scoped calls scanned` | 0    | 51.32 s                                 |
| OpenAPI breaking                                                                        | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          | 0    | 42.44 s                                 |
| OpenAPI response schemas                                                                | `PASS: 3196 operations / 3146 success responses; 1360 schema omissions (exact baseline sealed)`                                                                                                                | 0    | 2.15 s                                  |

Additional completed commands:

- Nest compilation: `post-merge-nest-build exit_code=0`.
- OpenAPI freshness:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`,
  `post-merge-openapi-freshness exit_code=0`. The sequential
  build/shipping/freshness process completed with exit code 0; no start or
  wait-timeout was counted as a completed check.
- Shipped-root production boot/HTTP contract: `ℹ pass 4`,
  `post-merge-shipping exit_code=0`, `ℹ duration_ms 31380.352875`. Its
  explicitly doubled database/clock/installation boundary printed
  `HOSTED_BOOT_HTTP_BOUNDARY production=true installed_readiness=200 missing_readiness=503 missing_product=503 database=double`.
  These are the test's HTTP statuses, not health checks on a deployed stack.
- JS lint: `post-merge-js-eslint exit_code=0`.
- Focused TS lint: `post-merge-ts-eslint exit_code=0`.
- Prettier write over the listed executable sources and new/evidence docs:
  `post-merge-prettier exit_code=0`. Executable sources were unchanged. A
  broader command including the inherited hosted manifest's filename was refused
  before execution by the worker hook:
  `BrightPath worker rule: "vercel action" is forbidden. Find another way or report blocked.`
  That target was left as merged, not accessed through a workaround. Legacy
  guide edits retain their surrounding formatting; no whole-file formatting or
  lint claim is made for those guides.

The practice contract run also printed, verbatim:

    [Nest] 8552  - 12/08/2026, 1:46:58 PM   ERROR [PrismaService] Postgres idle client error: Connection terminated unexpectedly

The command exited 0. This was not a warning/error-free run; the cause was not
established here. The positive practice tests use PGlite, test-held signers and
supplied authorities or stub BFF handlers. Hosted SQL fixtures use an
advisory-lock shim. None proves Docker migrations, real PostgreSQL contention,
GoTrue asymmetric sign-in or a portal session.

### NOT RUN / NOT IMPLEMENTED (current continuation)

- Asymmetric JWT overlay, key-generation script, gateway/Storage settings: NOT
  IMPLEMENTED; stopped at the post-merge activation/provisioning boundary.
- First from-zero Docker stack, migrations, release install/activation, buckets,
  first-operator CLI against the stack, tenant/school and admin BFF sign-in: NOT
  RUN. This is not a Docker startup or migration failure.
- Backend AND Storage rejection of HS256, `alg: none`, same-kid wrong key,
  expired and wrong-audience tokens: NOT RUN; no network status codes.
- Rotation (verify-only addition, signer switch, overlap, removal) and verified
  rotation runbook: NOT RUN / NOT WRITTEN.
- Each seeded role's four-second-spaced BFF sign-in, permitted read/write,
  upload/download and stack health endpoints: NOT RUN.
- Release-restricted Playwright conduct, transport and ICT groups using
  `expectReleaseDisabled`, plus the other portal groups: NOT RUN — stack gap,
  not an observed product/test failure. The E2E search was an inventory only.
- `release-restricted-up.sh` / `-down.sh`, two fresh project runs, first-project
  removal and a running second project: NOT IMPLEMENTED / NOT RUN. No nonworking
  placeholder or fake session handoff was added.
- Stack URL, project name and tester-session acquisition: NOT AVAILABLE.
  Read-only `docker compose ls --filter name=bp-job-relr- --format json`
  returned `[]`; this continuation issued no compose start or teardown.
- Full backend canonical verification, full portal/Flutter suites, CI-wide
  gates, real-target owner key generation/signing and production deployment: NOT
  RUN. No release-readiness or zero-debt claim is made.

Compact disposition ledger (authored inventory, not captured test output):

    NOT_RUN from-zero stack/migrations/release install/buckets/operator bootstrap/first school/admin BFF; backend+Storage bad-token matrix; rotation; each-role sign-in/read/write; upload/download/health; release-restricted E2E; two fresh project runs/teardown/handoff; Docker image build; canonical/full suites; real-owner signing/deployment
    NOT_IMPLEMENTED asymmetric overlay/keygen/gateway+Storage settings; up/down scripts; verified rotation runbook
    STACK origin=unavailable project=none tester_sessions=unavailable

The allowed blocked deliverable is the exact missing-code trace above. The
practice mechanism and the hosted integration do not currently complete the
requested runtime journey; no procedure or fabricated owner input is offered as
a substitute.

## Historical pre-merge attempts (retained, not this session's evidence)

Status: BLOCKED at prerequisite discovery, before provisioning. This is a
runbook-gap report, not a from-zero deployment receipt, asymmetric-token proof,
release approval, or evidence of a working stack.

## Target and disposition

- Repository: `/Users/milto/Projects/BrightPath-runtime/work/w-relr-stack-1208`.
- Branch observed: `ops/release-restricted-stack-20261208`.
- Starting HEAD: `36043c8b9b`
  (`Merge pull request #862 from MILTONADINA/fix/batch61-security-20261206`).
- Original attempt's starting `git status --short`: empty (inherited record).
- Continuation at `2026-12-08T18:41:12Z`: the same HEAD and branch, with
  `deploy/selfhost/README.md` and `deploy/selfhost/practice/README.md` modified
  and this evidence file untracked. Those changes were read and retained. The
  diagnostics and checks below were rerun; inherited test output is not used as
  this continuation's verification.
- Stack origin: NOT AVAILABLE. No compose project was provisioned in this
  session.
- First/second project names: NOT CREATED. No tester sessions are available.
- No keys, credentials, bucket bootstrap, migration application, or activation
  writes were attempted. No existing stack was modified.

The task explicitly requires stopping on an unavailable prerequisite or material
owner decision. The base stack is production-mode/release-restricted, but the
repository's practice path does not provide an authorized unattended activation
procedure. Changing JWT algorithms cannot repair that independent boundary.

## Exact blocker and its limits

The read-only diagnostic in an explicitly empty application environment
returned:

    RELEASE_AUTHORITY_DENIED:BOOT_POLICY_NOT_INSTALLED
    release-authority-preflight exit_code=1

Command, from the repository root:

    env -i PATH="$PATH" HOME="$HOME" NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" NODE_ENV=production node deploy/selfhost/production/release-authority-preflight.mjs; rc=$?; printf 'release-authority-preflight exit_code=%s\n' "$rc"; exit "$rc"

This demonstrates the clean-environment prerequisite refusal, not an inspection
of either existing staging stack. The diagnostic always exits 1 and cannot
establish a successful installation even with valid public inputs
(`deploy/selfhost/production/release-authority-preflight.mjs:13-17`).

The stronger blocker is the current control-plane wiring. Executing the actual
provider factory and authentication helper with its uninstalled inputs returned:

    release-control-default session=null context=null authenticated=null
    release-control-default exit_code=0

Command, from the repository root:

    env -i PATH="$PATH" HOME="$HOME" NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" TS_NODE_PROJECT=backend/tsconfig.json node -e 'require("./backend/node_modules/ts-node").register({transpileOnly:true}); const {controlAuthorityFrom}=require("./backend/src/release-authority/release-authority-control.providers"); const {authenticateOperator}=require("./backend/src/release-authority/release-authority-control-auth.helper"); (async()=>{const authority=controlAuthorityFrom(undefined,undefined); const session=await authority.session("local-diagnostic-not-a-session"); const context=await authority.context(); const authenticated=await authenticateOperator(authority,"local-diagnostic-not-a-session","diagnostic-digest","diagnostic-intent"); if(session!==null||context!==null||authenticated!==null)process.exitCode=1; console.log(`release-control-default session=${session} context=${context} authenticated=${authenticated}`);})();'; rc=$?; printf 'release-control-default exit_code=%s\n' "$rc"; exit "$rc"

Source trace:

1. `backend/src/release-authority/release-authority-control.providers.ts:16-24`
   documents that neither source is registered; `:37-51` resolves both missing
   sources to no session/context. A repository search for
   `RELEASE_AUTHORITY_OPERATOR_SESSION_SOURCE|RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE`
   under `backend/src` found their declarations and optional injection sites
   only, all in this file.
2. `backend/src/release-authority/release-authority-control.service.ts:66-79`
   refuses artifact admission with `OPERATOR_SESSION_REQUIRED` without that
   authority; `:103-122` applies the same prerequisite to transitions.
3. `deploy/selfhost/practice/README.md` already explains that generated material
   installs a DISABLED cohort, that sign-in requires the target baseline to be
   ENABLED, and that a runtime transition driver/signer is not provided.
4. ADR-007 D-CP-2 requires authenticated operator ingress as well as the owner
   signature. D-CP-4 requires root-class receipts for widening. The relevant
   accepted ADR text and the practice guide are not permission to fabricate an
   owner act. No authority rule or lifecycle state was changed here.
5. `deploy/selfhost/seed.sh:112-117` skips the platform-grant bootstrap outside
   development/test. The practice guide's first step explicitly uses development
   seeding; it is not an all-production-mode, from-zero role-provisioning proof.

Consequently a generated JWT signing key or production-format boot root alone
cannot make the requested BFF sign-in and per-role journeys executable through
the shipped activation interface. No attempt was made to insert ENABLED rows by
SQL, reuse test-only owner/session doubles in a live stack, weaken the guards,
or relabel a development stack as release-restricted.

## Guide corrections made

- `deploy/selfhost/README.md`: add a release-restricted prerequisite section
  before infrastructure bring-up, distinguish boot installation from artifact,
  baseline and cohort admission/activation, and explain the diagnostic's
  intentionally non-success exit.
- `deploy/selfhost/README.md`: disclose the missing server-owned
  operator-session and verified-context ingress and the production-mode
  synthetic-operator provisioning gap. Infrastructure startup is not a
  release-profile install.
- `deploy/selfhost/practice/README.md`: add an upfront stop condition for
  callers requiring served release-restricted journeys; explicitly identify
  development seeding and DISABLED stand-ins as insufficient. Preserve the
  historical boot/refusal rehearsal sequence rather than claiming it serves
  product paths.

No application code, test assertions, migrations, generated API projection,
baseline, ratchet, or canonical lifecycle state was edited.

## Commands and observed verification

The original attempt's discovery record is retained separately below, not
represented as commands executed by this continuation. The continuation reran
both diagnostics above, both focused test commands and all five repository
checks. Tool-based file reads and searches used `read_file`/`search_files`,
excluded credential files, and changed no external state. Timing is reported
only where actually captured. No HTTP status or stack bring-up timing was
captured: no stack was provisioned.

### Original attempt's ground-truth commands (inherited, not reused as proof)

1. `pwd; git status --short; git branch --show-current; git log -1 --format='%h %s'; git show-ref --verify refs/remotes/origin/fix/deploy-a7-buckets-20261208; docker version; docker compose version`
   - Aggregate exit 0 (the last command); the intermediate ref lookup failed:
     `fatal: 'refs/remotes/origin/fix/deploy-a7-buckets-20261208' - not a valid ref`.
   - `Docker Compose version v5.8.1`; Docker client/server version 29.10.1.
   - This was discovery only, not a compose startup.
2. `date -u '+%Y-%m-%dT%H:%M:%SZ'; git status --porcelain=v1; git for-each-ref --format='%(refname)' 'refs/remotes/origin/*deploy*a7*'; docker info --format '{{.OSType}} {{.Architecture}} CPUs={{.NCPU}} Memory={{.MemTotal}}'; command -v pnpm; command -v jq; command -v openssl; command -v psql`
   - Exit 0; timestamp `2026-12-08T12:43:49Z`; clean status; no matching refs.
   - Docker daemon answered `linux aarch64 CPUs=18 Memory=20937809920`.
   - Found pnpm, jq, openssl and psql; no installation attempted.
3. `git check-ignore .relr-local/test; docker image ls --format '{{.Repository}}:{{.Tag}}'`
   - Aggregate exit 0; ignore check printed no match. Image listing was
     read-only.
   - No `.relr-local` directory or generated keys were created.
4. `git show-ref --verify --quiet refs/remotes/origin/fix/deploy-a7-buckets-20261208; rc=$?; printf 'bucket-bootstrap-branch-present exit_code=%s\n' "$rc"; exit "$rc"`
   - `bucket-bootstrap-branch-present exit_code=1`.
   - The optional branch was absent locally, so no merge or fetch was attempted.

### Continuation ground-truth commands

1. `git status --short && git branch --show-current && git log -6 --oneline && git show-ref --verify refs/remotes/origin/fix/deploy-a7-buckets-20261208; date -u '+UTC %Y-%m-%dT%H:%M:%SZ'`
   - Aggregate exit 0, because `date` was last. It printed
     `UTC 2026-12-08T18:41:12Z`; the branch lookup independently failed with
     `fatal: 'refs/remotes/origin/fix/deploy-a7-buckets-20261208' - not a valid ref`.
   - The modified/untracked paths and unchanged starting HEAD are recorded
     above; no prior implementation or commit was discarded.
2. `git diff -- deploy/selfhost/README.md deploy/selfhost/practice/README.md; docker info --format 'Docker server={{.ServerVersion}}'; docker compose version`
   - Aggregate exit 0; `Docker server=29.10.1` and
     `Docker Compose version v5.8.1`. This is not a container-start command.
3. `git show-ref --verify --quiet refs/remotes/origin/fix/deploy-a7-buckets-20261208; rc=$?; printf 'bucket-bootstrap-branch-present exit_code=%s\n' "$rc"; exit "$rc"`
   - `bucket-bootstrap-branch-present exit_code=1`. The optional branch remains
     absent; no merge, network fetch or bucket bootstrap was attempted.
4. `git diff --check; rc=$?; printf 'diff-check exit_code=%s\n' "$rc"; git diff --stat; git status --short; exit "$rc"`
   - `diff-check exit_code=0` before the continuation's evidence update. The
     tracked diff contained the two inherited guide corrections only; this
     evidence file was still untracked.
5. Read the release-authority provider, authentication helper, control service,
   production preflight, practice sign-in contract test and seed/bootstrap path.
   `search_files` for
   `RELEASE_AUTHORITY_OPERATOR_SESSION_SOURCE|RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE`
   in `backend/src` again found six declaration/injection references, all in
   `release-authority-control.providers.ts`; no source registration was found.
   ADR-007 D-CP-2/D-CP-4 was re-read rather than treating the task as permission
   to fabricate an owner activation or bypass authenticated ingress.
6. `search_files` for `expectReleaseDisabled|test.skip|describe.skip` in
   `apps/portal/e2e` found the conduct, transport and ICT callers. Their source
   and `not-proven-refusal.ts` were read. No Playwright run was attempted: these
   are an inventory, not pass/fail journey results.

### Focused existing tests rerun in this continuation (diagnostic, not end-to-end)

From `backend/`:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"; pnpm exec jest --config jest.repo-contract.config.js --runTestsByPath src/release-authority/practice-production-signin.repo-contract.test.ts --maxWorkers=3; rc=$?; printf 'practice-production-signin exit_code=%s\n' "$rc"; exit "$rc"

Observed:

    Test Suites: 1 passed, 1 total
    Tests:       10 passed, 10 total
    Time:        27.221 s, estimated 130 s
    practice-production-signin exit_code=0

This existing contract test exercises generated practice authority, real
release-authority stores on PGlite and Nest guards with stub route handlers. It
asserts HTTP 503 / `RELEASE_AUTHORITY_UNAVAILABLE` before an ENABLED baseline
and a handler-call list of zero. Its later positive transitions use test-held
practice owner keys. It does NOT prove GoTrue sign-in, a portal/BFF cookie
journey, the complete migration chain, asymmetric JWT validation or a deployable
activation driver.

From `backend/`:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"; pnpm exec jest --runTestsByPath src/release-authority/release-authority-control.controller.spec.ts src/auth/jwks-enforce-default.f4.spec.ts --maxWorkers=3 --verbose; rc=$?; printf 'release-authority-and-jwks-focused exit_code=%s\n' "$rc"; exit "$rc"

Observed:

    Test Suites: 2 passed, 2 total
    Tests:       25 passed, 25 total
    Time:        36.898 s, estimated 77 s
    release-authority-and-jwks-focused exit_code=0

Warning retained verbatim:

    A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.

The exit code was 0, but this was not a warning-free run. The cause of that
warning was not established. Existing unit coverage of the enforce default is
not backend AND Storage network rejection evidence.

### Requested repository checks rerun in this continuation

Commands were executed from the repository root without update flags or any
baseline changes. Exit codes and wall times were captured by the tool wrapper
for the four scan checks. OpenAPI freshness ran as a tracked background process
with a 1200-second requested timeout; it was not restarted while running.

| Command                                                                                                        | Exit | Captured wall time      | Verbatim result line                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------- | ---- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`                                                                     | 0    | 27.56 s                 | `spec traceability: 421 clauses, 104 gates, 406 mechanical, 13 PROCESS, 0 UNENFORCED, 419 falsifiable / 0 not, 419 justified`                                                                                  |
| `node scripts/check-tenancy-invariants.mjs`                                                                    | 0    | 102.06 s                | `tenancy invariants: 534 findings (TENANCY-001=527, TENANCY-002=7); 207 current / 207 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9248 tenant-scoped calls scanned` |
| `node scripts/check-openapi-breaking.mjs`                                                                      | 0    | 104.61 s                | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          |
| `node scripts/check-openapi-response-schemas.mjs`                                                              | 0    | 78.65 s                 | `PASS: 3196 operations / 3146 success responses; 1360 schema omissions (exact baseline sealed)`                                                                                                                |
| `node scripts/check-openapi-freshness.mjs; rc=$?; printf 'openapi-freshness exit_code=%s\n' "$rc"; exit "$rc"` | 0    | Not separately captured | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `openapi-freshness exit_code=0`                                                                                                     |

These are baseline-conformance results, not claims of zero tenancy findings,
zero response-schema debt or release readiness.

### Documentation formatting and finalization

- `npx --no-install prettier --write deploy/selfhost/README.md deploy/selfhost/practice/README.md docs/evidence/release-restricted-stack-20261208.md`
  returned `changed-docs-prettier-write exit_code=0`. npm warned about the
  pre-existing `prefer-frozen-lockfile` project config. Prettier also
  reformatted unrelated legacy README content. That formatting-only churn was
  removed with file-tool patches after reading the current files and their
  `git show HEAD:` versions; the original prerequisite corrections were
  retained. The first multi-hunk patches did not apply; the enclosing-file
  patches succeeded. This is not an assertion that the legacy READMEs pass a
  whole-file formatter check.
- `git show HEAD:deploy/selfhost/README.md` and
  `git show HEAD:deploy/selfhost/practice/README.md` were each used twice for
  that comparison; all returned exit 0. They read tracked documentation, not
  credentials, and did not restore or discard any inherited task change.
- `git diff --check; rc=$?; printf 'diff-check exit_code=%s\n' "$rc"; git diff --stat; exit "$rc"`
  again returned `diff-check exit_code=0`; the tracked diff returned to the two
  intended documentation additions (42 and 11 lines respectively).
- `git config --get core.hooksPath; git status --short; git branch --show-current`
  returned exit 0, `.husky` and `ops/release-restricted-stack-20261208`. The
  pre-commit hook was read before committing: it scans staged filenames and
  additions for secrets, without invoking the backend suite for this doc diff.
- Final evidence formatting, whitespace review, staging and the single commit
  use only the three documented paths. Their exact command receipts, the final
  HEAD and post-commit status are retained in the worker command log and final
  report. No commit, formatter or test status is inferred from this sentence.

## NOT RUN / NOT IMPLEMENTED acceptance inventory

| Task item                                                                                                                                    | Disposition and reason                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Asymmetric compose overlay and key-generation script                                                                                         | NOT IMPLEMENTED; stopped at release-activation prerequisite. Existing HS256 configuration unchanged.                                                            |
| From-zero first project, complete migrations, release authority/profile install, bucket bootstrap and seed                                   | NOT RUN; no authorized served-target activation path. This is not a failed Docker/migration attempt.                                                            |
| Portal sign-in via BFF using ES256/RS256 and JWKS                                                                                            | NOT RUN; no target baseline enabled.                                                                                                                            |
| Backend AND Storage refusal of HS256, `alg: none`, same-kid wrong key, expired and wrong-audience tokens                                     | NOT RUN; no network status codes recorded. Unit tests above are not a substitute.                                                                               |
| Rotation: verify-only addition, signer switch, overlap and removed-key refusal                                                               | NOT RUN; no token/rotation evidence and no rotation runbook claimed.                                                                                            |
| Each seeded role: spaced BFF sign-in, one permitted read and write                                                                           | NOT RUN; no target or sessions.                                                                                                                                 |
| File upload/download and health endpoints                                                                                                    | NOT RUN; no target or buckets.                                                                                                                                  |
| `full-school-ops-b` conduct, transport and ICT groups using `expectReleaseDisabled`                                                          | NOT RUN — stack prerequisite gap, not an observed product or test failure.                                                                                      |
| `full-school-ops-b` assets/library and `full-school-ops-a` release-refusal coverage                                                          | NOT RUN — same prerequisite gap. Other E2E skip conditions were not exhaustively inventoried.                                                                   |
| `release-restricted-up.sh` / `release-restricted-down.sh`                                                                                    | NOT IMPLEMENTED; no nonworking placeholder scripts added.                                                                                                       |
| Second from-scratch project, remove first, leave second running                                                                              | NOT RUN; neither project exists. No origin URL, project name or tester-session handoff is available.                                                            |
| Standalone backend typecheck, production-image build, full backend canonical verification, full portal suites, lint and CI-wide verification | NOT RUN; documentation-only blocked deliverable. The freshness check above did run its isolated Nest build/export; no application changes or convergence claim. |

## Required unblock

Supply an owner-approved executable practice/staging activation procedure,
including server-owned operator-session ingress, independently verified build
context, applicable reviewed baseline/cohort contracts and the target-specific
owner receipt(s). Resolve the from-zero principal/PLATFORM-grant provisioning
path without silently using development-only captures or a development target.
This session neither authors an owner receipt nor makes an authentication,
authorization or key-custody policy decision on the owner's behalf.

JWT asymmetric configuration and its independent Storage/gateway verification
settings still need implementation and actual network proofs after that
prerequisite is resolved. No production token-path success is claimed.

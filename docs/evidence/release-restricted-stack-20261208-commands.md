# Current continuation command catalogue

These are the terminal commands for the post-13:40 continuation, not the prior
attempt's inherited receipts. All commands ran from the repository root unless
`backend/` is stated. File-tool reads/searches covered the job prompt,
repository instructions, merged source, manifests and guides; they did not read
credential files. Process-manager poll/log/wait calls only observed the recorded
processes. No production target, other clone's files, compose project or shared
Supabase stack was modified.

## Discovery and integration

    git status --short --branch && git log -5 --oneline && git branch --show-current

Exit 0; clean starting branch at `6e29892d6e`.

    git fetch "/Users/milto/Projects/BrightPath-runtime/work/w-deploy-bootstrap-1208" fix/deploy-hosted-bootstrap-20261208 && git log --oneline HEAD..FETCH_HEAD && git diff --stat HEAD...FETCH_HEAD && git show-ref --verify --quiet refs/remotes/origin/fix/deploy-a7-buckets-20261208; rc=$?; printf 'discovery-last-command exit_code=%s\n' "$rc"

Aggregate exit 0; fetch succeeded; optional bucket lookup was independently 1:
`discovery-last-command exit_code=1`. The fetch is the only read-only access to
the other clone. No files there were edited.

    git merge --no-commit --no-ff FETCH_HEAD; rc=$?; printf 'hosted-bootstrap-merge exit_code=%s\n' "$rc"; git status --short; exit "$rc"

`hosted-bootstrap-merge exit_code=0`. One final merge commit will retain both
parents and the previous report rather than rewriting history.

    git diff --cached --numstat; docker info --format "Docker server={{.ServerVersion}}"; docker compose version; date -u "+UTC %Y-%m-%dT%H:%M:%SZ"

Exit 0; `Docker server=29.10.1`, `Docker Compose version v5.8.1`,
`UTC 2026-12-08T19:45:13Z`. Docker queries were read-only.

## Post-merge release-control probe

    export NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules"; env -i PATH="$PATH" HOME="$HOME" NODE_PATH="$NODE_PATH" TS_NODE_PROJECT=backend/tsconfig.json node -e 'require("./backend/node_modules/ts-node").register({transpileOnly:true}); const assert=require("node:assert/strict"); const {controlAuthorityFrom}=require("./backend/src/release-authority/release-authority-control.providers"); const {ReleaseAuthorityControlService}=require("./backend/src/release-authority/release-authority-control.service"); (async()=>{const authority=controlAuthorityFrom(undefined,undefined); const noStore=new Proxy({}, {get(){throw new Error("UNEXPECTED_STORE_ACCESS");}}); const service=new ReleaseAuthorityControlService(noStore,noStore,authority,noStore); const intent={intent_id:"local-diagnostic",request_id:"local-diagnostic",actor_ref:"practice-operator"}; for(const [name,run] of [["artifact",()=>service.admitArtifact("local-diagnostic-not-a-session","{}",intent)],["profile",()=>service.admitProfile("local-diagnostic-not-a-session","{}",intent)],["transition",()=>service.transition("local-diagnostic-not-a-session",{...intent,target_key:"SELF_HOSTED:practice-diagnostic:practice-diagnostic",manifest_digest:"sha256:"+"0".repeat(64),from:"DISABLED",to:"STAGED",expected_row_version:1})]]) { const result=await run(); assert.deepEqual(result,{outcome:"REFUSED",code:"OPERATOR_SESSION_REQUIRED"}); console.log(`post-merge-release-control ${name} outcome=${result.outcome} code=${result.code} stores_accessed=0`); }})();'; rc=$?; printf 'post-merge-release-control exit_code=%s\n' "$rc"; exit "$rc"

Exit 0, because the expected refusals were asserted. Service output and source
locations are in the main evidence file. Store access would throw. This is not
an authenticated session, admitted manifest or HTTP proof.

## Post-merge invitation binding probe

    export NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules"; env -i PATH="$PATH" HOME="$HOME" NODE_PATH="$NODE_PATH" TS_NODE_PROJECT=backend/tsconfig.json node -e 'require("./backend/node_modules/ts-node").register({transpileOnly:true}); const assert=require("node:assert/strict"); const {invitationSetupDeliveryBinding}=require("./backend/src/identity/invitation-setup-link-delivery.adapter"); (async()=>{let mailCalls=0; const db=new Proxy({}, {get(){throw new Error("UNEXPECTED_DATABASE_ACCESS");}}); const delivery=invitationSetupDeliveryBinding({sendEmail:async()=>{mailCalls++;throw new Error("UNEXPECTED_MAIL_ACCESS");}},db,{NODE_ENV:"production",BFF_PORTAL_ORIGIN:"https://practice-relr.localhost:19600",BRIGHTPATH_RELEASE_PRACTICE_STACK:"practice-evidence-only-never-ac-012"}); const result=await delivery.deliver({}); assert.equal(result,"failed"); assert.equal(mailCalls,0); console.log(`post-merge-practice-invitation delivery=${result} mail_calls=${mailCalls} database_accessed=0`);})();'; rc=$?; printf 'post-merge-practice-invitation exit_code=%s\n' "$rc"; exit "$rc"

Exit 0, asserting the binding refusal; no network/mail/database access.

## Post-merge exact catalogue binding probe

    export NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules"; env -i PATH="$PATH" HOME="$HOME" NODE_PATH="$NODE_PATH" TS_NODE_PROJECT=backend/tsconfig.json node -e 'require("./backend/node_modules/ts-node").register({transpileOnly:true}); const assert=require("node:assert/strict"); const {RELEASE_CATALOGUE_ENTRIES:entries}=require("./backend/src/release-catalogue/release-catalogue.entries"); for(const binding of ["POST /api/v1/release-authority/manifests/admit-artifact","POST /api/v1/release-authority/manifests/admit-profile","POST /api/v1/release-authority/manifests/transitions","POST /api/v1/platform/tenants/provision"]){const matches=entries.filter(e=>e.binding===binding); assert.equal(matches.length,0); console.log(`post-merge-catalogue binding=${binding} matches=${matches.length}`);}'; rc=$?; printf 'post-merge-catalogue exit_code=%s\n' "$rc"; exit "$rc"

Exit 0; all four exact controller bindings have zero catalogue entries.

## Focused verification

From `backend/`, tracked background process, timeout 1200 seconds:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"; NODE_OPTIONS=--max-old-space-size=8192 npx --no-install tsc -p tsconfig.build.json --noEmit > "$TMPDIR/relr-postmerge-typecheck.log" 2>&1; rc=$?; printf 'post-merge-typecheck exit_code=%s\n' "$rc"; exit "$rc"

`post-merge-typecheck exit_code=0`. Later inspection established that the login
shell's actual TMPDIR was `/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/`,
not the advertised scratch directory. The initial read of the expected scratch
log therefore returned file-not-found; the actual log contained only npm's two
command-notice lines, no type errors. Subsequent commands explicitly set the
scratch directory. This discrepancy is retained, not hidden as a scratch-log
receipt.

From `backend/`, tracked background process, timeout 900 seconds:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"; pnpm exec jest --config jest.repo-contract.config.js --runTestsByPath src/release-authority/practice-path-to-enabled.repo-contract.test.ts src/release-authority/practice-production-signin.repo-contract.test.ts src/release-authority/practice-release-root.repo-contract.test.ts --maxWorkers=3; rc=$?; printf 'post-merge-practice-contracts exit_code=%s\n' "$rc"; exit "$rc"

`post-merge-practice-contracts exit_code=0`; `Tests:       30 passed, 30 total`.
The idle-client error printed by this run is retained in the main evidence.

From the root, tracked background process, timeout 900 seconds:

    node --test --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs; rc=$?; printf 'post-merge-hosted-bootstrap exit_code=%s\n' "$rc"; exit "$rc"

`post-merge-hosted-bootstrap exit_code=0`; `ℹ pass 7`.

From `backend/`, tracked background process, timeout 900 seconds:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"; pnpm exec jest --runTestsByPath src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts src/domain-persistence/FR-013.provisioning-recovery.spec.ts src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts src/auth/role-grants/grant-review.GRANT-REV-F3-F5.spec.ts src/cli/bootstrap-platform-operator.BP-GRANT-BOOTSTRAP-001.spec.ts src/cli/bootstrap-platform-operator.GRANT-REV-F6.spec.ts src/cli/bootstrap-platform-operator.cov.spec.ts src/release-authority/release-authority-control.controller.spec.ts src/auth/jwks-enforce-default.f4.spec.ts --maxWorkers=3; rc=$?; printf 'post-merge-focused-backend exit_code=%s\n' "$rc"; exit "$rc"

`post-merge-focused-backend exit_code=0`; `Tests:       139 passed, 139 total`.

Each scan below ran from the root with a 300-second timeout. The tool wrapper
captured each exit code and elapsed seconds; no update flags were used:

    node scripts/check-spec-traceability.mjs
    node scripts/check-tenancy-invariants.mjs
    node scripts/check-openapi-breaking.mjs
    node scripts/check-openapi-response-schemas.mjs

All four returned 0; exact output lines and timings are in the main evidence.

From `backend/`, tracked background process, timeout 2400 seconds; build,
shipping test and freshness are sequential, not concurrent full-program builds:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"; NODE_OPTIONS=--max-old-space-size=12288 npx --no-install nest build; rc=$?; printf 'post-merge-nest-build exit_code=%s\n' "$rc"; if [ "$rc" -ne 0 ]; then exit "$rc"; fi; cd ..; node --test --test-concurrency=2 scripts/hosted-release-shipping.test.mjs; rc=$?; printf 'post-merge-shipping exit_code=%s\n' "$rc"; if [ "$rc" -ne 0 ]; then exit "$rc"; fi; node scripts/check-openapi-freshness.mjs; rc=$?; printf 'post-merge-openapi-freshness exit_code=%s\n' "$rc"; exit "$rc"

The process completed with exit 0 and printed:

    post-merge-nest-build exit_code=0
    HOSTED_BOOT_HTTP_BOUNDARY production=true installed_readiness=200 missing_readiness=503 missing_product=503 database=double
    post-merge-shipping exit_code=0
    PASS: backend/openapi.json exactly matches a fresh deterministic export
    post-merge-openapi-freshness exit_code=0

The shipping test reported `ℹ pass 4`, `ℹ duration_ms 31380.352875`. The
production HTTP boundary uses an explicit database/clock/installation double,
never a deployed stack. Its `OPEN_HOSTED_CRON_UNMAPPED` diagnostics are retained
as findings, not inferred to be admitted by successful shipping. Background
starts and intermediate wait-window timeouts were not counted as passes.

## Diff, environment and formatting observations

    git diff --cached --check && git diff --check; rc=$?; printf 'post-merge-diff-check exit_code=%s\n' "$rc"; git diff --cached -- backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts backend/src/cli/bootstrap-platform-operator.ts backend/api/index.js backend/vercel.json scripts/ci-local-gates.sh; exit "$rc"

`post-merge-diff-check exit_code=0`; the selected inherited implementation diff
was reviewed, not rewritten.

    git diff --cached --name-only && git status --short --branch && git rev-parse HEAD MERGE_HEAD && docker compose ls --filter name=bp-job-relr- --format json

Exit 0; parents were `6e29892d6e53ab680f89aa1e985a79c3728917b7` and
`9a597b835c24ad038e2a528122986a882563f418`; compose returned `[]`.

    printf 'terminal TMPDIR=%s\n' "$TMPDIR"; git diff --numstat; git diff --cached --numstat; git config --get core.hooksPath

Exit 0; exposed the non-scratch TMPDIR discrepancy above and `.husky` hooks.

    export TMPDIR=/Users/milto/.hermes/cache/scratch; printf 'scratch TMPDIR=%s\n' "$TMPDIR"; npx --no-install prettier --write deploy/selfhost/practice/RELEASE_RESTRICTED_REHEARSAL.md; rc=$?; printf 'rehearsal-doc-prettier exit_code=%s\n' "$rc"; exit "$rc"

`rehearsal-doc-prettier exit_code=0`. npm warned about the pre-existing
`prefer-frozen-lockfile` project setting.

A broader formatter request containing the inherited hosted manifest's path was
rejected by the worker command hook BEFORE execution, verbatim:

    BrightPath worker rule: "vercel action" is forbidden. Find another way or report blocked.

The manifest was left as merged; no deploy/hosting operation or alternate access
to that blocked formatting target was attempted. The successful narrower
formatter command omitted that target:

    export TMPDIR=/Users/milto/.hermes/cache/scratch; npx --no-install prettier --write backend/api/index.js backend/scripts/bootstrap-hosted-operator.mjs backend/scripts/eslint-hosted-bootstrap.config.mjs backend/scripts/hosted-release-root.cjs backend/scripts/hosted-release-root.mjs backend/src/auth/role-grants/grant-review.GRANT-REV-F3-F5.spec.ts backend/src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts backend/src/cli/bootstrap-platform-operator.ts backend/src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts scripts/hosted-operator-bootstrap.test.mjs scripts/hosted-release-shipping.test.mjs deploy/selfhost/practice/RELEASE_RESTRICTED_REHEARSAL.md docs/evidence/release-restricted-stack-20261208.md; rc=$?; printf 'post-merge-prettier exit_code=%s\n' "$rc"; exit "$rc"

`post-merge-prettier exit_code=0`. All listed executable sources were unchanged;
only the evidence document was reformatted. Legacy guide edits retain their
surrounding style rather than a whole-file formatting-only rewrite.

    export TMPDIR=/Users/milto/.hermes/cache/scratch; pnpm exec eslint --config backend/scripts/eslint-hosted-bootstrap.config.mjs backend/api/index.js backend/scripts/bootstrap-hosted-operator.mjs backend/scripts/hosted-release-root.cjs backend/scripts/hosted-release-root.mjs scripts/hosted-operator-bootstrap.test.mjs scripts/hosted-release-shipping.test.mjs --max-warnings=0; rc=$?; printf 'post-merge-js-eslint exit_code=%s\n' "$rc"; exit "$rc"

`post-merge-js-eslint exit_code=0`.

From `backend/`, tracked background process, timeout 900 seconds:

    export TMPDIR=/Users/milto/.hermes/cache/scratch; NODE_OPTIONS=--max-old-space-size=8192 pnpm exec eslint src/auth/role-grants/grant-review.GRANT-REV-F3-F5.spec.ts src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts src/auth/role-grants/platform-operator-bootstrap.helper.ts src/cli/bootstrap-platform-operator.ts src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts --max-warnings=0; rc=$?; printf 'post-merge-ts-eslint exit_code=%s\n' "$rc"; exit "$rc"

`post-merge-ts-eslint exit_code=0`.

The retained source assertions/spec/feature changes were also reviewed with:

    git diff --cached -- backend/src/auth/role-grants/grant-review.GRANT-REV-F3-F5.spec.ts backend/src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts backend/src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md features/feature-30-principal-capabilities.md features/feature-39-typed-offline.md

Exit 0. The two secure assertion replacements are listed in the main evidence.

## Scope/suppression review

The tool wrapper invoked these three commands and inspected their results:

    git diff HEAD --name-only
    git ls-files --others --exclude-standard
    git diff HEAD --unified=0 --no-ext-diff

Each exited 0. The first wrapper incorrectly concatenated two stripped command
outputs without a separator, joining the last tracked and first untracked path;
its `allowed_paths=23` count is INVALID and is not used as evidence. The
corrected wrapper split each result separately and repeated both filename
commands. It then checked each changed executable file independently to avoid a
large-diff truncation hiding an addition:

    git diff HEAD --unified=0 --no-ext-diff -- backend/api/index.js
    git diff HEAD --unified=0 --no-ext-diff -- backend/scripts/bootstrap-hosted-operator.mjs
    git diff HEAD --unified=0 --no-ext-diff -- backend/scripts/eslint-hosted-bootstrap.config.mjs
    git diff HEAD --unified=0 --no-ext-diff -- backend/scripts/hosted-release-root.cjs
    git diff HEAD --unified=0 --no-ext-diff -- backend/scripts/hosted-release-root.mjs
    git diff HEAD --unified=0 --no-ext-diff -- backend/src/auth/role-grants/grant-review.GRANT-REV-F3-F5.spec.ts
    git diff HEAD --unified=0 --no-ext-diff -- backend/src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts
    git diff HEAD --unified=0 --no-ext-diff -- backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts
    git diff HEAD --unified=0 --no-ext-diff -- backend/src/cli/bootstrap-platform-operator.ts
    git diff HEAD --unified=0 --no-ext-diff -- backend/src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts
    git diff HEAD --unified=0 --no-ext-diff -- scripts/hosted-operator-bootstrap.test.mjs
    git diff HEAD --unified=0 --no-ext-diff -- scripts/hosted-release-shipping.test.mjs

All returned 0. The corrected wrapper printed:

    corrected-scope-review allowed_paths=24 violations=0
    per-file-added-source-suppression-review files=12 violations=0

It tested allowed path prefixes and scanned added executable lines for
prohibited casts, test skipping/focusing and lint/type suppressions. It did not
modify a baseline or treat historical test evidence as a current mutation run.

Final documentation formatting, whitespace/scope review, staging and commit
commands are recorded below. Their actual completion/commit identity and
read-back receipts are retained in the worker command log and final report: the
commit cannot contain its own hash. No command here ran the whole backend suite,
deployed, applied migrations, restarted Docker or touched an existing testing
project.

The final guide review command returned `pre-final-doc-review exit_code=0`:

    git diff -- deploy/selfhost/README.md deploy/selfhost/practice/README.md && git diff --check && git diff --cached --check; rc=$?; printf 'pre-final-doc-review exit_code=%s\n' "$rc"; exit "$rc"

Finalization command protocol (actual results and the non-self-referential HEAD
receipt are in the worker command log/final report):

    export TMPDIR=/Users/milto/.hermes/cache/scratch; npx --no-install prettier --write deploy/selfhost/practice/RELEASE_RESTRICTED_REHEARSAL.md docs/evidence/release-restricted-stack-20261208.md docs/evidence/release-restricted-stack-20261208-commands.md; rc=$?; printf 'final-doc-format exit_code=%s\n' "$rc"; exit "$rc"
    git add -- deploy/selfhost/README.md deploy/selfhost/practice/README.md deploy/selfhost/practice/RELEASE_RESTRICTED_REHEARSAL.md docs/evidence/release-restricted-stack-20261208.md docs/evidence/release-restricted-stack-20261208-commands.md
    git diff --cached --check && git diff --check && git diff --cached --stat; rc=$?; printf 'final-staged-review exit_code=%s\n' "$rc"; exit "$rc"
    git commit --no-gpg-sign -m "docs(selfhost): correct post-bootstrap guide; probes prove activation still closed" -m "Integrate hosted bootstrap 9a597b835c without weakening practice-target checks. Post-merge admission/transition, catalogue and invitation probes expose the remaining runtime gaps. Focused tests, typecheck, build, shipping and five repository checks were rerun; no from-zero Docker or asymmetric-token proof is claimed."
    git log -1 --format='HEAD=%H%nparents=%P%nsubject=%s' && git merge-base --is-ancestor 9a597b835c HEAD && git rev-list --first-parent --count 6e29892d6e..HEAD && git diff --name-only HEAD^1 HEAD && git status --short --branch
    git show HEAD:docs/evidence/release-restricted-stack-20261208.md
    docker compose ls --filter name=bp-job-relr- --format json

The local commit is explicitly unsigned so it cannot invoke a secret-backed
signing tool or impersonate an owner activation act. It is not an owner receipt,
release approval or production promotion. No push is part of this protocol.

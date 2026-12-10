# Hosted runbook rehearsal — 2026-12-09

HOSTED RUNBOOK: rehearsed to step 5 of 16, first school not reached, 6 product
gaps, 6 owner-only acts

Status: PARTIAL. Four sequential infrastructure steps completed; step 5's
read-only empty-database measurement completed, but application migration apply
was NOT RUN because the worker contract explicitly prohibits any operational
migration apply. Independent later infrastructure/refusal diagnostics were
executed and are enumerated below. They do not advance the dependent
first-school journey past step 5. This is not a full migration rehearsal,
working school, release activation, code-convergence or hosted-deployment
receipt.

## Bound inputs and isolation

- Product/source commit: `6ce6f5b2da0b83f7ffdf92f25b3a5d565b52f0fb`.
  `git rev-parse HEAD` returned that exact line before work. The tree was clean
  and `git branch --show-current` returned `fix/train-20261209`.
- Start: `date -u '+%Y-%m-%dT%H:%M:%SZ'` returned `2026-12-09T19:58:16Z`.
- Executable procedure: [HOSTED_RUNBOOK.md](../deployment/HOSTED_RUNBOOK.md),
  including its external-only Appendix A. Every new rehearsal command was added
  to that document before execution. Its configuration defects were corrected
  before continuing; none was repaired in product code.
- Actual project: `bp-job-rehearsal-1209-fjc06j`. Private directory:
  `/Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal-1209-FjC06J/`.
  The final initialization line was
  `REHEARSAL_INITIALIZED project=bp-job-rehearsal-1209-fjc06j proxy=127.0.0.1:55093 storage=127.0.0.1:55094 secrets=not-printed`.
- Named data volumes: this exact project's `db-data`, `db-config`,
  `storage-data`; project-prefixed isolated networks; only the two listed
  loopback ports. No shared stack CLI, tunnel, production account or existing
  staging resource was used. Data volumes were removed at the end and
  exact-label absence was checked.
- A rejected initial directory,
  `/Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal-1209-4auW0L/`,
  created no containers. The uppercase-derived Compose/image identifier was a
  runbook defect; its cleanup separately returned zero
  containers/volumes/networks.
- The image build used the repository Dockerfile, its pinned build toolchain and
  an own-project tag. BuildKit reported cached compilation layers: this is a
  successful image-build/export invocation, NOT a fresh uncached type-check run.
  Exported image index:
  `sha256:dae2475d2e9c68a9415b1fc27c7ac71eaeda04aa9638569886e420ff1a084fc0`.
- Throwaway application/provider/TLS credentials stayed in that external private
  directory or process memory. Practice signing keys were generated IN MEMORY by
  the repository's own generator and discarded; no owner signing identity was
  read, used or imitated. No private release key was written. Public practice
  receipts were written externally only, never into the repository.

Command abbreviation below: `R <action>` means exactly
`export RUN=/Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal-1209-FjC06J; node "$RUN/rehearsal.mjs" "$RUN" <action>`
from this repository root. Appendix A records underlying child command, exit
code and redacted output in the external `commands.jsonl`; those private
operational files are not committed. `probe` and `journey` are HTTP diagnostics:
exit 0 does NOT mean the returned HTTP statuses passed readiness or school
acceptance.

## Step-by-step actual execution

| Runbook step                                   | Command                                                                                                       | Exit and proving output / disposition                                                                                                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1                                              | `git status --short`; `git branch --show-current`; `git rev-parse HEAD`                                       | 0; clean status, `fix/train-20261209`, source SHA above                                                                                                                                                                                   |
| 1                                              | `docker info --format '{{.ServerVersion}}'`; `docker compose version`; `node --version`; `pnpm --version`     | 0; `29.10.1`, `Docker Compose version v5.8.1`, `v26.14.0`, `9.15.4`                                                                                                                                                                       |
| 2                                              | runbook's `mktemp -d .../bp-job-rehearsal-1209-XXXXXX`, `chmod 700`, save Appendix A with file tool; `R init` | 0; final `REHEARSAL_INITIALIZED ... secrets=not-printed` line above                                                                                                                                                                       |
| 2, inventory only                              | runbook's names-only Python command on `backend/.env.production.example`                                      | 0; output contained variable NAMES only, including `DATABASE_URL`, `CRON_SECRET`, BFF roots; no runtime env file opened                                                                                                                   |
| 3                                              | `R build`                                                                                                     | 0; `REHEARSAL_COMMAND action=build exit_code=0`; image exported under own tag                                                                                                                                                             |
| 3, portal                                      | `nice -n 10 pnpm --filter @brightpath/portal build`                                                           | NOT RUN; dependent school journey blocked. No empty fixture page was substituted for the portal                                                                                                                                           |
| 4                                              | `R core`                                                                                                      | 0; `Container bp-job-rehearsal-1209-fjc06j-api-gw-1 Healthy`; `REHEARSAL_COMMAND action=core exit_code=0`                                                                                                                                 |
| 5                                              | `R db`                                                                                                        | 0; `REHEARSAL_DATABASE application_tables=0`; `REHEARSAL_COMMAND action=db exit_code=0`                                                                                                                                                   |
| 5, application migrations                      | documented `BP_DB_CONTAINER=... bash deploy/selfhost/migrate.sh`                                              | NOT RUN: job rule 6 prohibits any migration apply. Empty public/app_private schema is measured, not assumed. No application schema, grants or seed installed                                                                              |
| 6, independent provider infrastructure         | `R buckets` (two child runs)                                                                                  | 0; `PASS bootstrap: buckets=7 created=7 probes=21`; `PASS bootstrap: buckets=7 created=0 probes=21`; both child exit codes 0                                                                                                              |
| 7, optional proof-producing practice generator | `R root`                                                                                                      | 1; `REHEARSAL_COMMAND action=root exit_code=1`; response-proof JSON framing failure P6 below                                                                                                                                              |
| 7, documented boot/refusal-only fallback       | `R root-no-proof`                                                                                             | 0; `practice release root written: /out/root files=17`; `REHEARSAL_COMMAND action=root-no-proof exit_code=0`. No baseline contract/response proof produced                                                                                |
| 7                                              | `R install-root`                                                                                              | 0; `REHEARSAL_ROOT_CONFIGURED practice=true activation=false`; corrected invocation additionally `REHEARSAL_ALLOWLIST entries=71`, `REHEARSAL_COMMAND action=build-allowlist exit_code=0`                                                 |
| 8, first attempt before allowlist correction   | `R backend` then `R probe`                                                                                    | backend 1, probe 1; `dependency failed to start: container bp-job-rehearsal-1209-fjc06j-backend-1 exited (1)`; health `error=ECONNREFUSED`                                                                                                |
| 8, diagnose failed startup only                | `R backend-diagnostic`                                                                                        | 1; `REHEARSAL_COMMAND action=backend-diagnostic exit_code=1`; exact startup refusal began `RELEASE.CATALOGUE.REFUSED: MISSING_MAPPING=2802`. Missing materialized allowlist was corrected in the runbook, not by weakening startup checks |
| 8, after runbook configuration correction      | `R install-root`; `R backend`; `R probe`                                                                      | 0; backend `Healthy`; `REHEARSAL_COMMAND action=backend exit_code=0`; public liveness 200, detailed readiness 503, REST 404, provider admin 403 (exact receipts below)                                                                    |
| 8, credential-free refusal discovery           | `R journey`                                                                                                   | process 0; operator login 503; elevation, three control POSTs, provision, setup and invitation accept 404; all registered refusal codes, no positive authenticated act                                                                    |
| 9                                              | runbook's Node schedule/path inventory command                                                                | 0; ten schedule/path lines, including `* * * * * GET /api/v1/internal/jobs/drain` and `*/5 * * * * GET /api/v1/internal/cron/tertiary-notice-dispatch`                                                                                    |
| 9, scheduler wiring and business work          | scheduler installation/invocation                                                                             | NOT RUN; no scheduler was installed or mutating job replayed. P4 plus separate real-account/scheduler evidence remain                                                                                                                     |
| 10, actual protected CLI                       | `NODE_ENV=production node backend/scripts/bootstrap-hosted-operator.mjs ...`                                  | NOT RUN: no migrated application database or created/confirmed operator subject. Fixture diagnostic below is NOT this stack's operator                                                                                                    |
| 10, account-free fixture diagnostic            | `node --test --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs`                                 | 0; `ℹ pass 9`, `ℹ fail 0`, `hosted-bootstrap-fixtures exit_code=0`                                                                                                                                                                        |
| 11, non-signing preview                        | `python3 scripts/sign-adr007-amendment-4.py show`                                                             | 0; `SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`; `amendment-show exit_code=0`                                                                                                                     |
| 11, signatures / activation / actual session   | owner SIGN modes, signed v2 bootstrap, real MFA/elevation/control act                                         | NOT RUN; O1–O6 reserved; P1/P2 remain even on practice. No test source was installed as runtime authority                                                                                                                                 |
| 12                                             | valid authenticated tenant/school provisioning and exact-intent recovery                                      | NOT RUN; empty-body own-stack refusal observed 404. No tenant or school claimed                                                                                                                                                           |
| 13                                             | delivery, setup, invitation acceptance, administrator sign-in                                                 | NOT RUN; source-bound P3 and prior prerequisites. Own-stack empty-body setup/accept refusals observed 404, not a mail send                                                                                                                |
| 14                                             | class, learner, attendance creation and readback                                                              | NOT RUN / NOT REACHED; no administrator session, real academic setup or school entitlement                                                                                                                                                |
| 15                                             | backup, restore drill, rollback                                                                               | NOT RUN; pointers and expected receipts documented. No live/destructive restore or rollback performed                                                                                                                                     |
| 16                                             | `R down`                                                                                                      | 0; `REHEARSAL_COMMAND action=down exit_code=0`; `REHEARSAL_CLEANUP containers=0`; `REHEARSAL_CLEANUP volumes=0`; `REHEARSAL_CLEANUP networks=0`                                                                                           |

### Exact own-stack HTTP receipts

From `R probe` after the configuration correction:

```text
REHEARSAL_HTTP path=/api/v1/health status=200 json=true state=ok
REHEARSAL_HTTP path=/api/v1/health/detailed status=503 json=true state=none
REHEARSAL_HTTP path=/rest/v1/ status=404 json=false state=none
REHEARSAL_HTTP path=/auth/v1/admin/users status=403 json=false state=none
```

A second `R probe` returned the same statuses. Its public detailed-health
envelope contained `"code":"RELEASE_AUTHORITY_UNAVAILABLE"`, data null, no
dependency checks. It did NOT report all checks up; the response is the release
refusal, not evidence that cron, cache or durable boot installation is ready.
Basic liveness worked while readiness remained closed.

`R journey` returned these exact lines, process exit 0:

```text
REHEARSAL_HTTP path=/api/v1/auth/web-session/login status=503 json=true state=none code=RELEASE_AUTHORITY_UNAVAILABLE
REHEARSAL_HTTP path=/api/v1/auth/web-session/elevate status=404 json=true state=none code=RELEASE.OPERATION.DISABLED
REHEARSAL_HTTP path=/api/v1/release-authority/manifests/admit-artifact status=404 json=true state=none code=RELEASE.OPERATION.DISABLED
REHEARSAL_HTTP path=/api/v1/release-authority/manifests/admit-profile status=404 json=true state=none code=RELEASE.OPERATION.DISABLED
REHEARSAL_HTTP path=/api/v1/release-authority/manifests/transitions status=404 json=true state=none code=RELEASE.OPERATION.DISABLED
REHEARSAL_HTTP path=/api/v1/platform/tenants/provision status=404 json=true state=none code=RELEASE.OPERATION.DISABLED
REHEARSAL_HTTP path=/api/v1/auth/web-session/setup/complete status=404 json=true state=none code=RELEASE.OPERATION.DISABLED
REHEARSAL_HTTP path=/api/v1/identity/invitations/accept status=404 json=true state=none code=RELEASE.OPERATION.DISABLED
```

These are real requests through the own TLS proxy to the closed, unmigrated
production-mode application, with no credentials and empty bodies. They prove
refusal/reachability only, not valid DTOs, provider login, session custody,
CSRF, MFA, successful provisioning or application effects.

### Independent full route preflight (not the Compose stack)

Command, from repository root, with `RUN` set as above:

```sh
(cd backend && TMPDIR="$RUN" NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/release-control-journey-preflight.repo-contract.test.ts --maxWorkers=2)
```

Exit 0; exact receipts:

```text
PREREQ004_PREFLIGHT practice_boot_verified=true installation_recorded=true admitted_profiles=0
PREREQ004_HTTP step=operator-sign-in POST /api/v1/auth/web-session/login status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED
PREREQ004_HTTP step=first-school POST /api/v1/platform/tenants/provision status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED
PREREQ004_HTTP step=first-admin-accept POST /api/v1/identity/invitations/accept status=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED
Tests:       28 passed, 28 total
release-control-http-preflight exit_code=0
```

All 28 requests in that suite refused before credential/domain execution. It
uses the real loader, installation/profile stores on isolated in-process SQL,
actual guards and shipped controllers; authentication/ceremony/domain success
providers are intentionally absent. Unlike the Compose image, the test mounts
all inventoried controllers instead of pruning to a build projection. Its 503s
and the own-stack 404s are different upstream refusal contexts, not inconsistent
successful journeys. No mutation proof was performed by this documentation job.

## GAP inventory (all gaps together)

### (a) Runbook defects corrected; remaining runbook limitations

- D1 FIXED: an uppercase suffix from `mktemp` was copied directly into Compose
  project/image names. Actual failures were
  `ERROR: failed to build: invalid tag "bp-job-rehearsal-1209-4auW0L:candidate": repository name must be lowercase`
  and
  `invalid project name "bp-job-rehearsal-1209-4auW0L": must consist only of lowercase alphanumeric characters, hyphens, and underscores as well as start with a letter or number`.
  Appendix A now derives lowercase project/image identities before creating any
  resources. The final run's build and core commands returned exit 0.
- D2 FIXED: background shells did not inherit `RUN`; both first background calls
  exited 1 with `Error: Cannot find module '/rehearsal.mjs'`. Step 2 now
  requires explicitly restoring the recorded public directory in every new
  shell. Actual corrected commands used that same explicit export.
- D3 FIXED: public boot pins alone were not the build projection. The first
  backend attempt mounted every unmodelled controller and exited with
  `RELEASE.CATALOGUE.REFUSED: MISSING_MAPPING=2802`. Step 7 now derives the
  exact repository `buildAllowlist('/app')` inside the built image, sets
  `RELEASE_BUILD_ALLOWLIST_JSON` without hand-added operations, and updates the
  same external configuration. Repetition replaces only the same root mount.
  `REHEARSAL_ALLOWLIST entries=71` and subsequent backend health/HTTP receipts
  prove recovery. Catalogue checks were not disabled or loosened.
- D4 FIXED: fragmented guides and stale statements that the session source was
  absent. The single runbook owns order; former guides point to it and retain
  detailed inventories/history. The registered source is acknowledged without
  falsely claiming the incomplete runtime is fixed.
- D5 FIXED: no dependency on the task-named but absent
  `deploy/selfhost/staging-b/compose.storage-volume.yml`. The supported
  `STORAGE_DATA_VOLUME`/own named-volume path was used instead. The actual
  source and `origin/dev` both lack that overlay; the latter returned
  `fatal: path 'deploy/selfhost/staging-b/compose.storage-volume.yml' does not exist in 'origin/dev'`.
- D6 REMAINS: successful steps 11–14 cannot have honest executable success
  commands/output yet. The runbook states the unavailable profile/WIDEN payload
  producer and authenticated smoke continuation, exact known HTTP boundaries,
  academic/entitlement prerequisites, and no-success stopping condition. It does
  not publish a fake activation/smoke script. Complete/rehearse that
  continuation after P1–P3 are resolved and migration execution is separately
  authorized.

### (b) PRODUCT defects / missing capabilities — 6 grouped gaps, NOT fixed here

| ID  | Source boundary in frozen candidate                                                                                                                                                                                             | What a deployment hits; evidence class                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | `backend/src/release-authority/production-boot-policy.loader.ts:107-129`; `release-authority-control-context.helper.ts:44-51`; `boot-policy-v2.helper.ts:140`; `deploy/selfhost/practice/gen-practice-release-root.mjs:102-109` | v2 candidate verification is not wired into boot; no atomic once-per-target ENABLED bootstrap baseline. Context still lacks independently observed build/reviewed profile contract. Practice generator discards signers and supplies no activation/profile/WIDEN payload driver. Own login refused 503; independent installed-boot preflight returned NOT_ENABLED. A signature alone cannot implement these paths |
| P2  | `backend/src/release-catalogue/release-catalogue.entries.ts:825`; `backend/src/domain-persistence/tenant-platform-lifecycle.controller.ts:75-90`                                                                                | Typed control catalogue retains the other `/release-control/admissions` route set; the actual authority/provisioning/prerequisite bindings are missing. Provisioning also lacks its required lifecycle step-up invocation. Own elevation/control/provision routes returned 404 RELEASE.OPERATION.DISABLED. No authority exemption added                                                                           |
| P3  | `backend/src/identity/invitation-setup-link-delivery.adapter.ts:138-139`                                                                                                                                                        | Production AND marked practice select unconfigured invitation delivery. This independently prevents first-admin setup delivery; mail configuration cannot repair the branch. Source-bound finding, not an observed mail-provider failure. Setup/accept require separate profile admission too; own empty-body requests refused 404                                                                                |
| P4  | `deploy/selfhost/crontab.example:38-45`; `backend/src/cli/cron-jobs.ts:29-81`; `backend/scripts/hosted-release-root.mjs:112-114`                                                                                                | Host cron example still has retired file-purge and omits five current registry jobs. Scheduled HTTP bindings remain unmapped; prepare reports them rather than admitting them. Schedule inventory executed; scheduler business effects NOT RUN                                                                                                                                                                    |
| P5  | `deploy/selfhost/docker-compose.yml:112-113`; `backend/src/auth/jwks-validation-flag.helper.ts:47`; `supabase-jwks.helper.ts:7`                                                                                                 | Local provider stack supplies shared JWT-secret configuration, while production backend enforces asymmetric JWKS and admits no HS256 secret. Reviewed asymmetric signer/JWKS deployment wiring plus real sign-in proof is missing. This is a source-bound local-stack integration gap, NOT a claimed observed token-validation failure                                                                            |
| P6  | `backend/scripts/pre-principal-response-proof.mjs:54-63`; `deploy/selfhost/practice/practice-root-core.cjs:76-86`                                                                                                               | The image's optional response-proof invocation failed because subprocess stdout was not pure JSON: diagnostic logging preceded it. `R root` exit 1 began `Refusing: no response proof for this artifact: Unexpected token` and ended `is not valid JSON`. The no-proof fallback is boot/refusal-only, not a valid baseline-response proof; product producer was NOT patched                                       |

`git fetch origin` completed. `origin/dev` was `2e45658698`
(`Merge pull request #867 from MILTONADINA/fix/batch68-20261208`). A read-only
comparison command tested the same loader/binding/delivery/cron/JWKS boundaries
and returned `ORIGIN_DEV_SOURCE gap=P1 same_boundary=true` through
`gap=P5 same_boundary=true`; P6 returned
`ORIGIN_DEV_SOURCE gap=P6 identical_producer=true`. No finding is labelled
ALREADY-FIXED-ON-DEV. The frozen candidate was not merged, switched or modified
to import another implementation; the absent overlay was not needed. These
comparisons are narrow source checks, not a dev deployment.

### (c) OWNER ONLY — 6 distinct reserved acts

| ID  | Reserved act                                                  | Exact existing command boundary / current gap                                                                                                                                                                  |
| --- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O1  | Root/online key custody and protected target/pin installation | Offline owner device/approved secret runner only; no agent key inspection; public request and settings as runbook step 7                                                                                       |
| O2  | Boot-installation root signature                              | `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.payload"` then owner `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/boot-receipt.payload" "$PUBLIC/boot-receipt.signature"`                    |
| O3  | Artifact signature                                            | `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/artifact-manifest.payload"` then owner `SIGN "$OWNER_ARTIFACT_KEY_FILE" "$PUBLIC/artifact-manifest.payload" "$PUBLIC/artifact-manifest.signature"` |
| O4  | Amendment 4 signature receipt                                 | `python3 scripts/sign-adr007-amendment-4.py show` then owner `python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers '<absolute-owner-allowed-signers-path>'`; only show executed                   |
| O5  | Exact signed baseline and school/cohort profiles              | Product payload producer/driver absent (P1); no invented show/SIGN command, no receipt written into repository                                                                                                 |
| O6  | Each root-signed widening/re-enable/recovery receipt          | Product payload producer/driver absent (P1); exact target/manifest/edge/fence binding required; not replaced by an operator session                                                                            |

The `SIGN` shell function is the exact repository-documented OpenSSL signing
function, not a worker operation. An Amendment 4 signature permits the adapter
on a verified non-practice boot; it does not implement v2, authenticate a
provider session, deliver an invitation, map a route, or sign/enable a profile.
The task's blanket migration-apply prohibition is a separate EXECUTION-SCOPE
LIMIT, not a seventh owner signature or a product defect.

### (d) DEPLOYMENT ONLY — needs the owner's real target/account

Actual account/plan/region and approved hosting destination; terms/counsel
receipts; real public TLS/DNS/trusted edge and origin; provider administrative
creation/confirmation and MFA enrollment; verified email sender plus admitted
production delivery; secure deployment setting injection; actual cron next-tick
outcomes and alerts; independently escrowed backup keys and offsite restore with
application smoke; host-specific rollout/rollback and exact served-artifact
identity. None is proved by local liveness, Storage probes or fixture tests. No
hosted service, production write, real account, operational migration apply,
SIGN mode, push or existing staging mutation was performed.

## Documentation verification and self-check

The task self-check ran. No source/test/migration script was added or changed;
therefore script registration, mutation of new tests, generated client/OpenAPI
regeneration, source-size caps and same-shape product repair are inapplicable.
Same-shape inventory is recorded in P1/P2/P4 and the existing 28-route
preflight; no frozen product finding was repaired. Full backend/portal/native
suites and the merge battery are NOT RUN (orchestrator). Shipping's fixture test
is NOT RUN: this job built the container image, not a refreshed workstation
`backend/dist`, and did not pass off potentially stale output as a fresh
shipping receipt.

| Command                                                                                             | Actual result line / exit                                                                                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`                                                          | `spec traceability: 458 clauses, 106 gates, 443 mechanical, 13 PROCESS, 0 UNENFORCED, 456 falsifiable / 0 not, 456 justified`; `docs-traceability exit_code=0`                                                                                        |
| `node scripts/check-tenancy-invariants.mjs`                                                         | `self-check-tenancy exit_code=0`; recorded baseline findings remain, not a zero-finding claim                                                                                                                                                         |
| `node scripts/check-behavioural-proofs.mjs`                                                         | `self-check-behavioural exit_code=0`; existing baseline group remains                                                                                                                                                                                 |
| `node scripts/check-ratchet-maintenance-policy.mjs`                                                 | `PASS: 31 maintenance/proposal paths are registered and shrink-only`; `self-check-ratchet exit_code=0`                                                                                                                                                |
| `node scripts/check-repo-root-layout.mjs`                                                           | `PASS: repository root layout (68 tracked entries, all reviewed KEEP)`; `root-layout exit_code=0`                                                                                                                                                     |
| `node scripts/check-emailed-link-inventory.mjs`                                                     | `PASS: INV-SEC-185 message-link census (7923 source files, 11 sites, 0 problems)`; `emailed-link-inventory exit_code=0`                                                                                                                               |
| Explicit changed-doc third-party guard (before record addition)                                     | `PASS: no third-party source text in 5 tracked Markdown files (floor 200); no reference names in tracked text or paths`; `changed-docs-reference-guard exit_code=0`                                                                                   |
| Prettier on authored runbook                                                                        | `runbook-prettier exit_code=0`; final authored-document check is run after this record is formatted                                                                                                                                                   |
| Prettier on all initially changed Markdown                                                          | initial exit 1, four files warned. One introduced banner wrapping issue in HOSTED_BOOTSTRAP was corrected with a targeted edit only. Three other files were already unformatted at source HEAD, measured below; no historical/spec reformat performed |
| Baseline formatting comparison via `git show HEAD:<path>` piped privately into Prettier stdin check | `BASE_PRETTIER pre_existing_unformatted=3`: DEPLOYMENT_GUIDE, ops DEPLOYMENT, ops SELFHOST_RUNBOOK each exit 1; HOSTED_BOOTSTRAP baseline exit 0                                                                                                      |
| ESLint on all initially changed Markdown using existing backend config                              | `changed-markdown-eslint exit_code=0`, but each Markdown file is ignored with `File ignored because no matching configuration was supplied`; NOT a claim of Markdown lint coverage                                                                    |
| Code-only prohibited-addition self-check, `git diff origin/dev...HEAD` and `git diff HEAD`          | `INHERITED_BRANCH_SELF_CHECK added_prohibited_code_lines=0`; `CURRENT_TASK_SELF_CHECK added_prohibited_code_lines=0`                                                                                                                                  |
| `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner` before commit                  | `gitleaks-branch exit_code=0`; `no leaks found` (scanner output timestamped). Repeat after the single final commit                                                                                                                                    |

Additional final-document checks actually executed:

- Authored runbook and record plus the corrected bootstrap banner:
  `authored-docs-and-banner-prettier exit_code=0` and
  `All matched files use Prettier code style!`. The three historical files'
  baseline formatting debt remains separate; they were not globally reformatted.
- `node scripts/check-production-env-census.mjs`:
  `PASS: production env census (7917 source files, 215 names in template AND backend table)`;
  `production-env-census exit_code=0`. The retained configuration inventory was
  not damaged by its new runbook pointer.
- Explicit guard on all six changed documents:
  `PASS: no third-party source text in 6 tracked Markdown files (floor 200); no reference names in tracked text or paths`;
  `all-changed-docs-reference-guard exit_code=0`.
- File-tool-backed target/anchor validation of both authored documents and the
  newly added pointer blocks:
  `PASS local Markdown links: checked=12 missing_targets=0 missing_anchors=0`;
  `local-markdown-links exit_code=0`.

No general Markdown URL/link checker is called by the current gate script; the
emailed-link census above is the relevant named link gate. Final staged-tree
guard output, final whitespace checks and the post-commit secret scan are kept
in the worker command log and final report rather than predeclared passing.

DECISIONS TAKEN: retain all authorization gates; use only the exact marked
practice exception; stop operational application migration at the explicit job
boundary; continue independent provider/refusal diagnostics; derive build
projection through the existing helper rather than hand-allow routes; retain the
no-proof fallback as diagnostic-only; keep product frozen; preserve historical
formatting and change only guide pointers outside the two authored documents. No
commit/push or owner signature was substituted for deployment approval.

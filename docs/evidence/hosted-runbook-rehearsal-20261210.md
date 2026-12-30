# Hosted runbook rehearsal — 2026-12-10

HOSTED RUNBOOK: rehearsed to step 11 of 16, first school not reached, 4 product
gaps, 6 owner-only acts

Status: PARTIAL. The empty project was built, started, migrated and installed
with a practice v2 baseline. Health/readiness were healthy; the protected CLI
created the operator and release-owner grants. Step 11's real operator BFF
password login refused. No authenticated control operation, provisioning,
invitation delivery, administrator sign-in or school smoke succeeded. Later
independent diagnostics and cleanup ran. A healthy deployment is not a working
first school. This is not release readiness, a live deployment, or canonical
code-convergence evidence.

## Bound inputs, scope and command notation

- UTC start command: `date -u '+%Y-%m-%dT%H:%M:%SZ'` returned
  `2026-12-10T19:28:51Z`.
- Source: `git rev-parse HEAD` returned
  `09ca2bc2ec99ee07a7054d4222e4d4fcb5fe0322`; branch command returned
  `fix/rehearsal2-20261210`; initial `git status --short` was empty.
- Procedure: [HOSTED_RUNBOOK.md](../deployment/HOSTED_RUNBOOK.md). Newly needed
  operational commands were added to the runbook before execution. Only the
  runbook and this record change; product code and migrations remain frozen.
- Private directory:
  `/Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal2-YNpNr0/`.
  Project: `bp-job-rehearsal2-ynpnr0`. Initialization returned exactly:
  `REHEARSAL_INITIALIZED project=bp-job-rehearsal2-ynpnr0 proxy=127.0.0.1:55110 storage=127.0.0.1:55111 secrets=not-printed`.
- Own named volumes: `bp-job-rehearsal2-ynpnr0_db-data`,
  `bp-job-rehearsal2-ynpnr0_db-config`, `bp-job-rehearsal2-ynpnr0_storage-data`.
  All were removed. Neither protected staging project was inspected or changed.
  Running names and occupied ports were measured before initialization; cleanup
  compared protected names exactly.
- Built image: `bp-job-rehearsal2-ynpnr0:candidate`; build export line:
  `#23 exporting manifest list sha256:ee383715535d0d743fd93283cd3a41a2b1e82945920f76d3ac957d81b0ebfee1 done`.
  The build used `nice -n 10`, the repository Dockerfile and its pinned
  toolchain. Its compiler/build checks ran; some dependency layers were cached.
- Generated secret material, provider/TOTP credentials and practice artifacts
  stayed external or in memory. The repository practice generator held its
  signing keys in memory and discarded them. No owner key, actual receipt or
  signature was opened; no practice receipt was written into the repository. No
  public client-address header was forged to make identity verification pass.

`R <action>` below means the exact repository-root command:

```sh
export RUN=/Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal2-YNpNr0
node "$RUN/rehearsal.mjs" "$RUN" <action>
```

Appendix A was materialized with the file tool, not committed as a new product
script. Its `cmd` wrapper records child commands, redacted output and exits in
external `commands.jsonl`; direct HTTP/provider status receipts are also in the
worker command log. HTTP-diagnostic process exit 0 means the requests completed,
not that the returned refusals passed a business journey.

## Step table: observed execution, not acceptance targets

| Step                                | Command actually run                                                                                      | Exit and proving output                                                                                                                                                                                                                                      | Disposition                                                          |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| 1                                   | `git status --short`; `git branch --show-current`; `git rev-parse HEAD`; UTC date command                 | 0; clean status, branch/source/start above                                                                                                                                                                                                                   | PASS                                                                 |
| 1                                   | `docker info --format '{{.ServerVersion}}'`; `docker compose version`; `node --version`; `pnpm --version` | 0; `29.10.1`; `Docker Compose version v5.8.1`; `v26.14.0`; `9.15.4`                                                                                                                                                                                          | PASS                                                                 |
| 2                                   | Runbook `mktemp -d .../bp-job-rehearsal2-XXXXXX`; `chmod 700`; file-tool materialization; `R init`        | 0; exact `REHEARSAL_INITIALIZED` line above                                                                                                                                                                                                                  | PASS                                                                 |
| 3                                   | `R build`                                                                                                 | 0; `REHEARSAL_COMMAND action=build exit_code=0`; `PASS: backend build artifact is complete (7916 source modules, 7916 emitted modules, 29057 local edges)`                                                                                                   | PASS                                                                 |
| 3, portal                           | Portal build/mount                                                                                        | NOT RUN; dependent administrator journey blocked; no fake portal page substituted                                                                                                                                                                            | BLOCKED                                                              |
| 4                                   | `R core`                                                                                                  | 0; `Container bp-job-rehearsal2-ynpnr0-api-gw-1 Healthy`; `REHEARSAL_COMMAND action=core exit_code=0`                                                                                                                                                        | PASS                                                                 |
| 5                                   | `R db`; `R migrate`                                                                                       | 0; `REHEARSAL_DATABASE application_tables=0`; `2026-12-10T19:35:40Z applied 727 migration(s) from /Users/milto/Projects/BrightPath-runtime/work/w-rehearsal2-1210/deploy/selfhost/../../supabase/migrations`; `REHEARSAL_COMMAND action=migrate exit_code=0` | PASS                                                                 |
| 6                                   | `R buckets` (two supported API invocations)                                                               | 0; `PASS bootstrap: buckets=7 created=7 probes=21`; `PASS bootstrap: buckets=7 created=0 probes=21`                                                                                                                                                          | PASS                                                                 |
| 7                                   | `R root`; `R install-root`                                                                                | 0; `practice release root written: /out/root files=36`; `REHEARSAL_ALLOWLIST entries=80`; `REHEARSAL_ROOT_CONFIGURED practice=true activation=false`                                                                                                         | PRACTICE-MODE PASS                                                   |
| 8                                   | `R backend`; `R probe`                                                                                    | 0; `REHEARSAL_COMMAND action=backend exit_code=0`; health 200 and detailed health 200/healthy, exact receipts below                                                                                                                                          | PRACTICE-MODE PASS                                                   |
| 8                                   | `R boot-state`; `R restart`                                                                               | 0; one installation/audit/enabled baseline, generation 1; `REHEARSAL_BOOT_REPLAY unchanged=true`                                                                                                                                                             | PRACTICE-MODE PASS                                                   |
| 9                                   | Runbook's Node inventory over `backend/vercel.json`; `R probe`                                            | 0; ten schedule/path lines; `* * * * * GET /api/v1/internal/jobs/drain`; cron readiness up                                                                                                                                                                   | PASS for inventory/configuration only                                |
| 9, independent refusal              | `R scheduler-diagnostic`                                                                                  | 1; all ten paths `mapped=false`; `cron job drain refused: this BrightPath release is not authorized to run jobs in a restricted runtime`                                                                                                                     | BLOCKED (P4); no business job/context ran                            |
| 9, example contract                 | `node --test --test-concurrency=2 deploy/selfhost/tests/crontab-example.test.mjs`                         | 0; `ℹ pass 4`; `ℹ fail 0`; `ℹ skipped 0`                                                                                                                                                                                                                     | PASS, example only, not scheduler next-tick evidence                 |
| 10                                  | `R operator`, provider administrative API/password/TOTP ceremony                                          | 0; `REHEARSAL_OPERATOR provider-create status=200`; `REHEARSAL_OPERATOR provider-factor-verify status=200`; `REHEARSAL_OPERATOR provider-factor-readback status=200`                                                                                         | PASS                                                                 |
| 10                                  | `R operator`, repository protected CLI and readbacks                                                      | 0; `HOSTED_BOOTSTRAP_GRANTED grant_id=dd3819b7-429e-49e2-a879-64c883f66bd3`; two grants and two audit counts each 1; repeat CLI exit 1 `HOSTED_BOOTSTRAP_REFUSED`; `REHEARSAL_OPERATOR_REPEAT refused=true unchanged=true`                                   | PASS                                                                 |
| 11, first real operator login       | `R operator-login`                                                                                        | 1; `REHEARSAL_OPERATOR_HTTP method=POST path=/api/v1/auth/web-session/login status=429 code=AUTH.CEREMONY.BUDGET_EXHAUSTED`                                                                                                                                  | BLOCKED by runbook defect D3, then corrected                         |
| 11, configuration repair            | `R configure-policy`                                                                                      | 0; `REHEARSAL_PRACTICE_POLICY numeric_names=21`; `REHEARSAL_COMMAND action=configure-policy exit_code=0`                                                                                                                                                     | PASS for runbook configuration repair                                |
| 11, real login after repair         | `R operator-login`                                                                                        | 1; `REHEARSAL_OPERATOR_HTTP method=POST path=/api/v1/auth/web-session/login status=503 code=RELEASE_AUTHORITY_UNAVAILABLE`                                                                                                                                   | BLOCKED (P5/JWKS); no BFF cookie/session success claimed             |
| 11, independent identity diagnostic | `R identity-diagnostic`                                                                                   | 1; provider password 200/ES256, public JWKS 403, internal JWKS 200, backend verifier 401; exact receipts below                                                                                                                                               | BLOCKED (P5/JWKS)                                                    |
| 11, owner preview                   | `python3 scripts/sign-adr007-amendment-4.py show`                                                         | 0; `SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`                                                                                                                                                                      | PASS for non-signing preview only                                    |
| 11, control/session continuation    | Authenticated MFA/step-up and five real control operations                                                | NOT RUN; prior BFF sign-in refused; no provider factor id substituted for a BFF reference, no fake session authority                                                                                                                                         | BLOCKED                                                              |
| 12                                  | `R journey` includes credential-free provision probe                                                      | process 0; `REHEARSAL_HTTP path=/api/v1/platform/tenants/provision status=503 json=true state=none code=RELEASE_AUTHORITY_UNAVAILABLE`                                                                                                                       | BLOCKED; valid authenticated provision NOT RUN                       |
| 13                                  | `R journey` includes setup/accept refusal probes                                                          | process 0; both routes 404 `RELEASE.OPERATION.DISABLED`; no existing invitation to deliver or accept                                                                                                                                                         | BLOCKED; delivery branch P3 is source-bound, not a sent-mail attempt |
| 14, independent health              | `R probe`                                                                                                 | 0; `REHEARSAL_HTTP path=/api/v1/health/detailed status=200 json=true state=healthy code=none`                                                                                                                                                                | PASS for health, not school smoke                                    |
| 14, first-school smoke              | Administrator login, academic setup, class/learner/attendance writes and readback                         | NOT RUN; no school, invitation, administrator or authenticated session                                                                                                                                                                                       | BLOCKED / first school NOT REACHED                                   |
| 14, independent readback            | `R lifecycle-state`                                                                                       | 0; `REHEARSAL_LIFECYCLE {"schools" : 0, "committed_provisions" : 0, "invitations" : 0, "school_admin_grants" : 0, "verified_provider_factors" : 1, "active_bff_factor_bindings" : 0}`                                                                        | PASS for read-only absence measurement                               |
| 15                                  | Backup/restore/rollback                                                                                   | NOT RUN; runbook reserves separate restore authorization and actual target/offsite custody; no destructive restore                                                                                                                                           | BLOCKED / deployment-only                                            |
| 16                                  | `R down`                                                                                                  | 0; `REHEARSAL_CLEANUP containers=0`; `REHEARSAL_CLEANUP volumes=0`; `REHEARSAL_CLEANUP networks=0`; `REHEARSAL_PROTECTED_PROJECTS unchanged=true`                                                                                                            | PASS                                                                 |

The first background build invocation lacked the explicit `RUN` export and
returned `Error: Cannot find module '/rehearsal.mjs'`, exit 1. No build ran in
that invocation. It was corrected once using step 2's already documented
explicit export of the same directory; the subsequent real build passed. This
was an invocation mistake, not a product finding. No interrupted real build or
migration required replay; application migrations ran once without `--force`.

### Exact identity boundary receipts

From `R identity-diagnostic`, using real supported provider password issuance
and the built repository token verifier, with no public edge header:

```text
REHEARSAL_IDENTITY provider-password status=200
REHEARSAL_IDENTITY algorithm=ES256
REHEARSAL_IDENTITY jwks=public status=403
REHEARSAL_IDENTITY jwks=internal status=200
REHEARSAL_IDENTITY backend-verifier status=401
REHEARSAL_COMMAND action=identity-diagnostic exit_code=1
```

The BFF 503 is deliberately generic. It alone does not identify its cause. The
independent probe establishes that the real ES256 token cannot pass the built
verifier while its issuer's public JWKS is denied. No backend log or container
environment was dumped to manufacture a more specific BFF error.

### Durable baseline and operator receipts

`R boot-state` before and after same-receipt restart returned this identical
line, and `R restart` returned `REHEARSAL_BOOT_REPLAY unchanged=true`:

```text
REHEARSAL_BOOT_STATE {"installations" : 1, "bootstrap_audits" : 1, "enabled_baselines" : 1, "receipt_digest" : "sha256:867a7fae46c7b1afc456e1d831ad06a6376c301510aaf617a082f3cd9004f0d6", "generation" : 1}
```

The protected CLI's independent exact-subject readbacks, including after its
refused repeat, returned:

```text
REHEARSAL_OPERATOR_GRANTS {"operator" : 1, "release_owner" : 1, "operator_audits" : 1, "owner_audits" : 1}
REHEARSAL_OPERATOR_REPEAT refused=true unchanged=true
```

The provider factor was enrolled and verified through supported provider APIs
before those grants, not by writing auth tables. It is not an application MFA
factor binding and did not create a BFF session.

The step 10 SDK wrapper's `status=200` lines above were success markers derived
from `error === null`, NOT measured HTTP response statuses: the SDK result did
not expose a wire status there. They prove successful SDK outcomes and the
explicit factor/grant readbacks, not HTTP 200. D6 corrects the runbook wrapper
to emit `outcome=success`/`outcome=refused` without inventing a status. That
display-only correction was syntax-checked, not rerun against a second account.
In contrast, step 11's BFF and independent identity diagnostic use actual HTTP
response statuses and the repository verifier's actual exception status.

### Health and closed-journey diagnostics

The last `R probe` returned:

```text
REHEARSAL_HTTP path=/api/v1/health status=200 json=true state=ok code=none
REHEARSAL_HTTP path=/api/v1/health/detailed status=200 json=true state=healthy code=none
REHEARSAL_HTTP path=/rest/v1/ status=404 json=false state=none code=none
REHEARSAL_HTTP path=/auth/v1/admin/users status=403 json=false state=none code=none
```

Detailed health reported database, cache, artifact, cron and releaseAuthority
all `up`. Cron `up` is configuration readiness, not proof of a successful job;
P4 demonstrates the distinction. Version was `unknown`, provider `local`, not an
immutable served-commit assertion.

The last `R journey` sent no cookie or provider credential, with empty POST
bodies and proper same-origin request metadata. Elevation, MFA challenge/verify,
all five control routes and provisioning returned 503
`RELEASE_AUTHORITY_UNAVAILABLE`. Factor enrollment/discovery, setup and
invitation acceptance returned 404 `RELEASE.OPERATION.DISABLED`. The lookup used
the explicit unissued diagnostic intent, not a claimed admission receipt. These
are anonymous refusal probes, not valid authenticated operation attempts. No
post-login BFF enrollment was attempted because login never succeeded.

## GAP list

### (a) Runbook defects fixed here

- D1: the inherited migration prohibition described the earlier worker, not this
  authorized rehearsal. Step 5 now provides an exact own-container migration
  action with repeated empty-target measurement and no `--force`. Real replay
  applied 727 files successfully; fixture tests are not substituted.
- D2: the old materializer invoked a resolved Compose configuration dump,
  forbidden by this job. Appendix A now parses only the public YAML template
  through an already installed parser, interpolates generated own secrets
  privately, resolves bind paths, normalizes mounts/networks and excludes
  unrelated services. No dump/inspect/environment command is needed. The
  project/directory prefix is `bp-job-rehearsal2-`; all running host ports are
  excluded from allocation, and both protected name lists are compared at exit.
- D3: generated secrets were incorrectly treated as sufficient login policy. The
  materializer omitted six `AUTH_PASSWORD_LOGIN_*` settings plus ceremony
  budgets/lifetimes; missing policy intentionally produces the generic 429
  (`backend/src/auth-ceremonies/password-login-budget.helper.ts:68-119,223-228`).
  Appendix A now includes the numeric public-template policy (21 names), and
  provides a backend-only repair for an already allocated rehearsal. The next
  real BFF request progressed from 429 to the independent 503/JWKS blocker; this
  is configuration repair, not successful sign-in or a raised budget.
- D4: steps 8/10/11 lacked executable local commands for durable baseline
  readback/restart, the supported administrative provider bootstrap, protected
  CLI readback/refused repeat, and real same-origin BFF ingress. These are now
  explicit Appendix A actions, with private credential custody and a hard stop
  at actual refusals. Added independent JWKS, scheduler and lifecycle
  diagnostics before running them; none inserts activation, invitation, session,
  MFA-binding or grant rows by hand.
- D5: the old response-proof failure/fallback and unmigrated/P1/P2 status prose
  were stale. Removed the no-proof fallback and the false migration-scope
  limitation. V2 root generation succeeded with proof; the later ingress failure
  remains visible rather than declaring P1/P2's whole journey proved.
- D6: the provider SDK wrapper labeled a successful SDK result `status=200`
  although it did not observe the wire status. It now emits SDK outcomes only;
  this record explicitly qualifies the historical marker rather than passing it
  off as an HTTP receipt. Actual provider-factor and grant readbacks remain
  independent evidence of the administrative ceremony's effects.

### (b) PRODUCT defects / missing capabilities — 4 grouped gaps

#### P5/JWKS: asymmetric signing exists, but public verification is denied

- Sources: `deploy/selfhost/Caddyfile:89-95,107-118`;
  `backend/src/auth/supabase-jwks.helper.ts:98-106`;
  `backend/src/auth/bff-provider-exchange.helper.ts:130-166`.
- Actual request/refusal: the intended operator's real
  `POST /api/v1/auth/web-session/login` returned 503
  `RELEASE_AUTHORITY_UNAVAILABLE` after policy repair. Independent supported
  password issuance returned 200/ES256, while
  `GET /auth/v1/.well-known/jwks.json` at the configured public issuer returned
  403; the same private gateway path returned 200, and the real backend token
  verifier returned 401. Exact diagnostic receipts are above.
- Boundary: Caddy's earlier all-Auth client-address requirement intercepts the
  public JWKS GET before its explicitly allowed read matcher. The JWKS cache
  uses an ordinary public fetch, without an edge-authenticated address header.
  The signing/JWKS producer is not missing; this is a distinct remaining
  integration defect. A trusted hosted edge might supply the header, but that
  does not make this from-zero local vehicle work.
- Smallest closing change: admit the exact public GET JWKS route before the
  address-required matcher (keep password/admin/factor restrictions), or provide
  an explicitly reviewed server-only JWKS transport with unchanged issuer and
  key-validation boundaries. Add an empty-stack regression using a real ES256
  session and no forged client header; require verifier and BFF login 200. Do
  not select `dual` or expose the internal symmetric verifier set.

#### P7: initial provider TOTP enrollment is not a BFF factor bootstrap

- Sources: `backend/src/auth/web-ceremonies/mfa-binding.store.ts:75-83,97-132`;
  `backend/src/auth/web-ceremonies/mfa-ceremony.helper.ts:218-232`;
  `backend/src/release-authority/boot-policy-v2.helper.ts:57-61`; Amendment 4
  section 6 item 2 (enrollment remains outside the prerequisite class).
- Actual measurement: `R lifecycle-state` found one verified provider factor and
  zero active BFF bindings. Exact diagnostic requests
  `POST /api/v1/auth/web-session/mfa/enroll` and
  `GET /api/v1/auth/web-session/mfa/factors` each returned 404
  `RELEASE.OPERATION.DISABLED` without a session. Authenticated behavior is NOT
  RUN because P5/JWKS stopped login; these requests alone do not prove an
  authenticated denial.
- Missing capability/source-bound consequence: BFF discovery and challenge use
  the application binding UUID, not the provider's factor id. Administrative
  provider enrollment does not create that session-bound binding; the protected
  operator CLI creates grants, not MFA bindings. The empty baseline permits only
  login/refresh/logout, while the prerequisite class excludes enrollment. Thus
  the runbook's provider enrollment prerequisite does not yet supply the BFF
  `factor_ref` needed by the next step. No fabricated binding was installed.
- Smallest closing change: decide and implement a supported, narrowly authorized
  first-operator provider-to-BFF binding ceremony, or an explicitly approved
  enrollment/profile bootstrap that avoids the circular prerequisite. Preserve
  provider proof, server principal/session binding, one-use semantics and the
  enrollment exclusion until its authority is decided. Require a from-zero
  authenticated HTTP proof of factor discovery, MFA and operation-bound step-up;
  do not close this from anonymous 404s or a test-inserted binding.

#### P3: administrator invitation delivery remains unconfigured

- Sources:
  `backend/src/identity/invitation-setup-link-delivery.adapter.ts:132-141`;
  `backend/src/identity/identity-invitation.ports.ts:56-60`.
- Exact reached requests/refusals: credential-free
  `POST /api/v1/auth/web-session/setup/complete` and
  `POST /api/v1/identity/invitations/accept` each returned 404
  `RELEASE.OPERATION.DISABLED`. `R lifecycle-state` read zero invitations and
  zero school-administrator grants. A real invitation/delivery request was NOT
  RUN: provisioning was not reached. Do not mislabel the HTTP 404 as an observed
  mail-send failure or claim an observed `INVITATION_UNUSABLE`.
- Source-bound missing capability: every release-restricted runtime, including
  practice, selects `UNCONFIGURED_INVITATION_PORTS.deliver`, which resolves
  `failed`. Changing SMTP settings cannot change that branch. Setup/acceptance
  also need their own legitimate signed-profile admission.
- Smallest closing change: the owner's pending delivery decision must name the
  admitted production/practice delivery authority and custody; then bind the
  existing single email operation in restricted mode with actual delivery and
  refusal evidence. Rehearse the existing provisioning invitation through
  delivery, setup, acceptance and school-scoped grant readback. No captured
  token, public signup, second invitation or SQL administrator is a substitute.

#### P4: example schedules are complete, executable restricted cron is not

- Sources: `backend/src/cli/cron-jobs.ts:29-82`;
  `backend/src/cli/run-cron.ts:41-51`; typed catalogue
  `backend/src/release-catalogue/release-catalogue.entries.ts` (measured from
  the compiled image by `R scheduler-diagnostic`).
- Exact request/refusal: `node dist/cli/run-cron.js drain` in this own
  production-mode backend returned exit 1 and
  `cron job drain refused: this BrightPath release is not authorized to run jobs in a restricted runtime`.
  Each of the ten registry HTTP bindings measured `mapped=false`, including
  `GET /api/v1/internal/jobs/drain`; no mutating HTTP cron was sent.
- Smallest closing change: add the reviewed exact scheduled-operation catalogue
  contracts and enforce their signed runtime admission in CLI as well as HTTP,
  instead of unconditional restricted-CLI refusal. Preserve credential,
  idempotency/effect, scope and audit boundaries. Then exercise each admitted
  job on an own target and collect bounded business/next-tick outcomes. The
  crontab example contract already passed 4 tests; do not reopen that fixed
  inventory or call its test a successful scheduler execution.

P1's practice v2 installation and P6's proof-producing root path were observed
working here. P2's bindings are built, and anonymous control requests reach
registered refusals, but no authenticated guard/step-up success was observed.
This record does not close P2's whole authenticated journey from source alone.
The absent authenticated full-school driver is a remaining runbook continuation
limitation, not evidence that class/learner/attendance implementations failed.

### (c) OWNER ONLY — 6 grouped reserved acts, no SIGN executed

`SIGN` is the runbook step 7 human-only OpenSSL function. `PUBLIC` names the
reviewed external public directory, never a repository receipt destination.

| ID  | Reserved act                                                              | Exact show then human SIGN boundary                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O1  | Root/online key custody and independent protected target/pin installation | Offline owner custody and approved deployment runner; not a signature command and never an agent operation. O2/O3/O5/O6 are its separately reviewed payload signatures.                                                                                                                                                                                                                                                             |
| O2  | Boot-installation receipt                                                 | `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.payload"` then `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/boot-receipt.payload" "$PUBLIC/boot-receipt.signature"`                                                                                                                                                                                                                                               |
| O3  | Artifact manifest                                                         | `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/artifact-manifest.payload"` then `SIGN "$OWNER_ARTIFACT_KEY_FILE" "$PUBLIC/artifact-manifest.payload" "$PUBLIC/artifact-manifest.signature"`                                                                                                                                                                                                                            |
| O4  | Amendment 4 acceptance                                                    | `python3 scripts/sign-adr007-amendment-4.py show` then `python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers '<absolute-owner-allowed-signers-path>'`; only show ran                                                                                                                                                                                                                                                   |
| O5  | Baseline and school profiles                                              | `node backend/scripts/hosted-release-root.mjs show-profile "$PUBLIC/baseline-profile.body.json"` then `SIGN "$OWNER_PROFILE_KEY_FILE" "$PUBLIC/baseline-profile.payload" "$PUBLIC/baseline-profile.signature"`; separately `node backend/scripts/hosted-release-root.mjs show-profile "$PUBLIC/school-profile.body.json"` then `SIGN "$OWNER_PROFILE_KEY_FILE" "$PUBLIC/school-profile.payload" "$PUBLIC/school-profile.signature"` |
| O6  | Each exact WIDEN transition                                               | `node backend/scripts/hosted-release-root.mjs show-widen "$PUBLIC/school-widen.body.json"` then `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/school-widen.payload" "$PUBLIC/school-widen.signature"`; repeat with the separately reviewed baseline stage/enable payload names as applicable, never reuse a receipt                                                                                                                         |

For O5/O6, preparation must already have created the payload; otherwise use the
runbook's optional exclusive output argument and compare the shown digest.
Assemble each signature with step 7's `envelope` command and correct key id.
Practice-generated signatures do not fulfill any real owner act. The preview's
amendment hash was
`sha256:490f481338c2bd51e0b8c6f4766ea643cce4beb6eeae40e3d3b70323057d1ff9`; no
actual owner receipt file was read or written.

### (d) DEPLOYMENT ONLY

Real hosted account/project/region and approved destination; actual TLS/DNS and
trusted-edge address evidence; sender verification and real delivery authority;
protected secret/pin installation and real signatures; scheduler installation,
per-job next tick and alerts; independent backup destination/key custody,
measured encrypted backup/restore and full school smoke after restore; governed
rollout/rollback and exact served artifact identity. None was performed against
a real account. Step 15's restore was not authorized as an extra container
project in this rehearsal, and no such project was created.

## Verification and completion boundary

The approved outcome remains the owner's working first-school smoke, not a
health check. Amendment 4 requires a real session and operation-bound MFA; the
task forbids replacing missing product authority with SQL or test sources. The
independent from-zero experiment falsified the assumption that asymmetric signer
wiring plus healthy v2 boot suffices for BFF ingress. Product fixes are outside
this documentation job; the exact source/request/refusal/closing change for each
gap is above. Cleanup is the containment/reversal action actually run.

Independent checks executed in this session:

| Command                                                                                 | Observed result                                                                                                                               |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `node --test --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs`           | exit 0; `ℹ pass 9`; `ℹ fail 0`; `ℹ skipped 0`; in-process fixture, not the own stack                                                          |
| `node --test --test-concurrency=2 deploy/selfhost/tests/crontab-example.test.mjs`       | exit 0; `ℹ pass 4`; `ℹ fail 0`; `ℹ skipped 0`                                                                                                 |
| `node scripts/check-spec-traceability.mjs`                                              | exit 0; `spec traceability: 466 clauses, 107 gates, 451 mechanical, 13 PROCESS, 0 UNENFORCED, 464 falsifiable / 0 not, 464 justified`; `PASS` |
| `node scripts/check-third-party-source-text.mjs` before adding this record to the index | exit 0; `PASS: no third-party source text in 1294 tracked Markdown files (floor 200); no reference names in tracked text or paths`            |
| `npx prettier --check docs/deployment/HOSTED_RUNBOOK.md` before formatting              | exit 1; `[warn] Code style issues found in the above file. Run Prettier with --write to fix.`; final authored-diff check is separate          |
| `git diff --check` before record addition                                               | exit 0, no output; final check is separate                                                                                                    |
| `gitleaks detect --log-opts="09ca2bc2ec..HEAD" --redact --no-banner` before commit      | exit 0; `1:46PM INF no leaks found`; zero-commit range, not the final committed-range scan                                                    |

Final formatting, staged-corpus guard, exact diff review and post-commit secret
scan are retained in the worker command log/final report rather than predeclared
passing here. No full suite or canonical backend battery was run; this job
changed documentation only. No test assertion, floor, ratchet, existing
migration or product source was changed. The branch receives one ordinary
documentation commit, never amend or push. Private artifacts remain external for
owner disposal; all own containers, volumes and networks were measured absent,
and both protected projects' before/after running name lists matched exactly.

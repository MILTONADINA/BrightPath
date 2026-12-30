# Hosted runbook rehearsal — 2026-12-10, third attempt

HOSTED RUNBOOK: rehearsed to step 11 of 16, first school not reached, 3 product
gaps, 6 owner-only acts

Status: PARTIAL / BLOCKED at real operator BFF sign-in. P5b public JWKS
verification and P7's protected factor bootstrap were observed on the fresh
stack. Neither establishes a working BFF session or live step-up. The next
observed blocker is the release gate's classification of the real login's
passthrough response as raw output. No authenticated control act, provisioning,
invitation, administrator sign-in or school smoke succeeded.

## Inputs, authority and containment

- Procedure: [HOSTED_RUNBOOK.md](../deployment/HOSTED_RUNBOOK.md), including
  Appendix A. Runbook defects were repaired before using the corresponding
  commands; product source, scripts and existing migrations were not edited.
- `git rev-parse HEAD`, exit 0: `ac39ce61556201f3dc5993384c0bdb3c313bf428`.
  `git branch --show-current`, exit 0: `fix/rehearsal3-20261210`. Initial
  `git status --short`, exit 0, had no output.
- `date -u '+%Y-%m-%dT%H:%M:%SZ'`, exit 0: `2026-12-10T21:40:47Z`.
- `docker info --format '{{.ServerVersion}}'`, `docker compose version`,
  `node --version`, `pnpm --version`, all exit 0: `29.10.1`,
  `Docker Compose version v5.8.1`, `v26.14.0`, `9.15.4` respectively.
- Private directory:
  `/Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal3-yEW5LA/`.
  Only this throwaway database's migration replay was authorized. No shared
  stack start/reset, seed, manual application write, hosted write or owner
  signature was performed.
- `R init` returned:
  `REHEARSAL_INITIALIZED project=bp-job-rehearsal3-yew5la proxy=127.0.0.1:63928 storage=127.0.0.1:63929 secrets=not-printed`.
  Own volumes: `bp-job-rehearsal3-yew5la_db-data`,
  `bp-job-rehearsal3-yew5la_db-config`, `bp-job-rehearsal3-yew5la_storage-data`.
- Image: `bp-job-rehearsal3-yew5la:candidate`. Build output:
  `#23 exporting manifest list sha256:c818646bb8588faae761ebc43f1ec68532316af0ac037b756129d752cdd2a4d2 done`.
  Compilation output:
  `#16 178.8 PASS: backend build artifact is complete (7916 source modules, 7916 emitted modules, 29057 local edges)`.
  Build used `nice -n 10`; provider-core preparation overlapped the image build.
  Root measurement and backend startup waited for its successful export.
- Practice signers were generated in memory by the repository generator and
  discarded; generated credentials and signed practice artifacts stayed in the
  private external directory. No real owner key, signature or receipt was read.
  No private artifact is copied into this record.

`R <action>` in this record means the exact repository-root command:

```sh
export RUN=/Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal3-yEW5LA
node "$RUN/rehearsal.mjs" "$RUN" <action>
```

Appendix A was materialized with the file tool. Its child-command recorder
retains redacted outputs/exits in external `commands.jsonl`; HTTP and SDK
receipts also appear in this session's command output. SDK outcomes are not
invented HTTP statuses. Process exit 0 on a refusal-discovery action means its
requests completed, not that the business operation succeeded.

## Sixteen-step observed execution table

| Step                     | Command actually executed                                                                          | Exit; proving output                                                                                                                                                                                                                                         | Disposition                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 1                        | Git/date/version commands above                                                                    | 0; exact source, date and versions above                                                                                                                                                                                                                     | PASS                                                                |
| 2                        | Runbook `mktemp -d .../bp-job-rehearsal3-XXXXXX`; `chmod 700`; file-tool materialization; `R init` | 0; exact `REHEARSAL_INITIALIZED` line above                                                                                                                                                                                                                  | PASS                                                                |
| 3                        | `R build`                                                                                          | 0; `REHEARSAL_COMMAND action=build exit_code=0`; measured image export above                                                                                                                                                                                 | PASS                                                                |
| 3, portal                | Portal build and mount                                                                             | NOT RUN; dependent administrator journey blocked                                                                                                                                                                                                             | BLOCKED; empty mount never presented as a working portal            |
| 4                        | `R core`                                                                                           | 0; `REHEARSAL_COMMAND action=core exit_code=0`; all five core services reported Healthy                                                                                                                                                                      | PASS                                                                |
| 5                        | `R db`; `R migrate`                                                                                | 0; `REHEARSAL_DATABASE application_tables=0`; `2026-12-10T21:45:21Z applied 728 migration(s) from /Users/milto/Projects/BrightPath-runtime/work/w-rehearsal3-1210/deploy/selfhost/../../supabase/migrations`; `REHEARSAL_COMMAND action=migrate exit_code=0` | PASS                                                                |
| 6                        | `R buckets`, two supported API runs                                                                | 0; `PASS bootstrap: buckets=7 created=7 probes=21`; `PASS bootstrap: buckets=7 created=0 probes=21`                                                                                                                                                          | PASS                                                                |
| 7                        | `R root`; `R install-root`                                                                         | 0; `practice release root written: /out/root files=36`; `REHEARSAL_ALLOWLIST entries=80`; `REHEARSAL_ROOT_CONFIGURED practice=true activation=false`                                                                                                         | PRACTICE-MODE PASS                                                  |
| 8                        | `R backend`; `R probe`                                                                             | 0; `REHEARSAL_COMMAND action=backend exit_code=0`; both health requests HTTP 200, detailed healthy                                                                                                                                                           | PRACTICE-MODE PASS                                                  |
| 8                        | `R boot-state`; `R restart`                                                                        | 0; one installation, bootstrap audit and enabled baseline; `REHEARSAL_BOOT_REPLAY unchanged=true`                                                                                                                                                            | PRACTICE-MODE PASS                                                  |
| 9                        | `R scheduler-diagnostic`                                                                           | 1; all ten paths `mapped=false`; `cron job drain refused: this BrightPath release is not authorized to run jobs in a restricted runtime`                                                                                                                     | BLOCKED, P4; no scheduled business work invoked                     |
| 9, inventory             | Runbook Node inventory command; then file-tool read of public schedule configuration               | Node command NOT EXECUTED by tool policy: `BrightPath worker rule: "vercel action" is forbidden. Find another way or report blocked.`; file read succeeded                                                                                                   | Inventory read only; no hosted action attempted                     |
| 9, example               | `node --test --test-concurrency=2 deploy/selfhost/tests/crontab-example.test.mjs`                  | 0; `ℹ pass 4`; `ℹ fail 0`; `ℹ skipped 0`                                                                                                                                                                                                                     | PASS for inventory example only, not scheduler execution            |
| 10, provider             | `R operator`, administrative account creation, password and TOTP enrollment/verification/readback  | 0; `REHEARSAL_OPERATOR provider-create outcome=success`; `REHEARSAL_OPERATOR provider-factor-verify outcome=success`; `REHEARSAL_OPERATOR provider-factor-readback outcome=success`                                                                          | PASS, SDK outcomes                                                  |
| 10, application          | `R operator`, protected CLI/readback/refused repeat                                                | 0; `HOSTED_BOOTSTRAP_GRANTED grant_id=fd8b2f6a-cb1c-4120-955b-07d1722a01ee`; `HOSTED_BOOTSTRAP_FACTOR_BOUND binding_id=1a1359d4-5729-4a55-8030-ae8d0eb86696`; counts below; repeat CLI exit 1 `HOSTED_BOOTSTRAP_REFUSED`                                     | PASS for two grants, bootstrap binding and three audit facts        |
| 11, policy               | `R configure-policy`, before first BFF sign-in                                                     | 0; `REHEARSAL_PRACTICE_POLICY numeric_names=21`; `REHEARSAL_COMMAND action=configure-policy exit_code=0`                                                                                                                                                     | PASS for configuration; no budget increase to mask exhaustion       |
| 11, real sign-in         | `R operator-login`                                                                                 | 1; `REHEARSAL_OPERATOR_HTTP method=POST path=/api/v1/auth/web-session/login status=503 code=RELEASE_AUTHORITY_UNAVAILABLE`                                                                                                                                   | BLOCKED, P8                                                         |
| 11, identity             | `R identity-diagnostic`                                                                            | 0; password 200/ES256, public/internal JWKS 200, backend verifier 200; exact receipts below                                                                                                                                                                  | PASS for identity verification only                                 |
| 11, denial diagnosis     | `R login-diagnostic`, corrected recorder                                                           | 1; `REHEARSAL_LOGIN_SIGNAL release_authority_denied_total{reason=RAW_RESPONSE_ADAPTER_NOT_INSTALLED}`; `REHEARSAL_ATTACH_CLIENT stopped=true`                                                                                                                | BLOCKED, same real login refusal; no alternate backend or authority |
| 11, owner preview        | `python3 scripts/sign-adr007-amendment-4.py show`                                                  | 2; `REFUSING: amendment bytes differ from the reviewed digest; a new review is required`                                                                                                                                                                     | BLOCKED, O4; no SIGN attempted                                      |
| 11, dependent control    | `operator-step-up`, MFA, artifact/profile admission, transitions/recovery/lookup                   | NOT RUN after failed real sign-in; shell `&&` stopped before `operator-step-up`                                                                                                                                                                              | BLOCKED; no purported authenticated control attempt                 |
| 12                       | Valid authenticated first-school provisioning                                                      | NOT RUN, requires step 11; anonymous independent route refusal below                                                                                                                                                                                         | BLOCKED; no tenant/school created                                   |
| 13                       | Existing invitation delivery, setup, acceptance and administrator sign-in                          | NOT RUN, no provisioned invitation; independent empty setup/accept probes each 404 `RELEASE.OPERATION.DISABLED`                                                                                                                                              | BLOCKED; P3 remains source-bound, not an observed mail-send attempt |
| 14, independent          | `R probe`; `R journey`; `R lifecycle-state`; `R boot-state`                                        | 0; health 200/healthy; zero school/session/elevation counts, exact receipts below                                                                                                                                                                            | PASS for independent measurements, NOT school smoke                 |
| 14, acceptance           | Administrator/academic setup/class/learner/attendance write and readback                           | NOT RUN; no administrator session or school                                                                                                                                                                                                                  | BLOCKED; first school NOT REACHED                                   |
| 15                       | Backup/restore/rollback                                                                            | NOT RUN; separate authorization and actual target/custody reserved by runbook                                                                                                                                                                                | BLOCKED / deployment-only                                           |
| 16, own resources        | `R down`                                                                                           | Compose down 0; `REHEARSAL_CLEANUP containers=0`; `REHEARSAL_CLEANUP volumes=0`; `REHEARSAL_CLEANUP networks=0`                                                                                                                                              | PASS for own project removal                                        |
| 16, protected comparison | Same `R down`                                                                                      | Outer action 1; `REHEARSAL_PROTECTED_PROJECTS unchanged=false`; added names below                                                                                                                                                                            | BLOCKED for protected-project invariance; no repair attempted       |

The first live-denial recorder captured the same P8 signal, but its attach
client did not exit after SIGTERM. The tool reported
`[Command timed out after 90s]`, exit 124. `ps -p 82397 -o pid=,comm=` then
returned exit 1 with no process. The runbook recorder was repaired to terminate
only its recorded attach client with SIGKILL, with its close listener installed
first. It was rerun once: recorded PID 90887, login refusal exit 1, and
`REHEARSAL_ATTACH_CLIENT stopped=true`. No server was killed/restarted for this
diagnostic. The application build and migration replay were not retried. A
partial file-tool extraction of the growing Appendix A initially failed
`node --check` with `SyntaxError: Unexpected end of input`; reading its
remaining page corrected the external copy before execution. That was
materialization failure, not product behavior.

### Exact baseline, operator and lifecycle readbacks

`R boot-state` before/after same-receipt restart and at the end:

```text
REHEARSAL_BOOT_STATE {"installations" : 1, "bootstrap_audits" : 1, "enabled_baselines" : 1, "receipt_digest" : "sha256:99aa9a66fd9755c548eeb62ca24e23261e64828d08e0a352183474e103c00a64", "generation" : 1}
REHEARSAL_BOOT_REPLAY unchanged=true
```

`R operator`, before and after the protected CLI's refused repeat:

```text
REHEARSAL_OPERATOR_GRANTS {"operator" : 1, "release_owner" : 1, "operator_audits" : 1, "owner_audits" : 1, "bootstrap_bindings" : 1, "binding_audits" : 1}
REHEARSAL_OPERATOR_REPEAT refused=true unchanged=true
```

`R lifecycle-state` at the end:

```text
REHEARSAL_LIFECYCLE {"schools" : 0, "committed_provisions" : 0, "invitations" : 0, "school_admin_grants" : 0, "verified_provider_factors" : 1, "active_bff_factor_bindings" : 1, "bff_sessions" : 0, "release_control_elevations" : 0}
```

These measure P7's new application binding through the actual CLI and live
provider prerequisite, unlike the prior record's zero bindings. They do not
prove a live BFF step-up or replace P7's separate atomicity/concurrency battery,
which was NOT RUN here.

### Identity and health receipts

`R identity-diagnostic` used supported provider password issuance and the exact
image's real verifier; the public JWKS GET carried no fabricated edge address:

```text
REHEARSAL_IDENTITY provider-password status=200
REHEARSAL_IDENTITY algorithm=ES256
REHEARSAL_IDENTITY jwks=public status=200
REHEARSAL_IDENTITY jwks=internal status=200
REHEARSAL_IDENTITY backend-verifier status=200
REHEARSAL_COMMAND action=identity-diagnostic exit_code=0
```

The separate diagnostic is not evidence that the refused BFF request itself
reached provider verification. Its live release-denial signal instead locates
that request before its handler.

Final `R probe`:

```text
REHEARSAL_HTTP path=/api/v1/health status=200 json=true state=ok code=none
REHEARSAL_HTTP path=/api/v1/health/detailed status=200 json=true state=healthy code=none
REHEARSAL_HTTP path=/rest/v1/ status=404 json=false state=none code=none
REHEARSAL_HTTP path=/auth/v1/admin/users status=403 json=false state=none code=none
```

Detailed health reported database, cache, artifact, cron and releaseAuthority
all `up`. Its version was `unknown`; this is not served-commit evidence. Cron
readiness is not an actual successful job.

### HTTP request disposition after the attempted sign-in

There were NO requests after a successful sign-in: no such sign-in occurred. No
cookie flags, CSRF, factor-discovery success or authenticated requests are
invented. Every actual BFF login attempt used POST
`/api/v1/auth/web-session/login`, returned 503 `RELEASE_AUTHORITY_UNAVAILABLE`,
and emitted no session success receipt.

The later `R journey` was explicitly anonymous, same-origin, empty-body refusal
discovery. It measured these method/path/status/code combinations, not live
operation-bound attempts:

| Method | Path                                                          | HTTP | Code                            |
| ------ | ------------------------------------------------------------- | ---- | ------------------------------- |
| POST   | `/api/v1/auth/web-session/login`                              | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/auth/web-session/elevate`                            | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/auth/web-session/mfa/enroll`                         | 404  | `RELEASE.OPERATION.DISABLED`    |
| GET    | `/api/v1/auth/web-session/mfa/factors`                        | 404  | `RELEASE.OPERATION.DISABLED`    |
| POST   | `/api/v1/auth/web-session/mfa/challenge`                      | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/auth/web-session/mfa/verify`                         | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/release-authority/manifests/admit-artifact`          | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/release-authority/manifests/admit-profile`           | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/release-authority/manifests/transitions`             | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/release-authority/manifests/recover`                 | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| GET    | `/api/v1/release-authority/intents/rehearsal-unissued-intent` | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/platform/tenants/provision`                          | 503  | `RELEASE_AUTHORITY_UNAVAILABLE` |
| POST   | `/api/v1/auth/web-session/setup/complete`                     | 404  | `RELEASE.OPERATION.DISABLED`    |
| POST   | `/api/v1/identity/invitations/accept`                         | 404  | `RELEASE.OPERATION.DISABLED`    |

### Cleanup qualification

Compose reported a jobs-extension warning containing
`the engine's jobs extension is enabled but not ready`, but its down command
exited 0 and all three exact-project resource enumerations exited 0 with counts
zero. No global prune or protected-project command was executed.

The before/after running-name comparison did NOT pass. A file-tool comparison of
the recorded `containers-before.log` and `containers-after.log` returned:

```text
REHEARSAL_PROTECTED_DIFF added=bp-v1b-20261127-backend-1,bp-v1b-20261127-caddy-1,bp-v1b-20261127-mailpit-1,bp-v1b-20261127-meilisearch-1 removed=none
```

The first protected project's names matched; the second gained those four names.
The comparison cannot prove who started them. This worker's commands selected
only its own project; nevertheless, "both protected projects unchanged" is NOT
VERIFIED and must not be reported as true. No attempt was made to stop the added
services or alter a snapshot to produce a pass.

## GAP list

### (a) Runbook defects fixed here

- D1: the allocation path, expected project prefix, scope validator and
  migration authorization still named rehearsal 2. Updated all to this
  authorized `bp-job-rehearsal3-` target before initialization.
- D2: step 10's prose required the provider factor id, but Appendix A omitted
  `--provider-factor-id` from the protected CLI. Added the actual provider
  enrollment result, plus readbacks for the matching ACTIVE BOOTSTRAP binding
  and its audit fact. Both the first success and unchanged refused repeat were
  observed. The returned application binding id is saved externally for
  subsequent step-up; no database binding is fabricated.
- D3: step 11 still assumed factor discovery/enrollment must bootstrap the first
  reference. The protected CLI now supplies it. Removed the unnecessary browser
  enrollment attempt, documented discovery/status as separately gated
  diagnostics, and added a source-bound operation-binding/elevation
  continuation. That new continuation is syntax-checked ONLY, NOT RUN because
  login failed; it is not advertised as a complete control or school-smoke
  runner.
- D4: made `configure-policy` explicit before the first BFF sign-in. Twenty-one
  numeric public-fixture policy names were measured before that attempt; no 429
  was encountered or fixed by raising a limit in this rehearsal.
- D5: public identity verification now succeeds, so the old diagnostic alone
  cannot explain the generic BFF 503. Added a live, memory-filtered denial-token
  recorder for the same real HTTP request. Its initial client-stop timeout was
  repaired and the one rerun completed with only its recorded attach PID
  terminated. Raw logs and environment are never emitted or retained.
- D6: updated the latest-record link and the actual first failure, removed the
  stale no-migration-scope paragraph, added session/elevation absence counts,
  and documented a failed protected-name comparison as unverifiable rather than
  permission to alter another project.

### (b) PRODUCT defects / missing capabilities — 3 grouped gaps

#### P8 — passthrough BFF login is rejected as unadapted raw output

- Exact valid request/refusal: real operator password,
  `POST /api/v1/auth/web-session/login`, same-origin Origin/Fetch Metadata, HTTP
  503 `RELEASE_AUTHORITY_UNAVAILABLE`, repeated by the live diagnostic. Exact
  server signal:
  `REHEARSAL_LOGIN_SIGNAL release_authority_denied_total{reason=RAW_RESPONSE_ADAPTER_NOT_INSTALLED}`.
  Identity diagnostic is independently all 200; the enabled baseline remains
  installed at generation 1. No BFF session/elevation row exists.
- Sources: `backend/src/auth/bff-web-session.controller.ts:95-99` uses
  `@Res({ passthrough: true })`;
  `backend/src/release-authority/release-authority-gate.helper.ts:40-57`
  classifies every RESPONSE/NEXT parameter as raw without checking passthrough;
  `release-authority-gate.service.ts:98-115` passes that classification into
  stage-two admission; `release-authority-decision.helper.ts:124-134` rejects
  it. Even correcting that site alone is insufficient:
  `release-authority-fence.interceptor.ts:53-60` repeats the raw check and
  refuses `RAW_RESPONSE_UNFENCED` before the handler.
- Smallest closing change: provide a narrowly reviewed, measured BFF response
  adapter or correctly distinguish framework-serialized passthrough responses
  from handler-owned raw output at BOTH checks. Preserve the declared JSON byte
  bound, credential opacity, cookie/CSRF contract, pre-first-byte fence and the
  refusal of actual raw/streaming output. Include login/refresh/logout and the
  passthrough elevation/MFA sibling paths; do not simply delete either refusal.
- Proof required: exact production-mode empty-stack HTTP through the real
  controller to an opaque cookie/CSRF response, then a real live-code,
  operation-bound step-up and control/provisioning continuation. Regression must
  exercise the actual decorated controller, not a lookalike stub:
  `practice-production-signin.repo-contract.test.ts:46-59,250-255` currently
  demonstrates admission with a stub lacking `@Res`, not this failing shape.
- Further source-bound continuation risk, NOT an additional observed
  authenticated failure: `release-authority-decision.helper.ts:88-94,153-170`
  still requires manifest-enabled ingress, while
  `boot-policy-v2.helper.ts:57-100` declares the closed authenticated
  prerequisite class. Rehearse that boundary after P8; do not infer the live
  prerequisite path works from catalogue/boot declarations or the anonymous
  refusal probes. No product fix was attempted in this docs-only job.

#### P3 — restricted administrator invitation delivery remains unconfigured

- Sources:
  `backend/src/identity/invitation-setup-link-delivery.adapter.ts:132-141`
  chooses the unconfigured port in every release-restricted runtime, including
  practice; `identity-invitation.ports.ts:56-60` returns `failed`.
- Exact reached requests/refusals: anonymous
  `POST /api/v1/auth/web-session/setup/complete` and
  `POST /api/v1/identity/invitations/accept`, each HTTP 404
  `RELEASE.OPERATION.DISABLED`. Readback found zero invitations and zero
  school-administrator grants. A valid invitation/delivery request was NOT RUN
  because provisioning was not reached. No `INVITATION_UNUSABLE` or failed
  email-send event is claimed as observed.
- Smallest closing change: obtain the pending owner decision on restricted-mode
  delivery authority/custody, then bind the approved single email operation and
  prove delivery/refusal through the existing provisioning invitation.
  Separately admit setup/accept with the legitimate signed profile and read back
  the leaf administrator grant. Changing SMTP configuration alone does not
  change this branch. Never capture an invitation, enable signup or insert an
  administrator.

#### P4 — schedule example exists; restricted scheduled execution still refuses

- Sources: `backend/src/cli/run-cron.ts:41-51`,
  `backend/src/cli/cron-jobs.ts:29-82` and the exact image's measured typed
  catalogue (`R scheduler-diagnostic`).
- Actual command/refusal: `node dist/cli/run-cron.js drain`, exit 1,
  `cron job drain refused: this BrightPath release is not authorized to run jobs in a restricted runtime`.
  All ten registry routes measured `mapped=false`, including
  `GET /api/v1/internal/jobs/drain`. No mutating cron request was sent.
- Smallest closing change: reviewed exact catalogue/effect/scope/idempotency
  contracts and signed runtime admission for the scheduler's CLI AND HTTP
  boundaries, then bounded business outcomes for each admitted job. Preserve
  scheduler credential/audit and deny-by-default behavior. The example's four
  tests pass; that inventory fix is not the missing job execution proof.

P5b's public verification transport and P7's bootstrap binding are positively
measured above. P7's end-to-end live step-up remains blocked by P8; P2's whole
authenticated control journey remains unproved. There is no observed
class/learner/attendance implementation failure: their prerequisites were never
reached. No successful full-school driver exists in this rehearsal.

### (c) OWNER ONLY — 6 grouped acts, no SIGN executed

`PUBLIC` is an external reviewed public directory. `SIGN` is step 7's human-only
function. Preparation must already have produced each payload; otherwise use the
show command's exclusive output argument, then compare its
`PUBLIC_SIGNING_PAYLOAD_DIGEST=sha256:<hex>`. Never write a receipt in the repo.

| ID  | Reserved act                                                                          | Exact show then human SIGN boundary                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O1  | Real root/online key custody, exact target and independent protected pin installation | Not a signature command; owner custody and approved deployment runner. Payload acts are separately O2/O3/O5/O6.                                                                                                                                                                                                                                                                                                                     |
| O2  | Boot-installation receipt                                                             | `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.payload"` then `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/boot-receipt.payload" "$PUBLIC/boot-receipt.signature"`                                                                                                                                                                                                                                               |
| O3  | Artifact manifest                                                                     | `node backend/scripts/hosted-release-root.mjs show "$PUBLIC/artifact-manifest.payload"` then `SIGN "$OWNER_ARTIFACT_KEY_FILE" "$PUBLIC/artifact-manifest.payload" "$PUBLIC/artifact-manifest.signature"`                                                                                                                                                                                                                            |
| O4  | Amendment 4 review and acceptance                                                     | `python3 scripts/sign-adr007-amendment-4.py show` then, only after reviewed pin reconciliation, `python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers '<absolute-owner-allowed-signers-path>'`                                                                                                                                                                                                                         |
| O5  | Baseline and school profiles                                                          | `node backend/scripts/hosted-release-root.mjs show-profile "$PUBLIC/baseline-profile.body.json"` then `SIGN "$OWNER_PROFILE_KEY_FILE" "$PUBLIC/baseline-profile.payload" "$PUBLIC/baseline-profile.signature"`; separately `node backend/scripts/hosted-release-root.mjs show-profile "$PUBLIC/school-profile.body.json"` then `SIGN "$OWNER_PROFILE_KEY_FILE" "$PUBLIC/school-profile.payload" "$PUBLIC/school-profile.signature"` |
| O6  | Each exact WIDEN transition                                                           | `node backend/scripts/hosted-release-root.mjs show-widen "$PUBLIC/school-widen.body.json"` then `SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/school-widen.payload" "$PUBLIC/school-widen.signature"`; repeat separately for reviewed baseline stage/enable payloads when applicable                                                                                                                                                        |

The amendment's measured public text digest is
`sha256:7766c2048ea19db5bc45ade4dc6e1b676cd177fda2a8ca7de3797f8570e89da5`. The
unchanged show workflow refused the updated bytes; no worker refreshed its pin
or opened an owner signing configuration/allowlist. Practice bypasses only that
acceptance prerequisite on its verified marked target. It does not bypass P8,
create a session, deliver an invitation or satisfy any real owner act.

### (d) Deployment-only and independent operational limitations

Real hosted account/approved destination/region, actual DNS/TLS and trusted-edge
address provenance, sender verification and delivery custody, independent
protected pin installation, real signatures, scheduler installation/next ticks,
independent encrypted backups/key custody, measured restore/RPO/RTO and school
smoke after restore, governed rollout/rollback and served-artifact identity are
NOT RUN here. Step 15 reserves separate authorization. No real hosted account or
additional restore project was used.

The protected-project running-name comparison failed as recorded above; its
cause cannot be assigned from the snapshots. The own project's resource absence
is independently verified, but the separate unchanged-project criterion is not.

## Verification and completion boundary

The approved outcome is a working first school, not a healthy container. The
empty-stack experiment invalidates the assumption that public ES256 discovery
and a protected factor binding alone suffice for BFF ingress. It stops at the
next actual product refusal instead of fabricating a session, invitation, grant
or activation. Cleanup is the containment/reversal actually exercised.

This is documentation-only, not canonical backend convergence, release readiness
or live-deployment evidence. No full suite was run. The new `operator-step-up`
continuation is NOT RUN; its syntax check is not an HTTP proof.

| Check executed                                                                                                                                                | Exit and proving line                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `npx prettier --check docs/deployment/HOSTED_RUNBOOK.md docs/evidence/hosted-runbook-rehearsal-20261210-b.md`, after formatting only these authored documents | 0; `All matched files use Prettier code style!`                                                                                          |
| `node scripts/check-spec-traceability.mjs`                                                                                                                    | 0; `spec traceability: 467 clauses, 107 gates, 452 mechanical, 13 PROCESS, 0 UNENFORCED, 465 falsifiable / 0 not, 465 justified`; `PASS` |
| `node scripts/check-third-party-source-text.mjs`, with both documents staged                                                                                  | 0; `PASS: no third-party source text in 1297 tracked Markdown files (floor 200); no reference names in tracked text or paths`            |
| File-tool read and local-target existence check for both documents                                                                                            | 0; `REHEARSAL_DOC_LINKS all_local_targets_exist=true`                                                                                    |
| `node --check "$RUN/rehearsal.mjs"`, final Appendix A extraction                                                                                              | 0; following receipt `REHEARSAL_APPENDIX syntax=pass`                                                                                    |
| `git diff --cached --check`                                                                                                                                   | 0; no whitespace error output                                                                                                            |

The initial formatting check exited 1 with
`[warn] Code style issues found in 2 files. Run Prettier with --write to fix.`;
the passing check above followed formatting. The ordinary final documentation
commit and `gitleaks detect --log-opts="ac39ce6155..HEAD" --redact --no-banner`
over that actual committed range are retained in the session command log and
final report, not predeclared as passing here. No signature receipt, lifecycle
state, floor, ratchet, assertion or product source was edited.

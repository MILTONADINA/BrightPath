# Release-mode first-school journey evidence — 2026-12-21

1 of 55 FINISHED from empty release-mode state; 47 of 55 recorded on 2026-12-17 with seeded state.

Verdict: PARTIAL. 45 BLOCKED, 1 FAILED, 8 NOT RUN. The row-1 credit is the shipped from-zero provisioning/replay journey, not a browser pass. Playwright passed zero tests: all twelve requested files loaded, but the shipped prerequisite gates declared no tests. The historical count is the comparison requested by the brief, not evidence of a like-for-like regression.

## Binding and scope

- Source commit: `1e0d2dc6957d6e3f135b6f129f9caef3ca42e541`; source tree: `e4886ea43933952e67b60eafa3dfe469b4d10bde`.
- Branch: `ops/release-mode-journey-20261221`.
- Own project: `rmj-1221-ljp6ws`; origin: `https://bp-job.localhost:8080`.
- Backend image: `sha256:c358211f9219f5733d163692fc56cdccfefb26d87678e6bb1dcf1fcf4386201f`; its OCI revision label reported the source commit above.
- Provider-edge image: `sha256:ca4ee3b06ac8882e3e1279730cd8ef1ba26e1d18296acab84eabba1d91847d61`.
- Scratch run: `/Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws`.
- Base compose plus `deploy/selfhost/docker-compose.practice-release.yml`, with private-volume/local-origin overlays only. Backend `NODE_ENV=production`, exact practice marker, asymmetric user-token enforcement. No staging overlay, owner key, real deployment, hosted service or general domain seed.
- The generated practice root was produced inside the candidate image with `--boot-policy v4 --profile-contract-set publication-school --serve true`; the signer remained network-disabled and memory-only. SCHOOL signing used the identifiers returned by this run's provisioning, not placeholder scope.
- The historical rehearsal file named in the brief, `docs/evidence/rehearsal-05447d4f13-20261217.md`, was absent in this checkout. The earlier job prompt, current practice README, current runbook and score-audit comparison were read; no earlier passing run was presumed.

The only tracked changes are this evidence family. There is no product/test/profile/baseline repair and no release-readiness or owner-approval claim. This evidence-only commit is identified by `git log -1 --format=%H -- docs/evidence/release-mode-journey-20261221.md`; the tested image remains bound to the source commit, not that later evidence commit.

## Decisive result

The enabled publication controls, provision/replay and school cohort controls ran successfully. The platform first-administrator invitation returned 201 and a valid response-only setup link. The subsequent enabled acceptance operation failed:

    PRACTICE_HTTP method=POST path=/api/v1/auth/web-session/setup/complete status=400 code=AUTH.PASSWORD.POLICY_REJECTED sender=onboarding
    RMJ_FROM_ZERO_REFUSED phase=onboarding code=First-school onboarding did not complete; preserve the intent and reconcile through the authorized invitation journey.

The catalogue maps this exact route to row 11, `BP-INVITATION-ACCEPT-001` (`backend/src/release-catalogue/release-catalogue.entries.ts:3145-3185`). It is one failed row, not an invented second failure for password recovery.

`deploy/selfhost/practice/rehearsal.mjs:169-174` generates a bare `randomBytes(32).toString('base64url')` password. The transport wrapper used that same generation, not a replacement policy. `backend/src/auth/web-ceremonies/invitation-setup.helper.ts:124-128` rejects it if `PasswordPolicy.validate` fails; `backend/src/auth/password-policy.ts:14-21` requires length, uppercase, lowercase, a digit and a symbol. Random base64url does not guarantee all those classes. The exact missing class was not inspected: the password was never printed or persisted. This is an observed harness/runbook input mismatch, not proof that a compliant school-supplied password fails.

Per the brief's no-repair rule, no compliant replacement password was invented, no invitation was accepted through SQL or a disabled route, and no new identity was bootstrapped against the partial final database. The canonical refusal ended the in-memory custody closure. Independent operator restriction/audit work was therefore not completed; those omissions remain NOT RUN, not backend failures. School-dependent journeys lacked the accepted administrator and school grant.

Final read-only database evidence, before teardown:

    RMJ_FINAL_DATA tenants=1 school_grants=0 pending_invitations=1 provider_users=1 commercial_offers=0 academic_years=0 learners=0 enrolment_memberships=0 student_enrollments=0 academic_publication_policies=0
    RMJ_FINAL_CONTROL boot_installations=1 bootstrap_baseline_audits=1 enabled_publication_baselines=1 staged_school_cohorts=1

## Bootstrap actually used

1. Repository generate-secrets.sh into a new private scratch directory; BFF session keys and local TLS certificate generated in this job using the runbook materialization recipe; no existing credential/env/private-key file opened by the agent.
2. Memory-only practice v4 publication-school root generated inside the freshly built candidate; no owner keys or owner signature used.
3. Final empty database: all 734 repository migrations, no seed.sh, e2e-principals SQL, general domain SQL inserts, or staging overlay.
4. custodian-stack.mjs createOperator through canonical custodian-run.mjs preparation program: provider admin creates one confirmed synthetic account, provider password login, provider TOTP enrol/challenge/verify, canonical hosted operator+release-owner grant/factor bootstrap, refusal of repeat bootstrap with unchanged read-only counts, BFF login.
5. Production-mode backend recreated after operator bootstrap; original publicationDriver and practiceFromZero exports drove real enabled HTTP operations. A transport-only scratch wrapper selected this authorized project; the pinned historical rehearsal CLI was not edited or invoked against another stack.
6. Publication admit/transition/readbacks, provisioning and elevated same-intent replay, original in-memory signer SCHOOL signature, school manifest admit/cohort-change/STAGED and readbacks, platform administrator invitation. Setup then refused.

The reusable exports `practiceFromZero` and `publicationDriver` ran unchanged through a scratch transport wrapper. The historical `rehearsal.mjs` CLI pins another project/path at lines 10-11 and 68-77; its main function was not repinned or pointed at another job's stack. Custodian preparation used the repository's original program and CLI modules, with request-status-only instrumentation. The six bootstrap HTTP replies and the unchanged-count repeat refusal are in the public ledger. No bootstrap credential capture was created for subsequent Playwright use.

Final empty-state and boot preconditions were checked before creating the final operator:

    RMJ_FINAL_EMPTY_DATABASE application_tables=0
    RMJ_FINAL_CORE_AND_MIGRATIONS exit_code=0
    RMJ_FINAL_RELEASE_BOOT installations=1 baseline_audits=1 enabled_baselines=1 provider_users=0
    RMJ_PROXY_JWKS status=200

The final migration log ended:

    2026-12-22T04:26:18Z applied 734 migration(s) from /Users/milton/Projects/BrightPath-runtime/work/w-ops-release-journey-1221/deploy/selfhost/../../supabase/migrations

Two earlier local preparation attempts were discarded with their volumes. The first mounted only the files named by the practice overlay and lacked the runbook's complete public-root directory; the measured error was `BOOT_PROFILE_CONTRACT_UNREADABLE`, and the three baseline/proof files were confirmed absent from the container. The second installed the baseline but had not started the public TLS/JWKS proxy. Its generic bootstrap refusal did not expose the failing HTTP status/code, so no product diagnosis is assigned. Both were infrastructure/harness preparation failures, not completed school runs. Each was discarded before another synthetic identity was created. The final attempt installed the whole root and measured allowlist, started the verified TLS proxy, and then completed the documented bootstrap.

## All 55 rows, in profile order

FINISHED means the requested outcome was completed by an asserted journey whose domain preconditions came from this run. Row 1 uses the explicitly requested from-zero driver and its independent elevated replay. Successful bootstrap sign-ins/elevations alone are not credited as the full browser session/MFA/step-up journeys. BLOCKED names an absent precondition; it is not an HTTP failure of that row. NOT RUN is an honest verification omission. Only row 11 has the observed operation failure.

| # | Operation | State | First refusal, missing precondition, or result |
| --- | --- | --- | --- |
| 1 | `BP-TENANT-PROVISION-001` | FINISHED | Shipped from-zero provisioning journey: POST /api/v1/platform/tenants/provision returned 201, and a second independently elevated same-intent POST returned 201 with the identical tenant and leaf-school identifiers. All domain preconditions came from this run; only the documented first-operator bootstrap was exempted. |
| 2 | `BP-TENANT-RESTRICT-001` | NOT RUN | The tenant existed, but the wrapper ended operator credential custody after the canonical onboarding refusal; restriction was not attempted. No backend failure is asserted. |
| 3 | `BP-SAAS-ACTIVATE-001` | BLOCKED | S2: no approved commercial offer existed (commercial_offers=0); creating one by synthetic-seed.sql:123 is a forbidden domain SQL prerequisite, not an enabled list-A activation operation. Activation was not attempted. |
| 4 | `BP-PRINCIPAL-BIND-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 5 | `BP-IDENTITY-PASSWORD-001` | NOT RUN | The from-zero harness signed the operator in, but the complete teacher browser sign-in journey was not declared: teacher credentials were unavailable. |
| 6 | `BP-IDENTITY-RECOVERY-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. The separate password-recovery journey did not run; the setup failure is attributed to row 11, its catalogue requirement, not double-counted here. |
| 7 | `BP-SESSION-CREATE-001` | NOT RUN | The harness obtained operator cookies and CSRF proofs, but the complete browser session-custody journey was not declared: teacher credentials were unavailable. |
| 8 | `BP-SESSION-REFRESH-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 9 | `BP-SESSION-REVOKE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 10 | `BP-INVITATION-ISSUE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 11 | `BP-INVITATION-ACCEPT-001` | FAILED | A valid one-time setup link was returned by the enabled platform administrator invitation operation; auth.bff.setup_complete rejected the harness-generated password. No product repair or replacement password was supplied. |
| 12 | `BP-INVITATION-REVOKE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 13 | `BP-GRANT-ISSUE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 14 | `BP-GRANT-REVOKE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 15 | `BP-ACADEMIC-CALENDAR-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 16 | `BP-ACADEMIC-LEVEL-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 17 | `BP-ACADEMIC-SUBJECT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 18 | `BP-ACADEMIC-COHORT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 19 | `BP-ACADEMIC-ASSIGNMENT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 20 | `BP-ASSESSMENT-POLICY-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 21 | `BP-ENROLMENT-CREATE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 22 | `BP-PROGRESSION-WITHDRAW-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 23 | `BP-ATTENDANCE-POLICY-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 24 | `BP-ATTENDANCE-SESSION-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S3 attendance roster placement was not reached; neither enrolment store was seeded. |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S3 attendance roster placement was not reached; neither enrolment store was seeded. |
| 26 | `BP-ATTENDANCE-COMMIT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S3 attendance roster placement was not reached; neither enrolment store was seeded. |
| 27 | `BP-ATTENDANCE-CORRECT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S3 attendance roster placement was not reached; neither enrolment store was seeded. |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S3 attendance roster placement was not reached; neither enrolment store was seeded. |
| 29 | `BP-ASSESSMENT-DEFINE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 30 | `BP-GRADE-DRAFT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S4 academic-policy signing and the grade fixtures were not reached; no synthetic policy was signed. |
| 31 | `BP-GRADE-SUBMIT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S4 academic-policy signing and the grade fixtures were not reached; no synthetic policy was signed. |
| 32 | `BP-GRADE-APPROVE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S4 academic-policy signing and the grade fixtures were not reached; no synthetic policy was signed. |
| 33 | `BP-GRADE-PUBLISH-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S4 academic-policy signing and the grade fixtures were not reached; no synthetic policy was signed. |
| 34 | `BP-GRADE-CORRECT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S4 academic-policy signing and the grade fixtures were not reached; no synthetic policy was signed. |
| 35 | `BP-GRADE-WITHDRAW-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. S4 academic-policy signing and the grade fixtures were not reached; no synthetic policy was signed. |
| 36 | `BP-FEE-ITEM-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 37 | `BP-INVOICE-ISSUE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 38 | `BP-FIN-MANUAL-SETTLEMENT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 39 | `BP-PAYMENT-ALLOCATE-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 40 | `BP-FIN-CORRECTION-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 41 | `BP-STATEMENT-VIEW-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 42 | `BP-FIN-VIEW-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 43 | `BP-REPORT-VIEW-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 44 | `BP-AUDIT-WRITE-001` | NOT RUN | No dedicated row-wide atomic-audit journey ran. Successful provisioning/control writes alone are not proof of all required audit facts. |
| 45 | `BP-AUDIT-SEARCH-001` | NOT RUN | School audit search lacked an accepted school administrator; the independent operator search was not attempted after credential custody ended. |
| 46 | `BP-OPS-SIGNAL-001` | BLOCKED | S6: E2E_OPS_SIGNAL_JOURNEY did not name an approved operations-signal inventory; the shipped journey was not declared. No inventory was fabricated. |
| 47 | `BP-PAYMENT-REVERSAL-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 48 | `BP-FEE-POLICY-DRAFT-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 49 | `BP-FEE-POLICY-PUBLISH-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 50 | `BP-LEARNER-ONBOARD-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. |
| 52 | `BP-IDENTITY-MFA-001` | NOT RUN | Provider TOTP enrolment/verification was part of the documented bootstrap, not the enabled BFF MFA browser journey; that journey was not declared. |
| 53 | `BP-SESSION-ELEVATE-001` | NOT RUN | Many operation-bound elevations returned 200, but the complete step-up browser journey (including its negative assertion) was not declared. |
| 54 | `BP-CRASH-EVENT-001` | NOT RUN | No scrubbed backend crash-event journey was attempted; no deliberate crash was injected. |
| 55 | `BP-ENROLMENT-BATCH-001` | BLOCKED | S1: first-administrator setup/acceptance returned 400 AUTH.PASSWORD.POLICY_REJECTED; no school grant or school principal was created. Additionally, list-a-learners.spec.ts emitted NOT_PROVEN because the portal has no enrolment-batch client/screen. |

## Refused-request census

No response carrying `404 RELEASE.OPERATION.DISABLED` or `503 RELEASE.AUTHORITY.UNAVAILABLE` appears in the complete instrumented final-attempt ledger. Thus there is no matching method/route/sender/count row to enumerate for that ledger. The observed non-success is instead `POST /api/v1/auth/web-session/setup/complete`, sender `onboarding`, count 1, status 400, code `AUTH.PASSWORD.POLICY_REJECTED`.

This is not an all-attempt zero. The two discarded preparation attempts returned only `RMJ_BOOTSTRAP_REFUSED code=PRACTICE_CUSTODIAN_REFUSED`; their exact failing HTTP status/code was not retained. A complete across-attempt 404/503 census cannot be certified. This limitation is one reason the verdict is PARTIAL. No portal test body ran or sent a request. Shell unmapped-route denials and teacher navigation bindings were therefore not experimentally measured; static baseline entries are not served-request counts.

## Blocked/disallowed setup inventory

| ID | Evidence level | Step/source | What happened without the setup |
| --- | --- | --- | --- |
| S1 | OBSERVED | First-administrator setup/acceptance; `deploy/selfhost/practice/rehearsal.mjs:170; deploy/selfhost/seed/first-school-onboarding.mjs:55-59; backend/src/auth/password-policy.ts:14-21` | No accepted administrator or SCHOOL grant; school-dependent journeys blocked. The generated password was not printed, recovered, changed, or retried. |
| S2 | SOURCE_AND_EMPTY_DB_ONLY | Approved commercial-offer creation; `deploy/selfhost/seed/synthetic-seed.sql:110-132; apps/portal/e2e/list-a-platform.spec.ts:58-77` | Zero approved/other offers; forbidden SQL seed not run. No activation HTTP attempt, so not a demonstrated activation failure. |
| S3 | NOT_REACHED | Legacy roster placement; `apps/portal/e2e/roles/admin.spec.ts:20-24; deploy/selfhost/seed/synthetic-seed.sql:293` | Both stores stayed empty; attendance integration was not tested. No legacy placement or SQL seed was run. |
| S4 | NOT_REACHED | Synthetic academic publication-policy draft/sign; `deploy/selfhost/seed/e2e-principals.mjs:879-898` | No policy rows; no source-only gap is reported as a live refusal. The seed and signing step were not run. |
| S5 | COLLECTION_FINDING | Enrolment-batch portal journey; `apps/portal/e2e/list-a-learners.spec.ts (NOT_PROVEN emission)` | Shipped collection emitted that no portal client/screen calls the backend route; no successful browser journey is claimed. |
| S6 | COLLECTION_FINDING | Approved operations-signal inventory; `apps/portal/e2e/list-a-operator.spec.ts:20-22,31-51` | E2E_OPS_SIGNAL_JOURNEY missing; no inventory was fabricated. |

The five source-read gaps in the brief are not five newly reproduced runtime findings. The live run stopped earlier, at administrator acceptance. No forbidden domain-data setup was used to jump past that result. In particular, the approved commercial offer SQL at `deploy/selfhost/seed/synthetic-seed.sql:123`, the old-store placement at `apps/portal/e2e/roles/admin.spec.ts:20-24`, and the academic-policy seed at `deploy/selfhost/seed/e2e-principals.mjs:879-898` did not execute. The absence of a literal academic-publication draft/sign path in a portal source search is source inspection only, not an end-to-end UI finding.

## Raw Playwright result and evidence locations

- Raw, unmodified JSON reporter output: `docs/evidence/release-mode-journey-20261221-playwright.json`.
- Final attempt's status-only HTTP/control ledger: `docs/evidence/release-mode-journey-20261221-http.log`.
- Machine-readable task report, all row states and commands: `docs/evidence/release-mode-journey-20261221-report.json`.
- Transport/materializer source and transient build/migration logs: scratch run directory above. It is not a durable credential store. Generated provider/session secrets and TLS private key were removed after teardown. Only the committed evidence family is durable.

The isolated scratch Playwright config selected exactly `list-a-*.spec.ts`, used the owned origin, no webServer/globalSetup/seed, and 2 workers. A clean child environment pointed both fixture-file variables at non-existent paths inside this run; it never opened another stack's accounts/fixtures. The repository's declaration gates remained unchanged. Collection printed missing school principals and fixtures and then:

    NOT VERIFIED: list A journey "platform operator tenant lifecycle and signals" was not declared; missing: operator credentials, gradeApprover credentials.
    NOT_PROVEN: BP-ENROLMENT-BATCH-001: the backend route exists (POST /enrolment-batches, enrolment-batch.controller.ts) but the portal has no client or screen that calls it, so no browser journey can drive it.
    Error: No tests found

This is a failed prerequisite/collection run, not a successful browser journey suite, not skipped tests counted as passes, and not evidence of release convergence. No whole unit suite, full preflight, staging/production deployment, email delivery or hosted-service operation ran.

## Commands and last lines

Every heavy action was memory-guarded and nice-prefixed; Playwright used 2 workers. The memory guard was also inside the scratch HTTP/CLI transport before its Docker calls. `compose.sh` expands to:

    nice -n 10 docker compose --project-name rmj-1221-ljp6ws
      --env-file <run>/provider.private --env-file <run>/session.private
      --env-file <run>/root/practice.env --env-file <run>/public.env
      --file <repo>/deploy/selfhost/docker-compose.yml
      --file <repo>/deploy/selfhost/docker-compose.practice-release.yml
      --file <run>/overlay.json --file <run>/authority-overlay.json
      --file <run>/proxy-overlay.json <arguments>

Only the later attempts used all supplementary overlays. Env files were passed to Compose, not displayed. The generated root and allowlist were public inputs. The scratch shell wrapper was used after a shell array failed to persist between tool calls; that error is retained, not attributed to the product.

The exact retained command strings and exit codes are in the adjacent report JSON. Last lines, by report-command order:

| Command index | Command/step | Exit | Last output line |
| --- | --- | --- | --- |
| 1 | `pwd && git status --short && git branch --show-current && git rev-parse HEAD && date '+%Y-%m-%d %H:%M:%S %Z'` | 0 | `2026-12-21 22:09:00 CST` |
| 2 | `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600` | 0 | `OK level=1 swap_rate=0p/s available=67.7GB swap_used=0.0GB` |
| 3 | `nice -n 10 docker info --format 'DOCKER_OK server={{.ServerVersion}} architecture={{.Architecture}}'` | 0 | `DOCKER_OK server=29.10.2 architecture=aarch64` |
| 4 | `nice -n 10 docker build --progress=plain --label org.opencontainers.image.revision=1e0d2dc6957d6e3f135b6f129f9caef3ca42e541 --file backend/Dockerfile.selfhost --tag rmj-1221-ljp… (full command in report JSON)` | 0 | `View build details: docker-desktop://dashboard/build/desktop-linux/desktop-linux/xvet3ovk8pvsi5xz32mcd9zo9` |
| 5 | `bash deploy/selfhost/generate-secrets.sh /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/provider.private` | 0 | `no default in backend/src, set it yourself (owner value, unset refuses the operation):BP_API_REPLAY_RETENTION_MS TRANSCRIPT_RETENTION_MS TRANSCRIPT_RETRIEVAL_TTL_MS` |
| 6 | `node /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/materialize.mjs` | 0 | `RMJ_MATERIALIZED project=rmj-1221-ljp6ws fresh_db_volume=rmj-1221-ljp6ws_db-data NODE_ENV=production secrets=not-printed` |
| 7 | `nice -n 10 docker run -d --no-healthcheck --name rmj-1221-ljp6ws-practice-signer --label com.docker.compose.project=rmj-1221-ljp6ws --rm --network none --user root -v "$PWD/depl… (full command in report JSON)` | 0 | `82b03338c480084c9b09775b81969e227060cfd78fc8222e12a186c1cc8c7378` |
| 8 | `nice -n 10 docker logs rmj-1221-ljp6ws-practice-signer` | 0 | `PRACTICE_ROOT_SIGNER_READY private_material=memory_only socket_mode=0600` |
| 9 | `mkdir /private/tmp/bp-supabase-stack.lock && printf 'RMJ_STACK_LOCK acquired\n'` | 0 | `RMJ_STACK_LOCK acquired` |
| 10 | `"${RMJ_COMPOSE[@]}" exec -T db psql -X -At -v ON_ERROR_STOP=1 -U supabase_admin -d postgres -c "SELECT 'RMJ_EMPTY_DATABASE application_tables=' // count(*) FROM information_sche… (full command in report JSON)` | 2 | `exec: usage: exec [-cl] [-a name] file [redirection ...]` |
| 11 | `BP_DB_CONTAINER=rmj-1221-ljp6ws-db-1 nice -n 10 bash deploy/selfhost/migrate.sh` | 0 | `2026-12-22T04:14:35Z applied 734 migration(s) from /Users/milton/Projects/BrightPath-runtime/work/w-ops-release-journey-1221/deploy/selfhost/../../supabase/migrations` |
| 12 | `nice -n 10 node /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/journeys.mjs` | 1 | `RMJ_BOOTSTRAP_REFUSED code=PRACTICE_CUSTODIAN_REFUSED` |
| 13 | `nice -n 10 docker exec rmj-1221-ljp6ws-backend-1 node -e "const fs=require('fs'); for(const n of ['baseline-profile.json','baseline-contract.json','response-proof.json']) consol… (full command in report JSON)` | 0 | `RMJ_INITIAL_ROOT file=response-proof.json mounted=false` |
| 14 | `nice -n 10 node /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/configure-authority.mjs` | 0 | `RMJ_INITIAL_LOG_CODES BOOT_PROFILE_CONTRACT_UNREADABLE` |
| 15 | `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && bash /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/compose.sh up -d --wait … (full command in report JSON)` | 0 | `RMJ_RETRY_CORE_AND_MIGRATIONS exit_code=0` |
| 16 | `nice -n 10 node /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/journeys.mjs` | 1 | `RMJ_BOOTSTRAP_REFUSED code=PRACTICE_CUSTODIAN_REFUSED` |
| 17 | `nice -n 10 docker build --progress=plain --tag rmj-1221-ljp6ws:provider-edge deploy/selfhost/provider-edge` | 0 | `View build details: docker-desktop://dashboard/build/desktop-linux/desktop-linux/n2xfg7t74b0dllz6znof9n4je` |
| 18 | `CI=true timeout 300 nice -n 10 pnpm install --frozen-lockfile --prefer-offline` | 0 | `Done in 13.2s` |
| 19 | `node /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/configure-proxy.mjs` | 0 | `RMJ_PROXY_MATERIALIZED origin=https://bp-job.localhost:8080 private_material=not-printed TLS=verified` |
| 20 | `nice -n 10 pnpm --filter @brightpath/portal build --outDir /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/portal-dist` | 0 | `✓ built in 11.24s` |
| 21 | `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && bash /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/compose.sh up -d --wait … (full command in report JSON)` | 0 | `RMJ_FINAL_CORE_AND_MIGRATIONS exit_code=0` |
| 22 | `curl --silent --show-error --cacert /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/certs/leaf.crt --resolve bp-job.localhost:8080:127.0.0.1 --output /dev/null --write-out '… (full command in report JSON)` | 0 | `RMJ_PROXY_JWKS status=200` |
| 23 | `nice -n 10 node /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/journeys.mjs` | 1 | `RMJ_FROM_ZERO_REFUSED phase=onboarding code=First-school onboarding did not complete; preserve the intent and reconcile through the authorized invitation journey.` |
| 24 | `env -i PATH="$PATH" HOME="$HOME" TMPDIR=/Users/milton/.hermes/cache/scratch CI=true APP_URL=https://bp-job.localhost:8080 E2E_LIST_A_JOURNEYS=true BP_SEED_CREDENTIALS=/Users/mil… (full command in report JSON)` | 1 | ` ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: playwright test --config /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/playwright.config.mjs --workers=2` |
| 25 | `bash /Users/milton/.hermes/cache/scratch/rmj-1221-ljp6Ws/compose.sh down --volumes --timeout 30 && nice -n 10 docker stop --time 30 rmj-1221-ljp6ws-practice-signer; rc=$?; rmdir… (full command in report JSON)` | 0 | `RMJ_TEARDOWN project=rmj-1221-ljp6ws exit_code=0 lock_release=0` |

Additional read-only evidence commands used the own-project `compose.sh exec -T db psql -X -At -v ON_ERROR_STOP=1 -U supabase_admin -d postgres -c "BEGIN READ ONLY; ...; COMMIT;"` transport. The full selected-count SQL was emitted in the audited terminal log; the decisive `RMJ_FINAL_DATA` and `RMJ_FINAL_CONTROL` lines are quoted above. The first diagnostic mistakenly named a nonexistent `public.bff_web_sessions` table, received `ERROR: relation "public.bff_web_sessions" does not exist`, then used the actual Prisma model name `public.bff_sessions`; the failing read wrote nothing and is not a product defect.

## Teardown

The final command stopped/removed only the own Compose project's containers, networks and volumes, then stopped the exact own memory signer (created with `--rm`), released the acquired shared-stack lock and removed the generated provider/session secrets and TLS private key. The terminal's last line was:

    RMJ_TEARDOWN project=rmj-1221-ljp6ws exit_code=0 lock_release=0

The verification command separately listed resources with `label=com.docker.compose.project=rmj-1221-ljp6ws` for containers, networks and volumes. Its parsed result was:

    RMJ_TEARDOWN_VERIFIED containers=0 networks=0 volumes=0

No broad stop/prune/name-pattern kill or other project's lifecycle command was used. The candidate images remain as image evidence; their containers/volumes/networks do not.

## LESSONS

| Anomaly | Instance handling | Tool/source cause | Earliest class check | Proof/status |
| --- | --- | --- | --- | --- |
| Partial public-root mount | Discarded own volumes, added documented full public-root mount and measured build allowlist | Practice overlay binds four public files; runbook install-root also mounts the complete root (`HOSTED_RUNBOOK.md:2484-2542`) | Require boot-installation + baseline readback with zero provider users before bootstrap; health alone is insufficient | Initial files mounted=false and BOOT_PROFILE_CONTRACT_UNREADABLE; final installations=1, baseline_audits=1, enabled_baselines=1, provider_users=0 |
| Missing public proxy prerequisite | Discarded own partial volumes; generated local TLS, built own provider-edge and started Caddy | Canonical bootstrap's BFF login requires the configured provider public verification path; the initial wrapper had not started the proxy | Credential-free verified-TLS JWKS probe before creating operator | Final RMJ_PROXY_JWKS status=200; earlier exact HTTP cause not retained, so not asserted |
| Shell array did not persist | Replaced ephemeral array with explicit scratch command wrapper | Tool-session shell state did not retain RMJ_COMPOSE | Invoke scope-fixed wrapper with literal project and env-file paths | exec usage error retained; later explicit wrapper completed |
| Random onboarding password rejected | No product repair or new password allowed; recorded row 11 FAILED and dependent rows BLOCKED | `rehearsal.mjs:170` generates unvalidated random base64url; policy at `password-policy.ts:14-21` requires all character classes | Future harness should validate a generated candidate before spending an invitation claim, with positive/negative policy tests | Live 400 AUTH.PASSWORD.POLICY_REJECTED; no test/guard mutation or implementation change in this evidence-only lane |
| Unsafe inference from empty Playwright run | Zero browser credit, PARTIAL verdict, raw reporter retained | `list-a-gate.ts:58-91` deliberately declares no tests when required principals/fixtures are absent | Inspect reporter suites/stats and NOT VERIFIED lines, not command completion alone | Actual exit 1 and Error: No tests found |

## Unrun and remaining work

- All browser test bodies: collection loaded the twelve requested files but declared zero tests; not a passing Playwright run.
- Independent operator restriction/audit/signal browser work after canonical onboarding refusal.
- First-school smoke and all school-dependent data journeys.
- Runtime reproduction of the five source-read gaps in the job brief; only upstream preconditions and the batch-screen collection finding were reached.
- Whole suites, CI-wide gates, production deployments, hosted services and real owner signing.

A subsequent authorized run must solve the harness password-policy/custody precondition without domain SQL or disabled operations, keep operator custody alive for independent rows, and repeat the empty release-mode sequence. It must still test the enrollment-store mismatch, academic-policy signing UX, commercial-offer creation boundary, shell denials and teacher navigation; this record does not close those source-read gaps.

RELEASE-MODE-JOURNEY PARTIAL source=1e0d2dc6957d6e3f135b6f129f9caef3ca42e541

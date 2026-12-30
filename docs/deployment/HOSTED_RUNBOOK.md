# BrightPath hosted deployment and first-school runbook

Status: NOT RELEASE READY. This is the single ordered
empty-project-to-first-school procedure. The
[latest rehearsal record](../evidence/hosted-runbook-rehearsal-20261210-b.md)
distinguishes executed commands from unexecuted acceptance targets. A healthy
container, a verified boot policy, a design receipt, and a working school are
four different outcomes. Do not infer one from another.

The numbered sequence has 16 steps. Stop the dependent journey on a failure;
continue only independent diagnostics and always step 16. The third rehearsal
stopped at step 11: real BFF login is classified as unfenced raw output despite
its passthrough response. Invitation delivery also remains blocked at step 13.
Do not fix this by SQL activation, seeds, development mode, a captured
invitation, a test session source, wildcard catalogue admission, or
`AUTH_JWKS_VALIDATION=dual`.

## Authority, destination and safety

This runbook consolidates the sequence formerly split between
[deployment reference](DEPLOYMENT_GUIDE.md),
[bootstrap reference](HOSTED_BOOTSTRAP.md), and the
[self-host operational reference](../ops/SELFHOST_RUNBOOK.md). Their detailed
inventories and historical evidence are references, not alternate bring-up
orders. The supplied local stack is the rehearsal vehicle, not a host selection
decision. [ADR-002](../architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md) is
explicitly superseded for production by
[ADR-009](../architecture/ADR/ADR-009-SELF-HOSTED-FREE-TARGET.md), whose cutover
preconditions remain owner gates. The operations reference also records the
later managed-target deferral. Do not select a host from an old status line: the
owner must name the exact destination in the public target request before any
account or infrastructure write. This job selects no production host.

Two lanes:

- PRACTICE: local, disposable, `NODE_ENV=production`, marked SELF_HOSTED target;
  no hosted account, tunnel, production credentials or owner key. Appendix A
  materializes only the repository's stack with isolation overrides. Its
  ephemeral signing keys are generated in memory by the repository practice
  generator and discarded on exit; there is deliberately no private key file.
- OWNER DEPLOYMENT: approved accounts, policy and real target, independent
  public pins and genuine owner signatures. Practice keys/receipts never cross
  lanes. Hosted platform actions below are instructions for a separately
  authorized owner, NOT actions authorized for this rehearsal.

Application migration replay requires explicit authorization for the exact
throwaway database. A practice rehearsal authorizes step 5 on its own pinned
practice project `bp-job-p-c4f1` only (the 2026-12-15 rehearsal used
`bp-job-p-92b7`, the 2026-12-10 third rehearsal the retired
`bp-job-rehearsal3-` pattern, the earlier rehearsal none). This never
authorizes a shared-stack reset or a live migration. In-process repository tests
are diagnostic fixtures, never completion of step 5.

For every command record exit code plus the proving output, not credentials.
Commands in angle brackets require owner-provided public identifiers; they are
not runnable defaults. Never open an environment file, dump a process/container
environment, print a cookie/token, or retain a raw browser/network export. The
appendix program privately loads only its own newly generated secret JSON to
inject child environments and redact output; agents never inspect those bytes.
Do not run a whole backend, portal or native suite on the shared host.

## 1. Prerequisites, accounts and immutable starting point

From the repository root:

```sh
git status --short
git branch --show-current
git rev-parse HEAD
date -u '+%Y-%m-%dT%H:%M:%SZ'
docker info --format '{{.ServerVersion}}'
docker compose version
node --version
pnpm --version
```

Expected: empty status, the assigned branch and immutable SHA; daemon version,
Compose version, Node >=20 and the manifest's pinned pnpm. A version value is
not a readiness receipt. If any command fails, repair that local prerequisite;
never substitute either shared staging project. Dependencies are prepared: no
reinstall. A fresh owner workstation instead installs the pinned workspace
before entering this sequence.

OWNER DEPLOYMENT prerequisites: an explicitly selected compute/function account,
database/Auth/Storage project, domain/DNS control, verified email sender and
approved production delivery adapter, scheduler with every required frequency,
protected secret injection, independent backup destination and key custody,
release signer/public trust registry and the approved country/security/profile
policy. Account availability, terms, region, plan limits, DNS and real email are
DEPLOYMENT ONLY, not locally proved. In the account consoles record exact public
project/region/origin and the signup/anonymous/Data API/Realtime OFF settings;
do not record passwords or tokens. Expected output is an owner account-settings
receipt, not a fabricated CLI success line. Without it stop before a hosted
write.

## 2. Allocate isolation and generate secrets by name

```sh
set +x
export RUN=/Users/milton/Projects/BrightPath-runtime/work/bp-job-p-c4f1-20261217
mkdir -m 700 "$RUN"
```

The folder and Compose project are pinned: Appendix A, the practice driver
(`deploy/selfhost/practice/rehearsal.mjs`) and the custodian accept only this
folder and `bp-job-p-c4f1`. `mkdir` refuses an existing folder: a rehearsal from
zero first tears down the previous run (step 16) and moves its folder to the
Trash. Put the source clone at `$RUN/repo`. On Docker Desktop for macOS, a file
bind of a freshly created folder can fail with `stat ...: operation not
permitted` until the folder has been mounted once; the `core` action (step 4)
performs that read-only priming mount itself before starting anything. It is an
environment step, not a product failure.

Using a file editor or the agent file tool, save Appendix A verbatim as
`$RUN/rehearsal.mjs` (not in the repository). Then:

```sh
node "$RUN/rehearsal.mjs" "$RUN" init
```

Expected line:
`REHEARSAL_INITIALIZED project=bp-job-p-c4f1 proxy=127.0.0.1:<port> storage=127.0.0.1:<port> secrets=not-printed`.
Each port is free when selected and above 20000; neither 19443 nor staging A
ports can be selected. A later bind collision is a failure: tear down this
project and start again from zero, never stop another service. Named volumes
and networks carry this exact project prefix; no database/storage bind directory
is reused. No external network, tunnel, shared stack or global prune is used.

When using a new/background shell, explicitly re-export the SAME recorded
directory before any later command; background workers may not inherit an
interactive shell's exports. An empty `RUN` otherwise addresses
`/rehearsal.mjs`.

```sh
export RUN='<recorded-absolute-rehearsal-directory-from-step-2>'
```

Do not allocate a second directory to recover a lost shell variable. An error
`Cannot find module '/rehearsal.mjs'` is an invocation failure, not a product
bug.

The private files are mode 600 inside the mode-700 rehearsal directory.
Container log retention is disabled in this local rehearsal to avoid
capability/credential logging. The optional `login-diagnostic` action exposes
only two allowlisted, identifier-free live denial signals, never raw logs. The
empty `portal-dist` is intentional and is NOT a fake portal build.

| Secret NAME                                                                                                       | Generation and custody                                                                                                | Destination                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`                                                                                               | independent 32 random bytes, base64url                                                                                | provider database URLs, this stack only                                                                              |
| `JWT_SECRET`                                                                                                      | generated by `generate-secrets.sh`, 32 random bytes encoded as hex                                                    | legacy internal service-key and Storage signing root, not a backend user-token verifier                              |
| `JWT_KEYS`, `JWT_JWKS`                                                                                            | generated ES256/P-256 keypair; private signer only in `JWT_KEYS`; both internal sets include a verify-only HMAC entry | GoTrue signs with `GOTRUE_JWT_KEYS`; REST uses `PGRST_JWT_SECRET`; Storage uses `JWT_JWKS`; never publish either set |
| `ANON_KEY`, `SERVICE_ROLE_KEY`                                                                                    | generated HS256 role envelopes under `JWT_SECRET`, ten-year upstream self-host expiry                                 | gateway/provider; backend maps to `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`                                   |
| `ENCRYPTION_KEY`, `EVENT_FEED_CURSOR_SECRET`, `AUTH_CEREMONY_HASH_KEY`, `CRON_SECRET`, `MFA_BACKUP_CODE_HMAC_KEY` | distinct random 32-byte roots                                                                                         | backend only                                                                                                         |
| `BFF_ENCRYPTION_KEY_V1`, `BFF_HANDLE_KEY_V1`, `BFF_SUBJECT_REFERENCE_KEY`                                         | distinct random 32-byte canonical unpadded base64url                                                                  | backend only; active/listed key id `v1`                                                                              |
| `BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET`, `BP_BOOTSTRAP_CONFIRMATION`                                                 | OWNER DEPLOYMENT: dedicated random root, >=32 characters, separately confirmed through protected injection            | one-shot administration process; remove after readback                                                               |
| `SMTP_PASS` and approved mail-provider credential names                                                           | OWNER DEPLOYMENT: issue through the approved provider, never generate a pretend credential                            | backend/provider secret store                                                                                        |
| `BP_BACKUP_KEY_FILE`                                                                                              | OWNER DEPLOYMENT: owner-generated 32-byte passphrase file, mode 600, independently escrowed                           | backup process, never application/browser                                                                            |
| release private signing keys                                                                                      | OWNER ONLY O1: offline custody; never hosted settings or repository                                                   | offline signing device only                                                                                          |

Appendix A uses practice-only idle/absolute lifetimes and rate budgets. They are
not production recommendations. Before production fill the complete names-only
inventory and approved policy in deployment reference Appendix A.1, including
BFF ceremony/link lifetimes, login/issuance budgets and address measurement,
security profile, system-email policy, replay/retention and support lifetimes.
Unset required policy must refuse, never silently default to these practice
values. To inspect a PUBLIC example's names only, without displaying values:

```sh
python3 -c 'import re; from pathlib import Path; p=Path("backend/.env.production.example"); print("\n".join(re.findall(r"^\s*#?\s*([A-Z][A-Z0-9_]*)=",p.read_text(),re.M)))'
```

Expected: variable names only. Never replace that example path with a real env
file. Appendix A invokes `deploy/selfhost/generate-secrets.sh` with a private
external destination. Its unpublished temporary file now stays beside that
destination. `JWT_KEYS` contains the EC private signer and `JWT_JWKS` contains
an internal HMAC verifier: neither is public evidence. GoTrue publishes only the
asymmetric public key at `/auth/v1/.well-known/jwks.json`. See the self-host
README's “Asymmetric identity-provider signing (P5)” for pinned upstream option
references, service-key custody and the coordinated existing-stack rotation.

## 3. Build the backend artifact; prepare the portal only after prerequisites

```sh
node "$RUN/rehearsal.mjs" "$RUN" build
```

Expected: image export and `REHEARSAL_COMMAND action=build exit_code=0`. The
command is
`nice -n 10 docker build --tag <own-project>:candidate --file backend/Dockerfile.selfhost backend`,
then `nice -n 10 docker build --tag <own-project>:provider-edge deploy/selfhost/provider-edge`
(the persistent provider credential budget guard that Caddy routes credential
writes through, INV-SEC-241/242).
It compiles with the image's pinned toolchain and checks the build catalogue;
its `.dockerignore` excludes env files. The release root must be measured over
THAT image's `/app/dist`, not a stale workstation build. No shared image tag is
changed. On interruption rerun once with at least 1800 seconds and retain the
real exit code. On compilation/package failure record the exact line; no product
code or dependency change is authorized in this task.

OWNER DEPLOYMENT portal artifact: from a clean, approved build workspace with no
runtime env files and no provider/browser auth variables:

```sh
nice -n 10 pnpm --filter @brightpath/portal build
```

Expected: exit 0 and a real `apps/portal/dist/index.html`. Copy the entire
verified dist into the private deployment's portal mount (the rehearsal's empty
directory is not enough). No browser secret or public provider-session
configuration is allowed. This command is NOT RUN if the dependent application
journey is blocked. For function-host delivery use the generated same-origin
routing configuration from deployment reference section 5.2, never its
uninterpolated JSON template.

## 4. Start only the fresh provider core

```sh
node "$RUN/rehearsal.mjs" "$RUN" core
```

Expected: `MOUNT_PRIME ok=true` and `REHEARSAL_COMMAND action=mount-prime exit_code=0`
(the action first mounts `$RUN` and the source clone read-only in a throwaway,
network-less container of the built image, the Docker Desktop environment step
of step 2), then five services healthy and `REHEARSAL_COMMAND action=core exit_code=0`.
`core` therefore runs after `build`. This creates only this project's database/Auth/REST/Storage/gateway. It does not
start the shared local-stack CLI. Provider startup owns its auth/storage
schemas; application migrations remain step 5. On timeout retain the exact
unhealthy service line, rerun once after an interrupted command, then diagnose
only this project. Never reset a shared stack or relax its health check.

## 5. Application database and migration boundary

Read-only prerequisite measurement:

```sh
node "$RUN/rehearsal.mjs" "$RUN" db
```

Expected on the empty project: `REHEARSAL_DATABASE application_tables=0` and
`REHEARSAL_COMMAND action=db exit_code=0`. A nonzero count is not a fresh
target; stop rather than pass `--force`.

PRACTICE migration replay requires explicit authorization for this database.

```sh
node "$RUN/rehearsal.mjs" "$RUN" migrate
```

The helper resolves the database by the exact project label, repeats the
empty-database measurement, and passes only that container id to the repository
runner. It never uses `--force`. A failed migration blocks dependent steps; do
not continue replay on the partially applied database.

OWNER DEPLOYMENT, separately authorized migration operator ONLY, after the
provider core is healthy and the exact target container id is recorded:

```sh
BP_DB_CONTAINER='<exact-owned-db-container-id>' bash deploy/selfhost/migrate.sh
```

Expected:
`<UTC-timestamp> applied <measured-count> migration(s) from <migration-directory>`
(`lib-db.sh:155` prefixes a UTC timestamp; counts are measured, not a fixed
floor). It requires `auth.users`, `auth.uid()`, `auth.jwt()`, `auth.email()`;
uses filename order and stops at the first failing file. On a failure capture
`failed: <filename> (applied <n> before it)`, keep ingress closed, diagnose with
the frozen migration owner; never edit an existing migration or retry with
`--force` over a partially applied database. Use a newly authorized empty
target. For a managed database, a reviewed direct-target migration delivery
procedure is needed; this Compose-specific command must not be pointed at a live
account.

Record the runner's actual exit and first failing file, or its measured applied
count. Independent provider storage probes below remain possible on failure.
Backend/operator/class/learner/attendance success cannot be claimed without this
prerequisite.

## 6. Provision private logical storage buckets and prove limits

```sh
node "$RUN/rehearsal.mjs" "$RUN" buckets
```

Expected on the first run: `PASS bootstrap: buckets=7 created=7 probes=21`;
second run: `PASS bootstrap: buckets=7 created=0 probes=21`, each exit 0. The
script uses this project's generated service credential in the child
environment, a loopback-only Storage port and the real supported API; no SQL
bucket writes. It reads back each bucket and probes private access, MIME and
size limits, then cleans its probe objects. A named Storage volume is selected
from creation: no dependency on an absent `staging-b/compose.storage-volume.yml`
or another team's volumes. Follow
[file bucket provisioning](../ops/RUNBOOKS/FILE_BUCKET_PROVISIONING.md) on any
mismatch, keep files disabled and investigate this target only. Bucket creation
never enables the file journey in a release profile.

OWNER DEPLOYMENT equivalent, credentials injected by NAME through the approved
secret runner (never a literal header or shell argument):

```sh
STORAGE_URL='<approved-https-storage-api-base>/storage/v1' node scripts/bootstrap-file-buckets.mjs
```

## 7. Boot policy, public release root, and owner-only signing

PRACTICE ONLY, after the own image is built:

```sh
node "$RUN/rehearsal.mjs" "$RUN" root
# Wait for PRACTICE_ROOT_SIGNER_READY in the named practice signer's public logs.
node "$RUN/rehearsal.mjs" "$RUN" install-root
```

Generation must include the exact-artifact response proof. If it fails, retain
the exact refusal and stop dependent steps; never filter diagnostic stdout into
a purported proof or fall back to a v1/no-proof root. The earlier response-proof
framing failure is historical, not an expected result on this candidate. If
generation already published files, it refuses overwrite: allocate a new
authorized run rather than editing signed artifacts.

The PRACTICE `root` action requests `--boot-policy v4 --serve true --socket-dir /tmp/practice-signer`, including
the change-cohort control operation. It requires the exact image's response
proof and emits the signed baseline, protected contracts and PUBLICATION
profile/WIDEN payloads. The named network-disabled practice signer retains its
original keys only in memory for the post-provision `school` subcommand. Expected:
`PRACTICE_ROOT_SIGNER_READY private_material=memory_only socket_mode=0600`.
The socket lives in the container-private mode-0700 `/tmp/practice-signer`,
never on the macOS `/out` bind mount (Docker Desktop refuses socket chmod there).
It is created with a restrictive umask, chmodded to 0600 and stat-verified before
readiness. The root's 0700 check is unchanged. Only after provisioning, execute
inside that same network-disabled container:

```sh
docker exec "${project}-practice-signer" node /gen/gen-practice-release-root.mjs school --out /out/root --socket-dir /tmp/practice-signer --tenant "$PROVISIONED_TENANT" --school "$PROVISIONED_SCHOOL"
```

Expected `PRACTICE_SCHOOL_SIGNED scope=provisioned private_file_reads=none boot_policy=unchanged`.
The root generation also prints
`practice release root written: /out/root files=<measured-count>` and
`REHEARSAL_ROOT_CONFIGURED practice=true activation=false`, exit 0. The
repository generator runs inside the exact image, network disabled, emits only
into the external directory, and never persists private keys. The from-zero
root takes no placeholder tenant/school ids and emits no stand-in cohort SQL
or placeholder SCHOOL profile. SCHOOL signing follows provisioning in section
12. Generation alone is not installation. The first successful v4
backend boot atomically installs the signed baseline as ENABLED only while BOTH
the provider account and application principal populations are empty. Therefore
complete step 8 BEFORE creating the operator account in step 10. Existing
accounts, even disabled ones, refuse with NOT_ENABLED under the empty-only rule.

`install-root` also derives `RELEASE_BUILD_ALLOWLIST_JSON` inside that image
through the repository's `hosted-release-root.cjs:buildAllowlist`, with no
manual operation additions. The base container entry does not load this
projection automatically. Omitting it mounts unmodelled controllers and makes
startup refuse `RELEASE.CATALOGUE.REFUSED: MISSING_MAPPING=...`; that is a
runbook configuration error, not permission to disable catalogue startup checks.

OWNER ONLY O1: root/online-key custody and independent protected installation.
OWNER ONLY O2: boot-installation receipt. OWNER ONLY O3: artifact signature. The
repository provides this exact unsigned preparation/show/SIGN sequence; `PUBLIC`
is external and `OWNER_PUBLIC_REQUEST` names a reviewed public request:

```sh
(cd backend && nice -n 10 npm run build)
node backend/scripts/hosted-release-root.mjs prepare "$PUBLIC" "$OWNER_PUBLIC_REQUEST"
```

Expected `HOSTED_RELEASE_PREPARED provenance_digest=sha256:<hex>`; each
`OPEN_HOSTED_CRON_UNMAPPED GET <path>` is an unresolved product mapping, not
permission to launch. The request fields and key-role/quorum contract are in
bootstrap reference section 2. No owner private key is a request field.

OWNER ONLY, offline human terminal; an agent NEVER executes `SIGN`:

```sh
SIGN() { openssl pkeyutl -sign -rawin -inkey "$1" -in "$2" -out "$3"; }
node backend/scripts/hosted-release-root.mjs show "$PUBLIC/boot-receipt.payload"
SIGN "$OWNER_ROOT_KEY_FILE" "$PUBLIC/boot-receipt.payload" "$PUBLIC/boot-receipt.signature"
node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/boot-receipt.body.json" "$PUBLIC/boot-receipt.signature" "$ROOT_KEY_ID"
node backend/scripts/hosted-release-root.mjs show "$PUBLIC/artifact-manifest.payload"
SIGN "$OWNER_ARTIFACT_KEY_FILE" "$PUBLIC/artifact-manifest.payload" "$PUBLIC/artifact-manifest.signature"
node backend/scripts/hosted-release-root.mjs envelope "$PUBLIC/artifact-manifest.body.json" "$PUBLIC/artifact-manifest.signature" "$ARTIFACT_KEY_ID"
```

Expected show pin `PUBLIC_SIGNING_PAYLOAD_DIGEST=sha256:<hex>` and each envelope
`HOSTED_ENVELOPE_ASSEMBLED <public-path>`, exit 0. Sign exactly those canonical,
domain-separated bytes, not pretty JSON or a digest. If bytes/identity differ,
stop and obtain fresh owner review; never adjust pins to conceal a new build.
`boot-policy.json` is bound by the receipt, not a fictitious standalone
signature.

Ship ONLY `boot-policy.json`, `boot-receipt.json`, `artifact-manifest.json`,
`build-provenance.json`, `build-allowlist.json` as protected public build
inputs. On the function target they live in `backend/release-root/` and are
included by `backend/vercel.json`; the entry derives actual bundle-local paths.
Independently install policy/receipt digest, root key id and DER-SPKI base64
PUBLIC key via `BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST`,
`BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST`,
`BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID`,
`BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY`, plus exact target metadata. On a
container target bind read-only public files and set the corresponding
`BRIGHTPATH_PRODUCTION_*_FILE` paths inside the container. Never mount a private
signer. For the function shipping path:

```sh
node backend/scripts/hosted-release-root.mjs verify backend/release-root
```

Expected
`HOSTED_RELEASE_VERIFIED signatures_and_build_match=true activation=false`. This
read-only verifier deliberately does not record installation or enable a
profile. For v2, the public request sets
`boot_policy_schema="brightpath.release-boot-policy.v2"` and `runtime_inputs`
with the reviewed `profile_contract`, `baseline_contract`, and
`baseline_profile_body` bound to the measured artifact digest. Prepare also
emits the baseline body/payload and the two contracts. Obtain the profile
signer's signature and assemble `baseline-profile.json` as in step 11; ship that
file and both contracts beside the policy. V1 opens no v2 authority.

## 8. Start backend; check the proxy and public boundary

PRACTICE diagnostics (also useful to record failures after step 5 is blocked):

```sh
node "$RUN/rehearsal.mjs" "$RUN" backend
node "$RUN/rehearsal.mjs" "$RUN" probe
node "$RUN/rehearsal.mjs" "$RUN" journey
```

The `backend` action starts only the own image and own proxy, no automatic build
or dependency recreation. Expected target: `/api/v1/health` HTTP 200 JSON;
`/api/v1/health/detailed` HTTP 200 JSON with all
database/cache/cron/releaseAuthority checks up. Without successful schema/boot
installation, failure or HTTP 503 is expected and blocks the journey, NOT a
successful readiness result. Probe output contains status/type and the public
detailed-health JSON (redacted defensively). No backend log/environment is
opened to bypass this. `/rest/v1/` and `/auth/v1/admin/users` must not reach
provider data/admin APIs; the current SPA fallback may be HTML, not a secure
data success. Never confuse an HTML 200 with a business API response.

P5b public issuer check: an ordinary server-side
`GET /auth/v1/.well-known/jwks.json`, without credentials or a forged
`CF-Connecting-IP`, must return 200 with asymmetric public keys only. The proxy
admits exactly that case-sensitive GET before the address requirement, but after
foreign/null Origin refusal. `jwks.json?x=1` is the same public read; trailing
slash, uppercase `JWKS.json`, suffix and non-GET requests are not exempt (403
without the edge address, 404 with it). Other Auth reads, including
settings/user, still require the edge address; admin/factor/recovery paths stay
closed. Never publish the internal `JWT_JWKS`, which contains a symmetric key.

Independent disposable proof, requiring Docker and the installed workspace:

```sh
node --test --test-concurrency=1 deploy/selfhost/tests/public-jwks.test.mjs
```

This builds the exact backend and proves a real ES256 session against the public
proxy plus the refusal cases, then removes its own `bp-job-p5b-` project and
volumes. It neither applies application migrations nor completes steps 7–12. An
empty application schema is a hard prerequisite block for operator ingress. This
third rehearsal authorizes only step 5's own throwaway target; the independent
JWKS test neither migrates it nor replaces its authenticated journey.

On the fresh migrated target, read back one boot-installation receipt, one
`BOOTSTRAP_BASELINE` audit and one ENABLED PUBLICATION baseline for the exact
target before creating any accounts. Restart with the same receipt: those rows
and the fence must be unchanged. A stopped baseline stays stopped. A higher
signed boot policy with another bootstrap digest never installs another
baseline; `BOOTSTRAP_BASELINE_NOT_APPLIED` records that fact once. Boot receipt
anti-rollback and exact-current-receipt replay rules still apply independently.

Use these read-only queries in the protected SQL editor, replacing the target
literal with the exact target key from step 7. Save their results before and
after the same-receipt restart; do not print any provider account or credential:

PRACTICE equivalent (readback, same-receipt restart, exact readback comparison):

```sh
node "$RUN/rehearsal.mjs" "$RUN" boot-state
node "$RUN/rehearsal.mjs" "$RUN" restart
```

```sql
SELECT anti_rollback_version, receipt_digest, boot_policy_digest
FROM public.release_authority_boot_installations
WHERE target_key = '<exact-target-key>' ORDER BY anti_rollback_version;
SELECT action, manifest_digest, generation
FROM public.release_authority_audit
WHERE target_key = '<exact-target-key>' AND action = 'BOOTSTRAP_BASELINE';
SELECT a.manifest_digest, a.state, a.row_version, f.generation
FROM public.release_authority_activations a
JOIN public.release_authority_manifests m USING (manifest_digest, target_key)
JOIN public.release_authority_fences f USING (target_key)
WHERE a.target_key = '<exact-target-key>' AND a.cohort_id IS NULL
  AND m.manifest_bytes::jsonb->'body'->'scope'->>'kind' = 'PUBLICATION';
```

If Compose reports the backend `exited (1)`, reproduce ONLY this failed startup
in an own-project one-shot container to collect a redacted error:

```sh
node "$RUN/rehearsal.mjs" "$RUN" backend-diagnostic
```

Expected diagnostic: the exact startup error and nonzero command exit. It is not
a successful start. The helper redacts every generated secret before printing or
recording child output; it never opens a live credential or dumps environment.
Fix only an Appendix A configuration defect; report frozen product defects. Do
not run this action while the backend is healthy or use it as a second worker.

`journey` sends empty, credential-free bodies to the named future journey routes
on this closed practice target and records HTTP refusal codes only. It is NOT a
valid authenticated provisioning attempt, invitation acceptance, or successful
guard-chain journey. An HTTP diagnostic can exit 0 while every request refuses;
its process exit must never be reported as school-smoke success.

OWNER DEPLOYMENT: publish only the reviewed TLS proxy/origin. Database, REST and
administrative provider ports stay private. `/api` preserves `/api/v1` to NestJS
before SPA fallback; do not rewrite it to `/v1`. Local Storage's extra loopback
port is rehearsal-only. The appendix certificate is one-day throwaway TLS, not
public certificate evidence. No tunnel is started here. The base proxy's
forwarded client address requires the trusted edge; do not forge that header to
claim BFF/provider success. Verify the real trusted-proxy hop and origin at the
chosen target. Browser traffic is same-origin cookie + CSRF, never provider JWT.

## 9. Installed scheduler admission, bounded runs and durable receipts

`CRON_SECRET` is the independent root from step 2, injected backend-only. HTTP
schedulers supply its matching Bearer credential; the host CLI reads the same
backend credential. Neither credential presence, catalogue membership nor a
tenant/PUBLICATION profile grants execution. Amendment 6 is Proposed: the owner
must authorize the new boot-policy version separately for a real target. No
owner artifact is signed here. The appendix's existing PRACTICE root action
selects v3 and installs its practice-signed boot receipt in step 8. Existing
v1/v2 policies still refuse every job: CLI exit 1, HTTP 404
`RELEASE.OPERATION.DISABLED`. With admission, missing/blank credentials remain
HTTP 503 `CRON_SECRET_NOT_CONFIGURED`; invalid HTTP Bearer transport
remains 401.

All ten operations have server-derived CONTROL_PLANE scope, no human step-up
purpose, exact-job credential attestation, and a bounded item contract:

| Registry job             | Exact operation id                      | Maximum logical items per run |
| ------------------------ | --------------------------------------- | ----------------------------: |
| drain                    | scheduler.jobs.drain                    |                          1240 |
| payment-cleanup          | scheduler.payments.cleanup              |                         11000 |
| subscription-lifecycle   | scheduler.subscriptions.lifecycle       |                          1100 |
| event-feed-retention     | scheduler.events.retention              |                         25000 |
| comm-outbox              | scheduler.communication.outbox          |                           150 |
| principal-exit-fence     | scheduler.principals.exit_fence         |                            50 |
| cohort-export-generate   | scheduler.exports.generate              |                           100 |
| comm-evidence-expiry     | scheduler.communication.evidence_expiry |                           100 |
| audit-integrity          | scheduler.audit.integrity               |                            50 |
| tertiary-notice-dispatch | scheduler.attendance.notice_dispatch    |                          2000 |

The compiled catalogue describes each effect and item-idempotency mechanism;
these are work-item limits, not claims about arbitrary child SQL row counts.
Drain caps include queue, import, account-deletion, orphan and expiry work;
subscription expiry/dunning does not authorize otherwise-denied suspension or
win-back effects. Every reached child keeps its independent authority and
idempotency requirements.

PRACTICE only, after step 8's verified installation readback:

```sh
node "$RUN/rehearsal.mjs" "$RUN" scheduler-diagnostic
node "$RUN/rehearsal.mjs" "$RUN" scheduler-run
node "$RUN/rehearsal.mjs" "$RUN" scheduler-receipts
node --test --test-concurrency=2 deploy/selfhost/tests/crontab-example.test.mjs
```

The diagnostic measures every exact compiled registry path (`mapped=true`) but
does not itself execute work or prove admission. The separate run action invokes
all ten CLI jobs using the installed authority. Each successful run prints `ok`,
its opaque `receipt_id`, `outcome=SUCCEEDED` and a closed numeric/boolean
`counters` projection, never business payloads or protected item identifiers.
Each target/job/server-clock cadence slot has a durable STARTED fact committed
before work and an indexed terminal fact. The receipt readback filters to the
installed target and prints each operation's latest terminal outcome and bound.
Require all ten expected operations, terminal outcomes and counters; an empty
population may produce zero work, not fabricated first-school evidence.

HTTP and CLI share the same run identity. Replaying a completed slot returns its
recorded outcome/counters without repeating effects. STARTED without a terminal
receipt returns INDETERMINATE and does not retry uncertain work; FAILED and
SCHEMA_PENDING are not success, including on CLI replay (exit 1). Resolve the
underlying state through its item-specific recovery contract, never generic HTTP
mutation replay or manual receipt deletion.

`deploy/selfhost/crontab.example` still schedules exactly the ten registry jobs;
the inventory test pins that set and schedule. Do not install it unchanged:
reconcile the authorized target's exact artifact, credential custody and
cadence. Function targets use `backend/vercel.json`'s matching HTTP paths. Real
scheduler wiring and next-tick evidence are DEPLOYMENT ONLY; local practice is
not a production scheduler or release-readiness claim. Rollback must reconcile
the installed boot policy and schedules independently of code.

## 10. Bootstrap exactly one platform operator and release owner

PRACTICE from zero, only after step 8's baseline readback succeeds. Steps 10-14
run through ONE memory-only custodian invocation
([practice README, "Custodian run"](../../deploy/selfhost/practice/README.md#custodian-run));
do not run the superseded Appendix A operator actions (see the Appendix A
preface) or the practice driver without the custodian. Terminal A, from the
source clone:

```sh
cd "$RUN/repo"
node deploy/selfhost/practice/custodian-run.mjs preflight sections-12-14
```

Expected, in order: `PRACTICE_CUSTODIAN_PREPARED account=created factor=verified grant=confirmed`,
`PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT status=1 code=HOSTED_BOOTSTRAP_REFUSED counts=unchanged`, then
`PRACTICE_CUSTODIAN_READY production_boot=required type=continue` (leave it
waiting; step 11 continues it). Inside the backend container the custodian uses
the provider's supported administrative account creation API, then its password
and TOTP enrollment/verification APIs for that one synthetic operator. Signup
stays off. Password, factor secret and transient provider session stay in
process memory; only statuses are printed. The repository's protected CLI entry
then creates the two grants, and the custodian calls it a second time with the
same inputs: that repeat must answer the generic `HOSTED_BOOTSTRAP_REFUSED`
(exit 1) and write nothing, or the whole preparation refuses. The CLI prints that
refusal from one catch-all, so it proves only "refused"; "wrote nothing" is
checked separately: the custodian reads the Appendix A `operator-readback`
grant/binding/audit counts (`BOOTSTRAP_COUNTS_SQL` in
`deploy/selfhost/practice/custodian-stack.mjs`, in a `READ ONLY` transaction)
before and after the repeat, requires one operator grant, one release-owner
grant and one bootstrap binding before it, and refuses unless all six counts are
identical after it. This is not an
administrator invitation or an application session seed. Do not rerun account
creation after partial failure. Read-only counts afterwards:

```sh
node "$RUN/rehearsal.mjs" "$RUN" lifecycle-state
```

Expected `verified_provider_factors` 1, `active_bff_factor_bindings` 1,
`school_admin_grants` 0 and `schools` 0. `lifecycle-state` does not count the two
platform grants or the bootstrap audits; their unchanged state across the
refused repeat is the custodian's before/after count comparison, reported only
as `counts=unchanged` on the `PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT` line.

OWNER DEPLOYMENT only after migrations, verified authority prerequisites and
provider administration: create the intended confirmed provider subject with
public signup OFF, record its UUID, and enroll exactly one TOTP factor through
the approved provider administrative ceremony. Complete provider verification
and record that factor's UUID; an unverified factor is insufficient. This is not
contact-equality identity lookup or pre-profile browser enrolment. Inject
`DATABASE_URL`, `BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET`, independent
`BP_BOOTSTRAP_CONFIRMATION` and exact `BRIGHTPATH_BOOTSTRAP_DATABASE_HOST` into
a one-shot protected process; no env download. Then:

```sh
NODE_ENV=production node backend/scripts/bootstrap-hosted-operator.mjs \
  --provider-subject '<confirmed-provider-uuid>' \
  --provider-factor-id '<verified-provider-totp-factor-uuid>' \
  --database-url-env DATABASE_URL \
  --secret-env BP_BOOTSTRAP_CONFIRMATION \
  --reason 'initial hosted platform operator'
```

Expected lines, exit 0:

```text
HOSTED_BOOTSTRAP_GRANTED grant_id=<opaque-id>
HOSTED_BOOTSTRAP_FACTOR_BOUND binding_id=<opaque-id>
```

The binding id is the APPLICATION reference for step-up, not the provider id.
The CLI reads provider-owned `auth.mfa_factors` in the same database and
requires exactly the named verified TOTP of the named user. It writes BOTH
non-delegable MFA-required PLATFORM grants (`platform_operator` and
`platform_release_owner`), one ACTIVE `BOOTSTRAP` binding and three bootstrap
audit facts in one transaction under the platform-grant lock. No browser
session, handle, tenant or enrolment is invented. No factor, multiple verified
TOTPs, wrong id/user/type/status or any persistence failure refuses atomically
with `HOSTED_BOOTSTRAP_REFUSED`, exit 1. The older note saying the
operator-session source is unregistered is obsolete: the current source IS
registered. The v2 baseline must already have been installed on the empty
account population in step 8. Bootstrap grants alone never enable login or
replace that baseline.

Read back the exact subject/grants, binding and three audit classes through the
protected SQL editor using bootstrap reference section 1's read-only projection.
Require one active tenant/school/organization-null profile, one of each grant
for the same principal, matched starts, correct closed operations, one ACTIVE
binding with `provenance=BOOTSTRAP`, null enrolment fields, the named provider
factor and one audit each (including `access.mfa_factor_binding.bootstrapped`).
A repeat must return `HOSTED_BOOTSTRAP_REFUSED`, exit 1, counts unchanged. Every
refusal is generic: reconcile state read-only, never delete rows to rebootstrap.
Remove both temporary secret inputs from the runner/store after ANY attempt. No
operator bootstrap may precede step 8's measured baseline installation.

Account-free fixture diagnostic, NOT this deployment's operator:

```sh
node --test --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs scripts/hosted-operator-factor.test.mjs scripts/hosted-operator-step-up.test.mjs
```

Expected zero failures and exit 0; this replays the full migration chain in
isolated in-process PGlite with a provider double, not real provider creation.
PGlite serializes CLI transactions; its concurrent-call test is not evidence of
two-session PostgreSQL lock contention.

The separate gate proof requires native `initdb` and `pg_ctl` on PATH and owns a
`bp-job-p7-*` temporary cluster, with Unix socket only and guaranteed shutdown:

```sh
node --test --test-concurrency=2 scripts/hosted-operator-concurrency.test.mjs
```

Expected
`P7 PostgreSQL contention: two CLI transactions, one winner, grants=2 bindings=1 audits=3`,
zero test failures and exit 0. It replays the full migration chain and measures
the losing connection waiting on the actual advisory lock, not a lock shim.

## 11. Owner acceptance, signed profiles, release-control session and step-up

PRACTICE authenticated ingress, after step 10, continues the SAME custodian.
Terminal B, a fresh production-mode boot of the installed root, then the
in-container health check:

```sh
cd "$RUN/repo"
docker compose --env-file /dev/null --project-name bp-job-p-c4f1 --file ../compose.json up -d --wait --wait-timeout 120 --no-build --no-deps --force-recreate backend
docker compose --env-file /dev/null --project-name bp-job-p-c4f1 --file ../compose.json exec -T backend node -e 'fetch("http://127.0.0.1:3000/api/v1/health").then(r=>{if(!r.ok)process.exitCode=1;else console.log("PRACTICE_CUSTODIAN_PRODUCTION_HEALTH_OK")}).catch(()=>{console.error("PRACTICE_CUSTODIAN_HEALTH_REFUSED");process.exitCode=1})'
```

Expected `PRACTICE_CUSTODIAN_PRODUCTION_HEALTH_OK`, exit 0. Then type the literal
line `continue` in Terminal A. The custodian's driver signs the operator in
through the BFF login with same-origin Origin/Fetch Metadata, and for every
control act requests a fresh `PLATFORM_RELEASE_CONTROL` elevation bound to that
exact operation (`bound_operation`, the operation's `idempotency_key` and
`evidence_digest`, the application `factor_ref` = step 10's binding id). It
then admits the non-boot PUBLICATION, stages it, revokes the boot baseline and
enables PUBLICATION (below), each followed by an independently elevated intent
read-back. The ledger shows `PRACTICE_HTTP method=… path=… status=… code=…`
lines only, including the `GET /api/v1/release-authority/intents/sha256:<hex>`
read-backs. No admit-artifact runs from zero: the fresh boot already admitted
the boot artifact (its `ADMIT_ARTIFACT` audit actor is `signed-boot-installation`);
a later artifact uses the custodian's `admit-artifact` action and must answer
201 `ADMITTED`. Any refusal stops the custodian with `PRACTICE_CUSTODIAN_REFUSED`;
reconcile it, never rerun with a new identity.

`init` already writes the practice login budgets and ceremony lifetimes from
the repository's public template fixture; `configure-policy` only repairs an
older initialized rehearsal. If login returns `AUTH.CEREMONY.BUDGET_EXHAUSTED`
before the first provider call, check that configuration before calling it
actual exhaustion; never raise a budget to mask exhaustion.

Superseded diagnostics: Appendix A's `operator-login`, `operator-step-up`,
`step-up-diagnostic`, `identity-diagnostic` and `login-diagnostic` read the
operator capture `operator.private.json`, which the custodian never writes; they
apply only to an older initialized rehearsal and cannot run from zero. From
zero, diagnose a refusal from the custodian ledger's exact route/status/code and
the identifier-free backend logs of this project only.

Observed on the third rehearsal: provider password issuance, public JWKS and
backend verifier all succeeded, but the real BFF login returned HTTP 503
`RELEASE_AUTHORITY_UNAVAILABLE`. The live denial signal was
`release_authority_denied_total{reason=RAW_RESPONSE_ADAPTER_NOT_INSTALLED}`.
`usesRawResponse` treats `@Res({ passthrough: true })` as raw output; the gate
rejects it before the login handler. This is a PRODUCT defect, not a missing
secret or permission to relax fencing. Stop steps 11–14's dependent journey;
record the baseline, factor/grant readbacks and independent health separately.

OWNER ONLY O4: Amendment 4 acceptance. Read its FINAL file, not the superseded
draft. Exact repository commands, `show` permitted, `SIGN` human owner only:

```sh
python3 scripts/sign-adr007-amendment-4.py show
python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers '<absolute-owner-allowed-signers-path>'
```

Expected show:
`SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`.
Adding section 9 changes the amendment bytes and SHA-256. The unchanged pinned
show script instead refuses with
`amendment bytes differ from the reviewed digest; a new review is required`
until the owner reviews the final amendment and refreshes the signing workflow's
reviewed pin. No worker updates that pin, signature or receipt; the old digest
cannot attest this addition. Expected human SIGN: `SIGNED LOCAL COMMIT: <sha>`;
verify and deliver the public receipt/signature by the governed path. This
worker runs only show and never opens the owner's key, signing configuration,
allowlist or receipt. Do not fabricate a repository receipt to satisfy a test.

What changes after this signature: a verified NON-practice boot may install the
release-control adapter instead of `RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED`. It
does not by itself install a baseline, map missing routes, deliver email, or
enable a profile. PRACTICE bypasses only this acceptance prerequisite on its
exact marked verified target, not the remaining code or authorization checks.

OWNER ONLY O5/O6: supply the reviewed public body, never a private key, to the
non-signing producer. These commands print the exact domain-separated payload
and its `PUBLIC_SIGNING_PAYLOAD_DIGEST=sha256:<hex>` and exclusively create the
payload file (no overwrite):

```sh
node backend/scripts/hosted-release-root.mjs show-profile "$PUBLIC/baseline-profile.body.json" "$PUBLIC/baseline-profile.payload"
node backend/scripts/hosted-release-root.mjs show-profile "$PUBLIC/school-profile.body.json" "$PUBLIC/school-profile.payload"
node backend/scripts/hosted-release-root.mjs show-widen "$PUBLIC/school-widen.body.json" "$PUBLIC/school-widen.payload"
```

If prepare already produced a payload, omit the last argument and compare the
displayed digest with the existing file. The command validates closed body
shape, not release readiness; signatures, evidence, scope, sequence, state and
live step-up remain server-enforced. WIDEN names the exact target, manifest,
edge and intent. The surrounding transition request binds its expected row
version through the operation's evidence digest; do not invent a receipt field.
The baseline/school profile signer and the root widening signer are distinct
authority classes. Only the human owner uses step 7's SIGN and envelope commands
with these new body/payload names. No agent signs. Practice output includes
these body/payload/envelope triples plus baseline stage/enable WIDEN receipts;
none may be reused on a real target. A SCHOOL cohort remains STAGED, never
promoted to the cohort-free ENABLED baseline.

P5's provider configuration now uses the generated asymmetric signer and public
JWKS, with internal service-key verification preserved (step 2 and the self-host
README). The backend explicitly enforces JWKS without a shared user-token
secret. Successful boot/root signatures still do not prove the BFF journey: an
admitted PUBLICATION baseline remains required by ADR-007 section 7 and
Amendment 4 point 8. The isolated diagnostic
`BP_P5_IMAGE=<own-bp-job-p5-image> node deploy/selfhost/tests/asymmetric-jwt-proof.mjs`
requires a measured-empty own-project database, applies the repository migration
runner, seeds one synthetic provider account, and demands BFF HTTP 200. It
reports only statuses and removes its own project even on failure. It is not an
activation driver; without baseline authority it must fail, never choose `dual`
or generate/install a fake provider session. Migration/seed authorization must
explicitly cover this throwaway diagnostic before it is run.

Required authenticated sequence (not a success claim): install v4's
once-per-target signed exact-three-operation PUBLICATION bootstrap baseline,
then sign the operator in through the BFF. CONTRACT-SCHOOL-BY-KIND / INV-SEC-265
allows the installed `profile-contract.json` to be one unchanged legacy object
or the closed set `{"schema":"brightpath.profile-admission-contract-set.v1","contracts":[PUBLICATION,SCHOOL]}`. Each member is complete; canonical
kind occurs at most once. PUBLICATION pins the exact publication id; SCHOOL
and TENANT entries carry only `{kind}`, no ids. Boot verifies the exact file-byte pin before parsing and
refuses malformed/duplicate sets. Admission and transition re-verification
select PUBLICATION by exact scope and SCHOOL/TENANT by kind: no merge, trial or fallback.
`baseline-contract.json` and the three-only boot baseline remain unchanged.

For practice, generate with `--profile-contract-set publication-school` and
`--boot-policy v4 --serve true --socket-dir /tmp/practice-signer`. The root's original practice keys remain only
in that signer's memory; keep the named practice signer running until the
post-provision school signing completes. It reads no external private-key file.
Generation emits no placeholder SCHOOL profile and no stand-in cohort SQL.
The non-boot
`publication-profile.signed.json` follows the boot baseline's sequence and
digest, enables exactly five PUBLICATION operations (`auth.bff.web_session_login`,
`auth.bff.web_session_refresh`, `auth.bff.web_session_logout`,
`identity.platform_administrator.invitation_issue`, `auth.bff.setup_complete`;
the web-session step-up is a v4 bound prerequisite, never a PUBLICATION
operation), and has signed generation-time PUBLICATION stage/enable WIDEN
receipts with readable intent ids.
After provisioning, the root `school --tenant <returned-tenant> --school
<returned-leaf> --out /out/root` subcommand emits `school-profile.signed.json`
under `root/schools/<returned-leaf>/`. It follows that PUBLICATION manifest and contains all
five PUBLICATION operations plus its SCHOOL operations, including the
web-session step-up. Its only
WIDEN receipt is `school-widen.signed.json`: DISABLED -> STAGED.

Admit the non-boot PUBLICATION manifest DISABLED, STAGE it, terminalize the old
cohort-free baseline by the served owner emergency-disable REVOKE act (never
rewrite its signed document or contract), then ENABLE the new PUBLICATION
manifest. This leaves exactly one non-terminal cohort-free PUBLICATION
baseline. Provision and reconcile the exact returned tenant/leaf, then sign
SCHOOL and its cohort membership for those ids. Admit SCHOOL DISABLED, submit
`POST /api/v1/release-authority/cohorts/changes` with the signed cohort document
and exact membership string, then STAGE only. Check HTTP 200 intent read-back
after each control act before the next. Do not reinstall boot policy or restart:
the installed kind contract admits new school scopes without changing its pin.
ADR-007 section 6 says the cohort never leaves STAGED; its STAGE
transition is go-live. Do not change COHORT_CANNOT_BE_BASELINE or its refusal
assertion. Every control act and intent readback needs a fresh one-use
`PLATFORM_RELEASE_CONTROL` step-up bound to that exact operation and semantic
input. Provisioning instead uses `PLATFORM_TENANT_LIFECYCLE`.

The bounded P driver is `deploy/selfhost/practice/rehearsal.mjs`; it runs only
as the custodian's child (`custodian-run.mjs preflight …`), never bare: a bare
invocation refuses with `PRACTICE_OPERATOR_INPUTS_MISSING` before any network
effect. The custodian injects the operator's
`BP_PRACTICE_OPERATOR_EMAIL`, `BP_PRACTICE_OPERATOR_PASSWORD`,
`BP_PRACTICE_OPERATOR_SUBJECT`, `BP_PRACTICE_OPERATOR_FACTOR_REF` and
`BP_PRACTICE_OPERATOR_TOTP_KEY` in the process environment. Do not put values
in argv or history. The driver deliberately does not read private captures,
secrets.json or .env. Missing inputs stop before network effects.
Custodian/driver actions are `admit-artifact` (later artifacts; the boot artifact is already
admitted), `publication`, `cohort` and `provision-onboard` (an already-published
stack only; superseded from zero), and the ordered
`sections-12-14` continuation (preflight -> publication -> provision -> school
signing -> admit-profile -> change-cohort -> stage -> onboarding -> smoke).
Use that single continuation, not `cohort` before provisioning. A refused control act stops dependent work;
never retry an ambiguous creation with a new intent. Intent readback is served
and separately elevated. Its step-up binds the intent id itself as the
idempotency key, and the server accepts only `sha256:<64 lowercase hex>` keys:
every intent id that will be read back, including the intent id written into a
real-target owner WIDEN receipt, MUST have that shape. The driver refuses any
other intent before the control act. Only method/path/status/code are logged. Real-target
owner signing, acceptance and credential custody are unchanged.

The exact currently served paths are `POST /api/v1/auth/web-session/login`,
`POST /api/v1/auth/web-session/elevate`, MFA `challenge`/`verify` beneath
`/api/v1/auth/web-session/mfa`, the four POST paths beneath
`/api/v1/release-authority/manifests` (`admit-artifact`, `admit-profile`,
`transitions`, `recover`), POST `/api/v1/release-authority/cohorts/changes` and
GET `/api/v1/release-authority/intents/:intentId`.
With a verified installed v4 policy and the exact-three bootstrap baseline,
the authenticated prerequisite class does not require a product profile.
Expect HTTP 200 for a correctly bound release-owner elevation and HTTP 201 for
artifact admission, with durable readback and atomic consumption of its proof.
Provisioning uses a distinct `control-plane:platform.tenant.provision` binding,
purpose `PLATFORM_TENANT_LIFECYCLE`, the live provisioning capability and the
operation's own first-school test; it does not require release ownership.
V1, missing production owner receipts, a tenant-bound or revoked principal,
missing live grants and mismatched operation/evidence remain refusals. Status,
factor discovery, enrolment, recovery and the step 13 invitation/setup paths
remain subject to their exact signed profiles; record each refused route/code
without treating it as authority to broaden the bootstrap baseline. Provider
authentication, real delivery, non-practice installation and profile enablement
still require their own evidence; payload generation or the repository's
explicit-provider-double HTTP proof is not live deployment proof.

## 12. Provision first tenant AND first school (not the slug-only API)

Only after step 11 works, a fresh first-school lifecycle-bound step-up and the
closed `BP-TENANT-PROVISION-001` capability are required. Exact HTTP operation
through the portal's same-origin BFF/CSRF transport:

```text
POST /api/v1/platform/tenants/provision
{"owner_contact_email":"<intended-school-owner>","country_code":"<approved-country>","institution_type":"<approved-type>","institution_name":"<school-name>","legal_ack":true,"topology":"STANDALONE","intent_id":"<stable-uuid>"}
```

PRACTICE: no separate command. After PUBLICATION is ENABLED the same custodian
continuation (`sections-12-14`) provisions; afterwards read the counts:

```sh
node "$RUN/rehearsal.mjs" "$RUN" lifecycle-state
```

The continuation posts a synthetic first school (`KE`, `k12`,
`Practice First School`, an `.example` owner contact, `STANDALONE`, a new
`intent_id` recorded in `publication-provision.public.json`) under a fresh
`PLATFORM_TENANT_LIFECYCLE` step-up bound to that exact input through the
image's own `provisioningBinding`, then replays the SAME intent under a fresh
step-up as its read-back. It is admitted by the boot policy's first-school
condition (Amendment 4 point 7): the tenant table must be empty. Expected two
`PRACTICE_HTTP method=POST path=/api/v1/platform/tenants/provision status=201 code=none`
lines, then `lifecycle-state` with one school, one committed provision and one
pending invitation; the SCHOOL administrator grant appears only after step 13's
acceptance.

The operator's authority here is its PLATFORM access grant, read from the
grant store; no `user_roles` role label is involved (INV-AUTHZ-173). A refusal
stops the custodian; never rerun it with a new intent. The superseded
`provision-diagnostic` needs the old operator capture and cannot run from zero.
In this project's backend logs a grant-store refusal shows
`tenant.provision denied: ACCESS.AUTHORITY.DENIED`, and a role-label gate shows
an `authz_denied` line with reason `ROLE_INSUFFICIENT` and the route template only.

Expected HTTP 201 coherent `tenant_id` and `organization_ids`. The first
organization is the operational leaf; `schools.id` is a different profile UUID.
Before invitation, the practice driver calls the original root's `school`
subcommand with those exact ids, then admit-profile -> change-cohort -> stage.
A profile-scope or cohort-membership mismatch refuses before any school control
request. Every act uses fresh readable intent and separately elevated read-back.
Provisioning creates the tenant, standalone root/leaf school pair and pending
owner invitation atomically, not a second independent school creation. A
slug-only `POST /platform/tenants` is NOT a substitute. GROUP is unsupported
here; do not fabricate hierarchy. Do not retry ambiguous creation with a new
intent. Before a signed profile enables
`GET /api/v1/platform/tenants/provision/:intentId`, recovery of an uncertain
outcome is a replay of the SAME intent id and identical semantic input through
the POST above, under a fresh operation-bound `PLATFORM_TENANT_LIFECYCLE`
elevation (`INTENT_ID` idempotency, effect `ZERO_OR_ONE`; ADR-007 Amendment 4
section 7). A spent proof cannot be replayed. The lookup stays catalogued and
refused until that exact signed-profile enablement; do not enable it by
inference. After enablement, status readback must name that same intent.

The provisioning route now delegates its operation-bound check to
`TenantProvisioningStepUpGuard`; this is not signed profile enablement or proof
of a live successful provision. If operator ingress or step-up is blocked, do
not make a purported authenticated provisioning call. After resolution require
database readback of the coherent school pair and the final SCHOOL administrator
grant, not just a successful POST. Pending tenant entitlement/trial/SaaS
activation must use approved admitted lifecycle operations; no default
subscription tier is granted by this runbook.

## 13. First-school administrator invitation, setup-complete acceptance and sign-in

Practice scope decision PRACTICE-PUBLICATION-SCOPE (2026-12-14 23:57 CST),
amended by PRACTICE-PUBLICATION-SCOPE-A1 (2026-12-15): the non-boot PUBLICATION
profile is limited to the exact-three baseline plus
`identity.platform_administrator.invitation_issue` and setup-complete: five
PUBLICATION operations. The web-session step-up (including the operator's
PLATFORM_ROLE_GRANT step-up before the invitation) is a v4 bound prerequisite,
never a PUBLICATION operation (`deploy/selfhost/practice/practice-root-core.cjs`
`publicationRequirements`). The invitee's
session status comes from the SCHOOL cohort its school is assigned to. Recovery
start, recovery complete and `identity.principal.bind` remain unlisted and
refused; section 13 does not call the separate accept route. This decision
adds no catalogue entries, adapters or backend authority. Real-target owner
steps in OWNER-SIGNING-SHEET-20261213.md are unchanged.

The installed contract set in section 11 resolves the former single-contract
admission boundary. Use PUBLICATION DISABLED -> STAGED -> ENABLED, provision,
sign for the provisioned scope, admit SCHOOL, change-cohort, then SCHOOL
DISABLED -> STAGED only. The practice driver reuses the in-memory
firstSchoolOnboarding helper for invitation -> setup -> fresh administrator
sign-in -> status readback, with a fresh PLATFORM_ROLE_GRANT elevation before
invitation. It checks the provisioned tenant/leaf against the signed SCHOOL
scope and refuses a mismatch rather than inventing authority. See
[the current bounded evidence](../evidence/practice-publication-driver-20261215.md)
for executed checks and remaining live prerequisites; this text claims no
stack success. Recovery and principal binding remain unlisted.
The continuation invokes `deploy/selfhost/practice/first-school-smoke.mjs` if
present after onboarding; otherwise it stops with `FIRST_SCHOOL_SMOKE_MISSING`.

Use the invitation mechanism, not a second seed/operator SQL grant. Email is
off at launch (owner ruling O10). The provisioning call's response carries no
link, so with the in-app port the pending owner invitation it created is
withdrawn (owner_state `INVITATION_UNUSABLE`, INV-SEC-219): that is expected,
not a failure. The operator then issues the first administrator invitation with
no portal form, by this exact BFF call under the operator session, CSRF, fresh
re-authentication and MFA proof:

```text
POST /api/v1/platform/tenants/<tenantId>/administrator-invitations
Idempotency-Key: <not required; the intent id is the replay key>
{ "intent_id": "<new uuid>", "leaf_school_id": "<leaf school id>", "contact_email": "<administrator email>" }
```

The 201 body carries `setup_link` and `link_shown: true` once, over the
authenticated operator session (INV-SEC-218). Its exact contract is
OWNER-INVITE-002-PLATFORM-ADMIN-INVITATION.draft.md, still unsigned. Amendment 5
already carries the owner's acceptance in commit `1a1a1f2b28`; no agent repeats
that signature. The typed entry grants nothing: until the owner accepts that contract,
issues TRUST-R5 and signs the frozen profile/artifact/non-boot manifest and
target-specific activation receipt, the operation stays disabled. The signing
order is in `docs/product/receipts/OWNER-SIGNING-SHEET-20261213.md`.
Hand the link to the administrator in
person or over an approved private channel; record only that it was handed over
and when, never the link. A replay of the same intent returns no link; revoke and
issue a new invitation to get a new one. Open `/accept#t=...&purpose=setup` in the
intended browser without exporting the fragment. Complete the BFF setup/password
ceremony: it IS row 11's invitation acceptance. Then sign in freshly. Never
call the separate identity/invitations/accept route; it remains unlisted and
non-pre-principal. Exact operation
boundaries:

```text
POST /api/v1/auth/web-session/setup/complete
POST /api/v1/auth/web-session/login
GET /api/v1/auth/web-session/status
```

Invite a first-school administrator with an address that has no account.
A pre-existing subject not recorded on THIS invitation's claim is never bound,
profiled or credentialed: the same opaque setup answer is returned, the
invitation remains pending, and a redacted audit row records existing-subject-
not-bound. V1 provides no separate proof-of-control acceptance route. Setup
reserves its provider subject id durably before creation. An interrupted retry
uses only that recorded id; an expired invitation needs authorized reissue,
which inherits the recorded claim through explicit restricted-deletion lineage,
never through a contact lookup (SETUP-EXISTING-SUBJECT).

Expected: setup completes; invitation consumed once; active verified principal
and exactly one SCHOOL-scoped `school_administrator` grant at the new leaf;
sign-in issues only the opaque host-only HttpOnly Secure session cookie and
session-bound CSRF. Refresh/logout remain same-origin; browser JavaScript gets
no provider bearer. Enroll administrator MFA if the approved profile requires it
through its separately admitted ceremony, not the platform prerequisite class.

Delivery is the in-app port (INV-SEC-219): it needs `BFF_PORTAL_ORIGIN` set to
the exact https portal origin, otherwise issue withdraws the invitation. Setup
completion needs Amendment 5 and TRUST-R5 plus the reviewed non-boot PUBLICATION
manifest, artifact/TCB/profile signatures and exact live-activation receipt.
The boot-installed baseline stays exactly sign-in, refresh and logout. Until
that admission production setup completion remains refused by release
authority; a typed entry is not ENABLED admission. Stop and record that gap; do not enable
development capture or public signup. OWNER-INVITE-002's proposed in-app-only
exception to Amendment 5's mail prerequisite requires the owner's signature;
it admits no system mail and recovery stays disabled.

The executable onboarding acceptance driver is
`deploy/selfhost/seed/first-school-onboarding.mjs` (`firstSchoolOnboarding`).
Supply the already elevated operator BFF client, the same-origin anonymous
transport, fresh invitee `signIn`, exact portal origin/tenant/leaf, new issue and
setup intents, and the invitee's owner-custody credentials in memory. It consumes
only the first in-app response, validates origin/purpose, completes setup, signs
in and verifies status/tenant/CSRF; it never calls separate accept, reads capture
or email, or prints the link. The synthetic journey-principal seed calls this
same driver. Do not run that SQL-backed staging seed against a production target.
Grant-count and school-workflow readbacks below are still required; the driver's
successful return alone does not establish a working first school.

## 14. Acceptance smoke: prove a working first school, not merely health

First school is NOT REACHED until observed. The `sections-12-14` publication
driver covers release-control ordering and step 13, not completion of this smoke.
The separate `deploy/selfhost/practice/first-school-smoke.mjs` driver uses the
invited administrator's new password, a fresh BFF cookie and rotating CSRF, then
enrols, verifies and challenges TOTP in process. It never prints response bodies,
credentials, cookies, codes or the enrolment URI. Do not substitute the operator,
seed credentials, SQL-created records or invented prerequisite IDs.

The old class/student/bulk-mark bindings were not release-catalogued. Their
replacement map below is bound to
`backend/src/release-catalogue/release-catalogue.entries.ts`, the practice SCHOOL
profile selection in `deploy/selfhost/practice/practice-root-core.cjs`, and the
controllers/DTOs named below. Catalogue membership is not activation or a grant.
Every actual refusal stops the driver immediately; a step that cannot be
independently observed is a GAP, and independent steps continue. Each GAP line
names its requirement row and the exact line of
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` that enables (list A)
or excludes (lists B/C) that row (`deploy/selfhost/practice/step14-gaps.mjs`;
`first-school-smoke.test.mjs` proves each line). A GAP on a row the profile
enables is a FAIL, not an accepted gap. No live success is pre-recorded.

| Step | Catalogued mapping and required observation | Empty-school gap / driver behavior |
| --- | --- | --- |
| Health | `GET /api/v1/health` and `/health/detailed`: 200, healthy and every check up | Independent measurements below; not proof of a working school. |
| Invited administrator | `POST /api/v1/auth/web-session/login` with `email`, `password`; `GET /api/v1/auth/web-session/status` | Check tenant/principal and password setup; all later calls carry cookie, unsafe calls carry `X-BP-CSRF` and same-origin metadata. Backend grants, not role labels, authorize school effects. |
| MFA | `POST /api/v1/auth/web-session/mfa/enroll` with v4 `intent_id`, then `/verify` and `/challenge` with `factor_ref`, six-digit `code`; status read must show `aal2` | `WebCeremonyMfaEnrollDto`/`VerifyDto`/`ChallengeDto`; secret comes from `otpauth_uri`. Wait for a fresh TOTP time-step before challenge; preserve rotated cookie/CSRF. Enrol/verify catalogue admission is parallel work: until admitted, expect an honest 404 refusal, not a bypass. |
| Academic year and calendar | `POST /api/v1/academic/calendars` with `intent_id`, existing `academic_year_id`, `terms` (`term_no`, `label`, `starts_on`, `ends_on`); `POST /academic/calendars/:id/publish` with `intent_id` | GAP, enabled row `BP-ACADEMIC-CALENDAR-001` (profile line 102): year creation is catalogued as `POST /api/v1/academic/calendar-years` (the legacy `/academic-years` stays uncatalogued), but no catalogued GET reads a year or calendar back, so neither can be independently observed. `RecordBoundaryCalendarDraftDto` and `academic-calendar-draft.helper.ts` require an existing year. The driver does not write what it cannot read back. |
| Grade/level | `POST /api/v1/academic/level-structures` with `intent_id`, `organization_id`, `schema_variant_id`, `effective_from`, `levels` (`code`, `name`, `ordinal`); read `GET /academic/level-structures/in-force?organization_id=...` before and after | The acceptance write (enabled row `BP-ACADEMIC-LEVEL-001`, profile line 103), confirmed by the independent catalogued `in-force` readback. `LocalePolicyCreateLevelStructureDto`: use only the observed leaf and independently admitted schema variant supplied by caller. Driver takes the school date from the first read, creates one synthetic level only if no structure exists, and compares persisted ID, leaf, variant and levels on readback. Without an admitted variant, or with an existing structure, the write is `BLOCKED` (never overwrite a school's structure) and the acceptance is not reached. |
| Class | `POST /api/v1/academic/cohorts` with `intent_id`, `calendar_version_id`, `name`, `level_code`, `capacity` | `RecordBoundaryCohortPublishDto` requires a published period and active grade. GAP, enabled row `BP-ACADEMIC-COHORT-001` (profile line 105): cohort list/version GETs are uncatalogued, and the year/calendar it needs is itself unobservable. Driver does not call legacy `/classes`. |
| Learner enrolled into class | `POST /api/v1/enrolment-memberships` or enrolment-batch create/items/commit; catalogued `GET /api/v1/enrolment-batches/:batchId/items` reads item outcomes | GAP, enabled rows `BP-LEARNER-ONBOARD-001` (profile line 137) and `BP-ENROLMENT-CREATE-001` (profile line 108): learner creation is catalogued (`POST /api/v1/schools/:organizationId/learner-onboarding`) but no catalogued GET reads a learner back; catalogue `enrolmentBatchEntry` says existing learners only, and membership creation consumes an existing learner and cohort. A batch read cannot bootstrap an empty school or prove learner creation. Driver emits learner and enrolment gaps without seeding children. |
| Attendance policy | `POST /api/v1/attendance/policies` with `intent_id`, `configuration`; `POST /attendance/policies/:id/publish` with fresh `intent_id`, returned `base_version`; `GET /attendance/policies/current` | `CreatePolicyDraftDto`/`PublishPolicyDto`: driver independently drafts/publishes synthetic session `smoke`, enabled status `PRESENT`, correction window zero; checks returned ID/status/configuration, then reads `GET /api/v1/attendance/policies/current` (catalogued `attendance.policy.current`) and compares the returned ID, `published` status and configuration as the independent readback. Enabled row `BP-ATTENDANCE-POLICY-001` (profile line 110) is no longer a GAP; this write is still not the acceptance write. The policy list GET is catalogued too (`attendance.policy.list`) but not driven. |
| One attendance mark and readback | `POST /api/v1/attendance/configured-sessions` with `intent_id`, `cohort_id`, `session_date`, `configured_session_id`; `POST /:id/commits` with `intent_id`, `base_roster_version`, `policy_version_id`, `marks` (`learner_id`, uppercase `status`) | `OpenConfiguredSessionDto` expects `classes.id`, not an invented cohort-version ID. `CommitConfiguredSessionDto` requires every roster learner explicitly marked. GAP, enabled rows `BP-ATTENDANCE-CAPTURE-001` (profile line 112) and `BP-ATTENDANCE-PROJECTION-001` (profile line 115): no enrolled class/learner, so no configured session exists to open, commit or read back. The roster/session GETs are now catalogued (`attendance.session.roster`, `attendance.session.read`) but need that session; the driver prints `attendance-readback GAP roster-read-requires-configured-session`. Driver must not call legacy bulk-mark or silently treat session open as a mark. |

Run only on the independently authorized synthetic practice target after step 13.
The caller must supply `email` and `password` as JSON on stdin from memory (for
example the onboarding custodian pipes its in-memory JSON directly); never use a
credential file, command-line password or captured session. The public inputs
are the provisioning result itself: `--tenant` is its `tenant_id` and `--school`
its `organization_ids[0]` (the operational leaf). `--schema-variant` is optional
and only an independently admitted variant; without it the level create is
`BLOCKED` and the acceptance is NOT_REACHED (no variant row exists on a from-zero
target until an owner/counsel decision admits one). Do not guess or invent any of them.
The process trusts the target's certificate through its own CA only
(`NODE_EXTRA_CA_CERTS=$RUN/certs/leaf.crt` on the practice stack); never disable
TLS verification. The practice origin `https://bp-job.localhost:<port>` is
resolved by the operator host's own resolver (the driver's client dials
127.0.0.1); unless every address is loopback the smoke stops at
`STEP14 origin-resolve REFUSED status=0 code=LOCALHOST_NOT_LOOPBACK` before
sending any credential. In the practice continuation `sections-12-14` supplies all of
this itself (`deploy/selfhost/practice/rehearsal.mjs` `runFirstSchoolSmoke`).

```sh
# stdin: caller-owned in-memory JSON {"email": ..., "password": ...}
NODE_EXTRA_CA_CERTS="$RUN/certs/leaf.crt" node deploy/selfhost/practice/first-school-smoke.mjs "$BASE_URL" --tenant "$PROVISIONED_TENANT" --school "$PROVISIONED_SCHOOL"
```

The module also exports `firstSchoolSmoke({ baseUrl, email, password, tenantId,
schoolId, schemaVariantId })` for a custodian that already holds the sign-in in
memory. One line per attempted step is printed as `STEP14 <name> <status>`.

Verdict (CTO ruling 2026-12-18). Step 14 prints PASS only when the invited
administrator signs in, the session is in the provisioned tenant, MFA reaches
`aal2`, the provisioned leaf school is read (`level-structures/in-force`), and one
school write (the level-structure create) is confirmed by an INDEPENDENT readback
through the catalogued `GET /api/v1/academic/level-structures/in-force`, and every
GAP line names a row the profile excludes. Then it prints
`STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write-readback gaps=<n>`
and exits 0. Otherwise:

- Any refusal prints the step's exact HTTP status and machine error code
  (credential-like or absent codes are redacted), then `STEP14 verdict FAIL at=<step>`,
  stops all later requests and exits 1; transport failures use status 0.
- Any GAP on a row the profile enables ends
  `STEP14 verdict FAIL at=<first such step> enabled-gaps=<n>` and exits 1, even if
  the acceptance write was confirmed.
- With no enabled-row GAP but no confirmed acceptance write (it was `BLOCKED`:
  no admitted schema variant, or an existing structure) it ends
  `STEP14 verdict NOT_REACHED at=<step>` and exits 2, never 0.

Against the current catalogue every GAP above is on an enabled row, so a run
ends FAIL until those rows have catalogued, served readbacks; that is the honest
state, not a driver defect. `runFirstSchoolSmoke` re-prints only the STEP14
shapes into the run ledger and the custodian forwards them; the continuation
completes only on exit 0 with that exact PASS line. Preserve that output as
evidence; do not replay ambiguous mutations with fresh intents. The fake-server
and handoff tests exercise protocol and transport behavior, not a release build
or first-school acceptance. All rows remain NOT REACHED until their actual
served effects and independent readbacks are observed.

Independent final measurement on the own target, even after ingress is blocked:

```sh
node "$RUN/rehearsal.mjs" "$RUN" probe
node "$RUN/rehearsal.mjs" "$RUN" journey
node "$RUN/rehearsal.mjs" "$RUN" lifecycle-state
```

`journey` remains credential-free refusal discovery, not an authenticated test.
`lifecycle-state` reads only aggregate counts, including provider-verified
versus application-bound operator factors and first-school provisioning effects.
It does not create a school, invitation, session or grant.

## 15. Backup/restore and rollback before exposing a real school

Do not perform a real restore in this worker. The implementation and commands
are
[self-host operational reference, backup/restore](../ops/SELFHOST_RUNBOOK.md#3-backups-and-restore-drills)
and `deploy/selfhost/backup/{pg-dump-hourly,restore-drill,restore}.sh`. A
separately authorized owner, with `BP_BACKUP_KEY_FILE` injected by name, runs:

```sh
bash deploy/selfhost/backup/pg-dump-hourly.sh
bash deploy/selfhost/backup/restore-drill.sh '<verified-archive-path>'
```

PRACTICE, on the throwaway stack only: the drill's container must stay inside
this run's Compose project name space, so pass its prefix (the default
`bp-restore-drill-…` is outside the job's authorization):

```sh
mkdir -p "$RUN/backup-work"
BP_DRILL_CONTAINER_PREFIX=bp-job-p-c4f1-restore-drill BP_BACKUP_KEY_FILE="$RUN/backup-key.private" TMPDIR="$RUN/backup-work" bash deploy/selfhost/backup/restore-drill.sh '<verified-archive-path>'
```

The drill proves the archive restores into a scratch database; it does not
serve the application. The step-14 repeat on a restored application is a
separate, separately authorized stack and no practice action performs it yet.

Expected: backup publishes checked encrypted archive/checksum and a drill prints
`drill PASS: ... (<elapsed>s, container removed on exit)`. Bind both to exact
artifact and archive digest (`sha256:<hex>`), age/RPO and measured RTO, then
repeat step 14 on a separately restored application. Row counts alone are not a
working school. Restore drills own separate containers and need their own
authorization; they are not part of this job's permitted single-project volume
removal. File backend backups must include Storage volume bytes AND metadata
with xattrs; a database dump alone does not back up a named Storage volume.
Failure keeps launch closed; retain the last known-good archive, do not
overwrite live data.

Rollback: stop new ingress and scheduled work; identify the exact prior
compatible artifact plus public release root and schedule; use the governed
host-specific promotion under owner authorization. Reverify identity,
independent boot pins, monotonic receipt state, health and the whole school
smoke. A previous code image with newer database/authority state is not
automatically safe. Never down-migrate, delete audit history, rebootstrap,
replay an old baseline as ENABLED or replace an owner receipt with practice
material. Narrow/disable/recovery follow signed release transitions;
wider/re-enable needs its fresh root owner receipt. For a function target alias
rollback does not restore active cron configuration. An incompatible database
requires owner-reviewed forward recovery or a separate restored target, not this
worker's destructive restore. A first deployment from an empty project has no
prior compatible artifact, root or schedule: record rollback there as not
applicable (no earlier release exists), never as a pass; the restore drill above
is the recovery evidence for that run.

## 16. Always stop and delete ONLY this throwaway project's volumes

Even after an earlier step fails:

```sh
node "$RUN/rehearsal.mjs" "$RUN" down
```

Expected exact receipts `REHEARSAL_CLEANUP containers=0`,
`REHEARSAL_CLEANUP volumes=0`, `REHEARSAL_CLEANUP networks=0`, with every
underlying command exit 0. The helper validates the external path and project
prefix and filters by the EXACT Compose project label, never a name pattern. If
any count is nonzero retry only this same action/project; never global prune or
kill. Retain private generated artifacts/logs in this external mode-700
directory for owner disposal; never copy secrets or practice receipts into the
repository. The helper compares the two protected projects' running container
names with the before snapshot and prints
`REHEARSAL_PROTECTED_PROJECTS unchanged=true` only on an exact match. It never
inspects or changes those containers. It also prints
`REHEARSAL_PROTECTED_CHANGE added=<names|none> removed=<names|none>` for the
protected projects and
`REHEARSAL_OTHER_PROJECTS_CHANGE added=… removed=… verdict=not-judged` for every
other project except this one (`snapshot-absent` for a run initialized before
`containers-before.json` existed). Only the protected names decide `unchanged`.

If this returns `unchanged=false`, retain both name snapshots and report the
added/removed protected names from `REHEARSAL_PROTECTED_CHANGE`. Concurrent jobs can change that comparison; the
comparison alone cannot establish who changed them. Never stop, recreate or
otherwise repair a protected project to make the assertion pass. Own resources
may still be proved absent, but protected-project invariance is NOT VERIFIED.

## Independent diagnostic and documentation checks

These are not missing deployment steps or a replacement for step 14:

```sh
node --test --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs
node --test --test-concurrency=2 scripts/hosted-release-shipping.test.mjs
python3 scripts/sign-adr007-amendment-4.py show
node scripts/check-spec-traceability.mjs
node scripts/check-third-party-source-text.mjs
node scripts/check-repo-root-layout.mjs
node scripts/check-tenancy-invariants.mjs
node scripts/check-behavioural-proofs.mjs
node scripts/check-ratchet-maintenance-policy.mjs
node scripts/check-emailed-link-inventory.mjs
(cd backend && TMPDIR="$RUN" NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" nice -n 10 npx jest -c jest.repo-contract.config.js --runTestsByPath src/release-authority/release-control-journey-preflight.repo-contract.test.ts --maxWorkers=2)
```

Shipping diagnostics require a fresh compiled `backend/dist` from the approved
build; if absent, report NOT RUN rather than using stale output. In-process
bootstrap tables and shipping's explicit database double are not an account, a
complete migration chain or this project's bootstrap. Full suites remain NOT RUN
(orchestrator). No general Markdown URL/link checker is invoked by the current
local gate script; validate changed local Markdown targets directly. Run
Prettier on the two authored documents only; do not reformat referenced
specifications or historical tables. Run the branch secret scanner before the
final commit report with redacted output.

## Appendix A. External-only rehearsal materializer and command recorder

From-zero continuation order supersedes the older diagnostic-only actions in
this materializer: root (`--boot-policy v4`, original signer kept alive) ->
wait for `PRACTICE_ROOT_SIGNER_READY` -> install-root -> production boot ->
custodian preflight -> `sections-12-14`. Superseded actions: `operator`,
`operator-login`, `operator-step-up`, `operator-provision`, `identity-diagnostic`,
`login-diagnostic`, `step-up-diagnostic`, `provision-diagnostic` (they read the
old operator capture that the custodian never writes); keep them only to
diagnose an older initialized stack. That continuation performs publication,
provision, exact-scope school signing, admit-profile, change-cohort, stage,
onboarding and smoke in that order. Never run the old `cohort` before provision,
apply stand-in SQL, or reinstall boot after a new school. The original signer's
logs and output contain public facts only; stop its exact recorded container
after signing work completes. No existing stack is authorized by this appendix.

Save this block verbatim as the external `rehearsal.mjs` in step 2. It is
operational local rehearsal glue, not product code, an activation driver or a
new repository script. The `migrate` action requires the explicit authorization
in step 5. No seed, SIGTERM-by-pattern, environment dump, owner signature,
deployment or live request is implemented here. The YAML parser is the prepared
backend's existing dependency, resolved through its installed API-documentation
package. It parses the public template directly; never run a resolved Compose
configuration dump, even privately.

```js
import { randomBytes, randomUUID, createHash, createHmac } from 'node:crypto';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  appendFileSync,
  existsSync,
} from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { request } from 'node:https';
import { parseEnv } from 'node:util';

const repo = process.cwd(),
  run = resolve(process.argv[2]),
  action = process.argv[3];
// One pinned practice stack: the same folder and Compose project as
// deploy/selfhost/practice/rehearsal.mjs and custodian-run.mjs.
const project = 'bp-job-p-c4f1';
if (
  basename(run) !== 'bp-job-p-c4f1-20261217' ||
  run !==
    '/Users/milton/Projects/BrightPath-runtime/work/bp-job-p-c4f1-20261217' ||
  run.startsWith(repo + '/')
)
  throw new Error('REHEARSAL_SCOPE_REFUSED');
const clean = Object.fromEntries(
  ['PATH', 'HOME', 'TMPDIR', 'DOCKER_HOST', 'DOCKER_CONTEXT']
    .filter((k) => process.env[k])
    .map((k) => [k, process.env[k]])
);
const put = (name, value) =>
  writeFileSync(
    join(run, name),
    typeof value === 'string' ? value : JSON.stringify(value, null, 2),
    { mode: 0o600 }
  );
let secrets = existsSync(join(run, 'secrets.json'))
  ? JSON.parse(readFileSync(join(run, 'secrets.json'), 'utf8'))
  : {};
function redact(text) {
  let s = String(text);
  for (const v of Object.values(secrets).filter(
    (v) => typeof v === 'string' && v.length >= 16
  ))
    s = s.split(v).join('[REDACTED]');
  return s.replace(/postgres(?:ql)?:\/\/[^\s"']+/g, '[DATABASE_URL_REDACTED]');
}
function cmd(label, bin, args, options = {}) {
  const r = spawnSync(bin, args, {
    cwd: repo,
    env: clean,
    encoding: 'utf8',
    timeout: 1_800_000,
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  const output = redact(
    (r.stdout || '') +
      (r.stderr || '') +
      (r.error ? '\n' + r.error.message : '')
  );
  put(label + '.log', output);
  if (output.trim()) console.log(output.trim());
  const code = r.status ?? 1;
  const line = `REHEARSAL_COMMAND action=${label} exit_code=${code}`;
  console.log(line);
  appendFileSync(
    join(run, 'commands.jsonl'),
    JSON.stringify({
      label,
      command: [bin, ...args].join(' '),
      exit_code: code,
      output,
    }) + '\n',
    { mode: 0o600 }
  );
  return { code, output };
}
const composeArgs = () => [
  'compose',
  '--env-file',
  '/dev/null',
  '--project-name',
  project,
  '--file',
  join(run, 'compose.json'),
];
const dc = (label, args, options = {}) =>
  cmd(label, 'docker', [...composeArgs(), ...args], options);
const practicePolicy = () =>
  Object.fromEntries(
    Object.entries(
      JSON.parse(
        readFileSync(
          join(
            repo,
            'backend/src/auth/selfhost-template-login-budget.fixture.json'
          ),
          'utf8'
        )
      ).env
    ).filter(
      ([k, v]) =>
        /^(AUTH_(LOGIN|CEREMONY|PASSWORD_LOGIN)_|BFF_(RECOVERY|INVITATION|SETUP|CEREMONY|VERIFICATION)_)/.test(
          k
        ) && /^[1-9][0-9]*$/.test(v)
    )
  );
const dbQuery = (label, sql) =>
  dc(label, [
    'exec',
    '-T',
    'db',
    'psql',
    '-X',
    '-At',
    '-v',
    'ON_ERROR_STOP=1',
    '-U',
    'supabase_admin',
    '-d',
    'postgres',
    '-c',
    sql,
  ]);
const bootState = () =>
  dbQuery(
    'boot-state',
    `
SELECT 'REHEARSAL_BOOT_STATE ' || json_build_object(
  'installations', (SELECT count(*) FROM public.release_authority_boot_installations WHERE target_key = 'self-hosted:${project}:practice-${project}'),
  'bootstrap_audits', (SELECT count(*) FROM public.release_authority_audit WHERE target_key = 'self-hosted:${project}:practice-${project}' AND action = 'BOOTSTRAP_BASELINE'),
  'enabled_baselines', (SELECT count(*) FROM public.release_authority_activations a JOIN public.release_authority_manifests m USING(manifest_digest,target_key) WHERE a.target_key = 'self-hosted:${project}:practice-${project}' AND a.cohort_id IS NULL AND a.state='ENABLED' AND m.manifest_bytes::jsonb->'body'->'scope'->>'kind'='PUBLICATION'),
  'receipt_digest', (SELECT receipt_digest FROM public.release_authority_boot_installations WHERE target_key = 'self-hosted:${project}:practice-${project}'),
  'generation', (SELECT generation FROM public.release_authority_fences WHERE target_key = 'self-hosted:${project}:practice-${project}')
);`
  );
const protectedPrefixes = ['bp-v1-20261120-', 'bp-v1b-20261127-'];
const containerNames = (text) => text.trim().split('\n').filter(Boolean).sort();
const protectedNames = (text) =>
  containerNames(text).filter((n) => protectedPrefixes.some((p) => n.startsWith(p)));
// Teardown comparison. Only the named protected projects decide `unchanged`;
// every other project's added/removed names are reported, never judged.
function teardownComparison(beforeAll, afterAll, protectedBefore, ownProject, prefixes) {
  const diff = (a, b) => a.filter((n) => !b.includes(n));
  const isProtected = (n) => prefixes.some((p) => n.startsWith(p));
  const isOther = (n) => !isProtected(n) && !n.startsWith(ownProject + '-');
  const protectedAfter = afterAll.filter(isProtected);
  const result = {
    protectedAdded: diff(protectedAfter, protectedBefore),
    protectedRemoved: diff(protectedBefore, protectedAfter),
    otherAdded: beforeAll ? diff(afterAll.filter(isOther), beforeAll) : null,
    otherRemoved: beforeAll ? diff(beforeAll.filter(isOther), afterAll) : null,
  };
  result.unchanged =
    result.protectedAdded.length === 0 && result.protectedRemoved.length === 0;
  return result;
} // end teardownComparison
const occupiedPorts = new Set();
async function freePort() {
  const s = createServer();
  await new Promise((ok, no) => {
    s.once('error', no);
    s.listen(0, '127.0.0.1', ok);
  });
  const port = s.address().port;
  await new Promise((ok) => s.close(ok));
  if (port <= 20000 || port === 19443 || occupiedPorts.has(port))
    return freePort();
  return port;
}
let config = existsSync(join(run, 'compose.json'))
  ? JSON.parse(readFileSync(join(run, 'compose.json'), 'utf8'))
  : null;
if (action === 'init') {
  if (config) throw new Error('REHEARSAL_ALREADY_INITIALIZED');
  const before = cmd('containers-before', 'docker', [
    'ps',
    '--format',
    '{{.Names}}',
  ]);
  if (before.code) process.exit(before.code);
  put('protected-before.json', protectedNames(before.output));
  put('containers-before.json', containerNames(before.output));
  const ports = cmd('ports-before', 'docker', ['ps', '--format', '{{.Ports}}']);
  if (ports.code) process.exit(ports.code);
  for (const m of ports.output.matchAll(/:(\d+)->/g))
    occupiedPorts.add(Number(m[1]));
  const generated = cmd('provider-secrets', 'bash', [
    join(repo, 'deploy/selfhost/generate-secrets.sh'),
    join(run, 'provider-secrets.private'),
  ]);
  if (generated.code) process.exit(generated.code);
  const provider = parseEnv(
    readFileSync(join(run, 'provider-secrets.private'), 'utf8')
  );
  secrets = Object.fromEntries(
    [
      'BFF_ENCRYPTION_KEY_V1',
      'BFF_HANDLE_KEY_V1',
      'BFF_SUBJECT_REFERENCE_KEY',
      'MFA_BACKUP_CODE_HMAC_KEY',
    ].map((k) => [k, randomBytes(32).toString('base64url')])
  );
  for (const name of [
    'POSTGRES_PASSWORD',
    'JWT_SECRET',
    'ANON_KEY',
    'SERVICE_ROLE_KEY',
    'JWT_KEYS',
    'JWT_JWKS',
    'ENCRYPTION_KEY',
    'EVENT_FEED_CURSOR_SECRET',
    'AUTH_CEREMONY_HASH_KEY',
    'CRON_SECRET',
  ])
    secrets[name] = provider[name];
  put('secrets.json', secrets);
  const proxyPort = await freePort();
  let storagePort = await freePort();
  while (storagePort === proxyPort) storagePort = await freePort();
  const origin = `https://bp-job.localhost:${proxyPort}`;
  put('public.json', {
    project,
    proxyPort,
    storagePort,
    origin,
    image: `${project}:candidate`,
  });
  const require = createRequire(join(repo, 'backend/package.json'));
  const yaml = createRequire(require.resolve('@nestjs/swagger'))('js-yaml');
  const values = {
    ...secrets,
    API_EXTERNAL_URL: origin,
    SUPABASE_PUBLIC_URL: origin,
    SITE_URL: origin,
    FRONTEND_URL: origin,
    API_PUBLIC_URL: origin,
    STORAGE_DATA_VOLUME: 'storage-data',
  };
  const expand = (v) => {
    if (typeof v === 'string')
      return v.replace(
        /\$\{([A-Z][A-Z0-9_]*)(?:(:-|-)([^}]*))?\}/g,
        (_, key, op, fallback) => values[key] ?? (op ? fallback : '')
      );
    if (Array.isArray(v)) return v.map(expand);
    if (v && typeof v === 'object')
      return Object.fromEntries(
        Object.entries(v).map(([k, value]) => [k, expand(value)])
      );
    return v;
  };
  config = expand(
    yaml.load(
      readFileSync(join(repo, 'deploy/selfhost/docker-compose.yml'), 'utf8')
    )
  );
  delete config['x-logging'];
  config.name = project;
  const kept = [
    'db',
    'auth',
    'rest',
    'storage',
    'api-gw',
    'backend',
    'provider-edge',
    'caddy',
  ];
  for (const name of Object.keys(config.services))
    if (!kept.includes(name)) delete config.services[name];
  config.volumes = Object.fromEntries(
    ['db-config', 'db-data', 'storage-data', 'provider-edge-budgets'].map((k) => [
      k,
      { name: `${project}_${k}` },
    ])
  );
  for (const [k, v] of Object.entries(config.networks))
    config.networks[k] = { ...v, name: `${project}_${k}` };
  for (const s of Object.values(config.services)) {
    s.logging = { driver: 'none' };
    s.restart = 'no';
    delete s.container_name;
    delete s.build;
    s.networks = Object.fromEntries(s.networks.map((n) => [n, {}]));
    s.volumes = (s.volumes ?? []).map((v) => {
      const [source, target, flags = ''] = v.split(':');
      return source.startsWith('.')
        ? {
            type: 'bind',
            source: resolve(repo, 'deploy/selfhost', source),
            target,
            read_only: flags.includes('ro'),
            bind: { create_host_path: false },
          }
        : { type: 'volume', source, target };
    });
    s.environment = Object.fromEntries(
      Object.entries(s.environment ?? {})
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, String(v)])
    );
  }
  const db = config.services.db;
  db.volumes = db.volumes.filter(
    (v) => v.target !== '/var/lib/postgresql/data'
  );
  db.volumes.push({
    type: 'volume',
    source: 'db-data',
    target: '/var/lib/postgresql/data',
  });
  const storage = config.services.storage;
  storage.volumes = [
    { type: 'volume', source: 'storage-data', target: '/var/lib/storage' },
  ];
  storage.ports = [
    {
      host_ip: '127.0.0.1',
      target: 5000,
      published: String(storagePort),
      protocol: 'tcp',
    },
  ];
  config.services.backend.image = `${project}:candidate`;
  // Caddy sends provider credential writes through this persistent budget
  // guard (INV-SEC-241/242); the practice stack keeps it, from its own image.
  config.services['provider-edge'].image = `${project}:provider-edge`;
  Object.assign(config.services.backend.environment, {
    NODE_ENV: 'production',
    AUTH_JWKS_VALIDATION: 'enforce',
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_CEREMONIES_ENABLED: 'true',
    BFF_SESSION_KEYS: 'v1',
    BFF_SESSION_ACTIVE_KEY_ID: 'v1',
    BFF_PORTAL_ORIGIN: origin,
    BFF_IDLE_TIMEOUT_SECONDS: '900',
    BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
    ...practicePolicy(),
    NODE_EXTRA_CA_CERTS: '/run/certs/leaf.crt',
    ...Object.fromEntries(
      Object.entries(secrets).filter(
        ([k]) => k.startsWith('BFF_') || k === 'MFA_BACKUP_CODE_HMAC_KEY'
      )
    ),
  });
  mkdirSync(join(run, 'certs'), { mode: 0o700 });
  const cert = cmd('certificate', 'openssl', [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    join(run, 'certs/leaf.key'),
    '-out',
    join(run, 'certs/leaf.crt'),
    '-days',
    '1',
    '-subj',
    '/CN=bp-job.localhost',
    '-addext',
    'subjectAltName=DNS:bp-job.localhost,DNS:localhost,IP:127.0.0.1',
  ]);
  if (cert.code) process.exit(cert.code);
  const original = readFileSync(
    join(repo, 'deploy/selfhost/Caddyfile'),
    'utf8'
  );
  put(
    'Caddyfile',
    original.replace(
      ':8080 {',
      `:${proxyPort} {\n tls /run/certs/leaf.crt /run/certs/leaf.key`
    )
  );
  mkdirSync(join(run, 'portal-dist'), { mode: 0o700 });
  config.services.caddy.volumes = [
    {
      type: 'bind',
      source: join(run, 'Caddyfile'),
      target: '/etc/caddy/Caddyfile',
      read_only: true,
    },
    {
      type: 'bind',
      source: join(run, 'certs'),
      target: '/run/certs',
      read_only: true,
    },
    {
      type: 'bind',
      source: join(run, 'portal-dist'),
      target: '/srv/portal',
      read_only: true,
    },
  ];
  config.services.caddy.ports = [
    {
      host_ip: '127.0.0.1',
      target: proxyPort,
      published: String(proxyPort),
      protocol: 'tcp',
    },
  ];
  config.services.caddy.networks.app = { aliases: ['bp-job.localhost'] };
  config.services.backend.volumes = [
    {
      type: 'bind',
      source: join(run, 'certs/leaf.crt'),
      target: '/run/certs/leaf.crt',
      read_only: true,
    },
  ];
  put('compose.json', config);
  console.log(
    `REHEARSAL_INITIALIZED project=${project} proxy=127.0.0.1:${proxyPort} storage=127.0.0.1:${storagePort} secrets=not-printed`
  );
} else if (action === 'build') {
  process.exitCode = cmd('build', 'nice', [
    '-n',
    '10',
    'docker',
    'build',
    '--tag',
    `${project}:candidate`,
    '--file',
    'backend/Dockerfile.selfhost',
    'backend',
  ]).code;
  if (!process.exitCode)
    process.exitCode = cmd('build-provider-edge', 'nice', [
      '-n',
      '10',
      'docker',
      'build',
      '--tag',
      `${project}:provider-edge`,
      'deploy/selfhost/provider-edge',
    ]).code;
} else if (action === 'core') {
  // Docker Desktop for macOS: a file bind from a freshly created folder fails
  // with `stat ...: operation not permitted` until that folder has been
  // mounted once (step 2). Prime the run folder and the source clone read-only
  // in a throwaway, network-less container of the built image, then start.
  const prime = cmd('mount-prime', 'docker', [
    'run',
    '--rm',
    '--no-healthcheck',
    '--network',
    'none',
    '-v',
    `${run}:/prime/run:ro`,
    '-v',
    `${repo}:/prime/repo:ro`,
    `${project}:candidate`,
    'node',
    '-e',
    "const ok=require('fs').existsSync('/prime/repo/deploy/selfhost/volumes/db/bp-selfhost-init.sql');console.log('MOUNT_PRIME ok='+ok);process.exitCode=ok?0:1;",
  ]);
  if (prime.code) process.exit(prime.code);
  process.exitCode = dc('core', [
    'up',
    '-d',
    '--wait',
    '--wait-timeout',
    '180',
    'db',
    'auth',
    'rest',
    'storage',
    'api-gw',
  ]).code;
} else if (action === 'db') {
  process.exitCode = dc('db', [
    'exec',
    '-T',
    'db',
    'psql',
    '-X',
    '-At',
    '-U',
    'supabase_admin',
    '-d',
    'postgres',
    '-c',
    `SELECT 'REHEARSAL_DATABASE application_tables=' || count(*) FROM information_schema.tables WHERE table_schema IN ('public','app_private') AND table_type='BASE TABLE';`,
  ]).code;
} else if (action === 'migrate') {
  const empty = dc('migration-empty-check', [
    'exec',
    '-T',
    'db',
    'psql',
    '-X',
    '-At',
    '-U',
    'supabase_admin',
    '-d',
    'postgres',
    '-c',
    "SELECT count(*) FROM information_schema.tables WHERE table_schema IN ('public','app_private') AND table_type='BASE TABLE';",
  ]);
  if (empty.code || empty.output.trim() !== '0')
    throw new Error('REHEARSAL_MIGRATION_TARGET_NOT_EMPTY');
  const target = dc('migration-target', ['ps', '-q', 'db']);
  if (target.code || !/^[a-f0-9]{12,64}$/.test(target.output.trim()))
    throw new Error('REHEARSAL_MIGRATION_TARGET_REFUSED');
  process.exitCode = cmd('migrate', 'bash', ['deploy/selfhost/migrate.sh'], {
    env: { ...clean, BP_DB_CONTAINER: target.output.trim() },
  }).code;
} else if (action === 'boot-state') {
  const r = bootState();
  if (r.code) process.exit(r.code);
  put('boot-state-before.txt', r.output);
} else if (action === 'restart') {
  const r = dc('restart', ['restart', 'backend']);
  if (r.code) process.exit(r.code);
  const ready = dc('restart-wait', [
    'up',
    '-d',
    '--wait',
    '--wait-timeout',
    '120',
    '--no-deps',
    '--no-build',
    'backend',
  ]);
  if (ready.code) process.exit(ready.code);
  const state = bootState();
  const unchanged =
    !state.code &&
    state.output === readFileSync(join(run, 'boot-state-before.txt'), 'utf8');
  console.log(`REHEARSAL_BOOT_REPLAY unchanged=${unchanged}`);
  if (!unchanged) process.exitCode = 1;
} else if (action === 'operator') {
  if (existsSync(join(run, 'operator.private.json')))
    throw new Error('REHEARSAL_OPERATOR_ALREADY_CREATED');
  const state = bootState();
  if (state.code) process.exit(state.code);
  const measured = JSON.parse(
    state.output.trim().replace('REHEARSAL_BOOT_STATE ', '')
  );
  if (
    measured.installations !== 1 ||
    measured.bootstrap_audits !== 1 ||
    measured.enabled_baselines !== 1
  )
    throw new Error('REHEARSAL_BASELINE_NOT_INSTALLED');
  const account = {
    email: 'rehearsal.operator@example.org',
    password: randomBytes(32).toString('base64url'),
  };
  secrets.OPERATOR_PASSWORD = account.password;
  put('secrets.json', secrets);
  // The provider SDK is already installed in the image. Capture its result
  // privately before logging: factor secrets never enter cmd() or the terminal.
  const program = `
const {createClient}=require('@supabase/supabase-js');
const {createHmac}=require('node:crypto');
let input='';process.stdin.on('data',b=>input+=b);process.stdin.on('end',async()=>{
const events=[];let result={};
const must=(name,r)=>{events.push('REHEARSAL_OPERATOR '+name+' outcome='+(r.error?'refused':'success'));if(r.error)throw Error(name);return r.data;};
try{
const account=JSON.parse(input);
const client=createClient(process.env.SUPABASE_INTERNAL_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const made=must('provider-create',await client.auth.admin.createUser({...account,email_confirm:true}));
result={...account,subject:made.user.id};
must('provider-password',await client.auth.signInWithPassword(account));
const enrolled=must('provider-factor-enroll',await client.auth.mfa.enroll({factorType:'totp',friendlyName:'rehearsal-operator'}));
result.factorId=enrolled.id;result.totpKey=enrolled.totp.secret;
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';for(const c of result.totpKey.toUpperCase().replace(/=+$/,''))bits+=alphabet.indexOf(c).toString(2).padStart(5,'0');
const key=Buffer.from((bits.match(/.{8}/g)||[]).map(b=>parseInt(b,2)));
const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
const h=createHmac('sha1',key).update(counter).digest();const offset=h[h.length-1]&15;
const code=String((h.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
must('provider-factor-verify',await client.auth.mfa.challengeAndVerify({factorId:enrolled.id,code}));
const factors=must('provider-factor-readback',await client.auth.mfa.listFactors());
if(!factors.totp.some(f=>f.id===enrolled.id&&f.status==='verified'))throw Error('readback');
process.stdout.write(JSON.stringify({events,result,ok:true}));
}catch{process.stdout.write(JSON.stringify({events,result,ok:false}));process.exitCode=1;}
});`;
  const child = spawnSync(
    'docker',
    [...composeArgs(), 'exec', '-T', 'backend', 'node', '-e', program],
    {
      cwd: repo,
      env: clean,
      input: JSON.stringify(account),
      encoding: 'utf8',
      timeout: 120000,
    }
  );
  let provisioned;
  try {
    provisioned = JSON.parse(child.stdout);
  } catch {
    throw new Error('REHEARSAL_PROVIDER_ADMIN_RESPONSE_INVALID');
  }
  put('operator.private.json', provisioned.result);
  for (const event of provisioned.events) console.log(event);
  console.log(
    `REHEARSAL_COMMAND action=operator-provider exit_code=${child.status ?? 1}`
  );
  if (child.status || !provisioned.ok) process.exit(1);
  const temporary = randomBytes(32).toString('base64url');
  const cliEnv = {
    ...clean,
    BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET: temporary,
    BP_BOOTSTRAP_CONFIRMATION: temporary,
  };
  secrets.BOOTSTRAP_TEMPORARY = temporary;
  const cliArgs = [
    'run',
    '--rm',
    '--no-deps',
    '-T',
    '--volume',
    `${repo}/backend/scripts:/app/scripts:ro`,
    '--env',
    'BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET',
    '--env',
    'BP_BOOTSTRAP_CONFIRMATION',
    '--env',
    'BRIGHTPATH_BOOTSTRAP_DATABASE_HOST=db',
    'backend',
    'node',
    '/app/scripts/bootstrap-hosted-operator.mjs',
    '--provider-subject',
    provisioned.result.subject,
    '--provider-factor-id',
    provisioned.result.factorId,
    '--database-url-env',
    'DATABASE_URL',
    '--secret-env',
    'BP_BOOTSTRAP_CONFIRMATION',
    '--reason',
    'initial hosted platform operator',
  ];
  const granted = cmd(
    'operator-bootstrap',
    'docker',
    [...composeArgs(), ...cliArgs],
    { env: cliEnv }
  );
  const counts = () =>
    dbQuery(
      'operator-readback',
      `SELECT 'REHEARSAL_OPERATOR_GRANTS ' || json_build_object(
    'operator', (SELECT count(*) FROM public.access_grants WHERE principal_id='${provisioned.result.subject}' AND scope_kind='PLATFORM' AND role='platform_operator' AND status='ACTIVE' AND NOT delegable AND mfa_condition='REQUIRED'),
    'release_owner', (SELECT count(*) FROM public.access_grants WHERE principal_id='${provisioned.result.subject}' AND scope_kind='PLATFORM' AND role='platform_release_owner' AND status='ACTIVE' AND NOT delegable AND mfa_condition='REQUIRED'),
    'operator_audits', (SELECT count(*) FROM public.control_plane_audit_facts WHERE action='access.platform_grant.bootstrapped'),
    'owner_audits', (SELECT count(*) FROM public.control_plane_audit_facts WHERE action='access.release_owner_grant.bootstrapped'),
    'bootstrap_bindings', (SELECT count(*) FROM public.mfa_factor_bindings WHERE user_id='${provisioned.result.subject}' AND provider_factor_id='${provisioned.result.factorId}' AND status='ACTIVE' AND provenance='BOOTSTRAP'),
    'binding_audits', (SELECT count(*) FROM public.control_plane_audit_facts WHERE action='access.mfa_factor_binding.bootstrapped'));`
    );
  const before = counts();
  if (granted.code || before.code) process.exit(1);
  const bindingId = granted.output.match(
    /HOSTED_BOOTSTRAP_FACTOR_BOUND binding_id=([a-f0-9-]{36})/
  )?.[1];
  if (!bindingId) throw new Error('REHEARSAL_BOOTSTRAP_BINDING_NOT_RETURNED');
  put('bootstrap-binding.public.json', { bindingId });
  const repeat = cmd(
    'operator-repeat',
    'docker',
    [...composeArgs(), ...cliArgs],
    { env: cliEnv }
  );
  const after = counts();
  const unchanged =
    repeat.code === 1 && !after.code && before.output === after.output;
  console.log(
    `REHEARSAL_OPERATOR_REPEAT refused=${repeat.code === 1} unchanged=${unchanged}`
  );
  if (!unchanged) process.exitCode = 1;
} else if (action === 'lifecycle-state') {
  process.exitCode = dbQuery(
    'lifecycle-state',
    `SELECT 'REHEARSAL_LIFECYCLE ' || json_build_object(
    'schools', (SELECT count(*) FROM public.schools),
    'committed_provisions', (SELECT count(*) FROM public.tenant_provisioning_intents WHERE state='COMMITTED'),
    'invitations', (SELECT count(*) FROM public.identity_invitations),
    'school_admin_grants', (SELECT count(*) FROM public.access_grants WHERE role='school_administrator'),
    'verified_provider_factors', (SELECT count(*) FROM auth.mfa_factors WHERE status='verified'),
    'active_bff_factor_bindings', (SELECT count(*) FROM public.mfa_factor_bindings WHERE status='ACTIVE'),
    'bff_sessions', (SELECT count(*) FROM public.bff_sessions),
    'release_control_elevations', (SELECT count(*) FROM public.session_elevations WHERE purpose='PLATFORM_RELEASE_CONTROL')
  );`
  ).code;
} else if (action === 'scheduler-diagnostic') {
  const measured = dc('scheduler-catalogue', [
    'exec',
    '-T',
    'backend',
    'node',
    '-e',
    "const entries=require('./dist/release-catalogue/release-catalogue.entries').RELEASE_CATALOGUE_ENTRIES;for(const job of require('./dist/cli/cron-jobs').CRON_JOBS)console.log('REHEARSAL_CRON path='+job.vercelPath+' mapped='+entries.some(e=>e.binding==='GET '+job.vercelPath));",
  ]);
  process.exitCode = measured.code;
} else if (action === 'scheduler-run') {
  // A one-shot container of the same image and configuration, as
  // crontab.example runs jobs: exec inside the live backend starts a second
  // Nest application under the server's 3g limit and the OOM kill takes the
  // server down with it.
  process.exitCode = dc('scheduler-runs', [
    'run',
    '--rm',
    '--no-deps',
    '-T',
    'backend',
    'node',
    '-e',
    "const {spawnSync}=require('node:child_process');let failed=false;for(const job of require('./dist/cli/cron-jobs').CRON_JOBS){const result=spawnSync(process.execPath,['dist/cli/run-cron.js',job.name],{stdio:'inherit'});console.log('REHEARSAL_CRON_RUN job='+job.name+' exit_code='+(result.status??1));failed ||= result.status!==0;}process.exitCode=failed?1:0;",
  ]).code;
} else if (action === 'scheduler-receipts') {
  const target = JSON.parse(
    readFileSync(join(run, 'root/boot-receipt.json'), 'utf8')
  ).body.target_key;
  if (typeof target !== 'string')
    throw new Error('practice receipt target missing');
  const targetSql = "'" + target.replaceAll("'", "''") + "'";
  process.exitCode = dbQuery(
    'scheduler-receipts',
    `SELECT 'REHEARSAL_SCHEDULER_RECEIPT ' || jsonb_build_object('operation', latest.operation, 'outcome', COALESCE(terminal.outcome_code, 'INDETERMINATE'), 'bound', latest.details->'item_bound', 'receipt_id', latest.resource_id)::text FROM (SELECT DISTINCT ON (details->>'operation') details->>'operation' AS operation, details, resource_id FROM public.control_plane_audit_facts WHERE resource_type='scheduled_control_plane_run' AND details->>'target_key'=${targetSql} AND outcome_code='STARTED' ORDER BY details->>'operation', (details->>'slot')::bigint DESC, created_at DESC, id DESC) latest LEFT JOIN LATERAL (SELECT outcome_code FROM public.control_plane_audit_facts WHERE resource_type='scheduled_control_plane_run' AND resource_id=latest.resource_id AND outcome_code IN ('SUCCEEDED','FAILED','SCHEMA_PENDING') ORDER BY created_at DESC, id DESC LIMIT 1) terminal ON true;`
  ).code;
} else if (action === 'identity-diagnostic') {
  const account = JSON.parse(
    readFileSync(join(run, 'operator.private.json'), 'utf8')
  );
  process.exitCode = dc(
    'identity-diagnostic',
    [
      'exec',
      '-T',
      'backend',
      'node',
      '-e',
      `
let input='';process.stdin.on('data',b=>input+=b);process.stdin.on('end',async()=>{
try {
const account=JSON.parse(input);
const headers={apikey:process.env.SUPABASE_ANON_KEY,'Content-Type':'application/json'};
const login=await fetch(process.env.SUPABASE_INTERNAL_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers,body:JSON.stringify(account)});
console.log('REHEARSAL_IDENTITY provider-password status='+login.status);
if(!login.ok){process.exitCode=1;return;}
const credentials=await login.json();
const alg=JSON.parse(Buffer.from(credentials.access_token.split('.')[0],'base64url')).alg;
console.log('REHEARSAL_IDENTITY algorithm='+alg);
for(const [name,origin] of [['public',process.env.SUPABASE_URL],['internal',process.env.SUPABASE_INTERNAL_URL]]){
const r=await fetch(origin+'/auth/v1/.well-known/jwks.json',{redirect:'error'});
console.log('REHEARSAL_IDENTITY jwks='+name+' status='+r.status);await r.body?.cancel();}
const verifier=require('./dist/auth/supabase-token-verification.helper');
try{await verifier.verifyBffProviderToken(credentials.access_token,verifier.supabaseTokenSettings());console.log('REHEARSAL_IDENTITY backend-verifier status=200');}
catch(e){console.log('REHEARSAL_IDENTITY backend-verifier status='+(typeof e.getStatus==='function'?e.getStatus():'refused'));process.exitCode=1;}
}catch{console.log('REHEARSAL_IDENTITY transport=refused');process.exitCode=1;}
});`,
    ],
    {
      input: JSON.stringify({
        email: account.email,
        password: account.password,
      }),
    }
  ).code;
} else if (action === 'configure-policy') {
  Object.assign(config.services.backend.environment, practicePolicy());
  put('compose.json', config);
  console.log(
    `REHEARSAL_PRACTICE_POLICY numeric_names=${Object.keys(practicePolicy()).length}`
  );
  process.exitCode = dc('configure-policy', [
    'up',
    '-d',
    '--wait',
    '--wait-timeout',
    '120',
    '--no-deps',
    '--no-build',
    'backend',
  ]).code;
} else if (
  action === 'login-diagnostic' ||
  action === 'step-up-diagnostic' ||
  action === 'provision-diagnostic'
) {
  // Attach is live-only even with logging=none. Never publish/store raw output.
  const target = dc('login-diagnostic-target', ['ps', '-q', 'backend']);
  if (target.code || !/^[a-f0-9]{12,64}$/.test(target.output.trim()))
    throw new Error('REHEARSAL_DIAGNOSTIC_TARGET_REFUSED');
  const attached = spawn(
    'docker',
    ['attach', '--no-stdin', '--sig-proxy=false', target.output.trim()],
    {
      env: clean,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  console.log(`REHEARSAL_ATTACH_CLIENT pid=${attached.pid}`);
  let pending = '';
  const signals = [];
  const capture = (chunk) => {
    pending += chunk.toString();
    const lines = pending.split('\n');
    pending = lines.pop().slice(-4096);
    for (const line of lines) {
      const signal = line.match(
        /preprincipal_unavailable cause=[a-z_]+(?: code=[A-Z][A-Z0-9_.]{0,63})?|release_authority_denied_total\{reason=[A-Z_]+\}|release_authority_admission_(?:refused findings|unavailable error)=[A-Za-z0-9_,]+|tenant\.provision denied: [A-Z.]+|"event":"authz_denied","route":"[^"]{1,160}","reason":"[A-Z_]+"/
      )?.[0];
      if (signal) signals.push(signal);
    }
  };
  attached.stdout.on('data', capture);
  attached.stderr.on('data', capture);
  try {
    await new Promise((ok) => setTimeout(ok, 1000));
    const child = spawn(
      process.execPath,
      [
        join(run, 'rehearsal.mjs'),
        run,
        {
          'step-up-diagnostic': 'operator-step-up',
          'provision-diagnostic': 'operator-provision',
        }[action] ?? 'operator-login',
      ],
      {
        env: clean,
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );
    child.stdout.on('data', (chunk) => process.stdout.write(redact(chunk)));
    child.stderr.on('data', (chunk) => process.stdout.write(redact(chunk)));
    const code = await new Promise((ok) => child.on('close', ok));
    await new Promise((ok) => setTimeout(ok, 500));
    for (const signal of signals)
      console.log('REHEARSAL_DENIAL_SIGNAL ' + signal);
    console.log(`REHEARSAL_COMMAND action=${action} exit_code=${code}`);
    process.exitCode = code;
  } finally {
    const closed = new Promise((ok) => attached.once('close', ok));
    attached.kill('SIGKILL'); // Only this recorded attach client, never the server.
    await closed;
    console.log('REHEARSAL_ATTACH_CLIENT stopped=true');
  }
} else if (
  action === 'operator-login' ||
  action === 'operator-step-up' ||
  action === 'operator-provision'
) {
  const p = JSON.parse(readFileSync(join(run, 'public.json'), 'utf8'));
  const account = JSON.parse(
    readFileSync(join(run, 'operator.private.json'), 'utf8')
  );
  const session =
    action === 'operator-login'
      ? {}
      : JSON.parse(
          readFileSync(join(run, 'operator-session.private.json'), 'utf8')
        );
  const call = (method, path, body) =>
    new Promise((ok, no) => {
      const q = request(
        {
          hostname: '127.0.0.1',
          port: p.proxyPort,
          method,
          path,
          ca: readFileSync(join(run, 'certs/leaf.crt')),
          headers: {
            Host: new URL(p.origin).host,
            Origin: p.origin,
            'Content-Type': 'application/json',
            'Sec-Fetch-Site': 'same-origin',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Dest': 'empty',
            ...(session.cookie
              ? { Cookie: session.cookie, 'X-BP-CSRF': session.csrf }
              : {}),
          },
        },
        (r) => {
          let raw = '';
          r.on('data', (b) => (raw += b));
          r.on('end', () => {
            let json;
            try {
              json = JSON.parse(raw);
            } catch {
              json = null;
            }
            const data = json?.data ?? json;
            const cookies = r.headers['set-cookie'] ?? [];
            const cookie = cookies.find((c) =>
              c.startsWith('__Host-bp_session=')
            );
            if (cookie) {
              session.cookie = cookie.split(';')[0];
              console.log(
                `REHEARSAL_COOKIE httpOnly=${/;\s*HttpOnly/i.test(cookie)} secure=${/;\s*Secure/i.test(cookie)} hostOnly=${!/;\s*Domain=/i.test(cookie)}`
              );
            }
            if (data?.csrfToken) session.csrf = data.csrfToken;
            console.log(
              `REHEARSAL_OPERATOR_HTTP method=${method} path=${path} status=${r.statusCode} code=${json?.error?.code ?? json?.code ?? 'none'}`
            );
            ok({
              status: r.statusCode,
              data,
              code: json?.error?.code ?? json?.code ?? null,
            });
          });
        }
      );
      q.setTimeout(15000, () =>
        q.destroy(new Error('OPERATOR_REQUEST_TIMEOUT'))
      );
      q.on('error', () => no(new Error('REHEARSAL_OPERATOR_TRANSPORT_FAILED')));
      q.end(body ? JSON.stringify(body) : undefined);
    });
  // One fresh-TOTP, operation-bound elevation (sections 11 and 12).
  const elevate = async (purpose, boundOperation, bindingOutput) => {
    const { bindingId } = JSON.parse(
      readFileSync(join(run, 'bootstrap-binding.public.json'), 'utf8')
    );
    // Never reuse the code used by provider bootstrap or a prior elevation.
    await new Promise((ok) =>
      setTimeout(ok, 30000 - (Date.now() % 30000) + 1000)
    );
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    for (const c of account.totpKey.toUpperCase().replace(/=+$/, ''))
      bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
    const key = Buffer.from(
      (bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2))
    );
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
    const h = createHmac('sha1', key).update(counter).digest();
    const offset = h[h.length - 1] & 15;
    const code = String(
      (h.readUInt32BE(offset) & 0x7fffffff) % 1000000
    ).padStart(6, '0');
    const elevated = await call('POST', '/api/v1/auth/web-session/elevate', {
      purpose,
      bound_operation: boundOperation,
      password: account.password,
      factor_ref: bindingId,
      code,
      ...JSON.parse(bindingOutput),
    });
    put('operator-session.private.json', session);
    return elevated;
  };
  if (action === 'operator-login') {
    const login = await call('POST', '/api/v1/auth/web-session/login', {
      email: account.email,
      password: account.password,
    });
    if (login.status !== 200 || !session.cookie || !session.csrf)
      process.exit(1);
    put('operator-session.private.json', session);
    await call('GET', '/api/v1/auth/web-session/status');
    await call('GET', '/api/v1/auth/web-session/mfa/factors');
    console.log('REHEARSAL_OPERATOR_INGRESS login=true step_up=not-proved');
  } else if (action === 'operator-provision') {
    // Synthetic first school; never a real contact or institution.
    const body = {
      owner_contact_email: `school-owner@${project}.example`,
      country_code: 'KE',
      institution_type: 'k12',
      institution_name: 'Practice First School',
      legal_ack: true,
      topology: 'STANDALONE',
      intent_id: randomUUID(),
    };
    put('provision-intent.public.json', { intent_id: body.intent_id });
    const binding = dc(
      'provision-binding',
      [
        'exec',
        '-T',
        'backend',
        'node',
        '-e',
        `
let input='';process.stdin.on('data',b=>input+=b);process.stdin.on('end',()=>{
const {provisioningBinding}=require('./dist/domain-persistence/tenant-provisioning-elevation.helper');
const b=provisioningBinding(JSON.parse(input));
console.log(JSON.stringify({idempotency_key:b.idempotencyKey,evidence_digest:b.evidenceDigest}));
});`,
      ],
      { input: JSON.stringify(body) }
    );
    if (binding.code) process.exit(binding.code);
    const elevated = await elevate(
      'PLATFORM_TENANT_LIFECYCLE',
      'control-plane:platform.tenant.provision',
      binding.output
    );
    if (elevated.status !== 200) process.exit(1);
    const provisioned = await call(
      'POST',
      '/api/v1/platform/tenants/provision',
      body
    );
    put('operator-session.private.json', session);
    console.log(
      `REHEARSAL_PROVISION status=${provisioned.status} code=${provisioned.code ?? 'none'} state=${provisioned.data?.state ?? 'none'} organizations=${provisioned.data?.organization_ids?.length ?? 0}`
    );
    if (provisioned.status !== 201) process.exit(1);
  } else {
    const document = readFileSync(
      join(run, 'root/artifact-manifest.json'),
      'utf8'
    );
    const body = {
      intent_id: randomUUID(),
      request_id: randomUUID(),
      actor_ref: account.subject,
      document,
    };
    const binding = dc(
      'operation-binding',
      [
        'exec',
        '-T',
        'backend',
        'node',
        '-e',
        `
let input='';process.stdin.on('data',b=>input+=b);process.stdin.on('end',()=>{
const body=JSON.parse(input);
const {sha256Digest}=require('./dist/release-authority/release-authority-canonical.helper');
const {admissionIdempotencyKey}=require('./dist/release-authority/release-authority-admission-write.helper');
const evidence_digest=sha256Digest(body.document);
const target=JSON.parse(body.document).body.target;
const {deploymentTargetKey}=require('./dist/release-authority/release-authority.types');
console.log(JSON.stringify({evidence_digest,idempotency_key:admissionIdempotencyKey('ADMIT_ARTIFACT',deploymentTargetKey(target),evidence_digest,body)}));
});`,
      ],
      { input: JSON.stringify(body) }
    );
    if (binding.code) process.exit(binding.code);
    const elevated = await elevate(
      'PLATFORM_RELEASE_CONTROL',
      'control-plane:release-authority.admit-artifact',
      binding.output
    );
    if (elevated.status !== 200) process.exit(1);
    const admitted = await call(
      'POST',
      '/api/v1/release-authority/manifests/admit-artifact',
      body
    );
    put('operator-session.private.json', session);
    // INV-SEC-263: step 8's boot installation admitted this exact artifact
    // manifest, so a fresh practice target answers the typed refusal. A 201
    // means boot did not admit it; a 503 or any other code is BLOCKED.
    const boot = dbQuery(
      'boot-artifact-admission',
      `SELECT count(*) FROM public.release_authority_audit WHERE target_key = 'self-hosted:${project}:practice-${project}' AND action = 'ADMIT_ARTIFACT' AND actor_ref = 'signed-boot-installation'`
    );
    const bootAdmitted = !boot.code && boot.output.trim() === '1';
    console.log(
      `REHEARSAL_ADMISSION status=${admitted.status} code=${admitted.code ?? 'none'} boot_admitted=${bootAdmitted}`
    );
    if (
      !bootAdmitted ||
      admitted.status !== 403 ||
      admitted.code !== 'RELEASE_AUTHORITY_ADMISSION_REFUSED'
    )
      process.exit(1);
    console.log(
      'REHEARSAL_OPERATOR_INGRESS login=true step_up=proved admission=already-admitted-at-boot'
    );
  }
} else if (action === 'buckets') {
  const p = JSON.parse(readFileSync(join(run, 'public.json'), 'utf8'));
  for (const n of [1, 2]) {
    const r = cmd(
      'buckets-' + n,
      process.execPath,
      ['scripts/bootstrap-file-buckets.mjs'],
      {
        env: {
          ...clean,
          SUPABASE_SERVICE_ROLE_KEY: secrets.SERVICE_ROLE_KEY,
          STORAGE_URL: `http://127.0.0.1:${p.storagePort}`,
        },
      }
    );
    if (r.code) {
      process.exitCode = r.code;
      break;
    }
  }
} else if (action === 'root') {
  // The signer serves no HTTP: the image's backend HEALTHCHECK would mark it
  // unhealthy forever, so every non-HTTP role disables it.
  process.exitCode = cmd(action, 'docker', [
    'run',
    '-d',
    '--no-healthcheck',
    '--name',
    `${project}-practice-signer`,
    '--rm',
    '--network',
    'none',
    '--user',
    'root',
    '-v',
    `${repo}/deploy/selfhost/practice:/gen:ro`,
    '-v',
    `${run}:/out`,
    '-v',
    `${repo}/backend/scripts:/scripts:ro`,
    `${project}:candidate`,
    'node',
    '/gen/gen-practice-release-root.mjs',
    '--backend',
    '/app/dist',
    '--out',
    '/out/root',
    '--instance',
    project,
    '--environment',
    `practice-${project}`,
    '--boot-policy',
    'v4',
    '--serve',
    'true',
    '--socket-dir',
    '/tmp/practice-signer',
    '--profile-contract-set',
    'publication-school',
    '--artifact-root',
    '/app/dist',
    '--response-proof-script',
    '/scripts/pre-principal-response-proof.mjs',
  ]).code;
} else if (action === 'install-root') {
  // Run only after the named signer's logs report PRACTICE_ROOT_SIGNER_READY.
  // The signer stays alive; install-root never rewrites its boot-policy bytes.
  const allowlist = cmd('build-allowlist', 'docker', [
    'run',
    '--rm',
    '--no-healthcheck',
    '--network',
    'none',
    '--user',
    'root',
    '-v',
    `${repo}/backend/scripts:/scripts:ro`,
    '-v',
    `${run}:/out`,
    `${project}:candidate`,
    'node',
    '-e',
    "const v=require('/scripts/hosted-release-root.cjs').buildAllowlist('/app'); require('fs').writeFileSync('/out/build-allowlist.json',JSON.stringify(v),{mode:0o444}); console.log('REHEARSAL_ALLOWLIST entries='+v.length);",
  ]);
  if (allowlist.code) process.exit(allowlist.code);
  const root = join(run, 'root');
  const bytes = (name) => readFileSync(join(root, name));
  const policy = JSON.parse(bytes('boot-policy.json'));
  const pin = (name) =>
    'sha256:' + createHash('sha256').update(bytes(name)).digest('hex');
  const key = policy.keys.find((k) => k.key_id === policy.recovery_root);
  Object.assign(config.services.backend.environment, {
    RELEASE_BUILD_ALLOWLIST_JSON: readFileSync(
      join(run, 'build-allowlist.json'),
      'utf8'
    ),
    BRIGHTPATH_RELEASE_PRACTICE_STACK: 'practice-evidence-only-never-ac-012',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: project,
    BRIGHTPATH_RELEASE_ENVIRONMENT: `practice-${project}`,
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: '/run/bp-practice/boot-policy.json',
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: pin('boot-policy.json'),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE:
      '/run/bp-practice/boot-receipt.json',
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: pin('boot-receipt.json'),
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: policy.recovery_root,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: key.public_key,
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE:
      '/run/bp-practice/build-provenance.txt',
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE:
      '/run/bp-practice/artifact-manifest.json',
  });
  config.services.backend.volumes = config.services.backend.volumes.filter(
    (v) => v.target !== '/run/bp-practice'
  );
  config.services.backend.volumes.push({
    type: 'bind',
    source: root,
    target: '/run/bp-practice',
    read_only: true,
    bind: { create_host_path: false },
  });
  put('compose.json', config);
  console.log('REHEARSAL_ROOT_CONFIGURED practice=true activation=false');
} else if (action === 'backend') {
  process.exitCode = dc('backend', [
    'up',
    '-d',
    '--no-build',
    '--no-deps',
    'backend',
    'provider-edge',
    'caddy',
  ]).code;
} else if (action === 'backend-diagnostic') {
  process.exitCode = dc('backend-diagnostic', [
    'run',
    '--rm',
    '--no-deps',
    '-T',
    'backend',
  ]).code;
} else if (action === 'probe' || action === 'journey') {
  const p = JSON.parse(readFileSync(join(run, 'public.json'), 'utf8'));
  const paths =
    action === 'journey'
      ? [
          '/api/v1/auth/web-session/login',
          '/api/v1/auth/web-session/elevate',
          '/api/v1/auth/web-session/mfa/enroll',
          '/api/v1/auth/web-session/mfa/factors',
          '/api/v1/auth/web-session/mfa/challenge',
          '/api/v1/auth/web-session/mfa/verify',
          '/api/v1/release-authority/manifests/admit-artifact',
          '/api/v1/release-authority/manifests/admit-profile',
          '/api/v1/release-authority/manifests/transitions',
          '/api/v1/release-authority/manifests/recover',
          '/api/v1/release-authority/intents/rehearsal-unissued-intent',
          '/api/v1/platform/tenants/provision',
          '/api/v1/auth/web-session/setup/complete',
        ]
      : [
          '/api/v1/health',
          '/api/v1/health/detailed',
          '/rest/v1/',
          '/auth/v1/admin/users',
        ];
  for (const path of paths) {
    const method =
      action === 'journey' &&
      !path.endsWith('/factors') &&
      !path.includes('/intents/')
        ? 'POST'
        : 'GET';
    await new Promise((ok) => {
      const q = request(
        {
          hostname: '127.0.0.1',
          port: p.proxyPort,
          method,
          path,
          ca: readFileSync(join(run, 'certs/leaf.crt')),
          headers: {
            Host: new URL(p.origin).host,
            'Content-Type': 'application/json',
            Origin: p.origin,
            'Sec-Fetch-Site': 'same-origin',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Dest': 'empty',
          },
        },
        (r) => {
          let bytes = '';
          r.on('data', (c) => {
            bytes += c;
          });
          r.on('end', () => {
            let body;
            try {
              body = JSON.parse(bytes);
            } catch {
              body = null;
            }
            const data = body?.data ?? body;
            if (path === '/api/v1/health/detailed')
              console.log(
                'REHEARSAL_READINESS ' + redact(JSON.stringify(body))
              );
            console.log(
              `REHEARSAL_HTTP path=${path} status=${r.statusCode} json=${body !== null} state=${data?.status ?? 'none'} code=${body?.error?.code ?? body?.code ?? 'none'}`
            );
            ok();
          });
        }
      );
      q.setTimeout(10000, () => q.destroy(new Error('PROBE_TIMEOUT')));
      q.on('error', (e) => {
        console.log(`REHEARSAL_HTTP path=${path} error=${e.code || e.message}`);
        process.exitCode = 1;
        ok();
      });
      q.end(method === 'POST' ? '{}' : undefined);
    });
  }
} else if (action === 'down') {
  const result = dc('down', ['down', '--volumes', '--remove-orphans']);
  if (result.code) process.exitCode = result.code;
  for (const [kind, args] of [
    [
      'containers',
      ['ps', '-aq', '--filter', `label=com.docker.compose.project=${project}`],
    ],
    [
      'volumes',
      [
        'volume',
        'ls',
        '-q',
        '--filter',
        `label=com.docker.compose.project=${project}`,
      ],
    ],
    [
      'networks',
      [
        'network',
        'ls',
        '-q',
        '--filter',
        `label=com.docker.compose.project=${project}`,
      ],
    ],
  ]) {
    const r = cmd('cleanup-' + kind, 'docker', args);
    const count = r.output.trim() ? r.output.trim().split('\n').length : 0;
    console.log(`REHEARSAL_CLEANUP ${kind}=${count}`);
    if (r.code || count !== 0) process.exitCode = 1;
  }
  const after = cmd('containers-after', 'docker', [
    'ps',
    '--format',
    '{{.Names}}',
  ]);
  const allBefore = existsSync(join(run, 'containers-before.json'))
    ? JSON.parse(readFileSync(join(run, 'containers-before.json'), 'utf8'))
    : null;
  const compared = teardownComparison(
    allBefore,
    after.code ? [] : containerNames(after.output),
    JSON.parse(readFileSync(join(run, 'protected-before.json'), 'utf8')),
    project,
    protectedPrefixes
  );
  const list = (names) =>
    names === null ? 'snapshot-absent' : names.join(',') || 'none';
  console.log(
    `REHEARSAL_PROTECTED_CHANGE added=${list(compared.protectedAdded)} removed=${list(compared.protectedRemoved)}`
  );
  console.log(
    `REHEARSAL_OTHER_PROJECTS_CHANGE added=${list(compared.otherAdded)} removed=${list(compared.otherRemoved)} verdict=not-judged`
  );
  const unchanged = !after.code && compared.unchanged;
  console.log(`REHEARSAL_PROTECTED_PROJECTS unchanged=${unchanged}`);
  if (!unchanged) process.exitCode = 1;
} else throw new Error('REHEARSAL_ACTION_REFUSED');
```

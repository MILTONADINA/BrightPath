# BrightPath hosted deployment and first-school runbook

Status: NOT RELEASE READY. This is the single ordered
empty-project-to-first-school procedure. The
[rehearsal record](../evidence/hosted-runbook-rehearsal-20261209.md)
distinguishes executed commands from unexecuted acceptance targets. A healthy
container, a verified boot policy, a design receipt, and a working school are
four different outcomes. Do not infer one from another.

The numbered sequence has 16 steps. Stop the dependent journey on a failure;
continue only independent diagnostics and always step 16. The present product
cannot finish steps 11–14, even with practice signatures. Do not fix this by SQL
activation, seeds, development mode, a captured invitation, a test session
source, wildcard catalogue admission, or `AUTH_JWKS_VALIDATION=dual`.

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

The worker contract forbids ANY operational migration apply, even to this
throwaway stack. Step 5 therefore records a hard rehearsal limit; no application
migration command is executed here. Starting the isolated provider services
allows their own empty-volume initialization, not application migration replay.
In-process repository tests are diagnostic fixtures, never completion of step 5.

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
export RUN="$(mktemp -d /Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal-1209-XXXXXX)"
chmod 700 "$RUN"
```

Using a file editor or the agent file tool, save Appendix A verbatim as
`$RUN/rehearsal.mjs` (not in the repository). Then:

```sh
node "$RUN/rehearsal.mjs" "$RUN" init
```

Expected line:
`REHEARSAL_INITIALIZED project=bp-job-rehearsal-... proxy=127.0.0.1:<port> storage=127.0.0.1:<port> secrets=not-printed`.
Each port is free when selected and above 20000; neither 19443 nor staging A
ports can be selected. A later bind collision is a failure: tear down this
project and allocate a new directory, never stop another service. Named volumes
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
Container logs are disabled in this local rehearsal to avoid
capability/credential logging. The empty `portal-dist` is intentional and is NOT
a fake portal build.

| Secret NAME                                                                                                       | Generation and custody                                                                                     | Destination                                                                        |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`                                                                                               | independent 32 random bytes, base64url                                                                     | provider database URLs, this stack only                                            |
| `JWT_SECRET` | generated by `generate-secrets.sh`, 32 random bytes encoded as hex | legacy internal service-key and Storage signing root, not a backend user-token verifier |
| `JWT_KEYS`, `JWT_JWKS` | generated ES256/P-256 keypair; private signer only in `JWT_KEYS`; both internal sets include a verify-only HMAC entry | GoTrue signs with `GOTRUE_JWT_KEYS`; REST uses `PGRST_JWT_SECRET`; Storage uses `JWT_JWKS`; never publish either set |
| `ANON_KEY`, `SERVICE_ROLE_KEY` | generated HS256 role envelopes under `JWT_SECRET`, ten-year upstream self-host expiry | gateway/provider; backend maps to `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| `ENCRYPTION_KEY`, `EVENT_FEED_CURSOR_SECRET`, `AUTH_CEREMONY_HASH_KEY`, `CRON_SECRET`, `MFA_BACKUP_CODE_HMAC_KEY` | distinct random 32-byte roots                                                                              | backend only                                                                       |
| `BFF_ENCRYPTION_KEY_V1`, `BFF_HANDLE_KEY_V1`, `BFF_SUBJECT_REFERENCE_KEY`                                         | distinct random 32-byte canonical unpadded base64url                                                       | backend only; active/listed key id `v1`                                            |
| `BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET`, `BP_BOOTSTRAP_CONFIRMATION`                                                 | OWNER DEPLOYMENT: dedicated random root, >=32 characters, separately confirmed through protected injection | one-shot administration process; remove after readback                             |
| `SMTP_PASS` and approved mail-provider credential names                                                           | OWNER DEPLOYMENT: issue through the approved provider, never generate a pretend credential                 | backend/provider secret store                                                      |
| `BP_BACKUP_KEY_FILE`                                                                                              | OWNER DEPLOYMENT: owner-generated 32-byte passphrase file, mode 600, independently escrowed                | backup process, never application/browser                                          |
| release private signing keys                                                                                      | OWNER ONLY O1: offline custody; never hosted settings or repository                                        | offline signing device only                                                        |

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
an internal HMAC verifier: neither is public evidence. GoTrue publishes only
the asymmetric public key at `/auth/v1/.well-known/jwks.json`. See the self-host
README's “Asymmetric identity-provider signing (P5)” for pinned upstream option
references, service-key custody and the coordinated existing-stack rotation.

## 3. Build the backend artifact; prepare the portal only after prerequisites

```sh
node "$RUN/rehearsal.mjs" "$RUN" build
```

Expected: image export and `REHEARSAL_COMMAND action=build exit_code=0`. The
command is
`nice -n 10 docker build --tag <own-project>:candidate --file backend/Dockerfile.selfhost backend`.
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

Expected: five services healthy and `REHEARSAL_COMMAND action=core exit_code=0`.
This creates only this project's database/Auth/REST/Storage/gateway. It does not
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

THIS WORKER DOES NOT RUN THE APPLY. Record step 5 as blocked by execution scope,
not as a product failure or successful migration rehearsal. Independent provider
storage probes below remain possible. Backend/operator/class/learner/attendance
success cannot be claimed without this prerequisite.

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
node "$RUN/rehearsal.mjs" "$RUN" install-root
```

If `root` fails with
`Refusing: no response proof for this artifact: Unexpected token`, record
PRODUCT gap P6: the response-proof subprocess emits diagnostic logging before
its JSON. Do not filter its stdout and call the result a proof. The root
directory is still empty on this failure. For boot/refusal diagnostics ONLY, use
the repository generator's supported path without the optional proof flags:

```sh
node "$RUN/rehearsal.mjs" "$RUN" root-no-proof
node "$RUN/rehearsal.mjs" "$RUN" install-root
```

This fallback produces no baseline contract or response proof and may not enable
sign-in. It is not an alternative successful release path. If generation has
already published files, it refuses overwrite: allocate a new authorized run
rather than editing signed artifacts.

The `root` action now requests `--boot-policy v2`. It requires the exact image's
response proof and emits the signed baseline, protected baseline/profile
contracts, school profile, and root-signed WIDEN payloads before discarding the
practice signers. Expected:
`practice release root written: /out/root files=<measured-count>` and
`REHEARSAL_ROOT_CONFIGURED practice=true activation=false`, exit 0. The
repository generator runs inside the exact image, network disabled, emits only
into the external directory, and discards its private keys in memory. The two
UUID arguments are synthetic manifest scope labels, NOT existing/provisioned
records. Do not apply its `standin-*.sql`: they are not real admission, and
still DISABLED. Generation alone is not installation. The first successful v2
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

## 9. Scheduler credential, exact schedule and truthful cron readiness

`CRON_SECRET` is an independent generated root from step 2; inject backend-only.
For an approved function target the scheduler supplies matching Bearer
transport. For an approved host scheduler reconcile the exact artifact's
registry, not the incomplete checked-in example. Inventory commands:

```sh
node -e 'for (const j of JSON.parse(require("fs").readFileSync("backend/vercel.json")).crons) console.log(j.schedule+" GET "+j.path)'
node "$RUN/rehearsal.mjs" "$RUN" probe
```

Expected: every checked-in cron schedule/path, and detailed health's cron check
up once configured; missing/blank credential is `CRON_SECRET_NOT_CONFIGURED`,
HTTP 503. The expected job-success receipt is a scheduler invocation
id/path/time and bounded business outcome for EACH job, not an HTTP 401/404/503
or credential presence. No mutating cron is invoked or installed in this worker.
The typed catalogue currently leaves these scheduled routes unmapped; CLI
transport independently refuses a restricted runtime.
`deploy/selfhost/crontab.example` schedules exactly the ten registry jobs
(`deploy/selfhost/tests/crontab-example.test.mjs` fails when the two diverge).
Do NOT install it unchanged or add arbitrary HTTP replays. The example half of
PRODUCT gap P4 is closed; the unmapped scheduled routes in the typed catalogue
remain open, and wiring and next-tick evidence on a real scheduler are
DEPLOYMENT ONLY. Rollback must reconcile schedules independently of code.

## 10. Bootstrap exactly one platform operator and release owner

OWNER DEPLOYMENT only after migrations, verified authority prerequisites and
provider administration: create the intended confirmed provider subject with
public signup OFF, record its UUID, and enroll required factors through an
approved administrative ceremony. This is not contact-equality identity lookup.
Inject `DATABASE_URL`, `BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET`, independent
`BP_BOOTSTRAP_CONFIRMATION` and exact `BRIGHTPATH_BOOTSTRAP_DATABASE_HOST` into
a one-shot protected process; no env download. Then:

```sh
NODE_ENV=production node backend/scripts/bootstrap-hosted-operator.mjs \
  --provider-subject '<confirmed-provider-uuid>' \
  --database-url-env DATABASE_URL \
  --secret-env BP_BOOTSTRAP_CONFIRMATION \
  --reason 'initial hosted platform operator'
```

Expected `HOSTED_BOOTSTRAP_GRANTED grant_id=<opaque-id>`, exit 0. It now writes
BOTH non-delegable MFA-required PLATFORM grants (`platform_operator` and
`platform_release_owner`) and two bootstrap audit facts in one transaction. The
older note saying the operator-session source is unregistered is obsolete: the
current source IS registered. The v2 baseline must already have been installed
on the empty account population in step 8. Bootstrap grants alone never enable
login or replace that baseline.

Read back the exact subject/grant and both audit classes through the protected
SQL editor using bootstrap reference section 1's read-only projection. Require
one active tenant/school/organization-null profile, one of each grant for the
same principal, matched starts, correct closed operations and one audit each. A
repeat must return `HOSTED_BOOTSTRAP_REFUSED`, exit 1, counts unchanged. Every
refusal is generic: reconcile state read-only, never delete rows to rebootstrap.
Remove both temporary secret inputs from the runner/store after ANY attempt. No
positive operator bootstrap is attempted on this unmigrated rehearsal DB.

Account-free fixture diagnostic, NOT this deployment's operator:

```sh
node --test --test-concurrency=2 scripts/hosted-operator-bootstrap.test.mjs
```

Expected zero failures and exit 0; this uses isolated in-process tables and a
lock shim, not full migration replay, real provider creation or PostgreSQL
contention.

## 11. Owner acceptance, signed profiles, release-control session and step-up

P3 / CTO-MAIL-ADMISSION-001: OWNER ONLY must also accept and sign Amendment 3,
sign the exact setup/invitation/system-mail profile rows, and approve the mail
funding/headroom and purpose limits. No Amendment 3 `show`/`SIGN` helper exists
yet; do not substitute Amendment 4's signature. The existing non-signing
`hosted-release-root.mjs show-profile` commands below can display a reviewed
profile payload, but do not add missing catalogue rows or sign/admit them.
No agent runs SIGN or changes an owner's receipt. The draft remains unsigned.

OWNER ONLY O4: Amendment 4 acceptance. Read its FINAL file, not the superseded
draft. Exact repository commands, `show` permitted, `SIGN` human owner only:

```sh
python3 scripts/sign-adr007-amendment-4.py show
python3 scripts/sign-adr007-amendment-4.py SIGN --allowed-signers '<absolute-owner-allowed-signers-path>'
```

Expected show:
`SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`.
Expected human SIGN: `SIGNED LOCAL COMMIT: <sha>`; verify and deliver the public
receipt/signature by the governed path. This worker runs only show and never
opens the owner's key, signing configuration, allowlist or receipt. Do not
fabricate a repository receipt to satisfy a test.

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
secret. Successful boot/root signatures still do not prove the BFF journey:
an admitted PUBLICATION baseline remains required by ADR-007 section 7 and
Amendment 4 point 8. The isolated diagnostic
`BP_P5_IMAGE=<own-bp-job-p5-image> node deploy/selfhost/tests/asymmetric-jwt-proof.mjs`
requires a measured-empty own-project database, applies the repository migration
runner, seeds one synthetic provider account, and demands BFF HTTP 200. It
reports only statuses and removes its own project even on failure. It is not
an activation driver; without baseline authority it must fail, never choose
`dual` or generate/install a fake provider session. Migration/seed authorization
must explicitly cover this throwaway diagnostic before it is run.

Required authenticated sequence (still dependent on P2/P5, not a success claim):
install v2's once-per-target, signed, exact-three-operation PUBLICATION
bootstrap baseline; anonymous operator BFF sign-in; MFA challenge/verify for a
server-bound pending elevation; operation-bound `PLATFORM_RELEASE_CONTROL`
step-up; admit artifact, admit profile as DISABLED, STAGE and owner-receipted
ENABLE. Each control act has a fresh one-use step-up with the same
intent/evidence digest, consumed atomically, plus live operator AND
release-owner grant rereads. Provisioning uses `PLATFORM_TENANT_LIFECYCLE`,
never the release-control purpose.

The exact currently served paths are `POST /api/v1/auth/web-session/login`,
`POST /api/v1/auth/web-session/elevate`, MFA `challenge`/`verify` beneath
`/api/v1/auth/web-session/mfa`, the four POST paths beneath
`/api/v1/release-authority/manifests` (`admit-artifact`, `admit-profile`,
`transitions`, `recover`) and GET `/api/v1/release-authority/intents/:intentId`.
Positive target is authenticated, CSRF-checked, admitted responses, exact
receipt readback and an ENABLED baseline; current no-profile result is 503
`RELEASE_AUTHORITY_UNAVAILABLE`, reason `NOT_ENABLED`. Registered source/context
is insufficient by itself: v2 now carries measured `observed_build` and the
pinned `profile_contract`, and boot can install the baseline. P2's separate
guard/catalogue bindings and P5's provider authentication still need their own
HTTP evidence; payload generation is not proof of successful login or elevation.

## 12. Provision first tenant AND first school (not the slug-only API)

Only after step 11 works, a fresh first-school lifecycle-bound step-up and the
closed `BP-TENANT-PROVISION-001` capability are required. Exact HTTP operation
through the portal's same-origin BFF/CSRF transport:

```text
POST /api/v1/platform/tenants/provision
{"owner_contact_email":"<intended-school-owner>","country_code":"<approved-country>","institution_type":"<approved-type>","institution_name":"<school-name>","legal_ack":true,"topology":"STANDALONE","intent_id":"<stable-uuid>"}
```

Expected HTTP 201 coherent `tenant_id` and `organization_ids`. The first
organization is the operational leaf;
`schools.id` is a different profile UUID. Provisioning creates the tenant,
standalone root/leaf school pair and pending owner invitation atomically, not a
second independent school creation. A slug-only `POST /platform/tenants` is NOT
a substitute. GROUP is unsupported here; do not fabricate hierarchy. Do not
retry ambiguous creation with a new intent. Before a signed profile enables
`GET /api/v1/platform/tenants/provision/:intentId`, recovery of an uncertain
outcome is a replay of the SAME intent id and identical semantic input through
the POST above, under a fresh operation-bound `PLATFORM_TENANT_LIFECYCLE`
elevation (`INTENT_ID` idempotency, effect `ZERO_OR_ONE`; ADR-007 Amendment 4
section 7). A spent proof cannot be replayed. The lookup stays catalogued and
refused until that exact signed-profile enablement; do not enable it by
inference. After enablement, status readback must name that same intent.

Current result is blocked by P1/P2. The provisioning route now delegates its
operation-bound check to `TenantProvisioningStepUpGuard`; this is not signed
profile enablement or proof of a live successful provision. After resolution
require database readback of the coherent school pair and
the final SCHOOL administrator grant, not just a successful POST. Pending tenant
entitlement/trial/SaaS activation must use approved admitted lifecycle
operations; no default subscription tier is granted by this runbook.

P3 delivery semantics: COMMITTED / INVITED_NOT_ACCEPTED is a truthful aggregate
state, not evidence that mail was delivered. Unknown transport acceptance keeps
the pending invitation usable; known failed delivery still withdraws it. A
school administrator issuing an invitation sees the typed
`IDEMPOTENCY.EFFECT.INDETERMINATE` refusal for unknown delivery, not a sent claim.
Reconcile the existing intent and effect; do not send a second invitation on an
unknown outcome.

## 13. First-school administrator invitation, setup, acceptance and sign-in

Use the existing provisioning invitation, not a second seed/operator SQL grant.
The email must arrive through the admitted production delivery path; record only
delivery outcome/time. Open `/accept#t=...&purpose=setup` in the intended
browser without exporting the fragment. Complete the BFF setup/password
ceremony and sign in. The target setup ceremony must itself consume the
invitation and grant its persisted school role; a separate public acceptance
exemption is not authorized. Relevant operation boundaries:

```text
POST /api/v1/auth/web-session/setup/complete
POST /api/v1/identity/invitations/accept
POST /api/v1/auth/web-session/login
GET /api/v1/auth/web-session/status
```

Expected: setup completes; invitation ACCEPTED once; active verified principal
and exactly one SCHOOL-scoped `school_administrator` grant at the new leaf;
sign-in issues only the opaque host-only HttpOnly Secure session cookie and
session-bound CSRF. Refresh/logout remain same-origin; browser JavaScript gets
no provider bearer. Enroll administrator MFA if the approved profile requires it
through its separately admitted ceremony, not the platform prerequisite class.

P3 partial implementation: the shared invitation ports now select the guarded
ACCOUNT_SETUP_LINK system boundary in a release-restricted runtime with a valid
portal origin. Missing child definitions or signed admission still refuses
before custody, source resolution and reservation; the production registry has
not installed those children. Setup/accept catalogue wiring and combined
single-use completion remain missing. Expect non-delivery, not an active
administrator. Amendment 4, credentials and templates do not admit these acts.

Exact safe diagnostic from the repository root (no stack or hosted account):

```sh
node scripts/p3-invitation-delivery-proof.mjs --inventory
node scripts/p3-invitation-delivery-proof.mjs
```

Expected final inventory line:
`P3_INVENTORY baseline=e5f51cd158 rows=9 production_authority_added=0`.
Expected proof line:
`P3_DARK_MAIL PASS tests=67/67 suites=3 floor=67 mode=in-process transport=HTTP-mocked sink=not-observed`.
This is not the full practice path: HTTP responses are mocked; no recipient
mailbox is read. There is no implemented profile-bound practice sink/compose
driver or full setup-to-fresh-sign-in command to run yet. Do not substitute a
database token, log, capture file or test hook for recipient delivery. Before a
future driver is documented it must prove both practice/production endpoint
confusions refuse and read the link only from the own-project mailbox.

## 14. Acceptance smoke: prove a working first school, not merely health

No success line is pre-recorded. These are required future observed outcomes:

| Exact request/action, via administrator BFF session and CSRF                                                                                                                                              | Expected result and readback                                                              | If different                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `GET /api/v1/health`, `GET /api/v1/health/detailed`                                                                                                                                                       | HTTP 200; detailed status healthy, every named check up                                   | refuse launch; resolve named dependency/authority           |
| Sign in as the invited administrator; `GET /api/v1/auth/web-session/status`                                                                                                                               | authenticated canonical administrator at the provisioned leaf; cookie flags only recorded | resolve step 13, never substitute operator/seed credentials |
| Establish academic year and grade level using admitted school settings                                                                                                                                    | real persisted IDs for the exact leaf                                                     | do not invent UUIDs or SQL seed them                        |
| `POST /api/v1/classes` with `name`, leaf `organization_id`, real `academic_year_id`, `grade_level_id`; `GET /api/v1/classes/<returned-id>`                                                                | HTTP 201 then 200, same class id/leaf                                                     | reconcile intent and scope; retain failure                  |
| `POST /api/v1/students` with synthetic `first_name`, `admission_number`, `date_of_birth`, `gender`, `enrollment_date`, paired `class_section_id`/`academic_year_id`; `GET /api/v1/students/<returned-id>` | HTTP 201 then 200, same learner in this class/school                                      | do not copy real child data or force a tenant field         |
| `POST /api/v1/attendance/records/bulk` with `classId`, current non-future `date`, one returned v4 `studentIds` entry and `status:"present"`                                                               | HTTP 201, one persisted mark                                                              | do not replay ambiguous writes with a fresh intent          |
| `GET /api/v1/attendance/student/<student-id>/records?fromDate=<date>&toDate=<date>&page=1&limit=25`                                                                                                       | HTTP 200 with that exact learner/class/date/present mark                                  | not working; investigate persisted/read authority boundary  |

These request shapes are source-bound to `CreateClassDto`, `CreateStudentDto`,
`BulkMarkAttendanceDto` and the actual controllers, not invented generated APIs.
Academic setup, school entitlement, and each operation's profile/capability are
prerequisites; the current frozen tree provides no complete empty-school smoke
runner. Consequently no exact successful CLI output for the whole smoke exists
today; this is an explicit runbook/product gap to close with an authenticated
end-to-end driver, not a placeholder script advertised as executable. Until the
whole table is actually observed, first school is NOT REACHED.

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
worker's destructive restore.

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
repository. This action neither stops nor inspects another project's resources.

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

Save this block verbatim as the external `rehearsal.mjs` in step 2. It is
operational local rehearsal glue, not product code, an activation driver or a
new repository script. No migration, seed, SIGTERM-by-pattern, environment dump,
owner signature, deployment or live request is implemented here.

```js
import { randomBytes, createHash } from 'node:crypto';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  appendFileSync,
  existsSync,
} from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { request } from 'node:https';
import { parseEnv } from 'node:util';

const repo = process.cwd(),
  run = resolve(process.argv[2]),
  action = process.argv[3];
const project = basename(run).toLowerCase();
if (
  !run.startsWith(
    '/Users/milto/Projects/BrightPath-runtime/work/bp-job-rehearsal-'
  ) ||
  !/^bp-job-rehearsal-[a-z0-9-]+$/.test(project) ||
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
const dc = (label, args) => cmd(label, 'docker', [...composeArgs(), ...args]);
async function freePort() {
  const s = createServer();
  await new Promise((ok, no) => {
    s.once('error', no);
    s.listen(0, '127.0.0.1', ok);
  });
  const port = s.address().port;
  await new Promise((ok) => s.close(ok));
  if (port <= 20000) return freePort();
  return port;
}
let config = existsSync(join(run, 'compose.json'))
  ? JSON.parse(readFileSync(join(run, 'compose.json'), 'utf8'))
  : null;
if (action === 'init') {
  if (config) throw new Error('REHEARSAL_ALREADY_INITIALIZED');
  const generated = cmd('provider-secrets', 'bash', [
    join(repo, 'deploy/selfhost/generate-secrets.sh'),
    join(run, 'provider.env'),
  ]);
  if (generated.code) process.exit(generated.code);
  const provider = parseEnv(readFileSync(join(run, 'provider.env'), 'utf8'));
  secrets = Object.fromEntries(
    [
      'BFF_ENCRYPTION_KEY_V1',
      'BFF_HANDLE_KEY_V1',
      'BFF_SUBJECT_REFERENCE_KEY',
      'MFA_BACKUP_CODE_HMAC_KEY',
    ].map((k) => [k, randomBytes(32).toString('base64url')])
  );
  for (const name of [
    'POSTGRES_PASSWORD', 'JWT_SECRET', 'ANON_KEY', 'SERVICE_ROLE_KEY',
    'JWT_KEYS', 'JWT_JWKS', 'ENCRYPTION_KEY', 'EVENT_FEED_CURSOR_SECRET',
    'AUTH_CEREMONY_HASH_KEY', 'CRON_SECRET',
  ]) secrets[name] = provider[name];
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
  const template = spawnSync(
    'docker',
    [
      'compose',
      '--env-file',
      '/dev/null',
      '-f',
      'deploy/selfhost/docker-compose.yml',
      'config',
      '--format',
      'json',
    ],
    {
      cwd: repo,
      env: {
        ...clean,
        ...secrets,
        API_EXTERNAL_URL: origin,
        SUPABASE_PUBLIC_URL: origin,
        SITE_URL: origin,
        FRONTEND_URL: origin,
        API_PUBLIC_URL: origin,
        STORAGE_DATA_VOLUME: 'storage-data',
      },
      encoding: 'utf8',
    }
  );
  if (template.status !== 0)
    throw new Error('REHEARSAL_COMPOSE_TEMPLATE_REFUSED');
  config = JSON.parse(template.stdout);
  config.name = project;
  const kept = ['db', 'auth', 'rest', 'storage', 'api-gw', 'backend', 'caddy'];
  for (const name of Object.keys(config.services))
    if (!kept.includes(name)) delete config.services[name];
  config.volumes = Object.fromEntries(
    ['db-config', 'db-data', 'storage-data'].map((k) => [
      k,
      { name: `${project}_${k}` },
    ])
  );
  for (const [k, v] of Object.entries(config.networks))
    v.name = `${project}_${k}`;
  for (const s of Object.values(config.services)) {
    s.logging = { driver: 'none' };
    s.restart = 'no';
    delete s.container_name;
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
    AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
    AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '60',
    AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '20',
    AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '100',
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
} else if (action === 'core') {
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
} else if (action === 'root' || action === 'root-no-proof') {
  process.exitCode = cmd(action, 'docker', [
    'run',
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
    '--tenant',
    '10000000-0000-4000-8000-000000000001',
    '--school',
    '20000000-0000-4000-8000-000000000001',
    ...(action === 'root'
      ? [
          '--boot-policy',
          'v2',
          '--artifact-root',
          '/app/dist',
          '--response-proof-script',
          '/scripts/pre-principal-response-proof.mjs',
        ]
      : []),
  ]).code;
} else if (action === 'install-root') {
  const allowlist = cmd('build-allowlist', 'docker', [
    'run',
    '--rm',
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
          '/api/v1/release-authority/manifests/admit-artifact',
          '/api/v1/release-authority/manifests/admit-profile',
          '/api/v1/release-authority/manifests/transitions',
          '/api/v1/platform/tenants/provision',
          '/api/v1/auth/web-session/setup/complete',
          '/api/v1/identity/invitations/accept',
        ]
      : [
          '/api/v1/health',
          '/api/v1/health/detailed',
          '/rest/v1/',
          '/auth/v1/admin/users',
        ];
  for (const path of paths) {
    await new Promise((ok) => {
      const q = request(
        {
          hostname: '127.0.0.1',
          port: p.proxyPort,
          method: action === 'journey' ? 'POST' : 'GET',
          path,
          ca: readFileSync(join(run, 'certs/leaf.crt')),
          headers: {
            Host: new URL(p.origin).host,
            'Content-Type': 'application/json',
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
      q.end(action === 'journey' ? '{}' : undefined);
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
} else throw new Error('REHEARSAL_ACTION_REFUSED');
```

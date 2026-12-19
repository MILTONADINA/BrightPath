# Practice stack: production mode with a throwaway release root (evidence only)

PRACTICE ONLY. Nothing here is a deployment, a key ceremony, an owner receipt or
release approval. ADR-007 BR-16: "Staging bytes, test keys, local evidence and
this document never satisfy any step." TRUST-R2 item 4 limits disposable keys to
stacks that no production or pilot boot policy trusts. RELEASE-AUTH-AC-012 is
untouched.

| File                                     | What it does                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gen-practice-release-root.mjs`          | Writes a production-format release root for one practice target: boot policy, root-signed boot-installation receipt, signed artifact manifest, build-provenance file, the signed DISABLED-cohort profile and its refused variants, and the labelled SQL stand-in for admission evidence only. Three throwaway Ed25519 keys live only in the process memory. |
| `../docker-compose.practice-release.yml` | Tracked overlay: boots the backend image with `NODE_ENV=production` and those inputs. Use it with the base file only, never with the staging overlay.                                                                                                                                                                                                       |
| `signin-practice.mjs`                    | Signs the synthetic principals in while the stack still runs its development seeding phase, and keeps the sessions (mode 600, outside any git tree) for the production-mode run.                                                                                                                                                                            |
| `practice-probe.mjs`                     | One pass of HTTP requests; prints status and registered code per request, never a credential.                                                                                                                                                                                                                                                               |

## What marks a stack as practice

The backend accepts practice material only when all of these hold
(`backend/src/release-authority/practice-release-stack.helper.ts`, called by the
production loader after the boot policy verifies):

- every key id, the key-registry root, the recovery root and every
  deployment-target environment of the policy starts with `practice-`, and every
  target is `SELF_HOSTED` (otherwise `PRACTICE_POLICY_MIXED`);
- the runtime carries
  `BRIGHTPATH_RELEASE_PRACTICE_STACK=practice-evidence-only-never-ac-012`
  exactly (absent: `PRACTICE_STACK_NOT_MARKED`; any other value:
  `PRACTICE_STACK_MARKER_INVALID`);
- the runtime is not on Vercel and its own target environment is `practice-*`
  (otherwise `PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET`);
- a marked runtime refuses every non-practice policy
  (`PRACTICE_STACK_REFUSES_NON_PRACTICE_POLICY`).

A real environment name binds no practice target at all
(`DEPLOYMENT_TARGET_NOT_BOUND`). Tests:
`backend/src/release-authority/practice-release-stack.helper.spec.ts` and
`backend/src/release-authority/practice-release-root.spec.ts` (the generator's
own output, refused by a backend that is not marked).

## Sequence (one throwaway compose project of your own)

Prerequisite: this sequence is a boot/refusal rehearsal, not an unattended
release-restricted product stack. Step 1 explicitly uses a development seeding
phase. Step 5 installs DISABLED stand-ins only; it does not enable sign-in.
The hosted-bootstrap integration adds a protected production-mode first-operator
CLI, but does not install the release-control session/context sources or a
practice activation driver. An ENABLED baseline still needs that ingress and
the target-bound receipt. The contract tests supply their authorities inside
the test; copying those doubles into a running stack is not this mechanism.
Stop before provisioning if the objective requires served product journeys.
See the [post-merge rehearsal findings](RELEASE_RESTRICTED_REHEARSAL.md) and
[session evidence](../../../docs/evidence/release-restricted-stack-20261208.md).

1. Build the backend image from the tree under an own tag, and bring the stack
   up in its development seeding phase (base + `docker-compose.staging.yml` +
   your local overlay with your own origin, ports, certs and volumes); run
   `migrate.sh`, `seed.sh` and `seed/e2e-principals.mjs`.
2. `signin-practice.mjs` for the accounts the run needs. In production mode
   sign-in, refresh and logout are the three ADR-007 `PRE_PRINCIPAL` operations
   (`backend/src/common/release-pre-principal-ids.ts`). They are admitted only
   while the target's cohort-free `PUBLICATION` baseline is `ENABLED`, and every
   other route stays refused with the registered 503 (proved against the
   generated practice policy on PostgreSQL by
   `backend/src/release-authority/practice-production-signin.repo-contract.test.ts`). Until
   the owner's written receipt moves that baseline to `ENABLED` nothing signs in,
   so seed-phase accounts are made in the development seeding phase.
3. Generate the root INSIDE the built image, so the verifier and TCB digests are
   measured over the bytes the backend runs:
   `docker run --rm --network none --user node -v <this dir>:/gen:ro -v <out>:/out <image> node /gen/gen-practice-release-root.mjs --backend /app/dist --out /out/root --instance <id> --environment practice-<name> --tenant <uuid> --school <uuid> [--omit <catalogue id>] [--version <n>]`.
   `practice.env` names the container path in `PRACTICE_RELEASE_ROOT`; give
   compose the host path in a later env file. A target that already recorded an
   installation needs a higher `--version` (D-AC12-5). To also write the
   baseline and its response proof, mount `backend/scripts/` read-only (`-v <repo>/backend/scripts:/scripts:ro`)
   and add `--artifact-root /app/dist --response-proof-script /scripts/pre-principal-response-proof.mjs`.
4. Recreate only the backend with base + `docker-compose.practice-release.yml` +
   your local overlay and the env files (`practice.env` last but one). Export
   the marker in that shell only for a marked boot.
5. Apply `standin-good.sql` to the practice database, then
   `standin-unsigned.sql`, `standin-tampered.sql`, `standin-expired.sql` and
   `standin-wrong-key.sql` in that order: each one leaves its cohort DISABLED.
   No ENABLED baseline exists without the owner's receipt, so no cohort may be
   staged (ADR-007 T3/T5). Every row says it is a practice stand-in, not an
   owner act (OPEN-8).
6. Tear down: `docker compose down -v` for your own project, then delete the
   sessions file, the seed-phase staging signing key and the seed credentials.
   The generator never wrote a practice private key.

## Custodian run

Offline implementation only; the following commands belong to the later live
job, after the frozen commit's full run ends. That job must first recreate P
from zero (fresh volumes, same project/path), install the frozen image and
reviewed public practice root, and make this runner available in its repo.
Do not run seed.sh: it spends first-operator bootstrap on a different identity.
Never open an old private capture, print an environment, or redirect the runner's
private pipe. Do not use shell tracing. A refusal is terminal: reconcile it;
do not rerun against the same partially initialized stack with a new identity.

The helper uses node:crypto for email/password and the temporary practice-only
bootstrap confirmation. GoTrue generates the authoritative TOTP secret during
enrolment; the runner retains that enrolment reply only in memory, verifies it,
then invokes the canonical hosted CLI entry function inside the backend process.
It does not substitute a locally generated TOTP seed or write provider SQL.
The current CLI also requires --provider-factor-id; invoking its exported entry
function keeps both provider identifiers out of OS argv. The web-session factor
reference is the grant's bound binding id: the driver never reads
`GET /auth/web-session/mfa/factors` (catalogued since batch 79 as
`auth.bff.web_session_mfa_factors`), and its first step-up checks the reference
against the account's active bindings.

Use two terminals. Commands are in order, with no credential values:

1. Terminal A, against the production-mode backend that the `backend` action
   started (no development phase: preparation and sign-in work in production
   mode):

       cd /Users/milton/Projects/BrightPath-runtime/work/bp-job-p-c4f1-20261217/repo
       node deploy/selfhost/practice/custodian-run.mjs preflight sections-12-14

   No `admit-artifact` here: a fresh production boot already admits the boot
   artifact, so a second admission is refused
   (`ALREADY_ADMITTED_OR_SEQUENCE_TAKEN`). That action is for a later artifact.

   When the runner's input comes from a pipe or FIFO, run the wrapper under
   `bash -o pipefail` and take the runner's own exit status; a pipeline's last
   command can report 0 after a refusal.

   The runner must print
   PRACTICE_CUSTODIAN_PREPARED account=created factor=verified grant=confirmed,
   then PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT status=1 code=HOSTED_BOOTSTRAP_REFUSED counts=unchanged
   (runbook step 10: the custodian calls the protected bootstrap a second time and
   refuses the whole preparation unless that repeat answers exactly the generic
   refusal and the grant/binding/audit counts, read in a READ ONLY transaction
   before and after the repeat, are identical; the refusal line alone would only
   prove "refused", since the CLI prints it for any failure), then PRACTICE_CUSTODIAN_READY production_boot=required type=continue.
   Leave it waiting; no inputs are persisted for a second invocation.

2. Terminal B, a fresh production-mode boot from the compose file. The later job
   must already have installed its approved public boot materials in
   compose.json:

       cd /Users/milton/Projects/BrightPath-runtime/work/bp-job-p-c4f1-20261217/repo
       docker compose --env-file /dev/null --project-name bp-job-p-c4f1 --file ../compose.json up -d --wait --wait-timeout 120 --no-build --no-deps --force-recreate backend
       docker compose --env-file /dev/null --project-name bp-job-p-c4f1 --file ../compose.json exec -T backend node -e 'fetch("http://127.0.0.1:3000/api/v1/health").then(r=>{if(!r.ok)process.exitCode=1;else console.log("PRACTICE_CUSTODIAN_PRODUCTION_HEALTH_OK")}).catch(()=>{console.error("PRACTICE_CUSTODIAN_HEALTH_REFUSED");process.exitCode=1})'

   Compose must exit 0 only once the backend is healthy (`--wait`, at most 120 s),
   so the health exec never races a starting backend; the second command must print PRACTICE_CUSTODIAN_PRODUCTION_HEALTH_OK, exit 0. A boot or
   health refusal must not be overridden by continuing Terminal A.

3. Terminal A: type the literal line `continue` and press Enter. Each child must
   exit 0 and produce the runner's fixed status line, in order:

       PRACTICE_CUSTODIAN_DRIVER action=preflight status=complete
       PRACTICE_CUSTODIAN_DRIVER action=sections-12-14 status=complete

   The runner exits 0 only after all requested actions finish. On any failure it
   prints only PRACTICE_CUSTODIAN_REFUSED to stderr and exits 1. Child stderr is
   never forwarded. Of the driver's stdout only its four fixed evidence shapes
   pass through, before the status check, so a refused step still shows the
   served request that failed: `STEP14 …` smoke lines (step, PASS status, REFUSED
   status and code, GAP reason with requirement and profile line, BLOCKED reason,
   verdict), `PRACTICE_HTTP method=… path=/api/v1/… status=… code=…`
   (query-free path; a segment is a route word, a record id or a whole readable
   intent id `sha256:<64 hex>`, so the intent read-backs stay in the ledger),
   `PRACTICE_DRIVER_PREFLIGHT …` and `PRACTICE_ONBOARDING …`;
   a matching line that contains any operator input is dropped. The canonical
   hosted success messages are checked inside the stack, not printed with their
   IDs. The forwarded PRACTICE_HTTP lines are the served-request ledger for the
   later job's acceptance evidence; they do not replace public SCHOOL scope
   matching or the remaining section-14 smoke.

The recorded run: `docs/evidence/p2-production-mode-practice-run-20261127.md`.

### From-zero SCHOOL ordering (CONTRACT-SCHOOL-BY-KIND)

The legacy boot/refusal sequence above is not the from-zero product sequence.
The from-zero root uses `--boot-policy v4 --profile-contract-set
publication-school --serve true --socket-dir /tmp/practice-signer`, without placeholder tenant/school arguments.
Keep its named, network-disabled `${project}-practice-signer` process alive;
the original practice keys remain only in its memory. Wait for
`PRACTICE_ROOT_SIGNER_READY private_material=memory_only socket_mode=0600` before install-root.
The private root directory is mode 0700. The socket is created under a separate
container-private mode-0700 `/tmp/practice-signer`, not the `/out` host share:
Docker Desktop on macOS refuses chmod on bind-mounted Unix sockets. A restrictive
umask protects creation; chmod and stat verification prove mode 0600 before ready.
The directory and socket must belong to the signer uid; the school CLI verifies
their modes too. Do not mount or publish that directory to another container.

The step-7 root invocation (from an authorized fresh external run folder) is:

    docker run -d --no-healthcheck --name "${project}-practice-signer" --rm --network none --user root -v "$repo/deploy/selfhost/practice:/gen:ro" -v "$run:/out" -v "$repo/backend/scripts:/scripts:ro" "${project}:candidate" node /gen/gen-practice-release-root.mjs --backend /app/dist --out /out/root --instance "$project" --environment "practice-${project}" --boot-policy v4 --serve true --socket-dir /tmp/practice-signer --profile-contract-set publication-school --artifact-root /app/dist --response-proof-script /scripts/pre-principal-response-proof.mjs

No private key file is written or read, including on the school subcommand.
`--no-healthcheck`: the signer serves no HTTP, so the candidate image's backend
HEALTHCHECK (`backend/Dockerfile.selfhost`) would otherwise mark it unhealthy
while it works; every non-HTTP role of that image disables it.

Order: preflight -> publication -> provision -> root school signing ->
admit-profile -> change-cohort -> SCHOOL DISABLED -> STAGED -> invitation,
setup and fresh administrator sign-in -> first-school smoke. The generated
PUBLICATION has exactly five operations, `publicationRequirements` in
`practice-root-core.cjs`: `auth.bff.web_session_login`, `auth.bff.web_session_refresh`,
`auth.bff.web_session_logout`, `identity.platform_administrator.invitation_issue`,
`auth.bff.setup_complete`. Step-up is a v4 bound prerequisite, never a
PUBLICATION operation. The installed contract pins PUBLICATION
to its exact publication id and SCHOOL by kind, at most one entry per kind.
The from-zero root emits neither a placeholder SCHOOL profile nor stand-in SQL.
The SCHOOL cohort names a school principal's whole step-up (MFA challenge,
MFA verify, elevate): the control-plane prerequisite path admits those three
only for a tenant-less platform operator.

After provisioning, the driver executes inside the original signer container:

    docker exec "${project}-practice-signer" node /gen/gen-practice-release-root.mjs school --out /out/root --socket-dir /tmp/practice-signer --tenant <returned-tenant> --school <returned-leaf>

Expected: `PRACTICE_SCHOOL_SIGNED scope=provisioned private_file_reads=none boot_policy=unchanged`.
Public files are created under `root/schools/<returned-leaf>/`, including the
signed SCHOOL profile, readable-intent WIDEN receipt, signed cohort-change
document and exact canonical membership. The control driver refuses a different
school before any school-control request. Every control act has a fresh readable
intent and an independently elevated HTTP 200 read-back before the next act.
New schools never reinstall boot policy: its bytes, digest and live baseline
trust stay unchanged. A signer process lost before school signing cannot be
replaced with new keys under the existing root; stop, do not read private files.

After onboarding the driver invokes `first-school-smoke.mjs` if present, with
the provisioning result's tenant and leaf school (`--tenant`, `--school`), an
admitted schema variant only when `BP_PRACTICE_SCHEMA_VARIANT_ID` names an
observed one, and `NODE_EXTRA_CA_CERTS` set to the stack's own `certs/leaf.crt`
(the same CA the driver's own client uses; TLS verification is never disabled).
The smoke child inherits only PATH and HOME, no operator input. Its `STEP14 …`
lines are re-printed into the ledger; the step passes only on exit 0 with
`STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write-readback gaps=<n>`
(one school write confirmed by an independent catalogued readback, and no GAP on
a row the profile enables). Any refusal ends `STEP14 verdict FAIL at=<step>`, a
GAP on an enabled row ends `STEP14 verdict FAIL at=<step> enabled-gaps=<n>`
(exit 1), and an unconfirmed acceptance write ends
`STEP14 verdict NOT_REACHED at=<step>` (exit 2) (runbook step 14).
Without the smoke file it stops with the explicit `FIRST_SCHOOL_SMOKE_MISSING`
line; this is not a completed acceptance run. The custodian forwards this fixed line without
forwarding arbitrary child error text. Stop only the named signer container
owned by the authorized later job when its signing work finishes. No command
in this document authorizes touching an existing shared stack.

The following historical limitation predates the installed operator-session
source and the memory-only root signer above; it is not the current from-zero
procedure. That historical served run is not repeatable under the amended rule. This target
can still demonstrate boot installation/refusals, tenant-data-free liveness, and
registered service refusals. It cannot prove served list-A reads or J01-J13, and
it serves sign-in/refresh/logout only after an owner-receipted `ENABLED` baseline
(`--artifact-root` and `--response-proof-script` make the generator write the
baseline and its response proof: `baseline-profile.json`, `baseline-contract.json`,
`response-proof.json`; the root key holds `RECOVERY_ROOT` and `OWNER_APPROVER`,
ADR-007 D-CP-4). No operator-session source is installed and no key outlives the
generator (docs/evidence/practice-path-to-enabled-20261129.md, items 6 and 7), so
no transition can be driven on a running stack yet. The administrator's leaf-school positive and the
absent-route registered 404 are preserved in explicitly signed TEST
baseline/cohort fixtures; end-to-end service requires an owner-receipted staging
rehearsal, not the SQL stand-in.

# BrightPath self-hosted stack

Runs the Supabase core (Postgres, GoTrue, PostgREST, Storage, Envoy gateway), the BrightPath NestJS
backend, Caddy and Cloudflare Tunnel on one owned VM. It is the target for the free-hosting plan
(final-strategy §4). It is not live, and nothing here has been deployed.

Status labels: [V] = run locally in this repository state (see Verified below). [U] = not tested.

## What is in this directory

- docker-compose.yml: the stack. Image tags are pinned, and every one is published for linux/arm64.
  No host ports are published. Cloudflare Tunnel is the only ingress. Studio, Realtime, analytics,
  imgproxy and Supavisor are omitted by design. The edge runtime is an optional profile, off by default
  (see Edge Functions (optional profile)).
- .env.example and generate-secrets.sh: the secrets. generate-secrets.sh writes .env (mode 600),
  refuses to overwrite it, and never prints values.
- Caddyfile: path routing and the Helmet-equivalent security headers.
- volumes/: upstream Supabase files for Envoy and the database roles, vendored unchanged. volumes/db/bp-selfhost-init.sql is ours, not vendored (see volumes/VENDORED.md).
  See volumes/VENDORED.md for source and checksums.
- migrate.sh: applies supabase/migrations in filename order. It refuses a non-empty target.
- seed.sh and seed/: synthetic local test data (see Synthetic seed). seed.sh writes seed-credentials.local.env, which is git-ignored.
- backup/: hourly pg_dump, offsite copy, restore, restore drill, and WAL-G template (not wired in).
- intrusion/: opt-in fail2ban observation rules, redacted log projection and offline proof.
  All jails are OFF and the action never blocks an address; see intrusion/README.md
  for shared-school-NAT safety, activation prerequisites and host-only checks (T16).
- tests/regression.sh: regression checks for the config and backup fixes. It runs with docker and stubs
  rclone and docker for the backup script. Run it as: bash tests/regression.sh all
- tests/backup-restore.test.mjs: backup -> fresh-restore proof against the running local stack
  (node --test tests/backup-restore.test.mjs). Skips with a reason when Docker or the stack is not up.

Routing: /auth/v1 and /storage/v1 go to the Supabase gateway. /api goes to the BrightPath API. Everything else
is the portal SPA, served by Caddy from portal-dist (mounted read-only). API, auth and SPA share one public
origin, API_EXTERNAL_URL, so the browser calls /api and /auth/v1 without CORS. PostgREST (/rest/v1) is not on
the public origin: it is reachable only on the compose network, by storage and by any internal caller.
Business data goes through NestJS.

## Requirements

- Oracle Always Free A1 (ARM64), with Docker and the compose plugin. Confirm the home-region
  capacity and the commercial-use terms first (final-strategy §4.1). [U]
- Images are built on a Mac and pulled on the VM. The VM never builds. [U] The registry choice is open.
- backend/Dockerfile.selfhost: the backend image (pinned node:24.22.1-alpine, non-root node user, HEALTHCHECK
  on /api/v1/health). Build context is backend/, with .dockerignore keeping .env files out.
- Business data path: backend/src/supabase/supabase.service.ts builds its REST client from
  SUPABASE_INTERNAL_URL when set, else SUPABASE_URL (the public origin, which does not route /rest/v1).
  Compose sets SUPABASE_INTERNAL_URL to http://api-gw:8000 (the origin only; supabase-js appends /rest/v1).
  It is validated as an http(s) URL at startup. Code: backend/src/config/supabase-internal-url.config.ts.

## Portal build [U]

The portal is built on the Mac, like the images. The VM never builds it. Caddy serves the copy in
deploy/selfhost/portal-dist, read-only, and the directory is git-ignored. The SPA always calls
/api/v1 on the same origin; no backend origin is baked into the browser:

  pnpm --filter @brightpath/portal build
  rsync -a --delete apps/portal/dist/ deploy/selfhost/portal-dist/

The build takes no secret. The portal used to require VITE_STORAGE_ENCRYPTION_KEY and "encrypt" browser storage
with it; a key shipped inside the bundle is readable by every visitor and protected nothing, so the variable and
that storage layer were removed (gate [75]). Nothing sensitive is kept in browser storage: the session is an
HttpOnly cookie held by the BFF.

No Supabase client variables are needed, and none should be baked in. The portal is BFF-only (ADR-005): the
browser carries the backend's opaque HttpOnly session cookie, so it calls /api on the same origin and never holds
a provider session or calls /auth/v1 itself. VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are optional in
the schema only so that a build without them still starts; passing them is what puts a provider session back in
the browser, which ADR-005 forbids and marks a release blocker.

Copy again after each portal release. Caddy reads the files on each request, so no restart is needed.
If portal-dist is missing or empty, Compose creates an empty directory and the portal returns 404.
Run that rsync before "docker compose up -d caddy". [U]

## Local staging signed release admission

This is local development/test authority only (ADR-007 section 2a,
INV-AUTHZ-045), not production approval. Choose an explicit output directory
outside the git tree; no default directory or checked-in key is provided:

    bash deploy/selfhost/staging/gen-staging-release-root.sh OUTSIDE_GIT_DIRECTORY ENVIRONMENT_ID BP-INVITATION-ISSUE-001 BP-INVITATION-ACCEPT-001

The request list accepts the identity rows and, for the local FIRST_SCHOOL_PORTAL_V1
exercise, the finance rows BP-FEE-ITEM-001, BP-FEE-POLICY-DRAFT-001,
BP-FEE-POLICY-PUBLISH-001, BP-INVOICE-ISSUE-001, BP-PAYMENT-ALLOCATE-001,
BP-PAYMENT-REVERSAL-001, BP-FIN-MANUAL-SETTLEMENT-001, BP-FIN-CORRECTION-001,
BP-FIN-VIEW-001 and BP-STATEMENT-VIEW-001. Naming the profile expands to both
groups; naming any other id is refused:

    bash deploy/selfhost/staging/gen-staging-release-root.sh OUTSIDE_GIT_DIRECTORY ENVIRONMENT_ID FIRST_SCHOOL_PORTAL_V1

The generator creates an Ed25519 keypair, boot policy and signed profile manifest
with directory mode 0700 and file mode 0600. It refuses repository paths,
symlinks into the repository, unknown requirement ids and overwrites. It prints
paths and the exact-byte policy SHA-256 only. Keep the private signing key on the
local staging host; do not mount it into the backend or commit it.

Re-check a root before booting it with the printed digest. The verifier refuses a
changed boot-policy byte, a manifest whose signature no longer verifies, an
expired manifest and any admitted id outside the request catalogue:

    bash deploy/selfhost/staging/gen-staging-release-root.sh --verify OUTSIDE_GIT_DIRECTORY RELEASE_BOOT_POLICY_SHA256

Set these four variables explicitly on the local backend before startup:

- RELEASE_BOOT_POLICY_FILE: absolute runtime path to boot-policy.json.
- RELEASE_BOOT_POLICY_SHA256: printed SHA-256 of the exact boot policy bytes.
- RELEASE_PROFILE_MANIFEST_FILE: absolute runtime path to profile-manifest.json.
- RELEASE_ENVIRONMENT_ID: exact environment identity given to the generator.

docker-compose.staging.yml already does this for the backend container: it binds
the generated root at /run/bp-release read-only (create_host_path is false, so a
missing root is an error, not an empty directory), sets the two file variables to
/run/bp-release/boot-policy.json and /run/bp-release/profile-manifest.json, and
requires three operator values when the file is used:

    export BP_STAGING_RELEASE_ROOT=OUTSIDE_GIT_DIRECTORY
    export RELEASE_BOOT_POLICY_SHA256=<printed digest>
    export RELEASE_ENVIRONMENT_ID=<environment identity>
    docker compose -f docker-compose.yml -f docker-compose.staging.yml up -d backend

Compose interpolation stops with an error when any of the three is unset; the
backend aborts bootstrap on a partial or invalid release configuration. No
production compose file sets these variables.

Mount only the policy and manifest read-only if using a container, and use
absolute paths inside that container. NODE_ENV must be development or test,
with neither VERCEL=1 nor any VERCEL_ENV. Never change the production compose
runtime to admit this policy. Restricted runtimes reject any of the three
file/hash variables at startup, even when empty. With none configured, the
existing empty admission default remains. Partial or invalid configuration
aborts bootstrap; there is no unsigned fallback. The generator marks every
global criterion APPLIES for the explicitly requested local exercise rows;
these signed local overrides are not product approval or production evidence.
Restart to load a new manifest: admission resolves once per Nest startup.

## Release-restricted prerequisites (before bring-up)

The base compose file runs `NODE_ENV=production`. Starting its containers does
not install release authority or enable product routes. Before provisioning a
release-restricted target, arrange the protected boot policy, boot-installation
receipt and pins, artifact admission, and the target's owner-receipted `ENABLED`
`PUBLICATION` baseline. Sign-in, refresh and logout depend on that baseline;
other product operations additionally need their admitted cohort/profile. JWT
signing keys and `AUTH_JWKS_VALIDATION=enforce` do not supply release authority.

The read-only diagnostic, run from the repository root, is:

    NODE_ENV=production node deploy/selfhost/production/release-authority-preflight.mjs

It deliberately exits 1 even for a valid candidate: it cannot observe the
running build or durably record installation. With no boot configuration it
prints `RELEASE_AUTHORITY_DENIED:BOOT_POLICY_NOT_INSTALLED`. Do not treat it as
a health check, signer or activation command.

There is currently no unattended release-restricted product bring-up in this
guide. The hosted-bootstrap integration supplies a protected, production-mode
first-operator CLI and public boot/artifact shipping tooling; see
`docs/deployment/HOSTED_BOOTSTRAP.md`. It does not supply profile activation.
The practice generator and overlay in `practice/README.md` can rehearse boot
installation and refusals. The ENABLED-baseline contract tests use test-held
practice signers and supplied session/context authorities, not runtime ingress.

After that integration the control-plane provider still defaults to no operator
session and no verified context
(`backend/src/release-authority/release-authority-control.providers.ts:37-51`);
neither optional source is registered. The controller's `/release-authority/`
routes also differ from the typed catalogue's `/release-control/` routes.
An operator grant or a signed boot receipt alone cannot activate a baseline.
First-school provisioning additionally lacks a typed runtime catalogue binding,
and the invitation delivery factory explicitly refuses production mode, including
a marked practice target. These are missing code paths, not missing operator
parameters. See `practice/RELEASE_RESTRICTED_REHEARSAL.md` for the post-merge
source trace, owner-only command boundary and NOT RUN inventory.

Never insert activation/grant rows by SQL, turn a test authority into a runtime
session, weaken the practice-target refusals, enable development captures or
select `dual` to work around this boundary. The existing `seed.sh` still skips
its local-only platform-grant bootstrap in production; it does not invoke the
new protected CLI or complete the first-school invitation ceremony. The five
seed passwords and a development seeding phase are not evidence of an
all-production-mode rehearsal. See ADR-007 D-CP-2/D-CP-4 and
`docs/evidence/release-restricted-stack-20261208.md` for the blocked rehearsal.

## Bring-up [U]

These steps start infrastructure; they do not satisfy the release-restricted
prerequisites above or constitute a release/profile installation procedure.

1. cd deploy/selfhost && ./generate-secrets.sh
2. Edit .env: set API_EXTERNAL_URL, SUPABASE_PUBLIC_URL, SITE_URL, FRONTEND_URL, MARKETING_URL,
   API_PUBLIC_URL to your domain. Fill CLOUDFLARE_TUNNEL_TOKEN, SMTP_PASS and, if R2 is used,
   S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY. Public sign-up is off (DISABLE_SIGNUP=true); see
   .env.example before enabling it.
   generate-secrets.sh also reports three settings it does not fill because backend/src gives them no
   default: BP_API_REPLAY_RETENTION_MS, TRANSCRIPT_RETENTION_MS and TRANSCRIPT_RETRIEVAL_TTL_MS. They are
   owner values (positive integers of milliseconds; the replay retention strictly longer than the replay
   window, which defaults to 24 h), and they stay UNSET rather than guessed. Unset, idempotent writes refuse
   503 IDEMPOTENCY.WINDOW.NOT_CONFIGURED and transcript issue/retrieval refuses 422
   TRANSCRIPT.TTL.NOT_CONFIGURED, so set them before those journeys are used.
3. Start the core and wait until it is healthy:
   docker compose up -d db auth rest storage api-gw
   docker compose ps
4. Apply migrations. This must run after step 3, because the migrations use GoTrue's auth functions:
   ./migrate.sh
   One migration references storage.*. Whether Storage must also be up before migrate.sh is untested. [U]
5. Start the rest:
   docker compose up -d
6. Check the API from inside the network (no host port):
   docker compose exec backend wget -qO- http://localhost:3000/api/v1/health
   and through the tunnel: https://API_EXTERNAL_URL/auth/v1/health
7. Before any file journey is enabled, provision and probe all private buckets
   from a trusted operations workstation at the repository root (Node.js 20+
   and prepared workspace dependencies). Have the owner's secret manager inject
   SUPABASE_SERVICE_ROLE_KEY for this exact stack; never copy or print its value:

   `STORAGE_URL='https://<owner-domain>/storage/v1' node scripts/bootstrap-file-buckets.mjs`

   Expected on an empty target: `PASS bootstrap: buckets=7 created=7 probes=21`;
   rerun immediately: `PASS bootstrap: buckets=7 created=0 probes=21`, exit 0
   both times. On any failure keep files disabled and follow
   `docs/ops/RUNBOOKS/FILE_BUCKET_PROVISIONING.md` (source authority, exact runtime
   environment, failure/cleanup steps and isolated local rehearsal). Do not use
   SQL to write Storage metadata. This provisions infrastructure only;
   OWNER-FILE-001 still disables files for FIRST_SCHOOL_PORTAL_V1.

Known constraint: the backend's SUPABASE_URL must equal API_EXTERNAL_URL. It
verifies iss = SUPABASE_URL + "/auth/v1", and GoTrue issues tokens with that
iss. Backend Auth and REST calls use SUPABASE_INTERNAL_URL without changing that
issuer. SEC-087 attributes private Auth limiter keys per account with a
domain-separated HMAC under AUTH_CEREMONY_HASH_KEY; never restore the
public-proxy hairpin or one constant key for backend sign-in/refresh. [U]

## Upgrade [U]

### Asymmetric identity-provider signing (P5)

Fresh secrets generated by `generate-secrets.sh` include `JWT_KEYS` (one
ES256/P-256 private signing JWK plus a verify-only HS256 service-key JWK) and
`JWT_JWKS` (the corresponding EC public key plus the same HMAC verifier).
Node.js 20+ is required in addition to bash and openssl. Both variables are
written directly into the private mode-600 stack env, including when the
destination is outside the repository; temporary private files stay beside that
destination. Neither value is printed. Never publish `JWT_JWKS`: its symmetric
entry is secret material, despite the variable's name.

Only GoTrue receives `JWT_KEYS`, as `GOTRUE_JWT_KEYS`. It selects the single
`key_ops=sign` EC key and publishes only asymmetric public verification material
at `/auth/v1/.well-known/jwks.json`. PostgREST receives the internal `JWT_JWKS`
through `PGRST_JWT_SECRET`; Storage receives it through `JWT_JWKS`. The backend
receives neither the private signer nor `SUPABASE_JWT_SECRET` and explicitly
uses `AUTH_JWKS_VALIDATION=enforce`. Missing sets produce invalid configuration,
not an empty signing array that would silently select the legacy signer.

`ANON_KEY` and `SERVICE_ROLE_KEY` remain HS256 role JWTs signed with the generated
`JWT_SECRET`. GoTrue retains that secret and a verify-only HMAC entry for service
authentication. REST and Storage verify these with the internal HMAC JWK while
also verifying ES256 user sessions with the EC public JWK. Envoy compares the
configured API keys, without acquiring the private EC signer; its existing
public JWKS route forwards to GoTrue. These service credentials are not backend
user-token verification authority. Production's refusal of HS256 and `dual`
is unchanged (INV-SEC-104).

#### Public verification-key transport (P5b)

The backend fetches the configured public issuer's JWKS with an ordinary
server-side request, without `CF-Connecting-IP`. Caddy therefore admits only
`GET /auth/v1/.well-known/jwks.json` before the client-address requirement.
Foreign/null Origin refusal still runs first. The exception proxies GoTrue's
public endpoint, never the internal `JWT_JWKS`. This is smaller than introducing
a second backend transport and leaves issuer/key validation unchanged.

The matcher is an anchored, case-sensitive regular expression (Caddy's plain
`path` matcher is case-insensitive). A trailing slash, uppercase `JWKS.json`,
suffix or non-GET method is not exempt: without a valid edge address it returns
403; with one it falls to the existing 404 allowlist refusal. Query parameters
are not part of the matched path: `jwks.json?x=1` returns the same public keys.
Every other `/auth/v1/*` request still requires an IP-shaped edge header, and
every request reaching a limited provider endpoint retains its limiter key.
Settings, user, token, recovery, admin and factor boundaries are not widened.

Run
`node --test --test-concurrency=1 deploy/selfhost/tests/public-jwks.test.mjs`
for the public-proxy proof (gate [71], six-test floor). It builds this
checkout's backend image, creates an isolated `bp-job-p5b-` project with private
named volumes and free loopback ports, and uses the production Caddyfile with
only a local TLS listener substitution. A real provider password grant issues an
ES256 session; the compiled backend verifier discovers keys through that public
listener without an edge header. The proof also demands HS256 refusal and
exercises origin, method, case, suffix, admin/factor and client-address
boundaries. It generates its own secrets in memory, does not inspect environment
files/containers or render Compose configuration, applies no application
migrations, and verifies removal of only its own containers/volumes/networks.
Provider initialization and synthetic account API calls are test-only.

This proof does not establish an operator BFF login, bootstrap baseline or
application factor binding. Those require the migrated application and the
ordered hosted runbook. The older `asymmetric-jwt-proof.mjs` diagnostic below
fetches JWKS privately; it is not evidence of public discovery.

Option-name review is bound to the images already pinned in Compose:

- GoTrue v2.197.0: upstream
  [JWT configuration](https://github.com/supabase/auth/blob/v2.197.0/internal/conf/configuration.go),
  [JWK decoder and signing-key selection](https://github.com/supabase/auth/blob/v2.197.0/internal/conf/jwk.go),
  and [public JWKS handler](https://github.com/supabase/auth/blob/v2.197.0/internal/api/jwks.go).
  `GOTRUE_JWT_KEYS` is an array, not a JWKS object; exactly one entry may sign.
- PostgREST v14.18:
  [jwt-secret configuration](https://github.com/PostgREST/postgrest/blob/v14.18/docs/references/configuration.rst)
  accepts a JWK set in `PGRST_JWT_SECRET`.
- Storage v1.89.12:
  [configuration reader](https://github.com/supabase/storage/blob/v1.89.12/src/config.ts)
  reads `JWT_JWKS`, not `AUTH_JWT_JWKS`; `AUTH_JWT_SECRET` remains the service/URL
  signing root.
- Envoy v1.39.6: no new environment option or JWT verifier is introduced. The
  pinned upstream [Compose configuration](https://github.com/supabase/supabase/blob/1fcd420530924ac653816f5a5211085e67959f5d/docker/docker-compose.yml)
  and the vendored `volumes/api/envoy/lds.template.yaml` already expose the JWKS
  route and compare the configured legacy service API keys.

Existing-stack migration is an operator-controlled credential rotation, not a
database migration. Stop ingress/writers first and back up. Generate a candidate
env into a NEW private directory with `generate-secrets.sh <private-path>`;
never overwrite the running env or print either env. Through the owner's secret
manager, transfer ONLY the matching five JWT values (`JWT_SECRET`, `ANON_KEY`,
`SERVICE_ROLE_KEY`, `JWT_KEYS`, `JWT_JWKS`) into the existing stack configuration.
Keep its database password, encryption/session roots, subject-reference key,
provider credentials and all other policy settings unchanged. A wholesale env
replacement would rotate unrelated roots and can make stored data inaccessible.

Recreate auth, rest, storage, api-gw and backend together so no verifier retains
the old service-key configuration. Restart optional functions if they were
running, because their HMAC service credentials rotate too; do not enable them
as part of this change. Caddy needs no key/configuration change. The database
does not restart and existing application migrations are not replayed. Revoke
existing application/provider sessions through the approved incident/session
procedure; users must sign in again. Retire old asymmetric keys only after the
configured token lifetime and the backend's ten-minute JWKS cache have elapsed,
or immediately under incident containment. Retain no old HMAC verifier when
rotating a compromised secret. Probe public JWKS for absence of private/HMAC
material, both service credentials, fresh ES256 sign-in, REST and Storage, then
the admitted BFF journey; keep ingress closed on failure. Never use `dual` as a
rollback. Release installation/activation remains a separate owner act under
ADR-007 and Amendment 4.

Contract checks: `node --test --test-concurrency=2 deploy/selfhost/tests/asymmetric-jwt.test.mjs`
(registered in self-host gate [71]). The isolated integration diagnostic is
`BP_P5_IMAGE=<own-bp-job-p5-image> node deploy/selfhost/tests/asymmetric-jwt-proof.mjs`.
It creates a fresh `bp-job-p5-<random>` project, invokes `migrate.sh` only on its
own measured-empty database, creates one synthetic provider account and reports
statuses only. It always removes that project's containers, networks and
volumes. It demands BFF HTTP 200 and exits nonzero if release authority still
refuses the journey; provider success alone does not satisfy that demand.

1. Back up first: backup/pg-dump-hourly.sh (or run it by hand).
2. Change one image tag in docker-compose.yml. Check the tag exists for linux/arm64 with
   docker manifest inspect. Check the upstream release notes for migrations that run at startup.
3. docker compose up -d <service>. GoTrue, PostgREST and Storage run their own migrations at startup.
4. Re-run the restore drill (below) before relying on the new version.

## Rollback [U]

- Image: restore the previous tag and run docker compose up -d <service>.
- Database: there are no down migrations. Roll back by restoring the last good backup (restore.sh),
  which drops and replaces everything the dump contains. Stop the API and the Supabase services
  first, as restore.sh describes.

## Storage data volumes

The file backend stores object metadata in Linux extended attributes. Linux hosts
keep the existing bind mount by default:
`${STORAGE_DATA_VOLUME:-./volumes/storage}:/var/lib/storage:z`. Compose accepts
`:z` with either source form; it requests shared SELinux relabeling for a bind,
and does not turn a named volume into a bind. Docker Desktop for Mac bind mounts
do not support the required attributes. On a Mac, set `STORAGE_DATA_VOLUME=storage-data`
in the stack's operator-managed Compose environment before creating Storage.
The declared named volume is project-scoped (`<compose-project>_storage-data`)
and lives in Docker's Linux filesystem, not `./volumes/storage`.

Use the same project and setting for every subsequent Compose command. Verify
with `docker compose config --format json` privately: the Storage mount target
is `/var/lib/storage`, type `bind` by default and `volume` when selected. Do not
publish the whole config: it can contain injected credentials. Bring-up step 7's
bucket bootstrap performs a control upload/read before refusal probes. A failed
upload exits non-zero with an extended-attribute prerequisite and the named-volume
remedy on one line; keep files disabled until every preflight passes. This is not
a diagnosis of every HTTP 500 (check provider health and credentials too).

Changing the source does not migrate existing files. Before switching a populated
host, stop writers and take a verified backup of the old mount. Create/recreate
only Storage with the new source in the same project, then restore through the
procedure below while writers remain stopped. Never remove the old folder/volume
until restored bytes and metadata pass the control read; never use `down -v` on
an operator stack. These are owner-controlled operations, not automatic migration.

## Backup [U]

- backup/pg-dump-hourly.sh runs from host cron. It dumps the database in custom format, writes a
  row-count manifest, archives the actual Storage data mount (bind or named volume, STORAGE_BACKEND=file),
  packs them into one archive, encrypts it with AES-256-CBC and PBKDF2 (600k iterations), authenticates
  the ciphertext with HMAC-SHA256 (encrypt-then-MAC, sidecar <archive>.hmac), and copies all three files
  to two targets.
- Authentication (SEC-F22): restore.sh and restore-drill.sh verify <archive>.hmac before anything is
  decrypted, and refuse when it is missing, malformed or wrong. The MAC covers the archive's file name, so
  an older archive renamed over a newer one is refused too. The MAC key is derived from the backup key
  file under its own label; it is unrelated to the bucket credentials. The .sha256 sidecar is only a
  transport checksum and proves nothing about who wrote the archive. Archives made before the .hmac
  sidecar existed are refused: take a fresh backup after upgrading.
- Consistency: pg_dump and the row counts run in one exported REPEATABLE READ snapshot, so the manifest
  matches the dump even while writes continue. Storage bytes are copied after the snapshot ends, so an
  object uploaded or deleted during the run can differ from the database; the restored metadata decides
  which objects are referenced.
- Storage: with BP_STORAGE_BACKEND=file (default), `backup/pg-dump-hourly.sh` is
  the volume backup command for BOTH forms, and `backup/restore.sh <archive> --force`
  restores BOTH forms. Leave `BP_STORAGE_DIR` unset: these commands resolve the
  actual Storage container mount (including a stopped container during restore),
  not a guessed volume name or host folder. The already-pinned gateway image runs
  GNU tar with `--xattrs` over that mount, read-only for backup, read-write for
  restore, without network access or Storage credentials. A named volume is NOT
  backed up by copying `./volumes/storage`; that would silently omit its objects.
  Archive and restore `storage.tar` with its `user.*` extended attributes intact.
  The same Compose project/environment must be selected for cron and restore;
  keep the Storage container created (stop it, do not remove it) for restore.
  `BP_STORAGE_CONTAINER` explicitly selects a container in isolated proofs.
  `BP_STORAGE_DIR` is an explicit host-folder override for existing drills/custom
  Linux paths; use a tar supporting `--xattrs`, never set it for a named-volume
  stack. With s3 the bytes live in the external backend and are not in the archive;
  protect that backend separately. Old archives that dropped attributes cannot
  reconstruct file-backend metadata: retain the original data and take a new backup.
- Key: openssl rand -hex 32 > ~/.config/brightpath/backup.key, then chmod 600. Keep a copy outside
  the VM. Without it the backups cannot be decrypted.
- Targets: rclone.conf.example has Cloudflare R2 and Oracle Object Storage. Set RCLONE_CONFIG in
  the cron environment and BP_REMOTES="r2:bucket/path oracle:bucket/path". The script refuses to run
  unless BP_REMOTES names at least two distinct remotes defined in rclone, and at least one of them is
  outside Cloudflare R2 (a local path does not count). Filled copies of the templates are git-ignored.
- Example crontab line:
  17 * * * * BP_BACKUP_KEY_FILE=... BP_REMOTES="..." RCLONE_CONFIG=... /opt/brightpath/deploy/selfhost/backup/pg-dump-hourly.sh >> /var/log/brightpath-backup.log 2>&1
- RPO is at most one hour (pg_dump). WAL-G would reduce it to minutes, but it is not wired in.
  See backup/walg.env.example.
- Publish order: the archive is written to a .partial.* temp file, decrypted and listed to verify it,
  then published with its MAC and checksum (sidecars first). restore-drill only picks brightpath-*.tar.enc, so a
  partial file is never restored. Temp files and work dirs older than a day are pruned.

## Nightly backup and backup drill

- backup/nightly-backup.sh runs pg-dump-hourly.sh once and keeps the newest 7 archives (BP_NIGHTLY_KEEP,
  default 7; pruning happens only after a successful backup). A failure exits non-zero and writes a
  "nightly backup FAILED" line to the log. The offsite rules of pg-dump-hourly.sh still apply. Schedule:
  backup/crontab.nightly.example, which reads its environment from an env file, as crontab.example does.
  [U] Not installed on any host.
- Network: the dump runs inside the database container (`lib-db.sh` `db_exec`), never over TCP to a host
  name. The `db` service is on the internal `data` network only, so a client pointed at `db:5432`, or at a
  stale hosted `DATABASE_URL`, fails with `ENOTFOUND` / "could not translate host name" instead of
  connecting (roadmap P6). The container is resolved with `docker compose ps -q db`; a stopped or absent
  service fails at once with the command that starts it, before any archive work. A nightly run waits up
  to `BP_DB_WAIT_SECONDS` (default 120) for the database to answer, so cron firing during a boot waits
  instead of failing the night.
- Restore proof: `node --test tests/backup-restore.test.mjs` (or `BP_BACKUP_TEST_DB_CONTAINER=<name>` to
  name the container) creates a throwaway database in the running stack, dumps it with the nightly flags,
  restores into a second throwaway database, compares per-table row counts and drops both. Synthetic data
  only; it never writes to the stack's own databases and skips with a printed reason when Docker or the
  stack is not running.
  Gate [71]'s `bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs`
  (from the repository root) owns a disposable database and additionally archives,
  deletes and restores synthetic Storage bytes through both real mount forms;
  the named-volume test also compares extended attributes. A Mac bind's byte-only
  archive test does not certify that its file backend can upload objects.
- backup-drill.sh seeds synthetic rows (drill_* tables, known counts) into a throwaway container, runs
  pg-dump-hourly.sh against it, restores into a second, fresh container with restore.sh --force, and compares
  per-table row counts with the seed. It prints the table and a PASS or FAIL line, and exits non-zero on any
  mismatch. It uses a throwaway key and no real key, remote or secret, and it does not touch the running
  stack. Run it as: ./backup-drill.sh (BP_DRILL_IMAGE defaults to the image pinned in docker-compose.yml).

## Restore drill [U]

Run monthly. It restores the newest archive into a throwaway container on no network, with a
random password, then compares row counts with the manifest. The container is removed on exit. It checks
the database only; it does not restore Storage objects.

  BP_BACKUP_KEY_FILE=... BP_BACKUP_DIR=... ./backup/restore-drill.sh [archive]

Restore into the live database only with a deliberate --force:

  BP_BACKUP_KEY_FILE=... ./backup/restore.sh <archive.tar.enc> --force

Record the elapsed time the drill prints. It is the measured RTO.

## Synthetic seed [V]

seed.sh loads synthetic data for local testing: one school (code SYN-DS-001), one academic year (2027), three
classes (7A, 7B, 7C) with class sections, 60 learners, 60 guardian records with no login, one published fee
version with two fee structures, and one staff account per V1 role. Run it after migrate.sh, with db and auth healthy:

  ./seed.sh

Each password is generated at seed time (32 hex characters). They go only to seed-credentials.local.env
(mode 600, git-ignored). seed.sh never prints them and never puts them on a command line: psql reads them from
stdin. A failed run rolls back and writes no file. A rerun updates the same rows and rotates the passwords.
Names are invented. Addresses use example.org and phone numbers use 555.

After the SQL commit, seed.sh bootstraps the seeded platform operator's live PLATFORM grant. The SQL seed writes
public.user_roles, which is a label; the backend authorizes from access_grants, so without the grant every
platform elevation refuses AUTH.ELEVATION.REQUIRED. Grants come only from product paths, so this runs the product
CLI inside the backend container:

  node dist/cli/bootstrap-platform-operator.js --principal <the seeded operator's id> --reason "selfhost synthetic seed" \
    --i-understand-local-only          # BRIGHTPATH_ALLOW_BOOTSTRAP_HOST=db, for the compose database host

seed.sh reads the operator id back from the seeded account row (it hard-codes no identifier), and skips the step
when a live PLATFORM grant already exists, so a rerun neither fails nor duplicates. Two prerequisites: the
backend container must be up, and it must run NODE_ENV=development or test (the CLI refuses a release runtime,
backend/src/cli/bootstrap-platform-operator.ts). The local staging overlay satisfies both. A production-mode
backend such as the base stack is release-restricted, so seed.sh reports the skip and continues. Nothing here
writes access_grants, academic policy or auth rows by SQL.

Accounts, with the role label the backend reads today:
- synthetic.operator@example.org: platform_admin (global grant, no school)
- synthetic.admin@example.org: admin
- synthetic.teacher@example.org: teacher (class teacher of 7A)
- synthetic.preparer@example.org: finance (drafts fee policies)
- synthetic.approver@example.org: bursar (publishes fee policies; the backend publish gate is admin or bursar)

Those labels follow the backend's current gates, not a confirmed V1 contract. See Open items.

Bring-up notes found while running this seed on a clean first boot (all in the repo now):
- The image runs init scripts with ON_ERROR_STOP. The vendored roles.sql referenced supabase_functions_admin, which
  the image creates only with pg_net. The init aborted there, which left GoTrue and storage broken.
  volumes/db/bp-selfhost-init.sql creates that role first.
- migrate.sh pins search_path to "$user", public, extensions (the hosted default). With the image's default path,
  migration 20260822132000 fails its own RLS assertion, because Postgres writes auth.uid() as uid() in stored policies.

## Local staging BFF proof [V]

Development/local staging only: set INVITATION_CAPTURE_ENABLED=true and INVITATION_CAPTURE_FILE to an absolute, backend-writable file path to capture invitation credentials as append-only JSON lines (mode 0600), without an email provider. Only explicit development/test runtimes admitted by the release guard can enable capture; restricted runtimes refuse to boot when enabled. Missing/relative paths or write failures leave delivery failed. Treat the file as credentials, keep it private and outside source control, and never enable this in production.

Local only, on this Mac. Own compose project (COMPOSE_PROJECT_NAME=bp-par-v1synth); never the bp-m3-staging stack.
docker-compose.staging.yml overlays the base file. It adds a private-CA TLS terminator (staging/Caddyfile.staging on
127.0.0.1:18443, origin https://bp-staging.localhost:18443), runs the backend in NODE_ENV=development (local staging
admission, not proof of production boot/profile activation), adds Meilisearch, and enables the BFF from a generated config.

Three things the bring-up needs that the base .env does not supply by itself (all documented above in this file):

- staging/gen-staging-bff-env.sh writes BFF_WEB_SESSION_ENABLED=true and BFF_CEREMONIES_ENABLED=true. Both are
  required: with the ceremony switch off, /auth/web-session/mfa/* is not registered (404), so a seeded admin or
  operator can never enrol MFA and never reaches a dashboard, and elevation refuses (ceremony-config.helper.ts).
  It also writes the AUTH-CEREMONY-LIFETIMES values the invitation and web-ceremony routes read
  (BFF_RECOVERY_LINK_SECONDS 1800, BFF_INVITATION_EXPIRY_SECONDS/BFF_SETUP_LINK_SECONDS 259200,
  BFF_CEREMONY_ISSUE_LIMIT 3, BFF_CEREMONY_ISSUE_WINDOW_SECONDS 3600, BFF_CEREMONY_CLAIM_ATTEMPTS 3,
  BFF_VERIFICATION_LIMIT 3, BFF_VERIFICATION_WINDOW_SECONDS 900). Backend code has no defaults for
  them: unset, issuing an invitation answers 503 IDENTITY.CONFIG.UNAVAILABLE
  (identity-ceremony.config.ts) and recovery/setup links and MFA verification answer the generic 503
  AUTH.CEREMONY.UNAVAILABLE (web-ceremonies/ceremony-limits.config.ts). docker-compose.yml passes the
  same names value-less, so the self-host and practice stacks take them from .env (.env.example sets
  the approved values); docker-compose.staging.yml resets those entries so bff.env supplies them here.
  tests/ceremony-settings.test.mjs fails if any name the reader's WEB_CEREMONY_ENV map lists is
  missing from the generated bff.env, the compose files, .env.example or this README.
  It also writes BFF_SUBJECT_REFERENCE_KEY, a new 32-byte base64url secret per generation (ADR-007 §7: the
  server-held key of the opaque per-account subject reference that sign-in and refresh answer;
  backend/src/auth/bff-subject-reference.helper.ts names it in BFF_SUBJECT_REFERENCE_ENV). The backend never
  generates, defaults or borrows it: missing or shorter than 32 bytes, every sign-in and refresh answers a generic
  503 and the portal cannot sign in. It reaches the container through env_file (./staging/bff.env) only; do not add
  it to the backend `environment:` mapping of docker-compose.yml (a value-less entry there overrides env_file).
  Regenerating it (BP_STAGING_FORCE=1) changes every subject reference, so each portal wipes its local data once.
  The base stack does not enable the BFF, so it does not read this key; a practice stack that enables the BFF from
  an out-of-tree overlay must supply it there the same way.
- .env: BP_API_REPLAY_RETENTION_MS, TRANSCRIPT_RETENTION_MS and TRANSCRIPT_RETRIEVAL_TTL_MS have no default in
  backend/src and this directory ships no numbers for them; generate-secrets.sh names them and leaves the value to
  you. Each is a positive integer of milliseconds (the replay retention strictly longer than the replay window,
  which defaults to its 24 h floor). Unset, an idempotent write refuses 503 IDEMPOTENCY.WINDOW.NOT_CONFIGURED and
  transcript issue/retrieval refuses 422 TRANSCRIPT.TTL.NOT_CONFIGURED.
- The portal build needs no secret and no Supabase client variables ("Portal build" above): the SPA is BFF-only.

  cd deploy/selfhost
  bash staging/gen-staging-certs.sh     # private CA + leaf (refuses to overwrite)
  bash staging/gen-staging-bff-env.sh   # BFF keys and both flags, mode 600 (refuses to overwrite)
  export COMPOSE_PROJECT_NAME=bp-par-v1synth
  F="-f docker-compose.yml -f docker-compose.staging.yml"
  docker compose $F up -d db auth rest storage api-gw && ./migrate.sh
  docker compose $F up -d --build backend meilisearch mailpit caddy   # backend first: seed.sh runs its product CLI
  ./seed.sh                                                   # SQL seed, then the operator grant bootstrap
  node --test --test-concurrency=1 staging-proofs/bff-login.test.mjs
  docker compose $F down                # tear down; keeps volumes/db/data (git-ignored)

The test signs in each seeded account through the BFF, reads /api/v1/auth/roles with the session cookie only, checks the
cookie principal, logs out, and confirms the revoked cookie gets 401. Credentials stay in memory and are never printed.
No step here needs a hand edit of the database or of staging/bff.env: seed.sh finishes by bootstrapping the seeded
platform operator's live PLATFORM grant through the product CLI in the backend container (see "Synthetic seed").

Not in this proof: the portal SPA is not built or served (portal-dist comes from the
Mac-side build), so the proofs drive the same BFF routes the portal calls rather than the rendered pages. The BFF
principal.role is the JWT claim, not the business role.

### Password recovery proof

Feature 42 / US-05.3: recovery is enabled by OWNER-IDENTITY-001 Option A and runs entirely through the ADR-005
web-session ceremonies (`/api/v1/auth/web-session/recovery/start|complete`). The overlay's `mailpit` service catches
every message the backend's single email operation sends (`MAIL_SINK_ENABLED=true`; a release-restricted runtime
refuses to boot with it). This matters because a recovery link exists nowhere else: the database stores only its
digest, so the local sink is the only way to read one. Its HTTP API/UI is published on
http://127.0.0.1:8025 only; the SMTP port stays on the compose network. The backend reads the GoTrue service-role key
it already has (`SUPABASE_SERVICE_ROLE_KEY`) to set the password through the provider admin API, and mails the link
through the one email operation — never Supabase's hosted mailer.

  ./seed.sh                                                    # fresh passwords: this proof changes one
  node --test --test-concurrency=1 staging-proofs/bff-recovery.test.mjs
  open http://127.0.0.1:8025                                   # inspect the delivered message

The test requests recovery for the seeded TEACHER account (BP_RECOVERY_ACCOUNT overrides), reads the single-use link
from Mailpit, completes it, proves the previous password is refused, signs in with the new password, reads
`/api/v1/auth/web-session/status` with the live HttpOnly cookie, logs out with the CSRF value, and proves the spent
link is refused on replay. A second test proves a non-existing address gets an identical 202 envelope and no mail.
Nothing prints an address, password or token. Re-run `./seed.sh` before a second run: the proof rotates the account's
password, and link issuance is budgeted at 3 per account per hour.

### Staff invitation proof

Feature 21 US-21.2/US-21.3 / OWNER-INVITE-001 Option A: issuing an invitation creates no provider user and no
role. It stores the hashed single-use invitation (72 h) and emails ONE ACCOUNT_SETUP link through the same email
operation, carrying the invitation's own token (`/accept#t=<token>&purpose=setup`). The setup step
(`POST /api/v1/auth/web-session/setup/complete` with the typed address) creates the invited subject on the
provider when none exists, with the password set in the same call; when a subject already exists it sets nothing
and answers the same body. For a created subject the setup step itself then runs the atomic acceptance
(binds that subject, revalidates the inviter's live ceiling, consumes the invitation and grants the role), so
the invitee only signs in afterwards. A replay by the consuming subject, with a session bound to the
invitation tenant, before expiry and with its school grant still present, answers 409
IDENTITY.INVITATION.ALREADY_ACCEPTED; other callers or failed ownership checks receive the generic
409 IDENTITY.INVITATION.REFUSED.

  cd deploy/selfhost
  bash staging/gen-staging-certs.sh
  bash staging/gen-staging-bff-env.sh
  bash staging/gen-staging-release-root.sh OUTSIDE_GIT_DIRECTORY local-test FIRST_SCHOOL_PORTAL_V1
  # docker-compose.staging.yml mounts the root read-only and passes RELEASE_*: export
  # BP_STAGING_RELEASE_ROOT (the output directory), RELEASE_BOOT_POLICY_SHA256 (the printed line) and
  # RELEASE_ENVIRONMENT_ID=local-test before "up".
  # Run on a fresh database (move volumes/db/data aside) and do not run bff-login first: both enrol TOTP.
  export COMPOSE_PROJECT_NAME=bp-par-v1synth
  F="-f docker-compose.yml -f docker-compose.staging.yml"
  docker compose $F up -d db auth rest storage api-gw && ./migrate.sh
  docker compose $F up -d --build backend meilisearch mailpit caddy
  ./seed.sh
  node --test --test-concurrency=1 staging-proofs/bff-invitation.test.mjs
  open http://127.0.0.1:8025

The proof chains the first-administrator path: the seeded platform operator signs in with TOTP step-up and
invites the seeded admin as the leaf school's administrator; the admin accepts, steps up, and issues a TEACHER
invitation for a fresh synthetic address; the invitee's setup link is read from Mailpit, the setup step creates
the subject and grants the role, the invitee signs in through the BFF and `GET /api/v1/auth/roles` carries
`teacher` before any accept call. A repeat accept by that consuming subject, in the invitation tenant,
before expiry and with its school grant still present, answers 409 IDENTITY.INVITATION.ALREADY_ACCEPTED;
other callers or failed ownership checks receive the generic 409 IDENTITY.INVITATION.REFUSED. The setup link replayed
by its own subject with another password answers the same 200 body and changes nothing, and the same link under
another address answers 400 AUTH.CEREMONY.LINK_INVALID. A second test invites an address that already has an account and proves the setup
answer is byte-identical and that the existing password still signs in. Nothing prints an address, password,
TOTP secret or token. Run it on a freshly seeded stack: it enrols TOTP factors and spends invitation budgets.

## Verified locally [V]

- Clean stack (compose project bp-par-v1synth, scratch data): db, auth, rest, storage and api-gw healthy;
  migrate.sh applied 246 migrations; seed.sh succeeded; each of the five accounts received a GoTrue token and the
  backend (NODE_ENV=development, local override) answered 200 on GET /api/v1/auth/roles with its role.
  tests/regression.sh all: 30 passed, 0 failed.

Run on the Mac, with the commands and results below. The database checks used throwaway
supabase/postgres:17.6.1.136 containers, removed afterwards.

- docker compose -f docker-compose.yml config: exit 0 (with .env.example).
- shellcheck -x on all shell scripts: exit 0. bash -n under /bin/bash 3.2: ok.
- caddy validate (caddy:2.10.2-alpine): Valid configuration. caddy adapt shows the request>uri
  regexp filter on the default logger and on log0, so query strings (tokens) are not logged.
- tests/regression.sh all: 27 passed, 0 failed (needs docker). The six portal checks run the production Caddyfile on an
  internal network over a fixture dist: index.html no-cache, SPA fallback, /api and /auth/v1 routing, headers, and
  immutable hashed assets with 404 for a missing asset, and a same-origin-only portal CSP (no third-party connect or script hosts). It covers the binding and hardening
  fixes, including token redaction at runtime, offsite validation, atomic backup publish, and that the
  JWT secret is not on an openssl command line.
- generate-secrets.sh: writes mode 600; a second run refuses; no secret values in stdout or stderr;
  both generated JWTs verify with the generated JWT_SECRET.
- Envoy: the vendored entrypoint generated lds.yaml, and envoy --mode validate printed
  "configuration ... OK". Dynamic cds/lds loading is not exercised in validate mode. [U]
- migrate.sh: refuses a non-empty target, refuses a bad file name, refuses when GoTrue functions
  are missing, stops at the first failing file, and applies files in order.
- Backup, restore drill and restore: a backup of a seeded database restores into a fresh
  container, and the row counts match. A tampered manifest and a corrupted archive both fail.
  restore.sh refuses without --force.

## Edge Functions (optional profile) [V on local staging B, 2026-11-27]

Off by default: `docker compose up -d` starts no edge runtime. The profile adds three services:

- `functions`: `supabase/edge-runtime:v1.77.9` (the tag upstream pins at the vendored commit), pinned by
  digest. It serves `../../supabase/functions` read-only with the vendored `main` router
  (`volumes/functions/main`, see `volumes/VENDORED.md`). `/functions/v1/*` reaches it through the existing
  gateway (`api-gw`, route `functions-v1-all`).
- `functions-loopback`: owns the runtime's network namespace and joins only the internal `functions`
  network, so the runtime has no route out. It forwards the runtime's `127.0.0.1:8000` to `api-gw:8000`.
  The runtime needs a loopback `SUPABASE_URL` because every function refuses with 503 otherwise
  (`supabase/functions/_shared/release-contained-serve.ts`).
- `functions-warm` (profile `functions-warm`): a one-shot cache fill with internet, no secret and no
  `SUPABASE_URL`, run only by `./functions-warm-cache.sh`.

JWT secret, anon and service keys come from the stack's existing env (`JWT_SECRET`, `ANON_KEY`,
`SERVICE_ROLE_KEY`). No provider key is passed. The one change to the default stack: `api-gw` also joins
the internal `functions` network, which has no other member until the profile runs.

```bash
./functions-warm-cache.sh                                   # fills functions-deno-cache; expects 67/67
docker compose --profile functions up -d --no-deps functions-loopback functions
# On a stack whose api-gw was created before this change, attach it once instead of recreating it:
docker network connect --alias api-gw <project>_functions <project>-api-gw-1
docker compose --profile functions stop functions functions-loopback
sh ../../scripts/edge-function-digests.sh                   # source digests to compare a deploy against
```

Measured on stack B: `docs/evidence/edge-functions-local-runtime-20261127.md`. Which functions a launch
should deploy at all: `docs/evidence/edge-functions-inventory-20261127.md`.

## Open items

- Full migration apply against a live GoTrue and Storage has not been run. Earlier, a bare
  database applied 43 migrations, then failed at auth.jwt(), which only GoTrue creates. [U]
- The backend connects as postgres (BYPASSRLS, not superuser), like service_role. Migrations,
  pg_dump and pg_restore run as supabase_admin (the superuser). Confirm this split. [U]
- Envoy's dynamic cds/lds configuration is not exercised at runtime. [U]
- The hourly job, offsite copies to R2 and Oracle, and cron are not run against real targets. [U]
- Cloudflare Tunnel, DNS and the Pages/marketing decision (final-strategy §4.1) are owner steps. [U]
- Email: Oracle blocks outbound port 25. Use a 587 relay, and check the daily send limit
  (final-strategy §4.3). [U]
- Kenya Reg 26(2) and other data-residency questions are open in final-strategy §4.3. This
  directory does not answer them.
- The backend in NODE_ENV=production refuses every product route with 503 RELEASE_AUTHORITY_UNAVAILABLE
  (backend/src/common/guards/release-admission.guard.ts). This compose runs production, so the stack cannot serve
  business routes until a release profile is approved. The sign-in proof ran the same image with NODE_ENV=development,
  through a local-only override that is not committed. Development mode also needs a MEILISEARCH_HOST.
- Backend BFF login (/api/v1/auth/web-session/login) needs an https SUPABASE_URL (backend/src/auth/bff-provider-exchange.helper.ts).
  The production stack has no https origin set up here yet. The local staging stack has one (see "Local staging BFF proof"). [U]
- Role labels for the finance preparer (finance) and approver (bursar) come from the backend's current gates. They are not
  yet confirmed against the V1 role contract (OWNER-GRANT-001).
- Fee policy discount_precedence needs one entry to publish. The seed uses the placeholder 'none'. V1 discounts are disabled,
  so the owner should confirm the real vocabulary.

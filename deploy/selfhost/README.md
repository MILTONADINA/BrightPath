# BrightPath self-hosted stack

Runs the Supabase core (Postgres, GoTrue, PostgREST, Storage, Envoy gateway), the BrightPath NestJS
backend, Caddy and Cloudflare Tunnel on one owned VM. It is the target for the free-hosting plan
(final-strategy §4). It is not live, and nothing here has been deployed.

Status labels: [V] = run locally in this repository state (see Verified below). [U] = not tested.

## What is in this directory

- docker-compose.yml: the stack. Image tags are pinned, and every one is published for linux/arm64.
  No host ports are published. Cloudflare Tunnel is the only ingress. Studio, Realtime, analytics,
  imgproxy, Supavisor and edge-runtime are omitted by design.
- .env.example and generate-secrets.sh: the secrets. generate-secrets.sh writes .env (mode 600),
  refuses to overwrite it, and never prints values.
- Caddyfile: path routing and the Helmet-equivalent security headers.
- volumes/: upstream Supabase files for Envoy and the database roles, vendored unchanged. volumes/db/bp-selfhost-init.sql is ours, not vendored (see volumes/VENDORED.md).
  See volumes/VENDORED.md for source and checksums.
- migrate.sh: applies supabase/migrations in filename order. It refuses a non-empty target.
- seed.sh and seed/: synthetic local test data (see Synthetic seed). seed.sh writes seed-credentials.local.env, which is git-ignored.
- backup/: hourly pg_dump, offsite copy, restore, restore drill, and WAL-G template (not wired in).
- tests/regression.sh: regression checks for the config and backup fixes. It runs with docker and stubs
  rclone and docker for the backup script. Run it as: bash tests/regression.sh all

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
deploy/selfhost/portal-dist, read-only, and the directory is git-ignored. Build with the public origin baked in,
so the SPA calls /api/v1 and /auth/v1 on the same origin:

  VITE_API_URL=/api/v1 VITE_SUPABASE_URL=https://API_EXTERNAL_URL VITE_SUPABASE_PUBLISHABLE_KEY=<public anon key> \
    pnpm --filter @brightpath/portal build
  rsync -a --delete apps/portal/dist/ deploy/selfhost/portal-dist/

Transitional, staging only: baking VITE_SUPABASE_URL and the publishable key means the browser runs the
Supabase client with a persisted session and calls /auth/v1 itself. ADR-005 records this as a migration-only
non-conformance and a release blocker; the production portal must use the same-origin BFF cookie session
instead. Do not treat this build as release-conformant.

Copy again after each portal release. Caddy reads the files on each request, so no restart is needed.
If portal-dist is missing or empty, Compose creates an empty directory and the portal returns 404.
Run that rsync before "docker compose up -d caddy". [U]

## Local staging signed release admission

This is local development/test authority only (ADR-007 section 2a,
INV-AUTHZ-045), not production approval. Choose an explicit output directory
outside the git tree; no default directory or checked-in key is provided:

    bash deploy/selfhost/staging/gen-staging-release-root.sh OUTSIDE_GIT_DIRECTORY ENVIRONMENT_ID BP-INVITATION-ISSUE-001

The generator creates an Ed25519 keypair, boot policy and signed profile manifest
with directory mode 0700 and file mode 0600. It refuses repository paths,
symlinks into the repository and overwrites. It prints paths and the exact-byte
policy SHA-256 only. Keep the private signing key on the local staging host;
do not mount it into the backend or commit it.

Set these four variables explicitly on the local backend before startup:

- RELEASE_BOOT_POLICY_FILE: absolute runtime path to boot-policy.json.
- RELEASE_BOOT_POLICY_SHA256: printed SHA-256 of the exact boot policy bytes.
- RELEASE_PROFILE_MANIFEST_FILE: absolute runtime path to profile-manifest.json.
- RELEASE_ENVIRONMENT_ID: exact environment identity given to the generator.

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

## Bring-up [U]

1. cd deploy/selfhost && ./generate-secrets.sh
2. Edit .env: set API_EXTERNAL_URL, SUPABASE_PUBLIC_URL, SITE_URL, FRONTEND_URL, MARKETING_URL,
   API_PUBLIC_URL to your domain. Fill CLOUDFLARE_TUNNEL_TOKEN, SMTP_PASS and, if R2 is used,
   S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY. Public sign-up is off (DISABLE_SIGNUP=true); see
   .env.example before enabling it.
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

Known constraint: the backend's SUPABASE_URL must equal API_EXTERNAL_URL. It verifies
iss = SUPABASE_URL + "/auth/v1", and GoTrue issues tokens with that iss. So the backend's own calls
to Supabase go out through Cloudflare and back in. That is a hairpin, not a bypass. [U]

## Upgrade [U]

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

## Backup [U]

- backup/pg-dump-hourly.sh runs from host cron. It dumps the database in custom format, writes a
  row-count manifest, archives the local Storage directory (volumes/storage, STORAGE_BACKEND=file),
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
- Storage: with BP_STORAGE_BACKEND=file (default) the Storage directory is archived as storage.tar, and
  restore.sh unpacks it into BP_STORAGE_DIR (default volumes/storage). With s3 the bytes live in the
  external backend and are not in the archive; protect that backend separately.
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

Local only, on this Mac. Own compose project (COMPOSE_PROJECT_NAME=bp-par-v1synth); never the bp-m3-staging stack.
docker-compose.staging.yml overlays the base file. It adds a private-CA TLS terminator (staging/Caddyfile.staging on
127.0.0.1:18443, origin https://bp-staging.localhost:18443), runs the backend in NODE_ENV=development (the only mode the
release guard lets serve product routes; P2 / ADR-007 lifts it), adds Meilisearch, and enables the BFF from a generated config.

  cd deploy/selfhost
  bash staging/gen-staging-certs.sh     # private CA + leaf (refuses to overwrite)
  bash staging/gen-staging-bff-env.sh   # BFF keys, mode 600 (refuses to overwrite)
  export COMPOSE_PROJECT_NAME=bp-par-v1synth
  F="-f docker-compose.yml -f docker-compose.staging.yml"
  docker compose $F up -d db auth rest storage api-gw && ./migrate.sh && ./seed.sh
  docker compose $F up -d --build backend meilisearch caddy
  node --test --test-concurrency=1 staging-proofs/bff-login.test.mjs
  docker compose $F down                # tear down; keeps volumes/db/data (git-ignored)

The test signs in each seeded account through the BFF, reads /api/v1/auth/roles with the session cookie only, checks the
cookie principal, logs out, and confirms the revoked cookie gets 401. Credentials stay in memory and are never printed.

Not in this proof: the portal SPA is not built or served (portal-dist needs the publishable key from .env, and the
portal has no BFF client wiring yet). The BFF principal.role is the JWT claim, not the business role.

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

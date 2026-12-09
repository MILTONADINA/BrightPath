# Self-hosted production runbook (ADR-009)

> Ordered empty-project bring-up is superseded by
> [HOSTED_RUNBOOK.md](../deployment/HOSTED_RUNBOOK.md).
> The numbered material below is retained host/backup/restore reference and
> historical evidence, not a competing deployment order or a host-selection act.

Status: draft; target deployment not executed. The isolated local bucket
rehearsal in section 2.5 is recorded in
`docs/evidence/deploy-a7-bucket-bootstrap-20261208.md`; it is not verification of
the BrightPath accounts or target. Other unverified steps remain `[U]`.
Placeholders are in angle brackets, for example `<owner-domain>`.

Authority: `docs/architecture/ADR/ADR-009-SELF-HOSTED-FREE-TARGET.md`. Cutover is blocked until ADR-009's two preconditions (Oracle and Cloudflare commercial-use terms; Kenya Reg 26(2) counsel answer) are recorded. Nothing in this runbook authorises a production change on its own.

Scope of the `deploy/selfhost/` paths: these files are now in the repository.
Use `deploy/selfhost/README.md` for bring-up and its current local verification
limits; their presence is not production evidence. `deploy/selfhost/.env` is
not committed. This runbook remains the self-host alternative, not a change to
the managed-services destination recorded in OWNER_DECISIONS_2026-11-19.

Secrets rule: never write keys, JWT secrets, database passwords, SMTP credentials or Cloudflare/Oracle API tokens into this repository, a shell history, or a compose file committed to git. Keep them in a root-only `.env` on the VM (mode 600, not committed) or in a secret store the owner controls. `[U: owner chooses the secret store]`

## 1. Provision the Oracle Always Free A1 instance

Preconditions: the owner has read the Oracle Always Free terms and recorded the commercial-use answer (ADR-009 precondition 1). Check A1 capacity in the home region from the OCI console before creating the tenancy. Record the region and the screenshot. `[U: console check]`

1. Create the instance in the OCI console: Compute, Create instance. Shape `VM.Standard.A1.Flex`, 2 OCPU, 12 GB memory. Image: Ubuntu 24.04 (aarch64). `[U: current image name in the console]`
2. Add a boot volume of 200 GB or less. Attach the SSH public key only. Do not enable a password login.
3. Record the instance OCID and public IP in the owner's private notes, not in git.

Optional, if the OCI CLI is used (`[U]`, not run):

```
oci compute instance launch \
  --compartment-id <compartment-ocid> \
  --availability-domain <ad-name> \
  --shape VM.Standard.A1.Flex \
  --shape-config '{"ocpus":2,"memoryInGBs":12}' \
  --image-id <ubuntu-24.04-aarch64-image-ocid> \
  --subnet-id <subnet-ocid> \
  --ssh-authorized-keys-file ~/.ssh/<key>.pub \
  --display-name brightpath-prod-1
```

First login and host hardening (standard commands, `[U]`):

```
ssh -i ~/.ssh/<key> ubuntu@<vm-public-ip>
sudo apt-get update && sudo apt-get -y upgrade
sudo apt-get -y install unattended-upgrades ufw fail2ban
sudo dpkg-reconfigure -plow unattended-upgrades
```

Oracle Ubuntu images ship iptables rules that can block traffic even when ufw allows it. Check `sudo iptables -L INPUT -n --line-numbers` before debugging a connection problem. `[U: verify on the image]`

The VM should accept no inbound ports from the internet except SSH from the owner's address. HTTP and HTTPS arrive through Cloudflare Tunnel (section 2), so no 80 or 443 needs to be opened. `[U]`

Lock SSH to key-only login: set `PasswordAuthentication no` and `PermitRootLogin no` in `/etc/ssh/sshd_config`, then `sudo systemctl reload ssh`. Keep an open session while testing a second login.

Install Docker Engine and the Compose plugin (`[U]`, check the current Docker install page before running):

```
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
docker compose version
```

Set container memory limits in the compose file so an export burst cannot OOM-kill Postgres (ADR-009 "Architecture"). Stack minimum is 4 GB, recommended 8 GB or more `[P: supabase docs, per strategy]`.

## 2. Cloudflare: DNS, Tunnel, Pages, R2

Preconditions: the owner has read the Cloudflare Self-Serve Subscription Agreement and recorded the commercial-use answer (ADR-009 precondition 1). Zero Trust free status for Tunnel is `[U: Zero Trust plan page]`.

### 2.1 Tunnel (no open inbound ports)

Install nothing for the tunnel on the host. `cloudflared` runs only as the compose service `cloudflared` in `deploy/selfhost/docker-compose.yml` (PR #363; image `cloudflare/cloudflared:2026.2.0`, `command: tunnel --no-autoupdate run`, `TUNNEL_TOKEN` from `.env`). The stack is started with `docker compose up -d` from `deploy/selfhost/`. Do not install a host `cloudflared` or a systemd unit: a second connector for the same tunnel would split traffic between two origins.

The tunnel connector runs inside the compose stack (`deploy/selfhost/docker-compose.yml`, service `cloudflared`, pinned image) with a remotely managed tunnel token, so there is no `config.yml` on the host:

1. In the Cloudflare Zero Trust dashboard, create a tunnel named `brightpath-api` and copy its token into `CLOUDFLARE_TUNNEL_TOKEN` in the root-only `deploy/selfhost/.env`.
2. Add one public hostname, `api.<owner-domain>`, with service `http://caddy:8080`. That is the Caddy site address in `deploy/selfhost/Caddyfile`, reached over the compose network by service name.
3. Leave every other hostname unrouted. The tunnel's default rule returns 404.

Caddy is the only service the tunnel reaches. It routes `/auth/v1/*` and `/storage/v1/*` to the Supabase API gateway, `/api` and `/api/*` to `backend:3000` (the backend's `PORT`, `backend/src/main.ts:52`; every Nest route is under `/api/v1`), and everything else to the portal SPA served from `deploy/selfhost/portal-dist` (`deploy/selfhost/Caddyfile`). No container publishes a host port, so nothing is reachable except through the tunnel. Check that with `docker compose ps`, which must show no `0.0.0.0:` or `[::]:` mapping. The development `docker-compose.yml` at the repository root publishes `"3000:3000"` and is not used on the server.

Known limits to confirm before cutover `[U]`: the Cloudflare proxy origin timeout (about 100 s per the strategy; confirm on the developers.cloudflare.com status-code page). Any request expected to exceed about 60 s must go through `job_queue` (ADR-009 "Architecture").

### 2.2 DNS

The zone for `<owner-domain>` lives on Cloudflare DNS (free). Records: `api.<owner-domain>` (Tunnel CNAME, created by `route dns`), `app.<owner-domain>` (Pages), `www.<owner-domain>` (marketing). Do not point provider callbacks at provider hostnames; use the owner's domain (ADR-009 "Risks and controls", account concentration).

### 2.3 Pages (portal SPA and marketing)

> **Which portal path is current.** Two portal hosting paths are documented. The Caddy-served portal on the same origin as the API (`deploy/selfhost/README.md`, "Portal build") is the one the self-host staging harness uses and tests (`deploy/selfhost/tests/regression.sh portal`). The Cloudflare Pages path below is an unexercised alternative. Hosting and deployment are deferred ([OWNER-2026-11-07-C](../product/owner-decisions/OWNER_DECISIONS_2026-11-07.md#owner-2026-11-07-c)); which path production uses is decided with the host.

Portal SPA: `apps/portal`, built to `dist`. Deploy with Wrangler (`[U]`, not run):

```
npx wrangler pages project create brightpath-portal --production-branch main
npx wrangler pages deploy apps/portal/dist --project-name brightpath-portal
```

The `_headers` file must stay within Pages limits: at most 100 rules, 2,000 characters per line, and it is not applied to Pages Functions (`[P: strategy §4.1]`). Check the count before deploying. `[U: count against the current Pages docs]`

Marketing is a separate decision (ADR-009 "Architecture", Marketing row). It is not deployed until the owner picks the route: hash-CSP static export, or OpenNext on Workers. `apps/marketing/src/app/layout.tsx:29` and `apps/marketing/src/proxy.ts` must be handled first.

Build limits: 500 builds per month, 1 concurrent on the free plan `[P: strategy §4.1]`.

#### Same-origin `/api` routing (required before cutover, ADR-005)

The portal calls `/api/v1` on its own origin (`apps/portal/src/lib/api/backend-api-client.ts`), and ADR-005 requires the browser to reach NestJS through that same-origin BFF so the opaque HttpOnly session cookie and the CSRF contract work. Pointing the client at `api.<owner-domain>` does NOT satisfy it. So `app.<owner-domain>/api/*` must be proxied to the backend:

- Add a Pages Function at `apps/portal/functions/api/[[path]].ts` (or a Worker route on `app.<owner-domain>/api/*`) that forwards the method, path, query, body and headers to `https://api.<owner-domain>` and returns the response unchanged. It must pass `Cookie`, `Set-Cookie`, the CSRF header and `Content-Type` through untouched, must not cache, and must not rewrite the cookie domain. The backend's trusted-proxy and allowed-origin settings must accept `app.<owner-domain>`. `[U: written in the parallel self-host Pages branch; not deployed]`
- `_headers` rules do not apply to Pages Functions (above), so the backend's own Helmet headers cover `/api/*` responses.

Verification before cutover, recorded in a log `[U: not yet run]`:
1. `curl -si https://app.<owner-domain>/api/v1/health` returns the backend's 200 and its security headers.
2. A browser login on `app.<owner-domain>` sets the session cookie for `app.<owner-domain>` (HttpOnly, Secure, SameSite as ADR-005 specifies), and an authenticated GET succeeds.
3. A state-changing request without the CSRF header is refused, and with it succeeds.
4. No browser request goes to `api.<owner-domain>` directly (check the network panel).

### 2.4 R2 (uploads)

```
npx wrangler r2 bucket create brightpath-uploads
```

Create an R2 API token scoped to that bucket only, and store it in the VM secret store, not in git. `[U: token scope UI]`

storage-api points at R2 with `STORAGE_BACKEND=s3` plus the endpoint and path-style settings. #363 ships `deploy/selfhost/.env.example` (not `.env.sample`), and its compose file sets `STORAGE_BACKEND`, `GLOBAL_S3_ENDPOINT` and `GLOBAL_S3_FORCE_PATH_STYLE`. `[U: confirm the variable names against the current storage-api documentation]`

Acceptance run before cutover (strategy §5 Track D): upload, sign and download, 3 of 3 operations pass, recorded in a log. `[U: not yet run]`

### 2.5 Private application buckets (required before enabling files)

An R2 backing bucket does not create the logical Supabase Storage buckets.
After self-host bring-up and tunnel health checks, on a trusted workstation
with Node.js 20+, repository dependencies and owner-injected
`SUPABASE_SERVICE_ROLE_KEY` for the exact target, run from the repository root:

```sh
STORAGE_URL='https://<owner-domain>/storage/v1' node scripts/bootstrap-file-buckets.mjs
```

Expect `PASS bootstrap: buckets=7 created=7 probes=21` on an empty target, then
`PASS bootstrap: buckets=7 created=0 probes=21` on rerun, both exit 0. Any
public/missing/mis-sized/MIME-drifted bucket, failed refusal probe or failed
probe cleanup blocks file enablement. Do not fix it with SQL or loosen a limit.
Follow `docs/ops/RUNBOOKS/FILE_BUCKET_PROVISIONING.md` for exact environment
handling, failure recovery and the hosted Supabase command. Its independent
local rehearsal is `node scripts/run-file-bucket-bootstrap-proof.mjs`; it owns
a throwaway Compose project rather than reusing any shared stack.
Provisioning does not override OWNER-FILE-001: FIRST_SCHOOL_PORTAL_V1 enables
no file uploads, downloads or attachments.

## 3. Backups and restore drills

Strategy target: WAL archiving (pgBackRest or WAL-G) or hourly `pg_dump`, encrypted, to R2 and to a second target outside Cloudflare. RPO target: minutes with WAL, otherwise one hour. `[N]`

### 3.1 Hourly dump (minimum viable baseline, `[U]`)

Run as a host cron job, not inside a container. The shipped implementation is `deploy/selfhost/backup/pg-dump-hourly.sh`. Do not hand-write a replacement: the procedure below describes that script; use its current source and the self-host README rather than historical PR line numbers.

Database role. The script runs `pg_dump` and the row-count query as `BP_DB_ADMIN`, which defaults to `supabase_admin` (`deploy/selfhost/lib-db.sh:13`). That role is the superuser in the supabase/postgres image (`lib-db.sh:11-12`). The script does not create or use a read-only backup role, so the earlier requirement for one is not met by this implementation. Running the dump as a read-only role has not been verified. `[U: owner decision: create a read-only backup role, or accept supabase_admin]`

Prerequisites the script checks: `openssl` (`pg-dump-hourly.sh:57`), `rclone` when `BP_REMOTES` is set (`:62-63`), and docker with the compose project in `deploy/selfhost/` (`lib-db.sh:19`).

Key material. The passphrase is read from `BP_BACKUP_KEY_FILE` (`pg-dump-hourly.sh:8`). The file must exist and must be mode 600 (`:54-56`). It is passed to openssl as `-pass file:` (`:102`, `:105`), so the passphrase never appears on a command line. The script does not generate the key and cannot check where it is stored. Generation command, from `deploy/selfhost/README.md:83` (not from the script): `openssl rand -hex 32 > ~/.config/brightpath/backup.key`, then `chmod 600`. The script header says the file is stored off-box (`pg-dump-hourly.sh:8`), and README.md:84 says to keep a copy outside the VM. Without that copy the backups cannot be decrypted. The same file is required by `restore.sh:23` and `restore-drill.sh:21`. Read access: the script only enforces mode 600, so only the account that runs the cron job can read it. `[U: owner decision: where the off-box copy is kept and who holds it]`

Remotes. Copy `deploy/selfhost/backup/rclone.conf.example` outside the repository (for example `~/.config/brightpath/rclone.conf`), fill the `CHANGE_ME` fields, `chmod 600`, and set `RCLONE_CONFIG` in the cron environment (`rclone.conf.example:1-3`). The example defines `r2` (Cloudflare) and `oracle` (outside Cloudflare). `BP_REMOTES` is a space-separated list such as `"r2:brightpath/hourly oracle:brightpath/hourly"` (`pg-dump-hourly.sh:10`). The script fails unless it names at least two distinct remotes defined in rclone (`:50`) and at least one that is not Cloudflare R2 (`:46-48`, `:51`). An empty `BP_REMOTES` also fails unless `BP_ALLOW_LOCAL_ONLY=1`, which is for tests only (`:12`, `:59-61`).

Crontab entry, the form from `deploy/selfhost/README.md:89-90` (the script's header uses the same schedule, `pg-dump-hourly.sh:5`):

```
17 * * * * BP_BACKUP_KEY_FILE=/home/<user>/.config/brightpath/backup.key BP_REMOTES="r2:brightpath/hourly oracle:brightpath/hourly" RCLONE_CONFIG=/home/<user>/.config/brightpath/rclone.conf /opt/brightpath/deploy/selfhost/backup/pg-dump-hourly.sh >> /var/log/brightpath-backup.log 2>&1
```

Optional variables, with the script defaults: `BP_BACKUP_DIR` defaults to `/var/backups/brightpath` (`pg-dump-hourly.sh:9`, `:24`); `BP_LOCAL_KEEP_DAYS` to 7 (`:13`, `:25`); `BP_REMOTE_KEEP_DAYS` to 30 (`:14`, `:26`). `BP_DB_CONTAINER` is for tests only (`:15`).

What one run does, in order:
1. Deletes stale `.partial.*` files and `.work.*` directories older than one day (`pg-dump-hourly.sh:72-74`).
2. Runs `pg_dump --format=custom --no-owner` into a work file and fails if it is empty (`:85-86`).
3. Writes `manifest.tsv`, a row count for each public base table (`:90-96`).
4. Packs `dump.custom` and `manifest.tsv` into one tar (`:98`).
5. Encrypts the tar to a `.partial.*` file with `openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt` (`:101-103`).
6. Decrypts the partial file again and checks that the listing contains both `dump.custom` and `manifest.tsv` (`:105-108`). Any failure exits before publishing.
7. Writes the checksum sidecar, then moves the archive into place (`:111-113`). A visible archive always has its sidecar.
8. Output names: `brightpath-<UTC YYYYMMDDTHHMMSSZ>.tar.enc` and `brightpath-<same>.tar.enc.sha256`, in `BP_BACKUP_DIR` (`:80-82`, `:111`).
9. Copies the archive and sidecar to each remote with `rclone copyto` (`:117-121`), then deletes remote archives older than `BP_REMOTE_KEEP_DAYS` (`:122`).
10. Deletes local archives older than `BP_LOCAL_KEEP_DAYS` (`:126`).

Failure handling: the explicit checks log `backup failed: <reason>` and exit 1 (`pg-dump-hourly.sh:29`). Any other failing command ends the script through `set -e` (`:16`) without that message. Either way the exit is non-zero. A non-zero exit must page the owner (section 4); cron mails or logs it.

The script propagates every failure under `set -euo pipefail` (`:16`). It writes to a work file, validates the archive, and publishes only the completed file.

The script's checks are in the script itself (PR #363), not in `.github/workflows/backup-database.yml`. That workflow is a separate GitHub-hosted path: it writes a plain SQL dump through `DATABASE_URL` and checks it with `gunzip -t`, a size floor, a header grep and a `CREATE TABLE` count (`backup-database.yml:57-80`). It does not encrypt the dump, and it is not a verification of the self-host archive.

`[U: rclone remote names and the second target choice (Oracle Object Storage Always Free quota, or Backblaze B2 10 GB, or pull to the owner's Mac) are unconfirmed]`

Local archives are kept for `BP_LOCAL_KEEP_DAYS` days (default 7, `pg-dump-hourly.sh:126`). Remote archives are deleted after `BP_REMOTE_KEEP_DAYS` days (default 30, `:122`). Both deletions match only `brightpath-*.tar.enc*`.

### 3.2 WAL archiving (target, `[U]`)

Evaluate pgBackRest or WAL-G against the Supabase Postgres image before adopting it. The spike is strategy Track D day 5 to 6: encrypted backup to a local S3-compatible target, restore into a clean container, measure RPO and RTO. The spike log is the input to this section.

### 3.3 Restore drill (monthly, `[U]`)

Pass criteria per strategy B5: full restore from the off-platform backup into a clean arm64 instance, migrations applied, smoke E2E green, RPO and RTO measured and recorded.

Procedure. Run steps 1 to 6 in one shell session, so that `$d` is set in every step. The download directory is the only location for the archive, and the drill decrypts into its own temporary directory.

1. Pull the newest archive and its `.sha256` sidecar from the second target, not from R2, into an owner-only directory. This tests the off-Cloudflare copy:
   `umask 077; d=$(mktemp -d)`
   `rclone copy "<second-target>:brightpath/hourly" "$d" --include 'brightpath-*.tar.enc*'`
   The sidecar is checked before decryption when present (`deploy/selfhost/lib-db.sh:37-44`).
2. Rehearse in a throwaway container with `deploy/selfhost/backup/restore-drill.sh` (`restore-drill.sh:6-7`):
   `BP_BACKUP_KEY_FILE=/home/<user>/.config/brightpath/backup.key ./backup/restore-drill.sh "$d/<brightpath-*.tar.enc>"`
   The script starts `supabase/postgres:17.6.1.136`, the image pinned in `deploy/selfhost/docker-compose.yml:26`, with `--network none`, no published ports and a random password that is never printed (`restore-drill.sh:2-4`, `:44-51`). It waits for two successful queries (`:54-65`), restores with `pg_restore --clean --if-exists --no-owner` (`:71`), and compares row counts with the manifest (`:76`). On success it prints `drill PASS: ... (<N>s, container removed on exit)` (`:78`). `<N>s` is the wall time of the drill, the RTO input for the restore step. It removes its container and temp files on exit (`:37-41`).
   Rehearsal receipt (feature 81 FR-002): set `BP_DRILL_RECEIPT_OUT=<path>.json` (and the other `BP_DRILL_*` inputs named in the script header) to make a passing drill write a receipt bound to the archive digest and, when supplied, the release artifact digest. Judge it with `node scripts/evaluate-recovery-rehearsal.mjs` (`docs/ops/recovery-rehearsals/README.md`); fields the drill cannot measure stay blank and fail the receipt until supplied.
3. Migration replay: `scripts/check-migration-replay.sh`, run per its own documentation `[U]`. The drill script does not apply migrations.
4. Smoke E2E: not covered by `restore-drill.sh`. The drill container has no network (`restore-drill.sh:3`), so the application cannot reach it as built. A smoke E2E against the restored data needs its own procedure. `[U: not yet defined; the drill is not complete until it is]`
5. Record RPO (age of the archive used, from its UTC timestamp in the file name) and RTO (wall time from start to green, including steps 3 and 4 once defined).
6. Clean up, even if an earlier step failed. Then remove the download directory. The guards ensure that an empty or unset `$d` never reaches `find`:
   `[ -n "$d" ] && [ -d "$d" ] && find "$d" -mindepth 1 -delete && rmdir "$d"`

Live restore (destructive, not a drill). `deploy/selfhost/backup/restore.sh` restores into the running self-hosted database. It requires `--force` and exactly two arguments (`restore.sh:4`, `:19-20`). It runs `pg_restore --clean --if-exists`, which drops and recreates every object in the dump, including the auth and storage schemas (`restore.sh:5-6`, `:32`). Stop the API and Supabase services first (`restore.sh:7-8`):
   `BP_BACKUP_KEY_FILE=/home/<user>/.config/brightpath/backup.key ./backup/restore.sh <brightpath-*.tar.enc> --force`
   Afterwards, start the services and compare with the sanity check that `restore.sh` prints (`:37-43`). A restore onto live data needs an owner decision recorded in the ops log (section 6).

A drill is a failure if any step is skipped, or if the restore is not verified against a real application check. Record the result in the owner's ops log.

## 4. Monitoring and reclamation alarms

Oracle reclamation: an A1 is deemed idle only when CPU, network and memory are all below 20% at p95 over 7 days `[P: docs.oracle.com Always Free, per strategy]`. Set an alarm at 25% on each axis.

OCI monitoring alarm (`[U]`, console path, not verified in this checkout): Observability and Management, Monitoring, Alarms, Create alarm. Metrics: `CpuUtilization`, `NetworksBytesIn`/`NetworksBytesOut` and `MemoryUtilization`. Alarm when the 7-day p95 is below 25% on any of the three. Route to the owner's email and to SMS.

Quota alarms: egress against 10 TB, block volume against 200 GB, and Pages builds against 500 per month. `[U: OCI budget and quota alarm setup]`

Container health: run Prometheus, with node_exporter and cAdvisor, from the optional monitoring compose file. Alert rules to add (`[U]`):

- a container restart count above 3 in 1 hour
- the Postgres container not running, or its health check failing
- disk above 80% on the boot or block volume
- memory above 90% for 10 minutes
- the backup job's last success older than 2 hours (hourly baseline) or 26 hours (daily)

Application health. `GET /api/v1/health` (through the Tunnel URL; the global prefix is `api/v1`, `backend/src/app-setup.ts:151`) is a static liveness check. It returns `{status:'ok'}` without touching the database (`backend/src/common/health.controller.ts:57-60`), so it is not a readiness probe, and a bare `/health` is not routed.

The readiness probe is `GET /api/v1/health/detailed` (`health.controller.ts:66-67`). It runs `SELECT 1` and reports `checks.database` (`health.controller.ts:76-79`). Its `cache` check is process-local and does not verify Redis or any shared state (`health.controller.ts:82-88`). It returns 503 unless `status` is `healthy` (`health.controller.ts:106`).

Two limits to resolve before cutover:
- On this target `NODE_ENV=production`, so `checks.releaseAuthority` is `down` (`health.controller.ts:98-100`, `backend/src/common/guards/release-admission.guard.ts:48-56`). The endpoint then returns 503 `degraded` even when the database is up, by design under INV-AUTHZ-028. The external probe must read `checks.database.status` from the body and alert on it being not `up`. A status-code-only monitor will report the service as down while the restriction is in place.
- No check covers Supabase Auth, Storage or R2. That dependency gap is open. ADR-002 HOST-AC-003 requires each named check to probe the dependency it names (`docs/architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md:75`).

`[U: probe provider]`

Absence alerts (email budget decision, ADR-009 owner decision 3): push and SMS only if the owner caps email at 100 per day.

## 5. Rebuild after reclamation or host loss

Automated rebuild is the control for reclamation and capacity risk (ADR-009 "Risks and controls"). The RTO is the value measured in drill 3.3, not a platform SLA.

1. Provision a replacement A1 (section 1). If the home region has no capacity, see ADR-009 owner decision 5.
2. Install Docker, and restore the compose file and the root-only `.env` from the secret store. `cloudflared` is a compose service, so it needs no host install.
3. Restore the newest backup with `restore.sh` (section 3.3, live restore).
4. Apply migrations from `supabase/migrations/` only if the restored schema is behind. Never edit an existing migration (CLAUDE.md rule 5).
5. Start `db` and `backend` first (`docker compose up -d db backend` from `deploy/selfhost/`) and confirm the database check in section 4 reads `up`. Then start the connector (`docker compose up -d cloudflared`), so traffic does not reach a half-restored database.
6. Run the smoke E2E. Only then repoint DNS if the Tunnel identity changed.

## 6. Rollback and recovery

Production rollback is a new deployment of the last known-good compose revision, or a reviewed revert of the change that broke it. It is not a Vercel instant rollback. Vercel does not exist on this target after cutover.

For data rollback, use the restore procedure (section 3.3) into a scratch instance first, then the owner decides how to reconcile. Do not overwrite the live database from a backup without an owner decision recorded in the ops log.

## 7. Items to resolve before cutover

- Oracle and Cloudflare commercial-use terms recorded with quoted text, URL and date (ADR-009 precondition 1).
- Kenya Reg 26(2) counsel answer recorded (ADR-009 precondition 2).
- A1 capacity recorded for the home region.
- arm64 spike: build `backend/Dockerfile` for `linux/arm64`, run `prisma generate` and one query on a local Postgres. Record the outcome, including any `binaryTargets` or base-image change (strategy Track D).
- storage-api against R2: acceptance log, 3 of 3 operations.
- Backup spike and first restore drill log.
- `backup-database.yml` `runs-on` and last run checked (strategy Track D day 9 to 10).
- Marketing CSP route decision (ADR-009 owner decision 7).

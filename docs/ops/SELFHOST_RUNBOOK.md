# Self-hosted production runbook (ADR-009)

Status: draft. Not executed. Every command here is a standard command for the named tool, but none has been run against the BrightPath accounts, and none has been verified on the target. Anything not verified is marked `[U]`. Placeholders are in angle brackets, for example `<owner-domain>`.

Authority: `docs/architecture/ADR/ADR-009-SELF-HOSTED-FREE-TARGET.md`. Cutover is blocked until ADR-009's two preconditions (Oracle and Cloudflare commercial-use terms; Kenya Reg 26(2) counsel answer) are recorded. Nothing in this runbook authorises a production change on its own.

Scope of the `deploy/selfhost/` paths. The `deploy/selfhost/` paths this runbook names (`docker-compose.yml`, `Caddyfile`, `.env.example`, `backup/pg-dump-hourly.sh`, `backup/restore-drill.sh`) are added by PR #363 (`feature/selfhost-infra-20261105`, open). None of them is on `dev` or on this branch. They were checked against `origin/feature/selfhost-infra-20261105` at `80dcc5d5c`. This runbook applies once #363 is merged. `deploy/selfhost/.env` is not committed; `deploy/selfhost/generate-secrets.sh` creates it on the VM from `.env.example`.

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

Caddy is the only service the tunnel reaches. It routes `/auth/v1/*` and `/storage/v1/*` to the Supabase API gateway and everything else to `backend:3000` (the backend's `PORT`, `backend/src/main.ts:52`). No container publishes a host port, so nothing is reachable except through the tunnel. Check that with `docker compose ps`, which must show no `0.0.0.0:` or `[::]:` mapping. The development `docker-compose.yml` at the repository root publishes `"3000:3000"` and is not used on the server.

Known limits to confirm before cutover `[U]`: the Cloudflare proxy origin timeout (about 100 s per the strategy; confirm on the developers.cloudflare.com status-code page). Any request expected to exceed about 60 s must go through `job_queue` (ADR-009 "Architecture").

### 2.2 DNS

The zone for `<owner-domain>` lives on Cloudflare DNS (free). Records: `api.<owner-domain>` (Tunnel CNAME, created by `route dns`), `app.<owner-domain>` (Pages), `www.<owner-domain>` (marketing). Do not point provider callbacks at provider hostnames; use the owner's domain (ADR-009 "Risks and controls", account concentration).

### 2.3 Pages (portal SPA and marketing)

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

## 3. Backups and restore drills

Strategy target: WAL archiving (pgBackRest or WAL-G) or hourly `pg_dump`, encrypted, to R2 and to a second target outside Cloudflare. RPO target: minutes with WAL, otherwise one hour. `[N]`

### 3.1 Hourly dump (minimum viable baseline, `[U]`)

Run as a host cron job, not inside a container. Use a dedicated backup role with read-only rights. Never run the dump as the Postgres superuser through shared secrets.

A plain `pg_dump | gpg > file` pipe returns gpg's status, so a failed dump (authentication, permissions, connectivity, disk) still produces an "encrypted" empty or partial file that is then shipped as a good backup. Run it as a script that propagates every failure, writes to a temporary file, validates the archive, and only then publishes it (`/usr/local/sbin/brightpath-backup.sh`, mode 700):

```
#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=/var/backups/brightpath
stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp=$(mktemp "$dir/.partial-$stamp.XXXXXX")
trap 'rm -f -- "$tmp" "$tmp.dump"' EXIT
pg_dump --format=custom --no-owner --dbname="$BACKUP_DATABASE_URL" --file="$tmp.dump"
pg_restore --list "$tmp.dump" > /dev/null          # the archive is readable and complete
[ "$(pg_restore --list "$tmp.dump" | grep -c ' TABLE DATA ')" -gt 0 ]   # it holds table data
gpg --batch --yes --encrypt --recipient <backup-key-id> --output "$tmp" "$tmp.dump"
gpg --batch --list-packets "$tmp" > /dev/null       # the ciphertext is well-formed
mv -- "$tmp" "$dir/$stamp.dump.gpg"
rclone copy "$dir/$stamp.dump.gpg" r2:brightpath-backups
rclone copy "$dir/$stamp.dump.gpg" <second-target>:brightpath-backups
find "$dir" -name '*.dump.gpg' -mmin +2880 -delete   # local retention: 2880 min = 48 h
```

The final `mv` happens only after every check passes, and only a completed file is uploaded. A non-zero exit must page the owner (section 4); cron mails or logs it. The checks are implemented on PR #363, not in `.github/workflows/backup-database.yml`. `deploy/selfhost/backup/pg-dump-hourly.sh` decrypts the archive and lists `dump.custom` and `manifest.tsv` before it publishes (lines 104-108). It encrypts with openssl, not gpg. `deploy/selfhost/backup/restore-drill.sh` runs `pg_restore` into a throwaway container and checks row counts against the manifest (lines 71-82). `backup-database.yml` is not a reference for these checks: it has no gpg step and no pg_restore step. It only runs `gunzip -t`, a size floor and a header grep. The inline script above and the `gpg` steps in 3.1 and 3.3 differ from the openssl implementation on #363 and are not verified against it.

`[U: rclone remote names and the second target choice (Oracle Object Storage Always Free quota, or Backblaze B2 10 GB, or pull to the owner's Mac) are unconfirmed]`

Local dumps are kept for at most 48 hours by the `find ... -mmin +2880 -delete` line at the end of the script. It is targeted at `*.dump.gpg` files in the backup directory and is not `rm -rf`.

### 3.2 WAL archiving (target, `[U]`)

Evaluate pgBackRest or WAL-G against the Supabase Postgres image before adopting it. The spike is strategy Track D day 5 to 6: encrypted backup to a local S3-compatible target, restore into a clean container, measure RPO and RTO. The spike log is the input to this section.

### 3.3 Restore drill (monthly, `[U]`)

Pass criteria per strategy B5: full restore from the off-platform backup into a clean arm64 instance, migrations applied, smoke E2E green, RPO and RTO measured and recorded.

Procedure. Run steps 2 to 7 in one shell session, so that `$d` is set in every step. The scratch directory is the only location for the decrypted dump.

1. Pull the latest backup from the second target, not from R2. This tests the off-Cloudflare copy.
2. Decrypt into a root-only scratch directory, created once with `umask 077; d=$(mktemp -d)`:
   `gpg --decrypt <file>.dump.gpg > "$d/restore.dump"`
3. Start a clean container of the same Postgres major version, bound to loopback. Docker-published ports bypass ufw, so the port must not be published on all interfaces: `docker run --rm -d --name bp-restore -e POSTGRES_PASSWORD=<scratch-only> -p 127.0.0.1:55432:5432 <postgres-image>`. Use a scratch password that is never reused.
4. Restore from the same path: `pg_restore --no-owner --dbname "postgresql://postgres:<scratch-only>@127.0.0.1:55432/postgres" "$d/restore.dump"`
5. Apply the migration set from `supabase/migrations/` to confirm it matches. `[U: the replay check is scripts/check-migration-replay.sh; run it per its own documentation]`
6. Run the smoke E2E against the restored instance. Record RPO (age of the newest backup used) and RTO (wall time from start to green).
7. Clean up, even if an earlier step failed: `docker rm -f bp-restore`, then remove the scratch directory. The guards ensure that an empty or unset `$d` never reaches `find`:
   `[ -n "$d" ] && [ -d "$d" ] && find "$d" -mindepth 1 -delete && rmdir "$d"`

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
3. Restore the newest backup (section 3.3, steps 2 to 4).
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

# F02 — self-host image vulnerability triage

Status: image triage complete with partial configuration/image coverage. All nine running staging images and the additional local Compose backend image completed fresh-DB scans. Findings remain open; this is not remediation or release approval.

## Per-image summary

| Image | Scope | Exit | HIGH rows | CRITICAL rows | Interpretation |
| --- | --- | --- | --- | --- | --- |
| caddy:2.10.2-alpine | running | 0 | 106 | 6 | upstream Alpine + Go binary |
| brightpath-backend:selfhost-b-20261127 | running | 0 | 34 | 0 | 33 inherited base/npm rows + 1 own production-dependency row |
| axllent/mailpit:v1.21 | running | 0 | 81 | 3 | upstream Alpine + Go binary; OS flagged EOSL |
| getmeili/meilisearch:v1.15 | running | 0 | 17 | 2 | upstream Alpine; OS flagged EOSL |
| envoyproxy/envoy:v1.39.6 | running; also matches Compose digest pin | 0 | 2 | 0 | upstream Ubuntu apt/libapt |
| supabase/storage-api:v1.89.12 | running | 0 | 50 | 1 | upstream Alpine + Node dependencies |
| supabase/gotrue:v2.197.0 | running | 0 | 22 | 0 | upstream Alpine + Go binary |
| postgrest/postgrest:v14.18 | running | 0 | 1411 | 91 | 1485 rows are linux-libc-dev headers; not proof of a vulnerable running host kernel |
| supabase/postgres:17.6.1.136 | running | 0 | 61 | 1 | upstream Alpine + gosu Go binary |
| brightpath-backend:selfhost | local Compose reference, not running staging backend | 0 | 38 | 0 | 33 inherited base/npm rows + 5 own production-dependency rows |
| All ten local image scans | rows, not unique CVEs | 0 for each | 1822 | 104 | 1926 total advisory/package/location rows; shared layers counted per image |

Every row is expanded below with installed/fixed versions, origin, layer DiffID and a proposed minimal change. A repeated PostgREST scan returned the same 1411 HIGH / 91 CRITICAL rows. Configuration invocation exited 0 but detected zero supported files; no clean-configuration claim is made.

## Scope and source binding

- Tracker: `/Users/milto/Projects/BrightPath-runtime/security-lab/DEFENSE-TRACKER.tsv`, rows T10 and F02, read-only.
- Historical evidence: `/Users/milto/Projects/BrightPath-runtime/security-lab/evidence/20261206/trivy-{config-deploy,config-dev,fs-dev,fs-lock}.txt`, read-only.
- Checkout: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`; branch `docs/def-f02-trivy-images-20261206`.
- Requested filename retains the tracker date; actual scan is 2026-12-07 UTC.
- Historical `trivy-config-deploy.txt` failed with `lstat deploy: no such file or directory`. Historical `trivy-config-dev.txt` has only `-` / `Not scanned`, not a demonstrated clean Compose scan.
- No containers started, stopped, rebuilt, or pulled. Scans restrict image source to Docker and exclude `.env*` files. Vulnerability scanning only; no secret scanner or image environment is reported.

## Tools and fresh advisory database

`trivy image --download-db-only --no-progress` exited 0 and emitted:

    2026-12-07T01:13:46-06:00	INFO	[vulndb] Artifact successfully downloaded	repo="mirror.gcr.io/aquasec/trivy-db:2"

`trivy --version` after refresh:

    Version: 0.77.0
    Vulnerability DB:
      Version: 2
      UpdatedAt: 2026-12-07 01:06:13.139285824 +0000 UTC
      NextUpdate: 2026-12-08 01:06:13.139285603 +0000 UTC
      DownloadedAt: 2026-12-07 07:13:46.705005 +0000 UTC
    Check Bundle:
      Digest: sha256:b591e9190cff4aa4e385b1a25bccfd9ecf178d3c77fd194e1410b7ce7e1df058
      DownloadedAt: 2026-12-06 21:57:26.614089 +0000 UTC

Image scans use `--skip-db-update` only after that successful refresh, retaining the refreshed advisory snapshot. Unfixed vulnerabilities are included. `--ignorefile ''` disables repository ignore-file filtering. Scanner exit 0 means scan completed, NOT that vulnerabilities are absent (default Trivy finding exit code is zero). Counts are advisory/package/location rows, not globally deduplicated CVEs. Version strings and every fixed-version alternative are preserved verbatim.

## Running staging inventory

Command: `docker ps --filter 'name=^bp-v1b-' --format '{{.Image}}'` (exit 0).
Name-to-image command: `docker ps --filter 'name=^bp-v1b-' --format '{{.Names}}\t{{.Image}}'` (exit 0).

| Container | Local image |
| --- | --- |
| bp-v1b-20261127-caddy-1 | caddy:2.10.2-alpine |
| bp-v1b-20261127-backend-1 | brightpath-backend:selfhost-b-20261127 |
| bp-v1b-20261127-mailpit-1 | axllent/mailpit:v1.21 |
| bp-v1b-20261127-meilisearch-1 | getmeili/meilisearch:v1.15 |
| bp-v1b-20261127-api-gw-1 | envoyproxy/envoy:v1.39.6 |
| bp-v1b-20261127-storage-1 | supabase/storage-api:v1.89.12 |
| bp-v1b-20261127-auth-1 | supabase/gotrue:v2.197.0 |
| bp-v1b-20261127-rest-1 | postgrest/postgrest:v14.18 |
| bp-v1b-20261127-db-1 | supabase/postgres:17.6.1.136 |

## Compose image references

No Compose rendering was used (it could load environment files). Source image lines were searched directly across the three `deploy/selfhost/*compose*.yml` files. `docker-compose.practice-release.yml` has no image/build declarations.

| Source | Exact image reference | Availability at inventory |
| --- | --- | --- |
| docker-compose.yml:28 | supabase/postgres:17.6.1.136 | running/local |
| docker-compose.yml:69 | supabase/gotrue:v2.197.0 | running/local |
| docker-compose.yml:116 | postgrest/postgrest:v14.18 | running/local |
| docker-compose.yml:144 | supabase/storage-api:v1.89.12 | running/local |
| docker-compose.yml:191 | envoyproxy/envoy:v1.39.6 | running/local |
| docker-compose.yml:234 | brightpath-backend:selfhost | local, not the running staging backend tag |
| docker-compose.yml:344 | envoyproxy/envoy:v1.39.6@sha256:1fde8efee875e4e4f6a39a90fe49d9338e1caacce5762034ef9fb4bbb9ad6aed | digest matches running Envoy local RepoDigest |
| docker-compose.yml:361,389 | supabase/edge-runtime:v1.77.9@sha256:6b850a2ccf0bf50ecac9accff8098095cd191c389c2a53c59b857aa0f53a8343 | not local; NOT RUN |
| docker-compose.yml:407 | caddy:2.10.2-alpine | running/local |
| docker-compose.yml:424 | cloudflare/cloudflared:2026.2.0 | not local; NOT RUN |
| docker-compose.staging.yml:45 | getmeili/meilisearch:v1.15 | running/local |
| docker-compose.staging.yml:142 | axllent/mailpit:v1.21 | running/local |

Paths in this table are relative to `deploy/selfhost/`. Availability was checked with `docker image inspect` for running references and `docker image ls` filtered to edge-runtime, cloudflared, and backend. No registry pulls were attempted. The available Compose backend alias is scanned separately from the running backend.

## Origin and minimal-change legend

- U: inherited third-party service image, not a BrightPath application layer. No repository Dockerfile builds that upstream service. Its exact Compose image line above is the repository control point. These running image references are tag-only, including the running Envoy reference; the separate Compose Envoy reference at line 344 is digest-pinned. An observed local RepoDigest is identity evidence, NOT proof that the Compose tag is pinned.
- B: backend inherited runtime/base content (OS packages or `/usr/local/lib/node_modules/npm/...`). `backend/Dockerfile.selfhost:37` is exactly `FROM node:24.22.1-alpine AS runtime`; lines 13 and 30 use the same tag for deps/prod-deps. This is patch-tag pinned, NOT digest pinned. No local `node:*` image is available for independent layer-chain comparison, so inherited classification is based on package path/type and the Dockerfile, not a verified base DiffID match.
- O: BrightPath production dependencies copied into `/app/node_modules`. `backend/Dockerfile.selfhost:35` is `RUN npm ci --omit=dev`; line 44 is `COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules`. Change the backend production dependency/lockfile resolution, not just the root pnpm overrides.
- ?: backend origin unresolved by package path/type; inspect build provenance before assigning a layer.
- U/fixed: select the smallest compatible upstream image revision whose bundled package reaches a listed fixed version; change only that service image reference (and any digest pin), then rebuild/re-scan in a separately authorized change. A replacement image tag/digest has NOT been verified here. For Go `stdlib`, the upstream binary must be rebuilt with a listed fixed Go toolchain; upgrading OS packages cannot fix a statically linked binary. For PostgREST `linux-libc-dev` rows, first evaluate removal of development headers from the final image: if they are not required at runtime, that removes the package rather than claiming a kernel update fixes a container header finding. Otherwise use the per-row fixed version where published; unfixed rows remain unresolved.
- B/fixed: bump the Node/Alpine base to a compatible image containing the listed package fix (or rebuild its global npm tree for npm-package findings), consistently across all three FROM lines; rebuild and re-scan under separate authorization. No replacement digest was fetched here.
- O/fixed: update the backend production package resolution to a listed compatible fixed version, regenerate its npm lockfile, rebuild the image, and re-scan. Listed alternatives may cross major branches: choose the matching supported branch, not the first string blindly.
- Any origin with no fixed version: Trivy publishes no fixed version in this snapshot. No guaranteed version-only removal is known; obtain an upstream fix or remove/replace the affected component, with compatibility review. Do not suppress or assume reachability means absence.

## Initial unsuccessful attempt

The first Caddy scan completed (exit 0, HIGH 106, CRITICAL 6). An overlapping backend attempt exited 1 before analysis, with no findings assessment:

    2026-12-07T01:15:35-06:00	ERROR	Failed to acquire cache or database lock, see https://trivy.dev/docs/v0.77/guide/references/troubleshooting#database-and-cache-lock-errors for troubleshooting
    2026-12-07T01:15:35-06:00	FATAL	Fatal error	run error: image scan error: scan error: unable to initialize a scan service: unable to initialize cache: unable to initialize fs cache: cache may be in use by another process: timeout

Subsequent image scans are sequential; no process was killed and no cache lock was bypassed. A separate in-memory collection attempt failed with `NameError: name 'scan_exits' is not defined`; it launched no scans and its state was not used. The results below are freshly collected successful reruns, not reconstructed outputs from the lost state.

## Per-image results and every HIGH/CRITICAL finding

Layer values below are Trivy-reported DiffIDs (uncompressed layer identifiers), not registry manifest digests. Empty layer/path is explicitly reported, not guessed. Minimal change is a per-row proposal, not an applied or verified fix.

### caddy:2.10.2-alpine

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json caddy:2.10.2-alpine`

Exit: 0

Rows: HIGH 106; CRITICAL 6. OS: `{'Family': 'alpine', 'Name': '3.22.3'}`. Scan time: `2026-12-07T01:18:14.777326-06:00`.

Image ID: `sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d`

RepoDigest(s): `caddy@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d`

Scanner diagnostics:

```text
2026-12-07T01:18:14-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:18:14-06:00	INFO	Detected OS	family="alpine" version="3.22.3"
2026-12-07T01:18:14-06:00	INFO	[alpine] Detecting vulnerabilities...	os_version="3.22" repository="3.22" pkg_num=32
2026-12-07T01:18:14-06:00	INFO	Number of language-specific files	num=1
2026-12-07T01:18:14-06:00	INFO	[gobinary] Detecting vulnerabilities...
2026-12-07T01:18:14-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
```

Target: `caddy:2.10.2-alpine (alpine 3.22.3)`; type: `alpine`; rows: 44.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-140044 | HIGH | busybox | 1.37.0-r20 | 1.37.0-r21 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply busybox 1.37.0-r21 |
| CVE-2026-140044 | HIGH | busybox-binsh | 1.37.0-r20 | 1.37.0-r21 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply busybox-binsh 1.37.0-r21 |
| CVE-2026-33630 | HIGH | c-ares | 1.34.6-r0 | 1.34.8-r0 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply c-ares 1.34.8-r0 |
| CVE-2026-5773 | HIGH | curl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply curl 8.14.1-r4 |
| CVE-2026-6276 | HIGH | curl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply curl 8.14.1-r4 |
| CVE-2026-8286 | HIGH | curl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply curl 8.14.1-r4 |
| CVE-2026-8927 | HIGH | curl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply curl 8.14.1-r4 |
| CVE-2026-92392 | HIGH | curl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply curl 8.14.1-r4 |
| CVE-2026-4878 | HIGH | libcap | 2.76-r0 | 2.78-r0 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcap 2.78-r0 |
| CVE-2026-4878 | HIGH | libcap-getcap | 2.76-r0 | 2.78-r0 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcap-getcap 2.78-r0 |
| CVE-2026-4878 | HIGH | libcap-setcap | 2.76-r0 | 2.78-r0 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcap-setcap 2.78-r0 |
| CVE-2026-4878 | HIGH | libcap-utils | 2.76-r0 | 2.78-r0 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcap-utils 2.78-r0 |
| CVE-2026-4878 | HIGH | libcap2 | 2.76-r0 | 2.78-r0 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcap2 2.78-r0 |
| CVE-2026-31789 | CRITICAL | libcrypto3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.6-r0 |
| CVE-2026-107494 | HIGH | libcrypto3 | 3.5.5-r0 | 3.5.10-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libcrypto3 | 3.5.5-r0 | 3.5.9-r2 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.9-r2 |
| CVE-2026-14456 | HIGH | libcrypto3 | 3.5.5-r0 | 3.5.8-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.8-r0 |
| CVE-2026-28387 | HIGH | libcrypto3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.6-r0 |
| CVE-2026-28388 | HIGH | libcrypto3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.6-r0 |
| CVE-2026-28389 | HIGH | libcrypto3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.6-r0 |
| CVE-2026-28390 | HIGH | libcrypto3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.6-r0 |
| CVE-2026-45447 | HIGH | libcrypto3 | 3.5.5-r0 | 3.5.7-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libcrypto3 3.5.7-r0 |
| CVE-2026-5773 | HIGH | libcurl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcurl 8.14.1-r4 |
| CVE-2026-6276 | HIGH | libcurl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcurl 8.14.1-r4 |
| CVE-2026-8286 | HIGH | libcurl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcurl 8.14.1-r4 |
| CVE-2026-8927 | HIGH | libcurl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcurl 8.14.1-r4 |
| CVE-2026-92392 | HIGH | libcurl | 8.14.1-r2 | 8.14.1-r4 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply libcurl 8.14.1-r4 |
| CVE-2026-31789 | CRITICAL | libssl3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.6-r0 |
| CVE-2026-107494 | HIGH | libssl3 | 3.5.5-r0 | 3.5.10-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libssl3 | 3.5.5-r0 | 3.5.9-r2 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.9-r2 |
| CVE-2026-14456 | HIGH | libssl3 | 3.5.5-r0 | 3.5.8-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.8-r0 |
| CVE-2026-28387 | HIGH | libssl3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.6-r0 |
| CVE-2026-28388 | HIGH | libssl3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.6-r0 |
| CVE-2026-28389 | HIGH | libssl3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.6-r0 |
| CVE-2026-28390 | HIGH | libssl3 | 3.5.5-r0 | 3.5.6-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.6-r0 |
| CVE-2026-45447 | HIGH | libssl3 | 3.5.5-r0 | 3.5.7-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply libssl3 3.5.7-r0 |
| CVE-2026-107891 | HIGH | musl | 1.2.5-r10 | 1.2.5-r13 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply musl 1.2.5-r13 |
| CVE-2026-40200 | HIGH | musl | 1.2.5-r10 | 1.2.5-r12 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply musl 1.2.5-r12 |
| CVE-2026-107891 | HIGH | musl-utils | 1.2.5-r10 | 1.2.5-r13 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply musl-utils 1.2.5-r13 |
| CVE-2026-40200 | HIGH | musl-utils | 1.2.5-r10 | 1.2.5-r12 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply musl-utils 1.2.5-r12 |
| CVE-2026-27135 | HIGH | nghttp2-libs | 1.65.0-r0 | 1.68.1 | not reported | U | sha256:9bca5ab4fd2f3bf8989f7fa277bde45c81726de3c5e9b7a3684733c8351577d4 | U/fixed: upstream image must supply nghttp2-libs 1.68.1 |
| CVE-2026-140044 | HIGH | ssl_client | 1.37.0-r20 | 1.37.0-r21 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply ssl_client 1.37.0-r21 |
| CVE-2026-22184 | HIGH | zlib | 1.3.1-r2 | 1.3.2-r0 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply zlib 1.3.2-r0 |
| CVE-2026-85091 | HIGH | zlib | 1.3.1-r2 | 1.3.2-r1 | not reported | U | sha256:c4e71c2a45734cc0e6da06245606cd18bb0c48c7f3e3257d978a2f33ca9a5ee0 | U/fixed: upstream image must supply zlib 1.3.2-r1 |

Target: `usr/bin/caddy`; type: `gobinary`; rows: 68.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-27586 | HIGH | github.com/caddyserver/caddy/v2 | v2.10.2 | 2.11.1 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/caddyserver/caddy/v2 2.11.1 |
| CVE-2026-27587 | HIGH | github.com/caddyserver/caddy/v2 | v2.10.2 | 2.11.1 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/caddyserver/caddy/v2 2.11.1 |
| CVE-2026-27588 | HIGH | github.com/caddyserver/caddy/v2 | v2.10.2 | 2.11.1 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/caddyserver/caddy/v2 2.11.1 |
| CVE-2026-27590 | HIGH | github.com/caddyserver/caddy/v2 | v2.10.2 | 2.11.1 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/caddyserver/caddy/v2 2.11.1 |
| CVE-2026-45135 | HIGH | github.com/caddyserver/caddy/v2 | v2.10.2 | 2.11.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/caddyserver/caddy/v2 2.11.3 |
| CVE-2026-52844 | HIGH | github.com/caddyserver/caddy/v2 | v2.10.2 | 2.11.4 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/caddyserver/caddy/v2 2.11.4 |
| CVE-2026-52845 | HIGH | github.com/caddyserver/caddy/v2 | v2.10.2 | 2.11.4 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/caddyserver/caddy/v2 2.11.4 |
| CVE-2026-116587 | HIGH | github.com/go-jose/go-jose/v3 | v3.0.4 | not published | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | No published fix; upstream fix or remove/replace component |
| CVE-2026-34986 | HIGH | github.com/go-jose/go-jose/v3 | v3.0.4 | 3.0.5 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/go-jose/go-jose/v3 3.0.5 |
| CVE-2026-116587 | HIGH | github.com/go-jose/go-jose/v4 | v4.0.5 | 4.1.6 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/go-jose/go-jose/v4 4.1.6 |
| CVE-2026-34986 | HIGH | github.com/go-jose/go-jose/v4 | v4.0.5 | 4.1.4 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/go-jose/go-jose/v4 4.1.4 |
| CVE-2026-63209 | HIGH | github.com/klauspost/compress | v1.18.0 | 1.18.7 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/klauspost/compress 1.18.7 |
| CVE-2025-59530 | HIGH | github.com/quic-go/quic-go | v0.54.0 | 0.49.1, 0.54.1 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/quic-go/quic-go 0.49.1, 0.54.1 |
| CVE-2026-25793 | HIGH | github.com/slackhq/nebula | v1.9.5 | 1.10.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/slackhq/nebula 1.10.3 |
| CVE-2025-44005 | CRITICAL | github.com/smallstep/certificates | v0.28.4 | 0.29.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/smallstep/certificates 0.29.0 |
| CVE-2026-30836 | CRITICAL | github.com/smallstep/certificates | v0.28.4 | 0.30.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply github.com/smallstep/certificates 0.30.0 |
| CVE-2026-29181 | HIGH | go.opentelemetry.io/otel | v1.37.0 | 1.41.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply go.opentelemetry.io/otel 1.41.0 |
| CVE-2026-24051 | HIGH | go.opentelemetry.io/otel/sdk | v1.37.0 | 1.40.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply go.opentelemetry.io/otel/sdk 1.40.0 |
| CVE-2026-39883 | HIGH | go.opentelemetry.io/otel/sdk | v1.37.0 | 1.43.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply go.opentelemetry.io/otel/sdk 1.43.0 |
| CVE-2025-47913 | HIGH | golang.org/x/crypto | v0.40.0 | 0.43.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.43.0 |
| CVE-2026-39828 | HIGH | golang.org/x/crypto | v0.40.0 | 0.52.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39829 | HIGH | golang.org/x/crypto | v0.40.0 | 0.52.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39830 | HIGH | golang.org/x/crypto | v0.40.0 | 0.52.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39831 | HIGH | golang.org/x/crypto | v0.40.0 | 0.52.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39832 | HIGH | golang.org/x/crypto | v0.40.0 | 0.52.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39835 | HIGH | golang.org/x/crypto | v0.40.0 | 0.52.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-42508 | HIGH | golang.org/x/crypto | v0.40.0 | 0.52.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-46597 | HIGH | golang.org/x/crypto | v0.40.0 | 0.52.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-56854 | HIGH | golang.org/x/crypto | v0.40.0 | 0.55.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/crypto 0.55.0 |
| CVE-2026-25681 | HIGH | golang.org/x/net | v0.42.0 | 0.55.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/net 0.55.0 |
| CVE-2026-27136 | HIGH | golang.org/x/net | v0.42.0 | 0.55.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/net 0.55.0 |
| CVE-2026-33814 | HIGH | golang.org/x/net | v0.42.0 | 0.53.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/net 0.53.0 |
| CVE-2026-39821 | HIGH | golang.org/x/net | v0.42.0 | 0.57.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/net 0.57.0 |
| CVE-2026-46600 | HIGH | golang.org/x/net | v0.42.0 | 0.56.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/net 0.56.0 |
| CVE-2026-78661 | HIGH | golang.org/x/net | v0.42.0 | 0.62.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/net 0.62.0 |
| CVE-2026-78669 | HIGH | golang.org/x/net | v0.42.0 | 0.60.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/net 0.60.0 |
| CVE-2026-56851 | HIGH | golang.org/x/text | v0.27.0 | 0.41.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/text 0.41.0 |
| CVE-2026-56852 | HIGH | golang.org/x/text | v0.27.0 | 0.39.0 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply golang.org/x/text 0.39.0 |
| CVE-2026-33186 | CRITICAL | google.golang.org/grpc | v1.73.0 | 1.79.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply google.golang.org/grpc 1.79.3 |
| CVE-2026-84304 | HIGH | google.golang.org/grpc | v1.73.0 | 1.83.1 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply google.golang.org/grpc 1.83.1 |
| CVE-2026-84445 | HIGH | google.golang.org/grpc | v1.73.0 | 1.82.2, 1.83.2, 1.84.0-dev.0.20260825144003-d5a41119e0e3, 1.85.0-dev.0.20260825072537-93e31b48545e | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply google.golang.org/grpc 1.82.2, 1.83.2, 1.84.0-dev.0.20260825144003-d5a41119e0e3, 1.85.0-dev.0.20260825072537-93e31b48545e |
| GHSA-hrxh-6v49-42gf | HIGH | google.golang.org/grpc | v1.73.0 | 1.82.1 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: upstream image must supply google.golang.org/grpc 1.82.1 |
| CVE-2025-68121 | CRITICAL | stdlib | v1.25.0 | 1.24.13, 1.25.7, 1.26.0-rc.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.24.13, 1.25.7, 1.26.0-rc.3 |
| CVE-2025-61726 | HIGH | stdlib | v1.25.0 | 1.24.12, 1.25.6 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.24.12, 1.25.6 |
| CVE-2025-61729 | HIGH | stdlib | v1.25.0 | 1.24.11, 1.25.5 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.24.11, 1.25.5 |
| CVE-2026-111943 | HIGH | stdlib | v1.25.0 | 1.26.10, 1.27.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.26.10, 1.27.3 |
| CVE-2026-25679 | HIGH | stdlib | v1.25.0 | 1.25.8, 1.26.1 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.8, 1.26.1 |
| CVE-2026-27145 | HIGH | stdlib | v1.25.0 | 1.25.11, 1.26.4 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.11, 1.26.4 |
| CVE-2026-32280 | HIGH | stdlib | v1.25.0 | 1.25.9, 1.26.2 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-32281 | HIGH | stdlib | v1.25.0 | 1.25.9, 1.26.2 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-32283 | HIGH | stdlib | v1.25.0 | 1.25.9, 1.26.2 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-33811 | HIGH | stdlib | v1.25.0 | 1.25.10, 1.26.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-33814 | HIGH | stdlib | v1.25.0 | 1.25.10, 1.26.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-33818 | HIGH | stdlib | v1.25.0 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-39820 | HIGH | stdlib | v1.25.0 | 1.25.10, 1.26.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-39821 | HIGH | stdlib | v1.25.0 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-39822 | HIGH | stdlib | v1.25.0 | 1.25.12, 1.26.5, 1.27.0-rc.2 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.12, 1.26.5, 1.27.0-rc.2 |
| CVE-2026-39836 | HIGH | stdlib | v1.25.0 | 1.25.10, 1.26.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-42499 | HIGH | stdlib | v1.25.0 | 1.25.10, 1.26.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-42504 | HIGH | stdlib | v1.25.0 | 1.25.11, 1.26.4 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.11, 1.26.4 |
| CVE-2026-56853 | HIGH | stdlib | v1.25.0 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56858 | HIGH | stdlib | v1.25.0 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56859 | HIGH | stdlib | v1.25.0 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56860 | HIGH | stdlib | v1.25.0 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56862 | HIGH | stdlib | v1.25.0 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-78667 | HIGH | stdlib | v1.25.0 | 1.26.9, 1.27.2 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-78669 | HIGH | stdlib | v1.25.0 | 1.26.9, 1.27.2 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-97031 | HIGH | stdlib | v1.25.0 | 1.26.9, 1.27.2 | not reported | U | sha256:67d26983e3c43c237e3b24ab78a7737155b923b7c552590c329836aa4a43d36a | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |

### brightpath-backend:selfhost-b-20261127

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json brightpath-backend:selfhost-b-20261127`

Exit: 0

Rows: HIGH 34; CRITICAL 0. OS: `{'Family': 'alpine', 'Name': '3.24.3'}`. Scan time: `2026-12-07T01:18:52.578716-06:00`.

Image ID: `sha256:35c9a1c9eb964ade115089367178dc5ab92b51bcc2fe50ac919e210d92eeaf3c`

RepoDigest(s): `brightpath-backend@sha256:35c9a1c9eb964ade115089367178dc5ab92b51bcc2fe50ac919e210d92eeaf3c`

Scanner diagnostics:

```text
2026-12-07T01:18:15-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:18:52-06:00	INFO	Detected OS	family="alpine" version="3.24.3"
2026-12-07T01:18:52-06:00	INFO	[alpine] Detecting vulnerabilities...	os_version="3.24" repository="3.24" pkg_num=19
2026-12-07T01:18:52-06:00	INFO	Number of language-specific files	num=1
2026-12-07T01:18:52-06:00	INFO	[node-pkg] Detecting vulnerabilities...
2026-12-07T01:18:52-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
```

Target: `brightpath-backend:selfhost-b-20261127 (alpine 3.24.3)`; type: `alpine`; rows: 7.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-140044 | HIGH | busybox | 1.37.0-r31 | 1.37.0-r32 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply busybox 1.37.0-r32 |
| CVE-2026-140044 | HIGH | busybox-binsh | 1.37.0-r31 | 1.37.0-r32 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply busybox-binsh 1.37.0-r32 |
| CVE-2026-107494 | HIGH | libcrypto3 | 3.5.9-r0 | 3.5.10-r0 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply libcrypto3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libcrypto3 | 3.5.9-r0 | 3.5.9-r2 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply libcrypto3 3.5.9-r2 |
| CVE-2026-107494 | HIGH | libssl3 | 3.5.9-r0 | 3.5.10-r0 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply libssl3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libssl3 | 3.5.9-r0 | 3.5.9-r2 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply libssl3 3.5.9-r2 |
| CVE-2026-140044 | HIGH | ssl_client | 1.37.0-r31 | 1.37.0-r32 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply ssl_client 1.37.0-r32 |

Target: `Node.js`; type: `node-pkg`; rows: 27.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-102276 | HIGH | brace-expansion | 5.0.9 | 5.0.10, 3.0.7, 2.1.5, 1.1.19 | usr/local/lib/node_modules/npm/node_modules/brace-expansion/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply brace-expansion 5.0.10, 3.0.7, 2.1.5, 1.1.19 |
| CVE-2026-102278 | HIGH | brace-expansion | 5.0.9 | 5.0.11, 3.0.8, 2.1.6, 1.1.20 | usr/local/lib/node_modules/npm/node_modules/brace-expansion/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply brace-expansion 5.0.11, 3.0.8, 2.1.6, 1.1.20 |
| CVE-2026-137197 | HIGH | cross-spawn | 7.1.0 | 7.1.1, 6.0.8 | app/node_modules/cross-spawn/package.json | O | sha256:1d3819f4e4b657482dade2e4af251b02e416e9f6c593acbf18b4c53d930fc3f9 | O/fixed: resolve cross-spawn to 7.1.1, 6.0.8 |
| CVE-2026-140229 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140230 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140231 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140234 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140235 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140236 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140238 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140239 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140240 | HIGH | tar | 7.5.22 | 8.0.2 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.2 |
| CVE-2026-140241 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140242 | HIGH | tar | 7.5.22 | 7.5.24 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 7.5.24 |
| CVE-2026-140244 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140245 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140246 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140247 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140248 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140249 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140250 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140251 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140252 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-109383 | HIGH | undici | 6.28.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply undici 6.29.1, 7.30.1, 8.12.2 |
| CVE-2026-109869 | HIGH | undici | 6.28.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply undici 6.29.1, 7.30.1, 8.12.2 |
| CVE-2026-19534 | HIGH | undici | 6.28.0 | 6.28.1, 7.29.1, 8.10.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply undici 6.28.1, 7.29.1, 8.10.2 |
| CVE-2026-87018 | HIGH | undici | 6.28.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply undici 6.29.1, 7.30.1, 8.12.2 |

### axllent/mailpit:v1.21

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json axllent/mailpit:v1.21`

Exit: 0

Rows: HIGH 81; CRITICAL 3. OS: `{'Family': 'alpine', 'Name': '3.21.0', 'EOSL': True}`. Scan time: `2026-12-07T01:18:55.464945-06:00`.

Image ID: `sha256:81370195cd4a0eab9604d17c2617a7525b0486f9365555253b6c5376c6350f1a`

RepoDigest(s): `axllent/mailpit@sha256:81370195cd4a0eab9604d17c2617a7525b0486f9365555253b6c5376c6350f1a`

Scanner diagnostics:

```text
2026-12-07T01:18:53-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:18:55-06:00	INFO	Detected OS	family="alpine" version="3.21.0"
2026-12-07T01:18:55-06:00	INFO	[alpine] Detecting vulnerabilities...	os_version="3.21" repository="3.21" pkg_num=16
2026-12-07T01:18:55-06:00	INFO	Number of language-specific files	num=1
2026-12-07T01:18:55-06:00	INFO	[gobinary] Detecting vulnerabilities...
2026-12-07T01:18:55-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
2026-12-07T01:18:55-06:00	WARN	This OS version is no longer supported by the distribution	family="alpine" version="3.21.0"
2026-12-07T01:18:55-06:00	WARN	The vulnerability detection may be insufficient because security updates are not provided
```

Target: `axllent/mailpit:v1.21 (alpine 3.21.0)`; type: `alpine`; rows: 31.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-140044 | HIGH | busybox | 1.37.0-r9 | 1.37.0-r15 | not reported | U | sha256:65534e11f884b3605788e1d1011e9fc04a30d943016b82d86cd29964eb4197ec | U/fixed: upstream image must supply busybox 1.37.0-r15 |
| CVE-2026-140044 | HIGH | busybox-binsh | 1.37.0-r9 | 1.37.0-r15 | not reported | U | sha256:65534e11f884b3605788e1d1011e9fc04a30d943016b82d86cd29964eb4197ec | U/fixed: upstream image must supply busybox-binsh 1.37.0-r15 |
| CVE-2026-31789 | CRITICAL | libcrypto3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2024-12797 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.3-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.3-r0 |
| CVE-2025-15467 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.6-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.6-r0 |
| CVE-2025-69421 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.6-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.6-r0 |
| CVE-2026-28387 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2026-28388 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2026-28389 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2026-28390 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2026-45447 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.7-r1 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.7-r1 |
| CVE-2026-84782 | HIGH | libcrypto3 | 3.3.2-r4 | 3.3.7-r2 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libcrypto3 3.3.7-r2 |
| CVE-2026-31789 | CRITICAL | libssl3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2024-12797 | HIGH | libssl3 | 3.3.2-r4 | 3.3.3-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.3-r0 |
| CVE-2025-15467 | HIGH | libssl3 | 3.3.2-r4 | 3.3.6-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.6-r0 |
| CVE-2025-69421 | HIGH | libssl3 | 3.3.2-r4 | 3.3.6-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.6-r0 |
| CVE-2026-28387 | HIGH | libssl3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2026-28388 | HIGH | libssl3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2026-28389 | HIGH | libssl3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2026-28390 | HIGH | libssl3 | 3.3.2-r4 | 3.3.7-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2026-45447 | HIGH | libssl3 | 3.3.2-r4 | 3.3.7-r1 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.7-r1 |
| CVE-2026-84782 | HIGH | libssl3 | 3.3.2-r4 | 3.3.7-r2 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply libssl3 3.3.7-r2 |
| CVE-2025-26519 | HIGH | musl | 1.2.5-r8 | 1.2.5-r9 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply musl 1.2.5-r9 |
| CVE-2026-107891 | HIGH | musl | 1.2.5-r8 | 1.2.5-r12 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply musl 1.2.5-r12 |
| CVE-2026-40200 | HIGH | musl | 1.2.5-r8 | 1.2.5-r11 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply musl 1.2.5-r11 |
| CVE-2025-26519 | HIGH | musl-utils | 1.2.5-r8 | 1.2.5-r9 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply musl-utils 1.2.5-r9 |
| CVE-2026-107891 | HIGH | musl-utils | 1.2.5-r8 | 1.2.5-r12 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply musl-utils 1.2.5-r12 |
| CVE-2026-40200 | HIGH | musl-utils | 1.2.5-r8 | 1.2.5-r11 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply musl-utils 1.2.5-r11 |
| CVE-2026-140044 | HIGH | ssl_client | 1.37.0-r9 | 1.37.0-r15 | not reported | U | sha256:65534e11f884b3605788e1d1011e9fc04a30d943016b82d86cd29964eb4197ec | U/fixed: upstream image must supply ssl_client 1.37.0-r15 |
| CVE-2026-22184 | HIGH | zlib | 1.3.1-r2 | 1.3.2-r0 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply zlib 1.3.2-r0 |
| CVE-2026-85091 | HIGH | zlib | 1.3.1-r2 | 1.3.2-r1 | not reported | U | sha256:977340364f395522c48194db0cf2a81b7643d1bd1378a4c16dc848095a39de7d | U/fixed: upstream image must supply zlib 1.3.2-r1 |

Target: `mailpit`; type: `gobinary`; rows: 53.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-45713 | HIGH | github.com/axllent/mailpit | v1.21.8 | 1.30.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply github.com/axllent/mailpit 1.30.0 |
| CVE-2026-67445 | HIGH | github.com/axllent/mailpit | v1.21.8 | 1.30.4 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply github.com/axllent/mailpit 1.30.4 |
| CVE-2026-67446 | HIGH | github.com/axllent/mailpit | v1.21.8 | 1.30.4 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply github.com/axllent/mailpit 1.30.4 |
| CVE-2026-102941 | HIGH | github.com/gomarkdown/markdown | v0.0.0-20241205020045-f7e15b2f3e62 | 0.0.0-20260724235538-61af6e1e6971 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply github.com/gomarkdown/markdown 0.0.0-20260724235538-61af6e1e6971 |
| CVE-2026-40890 | HIGH | github.com/gomarkdown/markdown | v0.0.0-20241205020045-f7e15b2f3e62 | 0.0.0-20260411013819-759bbc3e3207 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply github.com/gomarkdown/markdown 0.0.0-20260411013819-759bbc3e3207 |
| CVE-2026-63209 | HIGH | github.com/klauspost/compress | v1.17.11 | 1.18.7 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply github.com/klauspost/compress 1.18.7 |
| CVE-2025-22869 | HIGH | golang.org/x/crypto | v0.31.0 | 0.35.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.35.0 |
| CVE-2025-47913 | HIGH | golang.org/x/crypto | v0.31.0 | 0.43.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.43.0 |
| CVE-2026-39828 | HIGH | golang.org/x/crypto | v0.31.0 | 0.52.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39829 | HIGH | golang.org/x/crypto | v0.31.0 | 0.52.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39830 | HIGH | golang.org/x/crypto | v0.31.0 | 0.52.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39831 | HIGH | golang.org/x/crypto | v0.31.0 | 0.52.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39832 | HIGH | golang.org/x/crypto | v0.31.0 | 0.52.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-39835 | HIGH | golang.org/x/crypto | v0.31.0 | 0.52.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-42508 | HIGH | golang.org/x/crypto | v0.31.0 | 0.52.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-46597 | HIGH | golang.org/x/crypto | v0.31.0 | 0.52.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.52.0 |
| CVE-2026-56854 | HIGH | golang.org/x/crypto | v0.31.0 | 0.55.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/crypto 0.55.0 |
| CVE-2026-46603 | HIGH | golang.org/x/image | v0.23.0 | 0.45.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/image 0.45.0 |
| CVE-2026-25681 | HIGH | golang.org/x/net | v0.33.0 | 0.55.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/net 0.55.0 |
| CVE-2026-27136 | HIGH | golang.org/x/net | v0.33.0 | 0.55.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/net 0.55.0 |
| CVE-2026-33814 | HIGH | golang.org/x/net | v0.33.0 | 0.53.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/net 0.53.0 |
| CVE-2026-39821 | HIGH | golang.org/x/net | v0.33.0 | 0.57.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/net 0.57.0 |
| CVE-2026-46600 | HIGH | golang.org/x/net | v0.33.0 | 0.56.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/net 0.56.0 |
| CVE-2026-78661 | HIGH | golang.org/x/net | v0.33.0 | 0.62.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/net 0.62.0 |
| CVE-2026-78669 | HIGH | golang.org/x/net | v0.33.0 | 0.60.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/net 0.60.0 |
| CVE-2026-56851 | HIGH | golang.org/x/text | v0.21.0 | 0.41.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/text 0.41.0 |
| CVE-2026-56852 | HIGH | golang.org/x/text | v0.21.0 | 0.39.0 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: upstream image must supply golang.org/x/text 0.39.0 |
| CVE-2025-68121 | CRITICAL | stdlib | v1.23.4 | 1.24.13, 1.25.7, 1.26.0-rc.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.24.13, 1.25.7, 1.26.0-rc.3 |
| CVE-2025-61726 | HIGH | stdlib | v1.23.4 | 1.24.12, 1.25.6 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.24.12, 1.25.6 |
| CVE-2025-61729 | HIGH | stdlib | v1.23.4 | 1.24.11, 1.25.5 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.24.11, 1.25.5 |
| CVE-2026-111943 | HIGH | stdlib | v1.23.4 | 1.26.10, 1.27.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.26.10, 1.27.3 |
| CVE-2026-25679 | HIGH | stdlib | v1.23.4 | 1.25.8, 1.26.1 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.8, 1.26.1 |
| CVE-2026-27145 | HIGH | stdlib | v1.23.4 | 1.25.11, 1.26.4 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.11, 1.26.4 |
| CVE-2026-32280 | HIGH | stdlib | v1.23.4 | 1.25.9, 1.26.2 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-32281 | HIGH | stdlib | v1.23.4 | 1.25.9, 1.26.2 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-32283 | HIGH | stdlib | v1.23.4 | 1.25.9, 1.26.2 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-33811 | HIGH | stdlib | v1.23.4 | 1.25.10, 1.26.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-33814 | HIGH | stdlib | v1.23.4 | 1.25.10, 1.26.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-33818 | HIGH | stdlib | v1.23.4 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-39820 | HIGH | stdlib | v1.23.4 | 1.25.10, 1.26.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-39821 | HIGH | stdlib | v1.23.4 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-39822 | HIGH | stdlib | v1.23.4 | 1.25.12, 1.26.5, 1.27.0-rc.2 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.12, 1.26.5, 1.27.0-rc.2 |
| CVE-2026-39836 | HIGH | stdlib | v1.23.4 | 1.25.10, 1.26.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-42499 | HIGH | stdlib | v1.23.4 | 1.25.10, 1.26.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-42504 | HIGH | stdlib | v1.23.4 | 1.25.11, 1.26.4 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.11, 1.26.4 |
| CVE-2026-56853 | HIGH | stdlib | v1.23.4 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56858 | HIGH | stdlib | v1.23.4 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56859 | HIGH | stdlib | v1.23.4 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56860 | HIGH | stdlib | v1.23.4 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56862 | HIGH | stdlib | v1.23.4 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-78667 | HIGH | stdlib | v1.23.4 | 1.26.9, 1.27.2 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-78669 | HIGH | stdlib | v1.23.4 | 1.26.9, 1.27.2 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-97031 | HIGH | stdlib | v1.23.4 | 1.26.9, 1.27.2 | not reported | U | sha256:6990cccf631bcbc242035c4d802483bab84fe3328f2828b540a6a1ac761d0f1f | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |

### getmeili/meilisearch:v1.15

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json getmeili/meilisearch:v1.15`

Exit: 0

Rows: HIGH 17; CRITICAL 2. OS: `{'Family': 'alpine', 'Name': '3.20.6', 'EOSL': True}`. Scan time: `2026-12-07T01:19:05.07704-06:00`.

Image ID: `sha256:fe500cf9cca05cb9f027981583f28eccf17d35d94499c1f8b7b844e7418152fc`

RepoDigest(s): `getmeili/meilisearch@sha256:fe500cf9cca05cb9f027981583f28eccf17d35d94499c1f8b7b844e7418152fc`

Scanner diagnostics:

```text
2026-12-07T01:18:56-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:19:05-06:00	INFO	Detected OS	family="alpine" version="3.20.6"
2026-12-07T01:19:05-06:00	INFO	[alpine] Detecting vulnerabilities...	os_version="3.20" repository="3.20" pkg_num=26
2026-12-07T01:19:05-06:00	INFO	Number of language-specific files	num=0
2026-12-07T01:19:05-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
2026-12-07T01:19:05-06:00	WARN	This OS version is no longer supported by the distribution	family="alpine" version="3.20.6"
2026-12-07T01:19:05-06:00	WARN	The vulnerability detection may be insufficient because security updates are not provided
```

Target: `getmeili/meilisearch:v1.15 (alpine 3.20.6)`; type: `alpine`; rows: 19.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-31789 | CRITICAL | libcrypto3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2025-15467 | HIGH | libcrypto3 | 3.3.3-r0 | 3.3.6-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libcrypto3 3.3.6-r0 |
| CVE-2025-69421 | HIGH | libcrypto3 | 3.3.3-r0 | 3.3.6-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libcrypto3 3.3.6-r0 |
| CVE-2026-28387 | HIGH | libcrypto3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2026-28388 | HIGH | libcrypto3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2026-28389 | HIGH | libcrypto3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2026-28390 | HIGH | libcrypto3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libcrypto3 3.3.7-r0 |
| CVE-2026-31789 | CRITICAL | libssl3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2025-15467 | HIGH | libssl3 | 3.3.3-r0 | 3.3.6-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libssl3 3.3.6-r0 |
| CVE-2025-69421 | HIGH | libssl3 | 3.3.3-r0 | 3.3.6-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libssl3 3.3.6-r0 |
| CVE-2026-28387 | HIGH | libssl3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2026-28388 | HIGH | libssl3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2026-28389 | HIGH | libssl3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2026-28390 | HIGH | libssl3 | 3.3.3-r0 | 3.3.7-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply libssl3 3.3.7-r0 |
| CVE-2026-107891 | HIGH | musl | 1.2.5-r1 | 1.2.5-r4 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply musl 1.2.5-r4 |
| CVE-2026-40200 | HIGH | musl | 1.2.5-r1 | 1.2.5-r3 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply musl 1.2.5-r3 |
| CVE-2026-107891 | HIGH | musl-utils | 1.2.5-r1 | 1.2.5-r4 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply musl-utils 1.2.5-r4 |
| CVE-2026-40200 | HIGH | musl-utils | 1.2.5-r1 | 1.2.5-r3 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply musl-utils 1.2.5-r3 |
| CVE-2026-22184 | HIGH | zlib | 1.3.1-r1 | 1.3.2-r0 | not reported | U | sha256:dd9c8f8612c8721a83c67026272f1c54979060748d7abea08715bf7eaaf58d40 | U/fixed: upstream image must supply zlib 1.3.2-r0 |

### envoyproxy/envoy:v1.39.6

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json envoyproxy/envoy:v1.39.6`

Exit: 0

Rows: HIGH 2; CRITICAL 0. OS: `{'Family': 'ubuntu', 'Name': '22.04'}`. Scan time: `2026-12-07T01:19:13.028583-06:00`.

Image ID: `sha256:1fde8efee875e4e4f6a39a90fe49d9338e1caacce5762034ef9fb4bbb9ad6aed`

RepoDigest(s): `envoyproxy/envoy@sha256:1fde8efee875e4e4f6a39a90fe49d9338e1caacce5762034ef9fb4bbb9ad6aed`

Scanner diagnostics:

```text
2026-12-07T01:19:05-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:19:12-06:00	INFO	Detected OS	family="ubuntu" version="22.04"
2026-12-07T01:19:12-06:00	INFO	[ubuntu] Detecting vulnerabilities...	os_version="22.04" pkg_num=104
2026-12-07T01:19:13-06:00	INFO	Number of language-specific files	num=0
```

Target: `envoyproxy/envoy:v1.39.6 (ubuntu 22.04)`; type: `ubuntu`; rows: 2.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-109518 | HIGH | apt | 2.4.14 | 2.4.15ubuntu0.1 | not reported | U | sha256:244b24abb260690ae90ebdff115f11f95949aba6794a095c369c95b0dffebbea | U/fixed: upstream image must supply apt 2.4.15ubuntu0.1 |
| CVE-2026-109518 | HIGH | libapt-pkg6.0 | 2.4.14 | 2.4.15ubuntu0.1 | not reported | U | sha256:244b24abb260690ae90ebdff115f11f95949aba6794a095c369c95b0dffebbea | U/fixed: upstream image must supply libapt-pkg6.0 2.4.15ubuntu0.1 |

### supabase/storage-api:v1.89.12

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json supabase/storage-api:v1.89.12`

Exit: 0

Rows: HIGH 50; CRITICAL 1. OS: `{'Family': 'alpine', 'Name': '3.24.3'}`. Scan time: `2026-12-07T01:20:29.422833-06:00`.

Image ID: `sha256:8526956cb462e9f7d392e9848ec77133b2769982ed614e9753cc687e8e4339a6`

RepoDigest(s): `supabase/storage-api@sha256:8526956cb462e9f7d392e9848ec77133b2769982ed614e9753cc687e8e4339a6`

Scanner diagnostics:

```text
2026-12-07T01:19:51-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:20:29-06:00	INFO	Detected OS	family="alpine" version="3.24.3"
2026-12-07T01:20:29-06:00	INFO	[alpine] Detecting vulnerabilities...	os_version="3.24" repository="3.24" pkg_num=48
2026-12-07T01:20:29-06:00	INFO	Number of language-specific files	num=1
2026-12-07T01:20:29-06:00	INFO	[node-pkg] Detecting vulnerabilities...
2026-12-07T01:20:29-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
```

Target: `supabase/storage-api:v1.89.12 (alpine 3.24.3)`; type: `alpine`; rows: 11.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-140044 | HIGH | busybox | 1.37.0-r31 | 1.37.0-r32 | not reported | U | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | U/fixed: upstream image must supply busybox 1.37.0-r32 |
| CVE-2026-140044 | HIGH | busybox-binsh | 1.37.0-r31 | 1.37.0-r32 | not reported | U | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | U/fixed: upstream image must supply busybox-binsh 1.37.0-r32 |
| CVE-2026-107494 | HIGH | libcrypto3 | 3.5.9-r0 | 3.5.10-r0 | not reported | U | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | U/fixed: upstream image must supply libcrypto3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libcrypto3 | 3.5.9-r0 | 3.5.9-r2 | not reported | U | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | U/fixed: upstream image must supply libcrypto3 3.5.9-r2 |
| CVE-2026-113351 | HIGH | libexpat | 2.9.0-r0 | 2.10.0-r0 | not reported | U | sha256:65b70aca7e9482edd673993053b8aa9c6c45aaeb4b78c973412f9eb3fa86e394 | U/fixed: upstream image must supply libexpat 2.10.0-r0 |
| CVE-2026-115506 | HIGH | libexpat | 2.9.0-r0 | 2.10.0-r0 | not reported | U | sha256:65b70aca7e9482edd673993053b8aa9c6c45aaeb4b78c973412f9eb3fa86e394 | U/fixed: upstream image must supply libexpat 2.10.0-r0 |
| CVE-2026-117610 | HIGH | libexpat | 2.9.0-r0 | 2.10.0-r0 | not reported | U | sha256:65b70aca7e9482edd673993053b8aa9c6c45aaeb4b78c973412f9eb3fa86e394 | U/fixed: upstream image must supply libexpat 2.10.0-r0 |
| CVE-2026-118370 | HIGH | libexpat | 2.9.0-r0 | 2.10.0-r0 | not reported | U | sha256:65b70aca7e9482edd673993053b8aa9c6c45aaeb4b78c973412f9eb3fa86e394 | U/fixed: upstream image must supply libexpat 2.10.0-r0 |
| CVE-2026-107494 | HIGH | libssl3 | 3.5.9-r0 | 3.5.10-r0 | not reported | U | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | U/fixed: upstream image must supply libssl3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libssl3 | 3.5.9-r0 | 3.5.9-r2 | not reported | U | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | U/fixed: upstream image must supply libssl3 3.5.9-r2 |
| CVE-2026-140044 | HIGH | ssl_client | 1.37.0-r31 | 1.37.0-r32 | not reported | U | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | U/fixed: upstream image must supply ssl_client 1.37.0-r32 |

Target: `Node.js`; type: `node-pkg`; rows: 40.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-101916 | HIGH | @grpc/grpc-js | 1.14.4 | 1.13.6, 1.14.5 | app/node_modules/@grpc/grpc-js/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply @grpc/grpc-js 1.13.6, 1.14.5 |
| CVE-2026-59892 | HIGH | @opentelemetry/propagator-jaeger | 2.8.0 | 2.9.0 | app/node_modules/@platformatic/telemetry/node_modules/@opentelemetry/propagator-jaeger/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply @opentelemetry/propagator-jaeger 2.9.0 |
| CVE-2026-102276 | HIGH | brace-expansion | 2.1.2 | 5.0.10, 3.0.7, 2.1.5, 1.1.19 | app/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 5.0.10, 3.0.7, 2.1.5, 1.1.19 |
| CVE-2026-102278 | HIGH | brace-expansion | 2.1.2 | 5.0.11, 3.0.8, 2.1.6, 1.1.20 | app/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 5.0.11, 3.0.8, 2.1.6, 1.1.20 |
| CVE-2026-14257 | HIGH | brace-expansion | 2.1.2 | 5.0.8, 3.0.3, 2.1.3, 1.1.17 | app/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 5.0.8, 3.0.3, 2.1.3, 1.1.17 |
| CVE-2026-69152 | HIGH | brace-expansion | 2.1.2 | 1.1.18, 2.1.4, 3.0.6, 5.0.9 | app/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 1.1.18, 2.1.4, 3.0.6, 5.0.9 |
| CVE-2026-102276 | HIGH | brace-expansion | 5.0.8 | 5.0.10, 3.0.7, 2.1.5, 1.1.19 | app/node_modules/@fastify/otel/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 5.0.10, 3.0.7, 2.1.5, 1.1.19 |
| CVE-2026-102278 | HIGH | brace-expansion | 5.0.8 | 5.0.11, 3.0.8, 2.1.6, 1.1.20 | app/node_modules/@fastify/otel/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 5.0.11, 3.0.8, 2.1.6, 1.1.20 |
| CVE-2026-69152 | HIGH | brace-expansion | 5.0.8 | 1.1.18, 2.1.4, 3.0.6, 5.0.9 | app/node_modules/@fastify/otel/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 1.1.18, 2.1.4, 3.0.6, 5.0.9 |
| CVE-2026-102276 | HIGH | brace-expansion | 5.0.9 | 5.0.10, 3.0.7, 2.1.5, 1.1.19 | app/node_modules/glob/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 5.0.10, 3.0.7, 2.1.5, 1.1.19 |
| CVE-2026-102278 | HIGH | brace-expansion | 5.0.9 | 5.0.11, 3.0.8, 2.1.6, 1.1.20 | app/node_modules/glob/node_modules/brace-expansion/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply brace-expansion 5.0.11, 3.0.8, 2.1.6, 1.1.20 |
| CVE-2026-137199 | CRITICAL | cross-spawn | 7.0.6 | 7.1.0, 6.0.7 | app/node_modules/cross-spawn/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply cross-spawn 7.1.0, 6.0.7 |
| CVE-2026-137197 | HIGH | cross-spawn | 7.0.6 | 7.1.1, 6.0.8 | app/node_modules/cross-spawn/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply cross-spawn 7.1.1, 6.0.8 |
| CVE-2026-137198 | HIGH | cross-spawn | 7.0.6 | 7.1.0, 6.0.7 | app/node_modules/cross-spawn/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply cross-spawn 7.1.0, 6.0.7 |
| CVE-2026-69192 | HIGH | ip-address | 10.2.0 | 10.3.1 | app/node_modules/ip-address/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply ip-address 10.3.1 |
| CVE-2026-116576 | HIGH | systeminformation | 5.33.0 | 5.33.16 | app/node_modules/systeminformation/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply systeminformation 5.33.16 |
| CVE-2026-140229 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140230 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140231 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140234 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140235 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140236 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140238 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140239 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140240 | HIGH | tar | 7.5.22 | 8.0.2 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.2 |
| CVE-2026-140241 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140242 | HIGH | tar | 7.5.22 | 7.5.24 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 7.5.24 |
| CVE-2026-140244 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140245 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140246 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140247 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140248 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140249 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140250 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140251 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-140252 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | U | sha256:21f0def23fb264b73cd864edc3e64dffad366cea4c0c979b3f8c4b89f4dc2a8d | U/fixed: upstream image must supply tar 8.0.0 |
| CVE-2026-109383 | HIGH | undici | 6.29.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | U | sha256:79de625126af79659ccb387d71102321346b77f7b0a9717df4b6c61b9ec461f9 | U/fixed: upstream image must supply undici 6.29.1, 7.30.1, 8.12.2 |
| CVE-2026-109869 | HIGH | undici | 6.29.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | U | sha256:79de625126af79659ccb387d71102321346b77f7b0a9717df4b6c61b9ec461f9 | U/fixed: upstream image must supply undici 6.29.1, 7.30.1, 8.12.2 |
| CVE-2026-87018 | HIGH | undici | 6.29.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | U | sha256:79de625126af79659ccb387d71102321346b77f7b0a9717df4b6c61b9ec461f9 | U/fixed: upstream image must supply undici 6.29.1, 7.30.1, 8.12.2 |
| CVE-2026-140009 | HIGH | ws | 8.21.1 | 5.2.8, 6.2.7, 7.5.14, 8.23.0 | app/node_modules/ws/package.json | U | sha256:990b9472d63847d51126190751f7c3cd18254deba950a4aa9b78b28d18248447 | U/fixed: upstream image must supply ws 5.2.8, 6.2.7, 7.5.14, 8.23.0 |

### supabase/gotrue:v2.197.0

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json supabase/gotrue:v2.197.0`

Exit: 0

Rows: HIGH 22; CRITICAL 0. OS: `{'Family': 'alpine', 'Name': '3.24.1'}`. Scan time: `2026-12-07T01:20:33.38303-06:00`.

Image ID: `sha256:1736a63078f5922b198c4cbe50f80ab9a2d3b54fe8b7b6cfb2e9dc5dbbc12c6b`

RepoDigest(s): `supabase/gotrue@sha256:1736a63078f5922b198c4cbe50f80ab9a2d3b54fe8b7b6cfb2e9dc5dbbc12c6b`

Scanner diagnostics:

```text
2026-12-07T01:20:30-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:20:33-06:00	INFO	Detected OS	family="alpine" version="3.24.1"
2026-12-07T01:20:33-06:00	INFO	[alpine] Detecting vulnerabilities...	os_version="3.24" repository="3.24" pkg_num=17
2026-12-07T01:20:33-06:00	INFO	Number of language-specific files	num=1
2026-12-07T01:20:33-06:00	INFO	[gobinary] Detecting vulnerabilities...
2026-12-07T01:20:33-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
```

Target: `supabase/gotrue:v2.197.0 (alpine 3.24.1)`; type: `alpine`; rows: 12.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-140044 | HIGH | busybox | 1.37.0-r31 | 1.37.0-r32 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply busybox 1.37.0-r32 |
| CVE-2026-140044 | HIGH | busybox-binsh | 1.37.0-r31 | 1.37.0-r32 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply busybox-binsh 1.37.0-r32 |
| CVE-2026-107494 | HIGH | libcrypto3 | 3.5.7-r0 | 3.5.10-r0 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply libcrypto3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libcrypto3 | 3.5.7-r0 | 3.5.9-r2 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply libcrypto3 3.5.9-r2 |
| CVE-2026-14456 | HIGH | libcrypto3 | 3.5.7-r0 | 3.5.8-r0 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply libcrypto3 3.5.8-r0 |
| CVE-2026-107494 | HIGH | libssl3 | 3.5.7-r0 | 3.5.10-r0 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply libssl3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libssl3 | 3.5.7-r0 | 3.5.9-r2 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply libssl3 3.5.9-r2 |
| CVE-2026-14456 | HIGH | libssl3 | 3.5.7-r0 | 3.5.8-r0 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply libssl3 3.5.8-r0 |
| CVE-2026-107891 | HIGH | musl | 1.2.6-r2 | 1.2.6-r3 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply musl 1.2.6-r3 |
| CVE-2026-107891 | HIGH | musl-utils | 1.2.6-r2 | 1.2.6-r3 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply musl-utils 1.2.6-r3 |
| CVE-2026-140044 | HIGH | ssl_client | 1.37.0-r31 | 1.37.0-r32 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply ssl_client 1.37.0-r32 |
| CVE-2026-85091 | HIGH | zlib | 1.3.2-r0 | 1.3.2-r1 | not reported | U | sha256:b2848c02ac6ff53d265469b5b30f649f335e546a83330cd8916d54e65e640409 | U/fixed: upstream image must supply zlib 1.3.2-r1 |

Target: `usr/local/bin/auth`; type: `gobinary`; rows: 10.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-116587 | HIGH | github.com/go-jose/go-jose/v4 | v4.1.4 | 4.1.6 | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: upstream image must supply github.com/go-jose/go-jose/v4 4.1.6 |
| CVE-2026-32286 | HIGH | github.com/jackc/pgproto3/v2 | v2.3.3 | not published | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | No published fix; upstream fix or remove/replace component |
| CVE-2026-78661 | HIGH | golang.org/x/net | v0.57.0 | 0.62.0 | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: upstream image must supply golang.org/x/net 0.62.0 |
| CVE-2026-78669 | HIGH | golang.org/x/net | v0.57.0 | 0.60.0 | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: upstream image must supply golang.org/x/net 0.60.0 |
| CVE-2026-84304 | HIGH | google.golang.org/grpc | v1.82.1 | 1.83.1 | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: upstream image must supply google.golang.org/grpc 1.83.1 |
| CVE-2026-84445 | HIGH | google.golang.org/grpc | v1.82.1 | 1.82.2, 1.83.2, 1.84.0-dev.0.20260825144003-d5a41119e0e3, 1.85.0-dev.0.20260825072537-93e31b48545e | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: upstream image must supply google.golang.org/grpc 1.82.2, 1.83.2, 1.84.0-dev.0.20260825144003-d5a41119e0e3, 1.85.0-dev.0.20260825072537-93e31b48545e |
| CVE-2026-111943 | HIGH | stdlib | v1.27.0 | 1.26.10, 1.27.3 | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: rebuild upstream binary using Go 1.26.10, 1.27.3 |
| CVE-2026-78667 | HIGH | stdlib | v1.27.0 | 1.26.9, 1.27.2 | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-78669 | HIGH | stdlib | v1.27.0 | 1.26.9, 1.27.2 | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-97031 | HIGH | stdlib | v1.27.0 | 1.26.9, 1.27.2 | not reported | U | sha256:ceab6bf3b4a9f5a74cd37b1d291e84ad7d4ec53efce81dd44b992ebf30744274 | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |

### postgrest/postgrest:v14.18

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json postgrest/postgrest:v14.18`

Exit: 0

Rows: HIGH 1411; CRITICAL 91. OS: `{'Family': 'ubuntu', 'Name': '26.04'}`. Scan time: `2026-12-07T01:20:53.620022-06:00`.

Image ID: `sha256:c7cd7e265a85b05248abf53f4473fcec7e327c282d0bd0cf60f1551996d09fcf`

RepoDigest(s): `postgrest/postgrest@sha256:c7cd7e265a85b05248abf53f4473fcec7e327c282d0bd0cf60f1551996d09fcf`

Scanner diagnostics:

```text
2026-12-07T01:20:33-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:20:52-06:00	INFO	Detected OS	family="ubuntu" version="26.04"
2026-12-07T01:20:52-06:00	INFO	[ubuntu] Detecting vulnerabilities...	os_version="26.04" pkg_num=140
2026-12-07T01:20:52-06:00	INFO	Number of language-specific files	num=1
2026-12-07T01:20:52-06:00	INFO	[gobinary] Detecting vulnerabilities...
2026-12-07T01:20:53-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
```

Target: `postgrest/postgrest:v14.18 (ubuntu 26.04)`; type: `ubuntu`; rows: 1490.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-109518 | HIGH | apt | 3.2.0 | 3.2.1ubuntu0.1 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: upstream image must supply apt 3.2.1ubuntu0.1 |
| CVE-2026-109518 | HIGH | libapt-pkg7.0 | 3.2.0 | 3.2.1ubuntu0.1 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: upstream image must supply libapt-pkg7.0 3.2.1ubuntu0.1 |
| CVE-2026-84782 | HIGH | libssl-dev | 3.5.5-1ubuntu3.5 | 3.5.5-1ubuntu3.6 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply libssl-dev 3.5.5-1ubuntu3.6 |
| CVE-2026-84782 | HIGH | libssl3t64 | 3.5.5-1ubuntu3.5 | 3.5.5-1ubuntu3.6 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply libssl3t64 3.5.5-1ubuntu3.6 |
| CVE-2026-100026 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100075 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-100100 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138814 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138816 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139096 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139103 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139112 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139113 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139115 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139150 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139159 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139316 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139565 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139590 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139801 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-64534 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-64535 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-64564 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68127 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68128 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68159 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68426 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72014 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72129 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72130 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72217 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72220 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72251 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72287 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72339 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72399 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72422 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74345 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74394 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74478 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74587 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74588 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74597 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74669 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74746 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80617 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80840 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89478 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89479 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89485 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89494 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89513 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89530 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89652 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89656 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89659 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89662 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89688 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89689 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89708 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89970 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90037 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90162 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-93221 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97413 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97957 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98096 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98239 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98282 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98323 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98357 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98365 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98432 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98571 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98621 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98725 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98805 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98911 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-99064 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99287 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99306 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99310 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99343 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99344 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99355 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99362 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99366 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99441 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99460 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99540 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99590 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99676 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99852 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99890 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99896 | CRITICAL | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2022-50240 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2025-40190 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100016 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100017 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100024 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100027 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100032 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100033 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100034 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100038 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100039 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100050 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100051 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100053 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100055 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100074 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-100081 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100090 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100091 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100095 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-100098 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138813 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138843 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138866 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138870 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138875 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138881 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138885 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138887 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138889 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138895 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138901 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138907 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138914 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138921 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138922 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138928 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138932 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138941 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138947 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138970 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138977 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-138987 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139007 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139020 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139041 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139042 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139044 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139046 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139061 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139065 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139075 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139076 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139077 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139080 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139082 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139085 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139089 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139098 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139099 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139100 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139101 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139102 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139104 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139114 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139116 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139117 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139124 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139131 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139145 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139149 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139151 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139165 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139167 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139168 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139176 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139179 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139186 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139189 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139195 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139204 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139214 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139219 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139230 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139235 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139242 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139244 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139254 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139267 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139268 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139273 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139282 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139288 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139291 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139292 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139293 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139294 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139296 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139300 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139302 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139303 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139304 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139305 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139306 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139307 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139308 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139310 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139313 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139315 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139320 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139325 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139326 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139348 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139355 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139357 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139358 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139359 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139361 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139365 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139368 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139371 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139374 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139377 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139381 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139384 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139386 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139389 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139400 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139415 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139416 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139422 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139424 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139426 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139449 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139470 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139472 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139473 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139483 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139489 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139493 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139499 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139502 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139506 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139521 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139540 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139559 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139573 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139574 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139577 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139579 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139581 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139584 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139585 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139586 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139604 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139621 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139622 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139623 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139628 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139629 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139636 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139642 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139643 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139649 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139651 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139653 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139661 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139673 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139674 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139700 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139703 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139710 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139715 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139716 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139718 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139724 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139728 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139739 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139742 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139769 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139770 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139774 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139775 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139782 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139786 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139788 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139792 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139795 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-139799 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142790 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142801 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142808 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142814 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142815 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142820 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142844 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142854 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142870 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142901 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142907 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142910 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142913 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142918 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142924 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-142930 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-64530 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-64533 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64539 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64541 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-64543 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64548 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64554 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64557 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64558 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64559 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64560 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64561 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64562 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64566 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64567 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64568 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64570 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64572 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64577 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64580 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64581 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64582 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-64585 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68081 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68083 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-68098 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68099 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68100 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68103 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-68108 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68117 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68121 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68125 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68131 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68135 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68136 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68137 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68138 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68140 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68143 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68145 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68147 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68152 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68154 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68155 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68157 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68158 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68160 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68162 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68163 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68170 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68188 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68189 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68190 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68196 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68198 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68199 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68200 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68201 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68202 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68204 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68236 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68245 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68253 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68257 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68259 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68264 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68266 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68278 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68284 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68290 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68299 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68302 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68316 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68320 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68323 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68329 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68335 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68338 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68343 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68349 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68358 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68365 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68373 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68377 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68379 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68380 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68381 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68385 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68389 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68390 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68392 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68393 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68397 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68398 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68399 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68401 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68404 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68409 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68417 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68425 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68427 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68440 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68442 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68445 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68446 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68447 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68451 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-68452 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-68470 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68471 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68472 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68474 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-68476 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-68478 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72003 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72018 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72021 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72024 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72030 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72041 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72045 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72064 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72069 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72072 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72074 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72079 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72081 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72083 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72084 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72093 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72110 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72111 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72113 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72123 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72124 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72125 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72126 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72135 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72137 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72139 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72151 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72157 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72159 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72160 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72162 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72191 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72192 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72193 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72194 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72195 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72196 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72197 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72198 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-72213 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72218 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72219 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72221 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72222 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72225 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72226 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72234 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72249 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72252 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72253 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72255 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72262 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72277 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72279 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72280 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72282 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72284 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72288 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72301 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72322 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72323 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72328 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72330 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72331 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72338 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72356 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72369 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72372 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72373 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72374 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72375 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72380 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72381 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72383 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72385 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72389 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72390 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72405 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72408 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72413 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72423 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72427 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72434 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72435 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72446 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72449 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72451 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72452 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72461 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72462 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72463 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72464 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72465 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72466 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72470 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72472 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72477 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72478 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72492 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-72493 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72494 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-72497 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-72500 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74255 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74256 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74257 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74268 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74269 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74281 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74282 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74302 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74305 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74310 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74314 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74317 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74325 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74334 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74341 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74344 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74347 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74350 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74354 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74363 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74367 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74378 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74385 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74386 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74387 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74388 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74390 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74411 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74425 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74427 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74429 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74430 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74434 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74435 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74436 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-74438 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-74446 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74454 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74456 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74458 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74465 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74469 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74470 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74479 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74480 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74488 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74492 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74493 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74494 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74496 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74498 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74499 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74502 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74503 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74505 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74506 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74510 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74513 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74517 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74518 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74522 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74528 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74529 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74530 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74531 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74533 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74534 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74535 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74537 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74539 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74540 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74541 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74545 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74556 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74561 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74562 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74565 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74569 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74578 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-74580 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74581 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74582 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74583 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74585 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74586 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74589 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74590 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74594 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74607 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74609 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74615 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74616 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74624 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74627 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74628 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74630 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74631 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74632 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74639 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74640 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74641 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74649 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74656 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74662 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74668 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74670 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74674 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74675 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74677 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74682 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74684 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74688 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74700 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74703 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74714 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74715 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74719 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74720 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74721 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74723 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74724 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74727 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74743 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74744 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74752 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-74753 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80521 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80522 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80532 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80536 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80537 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80540 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80551 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80554 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80555 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80558 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80560 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80561 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80568 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80569 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80570 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80588 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80598 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80609 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80631 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80634 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80637 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80644 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80665 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-34.34 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-34.34 |
| CVE-2026-80668 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80671 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80681 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80683 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80691 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80692 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80693 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80700 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80702 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80710 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80714 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80716 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80718 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80721 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80737 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80775 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80777 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80778 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80779 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80780 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80788 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80789 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80792 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80795 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80798 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80799 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80800 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80803 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80808 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80810 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80813 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80823 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80824 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80825 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80826 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80832 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80833 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80834 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80837 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80838 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80839 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80841 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80842 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80844 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80848 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80849 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80850 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80852 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80857 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80860 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80863 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80864 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80880 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80883 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80885 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-80889 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80891 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80905 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80908 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80909 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80911 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80914 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80926 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80928 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80931 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80934 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80935 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80937 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80950 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80951 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80971 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80977 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80978 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80979 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80980 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80981 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80982 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80985 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80986 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-80991 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-81000 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-81001 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-81002 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89445 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89448 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89476 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89477 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89481 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89482 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89487 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89488 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89489 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89492 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89495 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89507 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89508 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89511 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89520 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89525 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89526 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89528 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89529 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89531 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89532 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89533 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89537 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89538 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89540 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89541 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89544 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89548 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89549 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89550 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89551 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89555 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89563 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89564 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89565 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89569 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89579 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89580 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89581 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89582 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89607 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89615 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89617 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89619 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89622 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89624 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89630 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89631 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89633 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89634 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89637 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89638 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89643 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89650 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89651 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89655 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89663 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89664 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89669 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89670 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89675 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89676 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89677 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89679 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89680 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89683 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89685 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89690 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89694 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89695 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89696 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89699 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89707 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89710 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89711 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89712 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89720 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89723 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89724 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89725 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89729 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89754 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89755 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89767 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89774 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-38.38 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-38.38 |
| CVE-2026-89778 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89779 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89781 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89786 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89787 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89788 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89789 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89791 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89801 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89803 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89805 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-89810 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89823 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89837 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89841 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89864 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89873 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89879 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89882 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89890 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89892 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89894 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89897 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89898 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89905 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89907 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-89911 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89913 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89916 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89919 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89922 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89927 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89928 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89954 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89965 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89967 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89968 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89969 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89971 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89973 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89990 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-89999 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90000 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90003 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90011 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90018 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90033 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90043 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90046 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90048 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90049 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90057 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90059 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90069 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90088 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90092 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90093 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90102 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90103 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90104 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90107 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90108 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90111 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90142 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90143 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90148 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90149 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90150 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90152 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90155 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-90161 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90167 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-90169 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90175 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90177 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90199 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90200 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90201 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90203 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90204 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90205 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90217 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90222 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90223 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90225 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90227 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90228 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90237 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90244 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90248 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90255 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90256 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90291 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90292 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90293 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90294 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90308 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90309 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90312 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90313 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90316 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90317 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-90318 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90320 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90321 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90324 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90325 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90334 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90343 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90344 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90357 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90358 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90368 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90371 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90375 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90380 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90387 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90392 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90393 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90398 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90399 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90413 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90414 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90417 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90419 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90423 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-90435 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-92499 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-92507 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-92508 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-92509 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-92510 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-92511 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-92512 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-92518 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93037 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93045 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93055 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93067 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93094 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93095 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93105 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93119 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93125 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93127 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93137 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93144 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93148 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93151 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93154 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93175 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-93176 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93189 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93192 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93196 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93198 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93199 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93207 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93210 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93224 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93250 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93258 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93264 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93267 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93282 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93287 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93288 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93783 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93787 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93790 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93792 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93796 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93802 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93806 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93813 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93816 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93817 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93824 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93828 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-93830 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97415 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97417 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97429 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97437 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97438 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97442 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97493 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97497 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97513 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97524 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97525 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97527 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97528 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97530 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97533 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97548 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97555 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97557 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97562 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97564 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97565 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97573 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97575 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97576 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97578 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97579 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97580 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97581 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97584 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97589 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97594 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97595 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97602 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97603 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97611 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97612 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97615 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97903 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97906 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97910 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97926 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97927 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97931 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97940 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97951 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97955 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97960 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97981 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97982 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97988 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-97991 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98017 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98019 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98023 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98024 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98025 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98027 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98029 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98033 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98034 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98037 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98039 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98041 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98047 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98048 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98050 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98051 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98052 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98056 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98060 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98068 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98069 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98070 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98075 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98083 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98084 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98085 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98104 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98107 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98108 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98112 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98115 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98116 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98118 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98122 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98123 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98130 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98134 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98152 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98154 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98158 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98163 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98164 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98166 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98167 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98168 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98171 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98173 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98184 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98186 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98189 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98206 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98222 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98228 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98229 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98230 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98231 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98238 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98241 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98251 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98253 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98256 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98257 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98258 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98260 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98261 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98272 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98275 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98276 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98281 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98283 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98291 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98311 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98318 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98320 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98324 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98332 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98333 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98339 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98340 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98341 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98348 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98349 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98354 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98358 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98359 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98360 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98361 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98364 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98366 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98367 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98368 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98369 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98370 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98372 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98373 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98374 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98376 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-98378 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98381 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98383 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98392 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98419 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98420 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-98439 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98440 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98441 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98442 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98446 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98454 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98456 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98457 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98459 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98462 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98464 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98479 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98487 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98490 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98491 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98503 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98515 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98524 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98526 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98532 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98548 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98561 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98567 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98568 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98570 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98572 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98573 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98580 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98586 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98588 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98589 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98590 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98591 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98599 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98601 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98606 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98624 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98625 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98626 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98632 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98634 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98635 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98641 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98642 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98649 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98651 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98652 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98689 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98699 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98701 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98702 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98704 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98706 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98707 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98708 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98709 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98712 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98719 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98730 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98733 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98734 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98735 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98737 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98738 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98739 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98741 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98742 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98752 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98754 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98763 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98776 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98788 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98792 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98794 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98797 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98799 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98800 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98803 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98804 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98813 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98823 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98824 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98827 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98829 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98836 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98837 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98846 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98858 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98861 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98862 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98863 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98869 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-98872 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98879 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98882 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98889 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98890 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-98895 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98899 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98901 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98927 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98930 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-98964 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98968 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98982 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98991 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98993 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98994 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98995 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98996 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-98999 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99002 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99011 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99012 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99013 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99014 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99015 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99016 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99017 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99018 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99027 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99032 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99039 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99053 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99054 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99056 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99078 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99083 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99094 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99099 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-99109 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99110 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99116 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99117 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99126 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99128 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99138 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99147 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99152 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99153 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99154 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99164 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99166 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99167 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99185 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99203 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99212 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99213 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99218 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99227 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99231 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99236 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99239 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99260 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99270 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99272 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99274 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99275 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99282 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99284 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99288 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99290 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99292 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99295 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99302 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99304 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99311 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99312 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99313 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-42.42 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-42.42 |
| CVE-2026-99317 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99320 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99337 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99345 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99350 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99352 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99356 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99357 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99361 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99369 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99377 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99380 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99383 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99384 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99386 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99388 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99389 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99395 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99396 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99400 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99422 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99423 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99424 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99425 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99429 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99432 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99448 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99451 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99454 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99462 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99463 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99468 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99471 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99472 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99473 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99477 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99478 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99480 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99484 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99485 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99489 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99506 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99507 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99510 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99515 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99522 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99523 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99526 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99528 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99530 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99531 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99532 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99535 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99536 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99539 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99541 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99542 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99544 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99546 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99549 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99554 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99556 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99565 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-44.44 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-44.44 |
| CVE-2026-99573 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99574 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99575 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99577 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99578 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99580 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99582 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99583 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99586 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99591 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99592 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99599 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99601 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99602 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99657 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99659 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99661 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99667 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99668 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99672 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99675 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99677 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99678 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99679 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99688 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99690 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99697 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99706 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99707 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99709 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99710 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99722 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99725 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99730 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99735 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99744 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99753 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99754 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99755 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99758 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99760 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99761 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99762 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99767 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99773 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99775 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99784 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99792 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99794 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99798 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99800 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99804 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99806 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99807 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99812 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99813 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99814 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99815 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99816 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99819 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99820 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99821 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99822 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99835 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99851 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99854 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99857 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99858 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99860 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99861 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99862 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99863 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99889 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99891 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99894 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99895 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99901 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99902 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99904 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99906 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99915 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99943 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99950 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99957 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99979 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99982 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99990 | HIGH | linux-libc-dev | 7.0.0-31.31 | not published | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | No published fix; upstream fix or remove/replace component |
| CVE-2026-99999 | HIGH | linux-libc-dev | 7.0.0-31.31 | 7.0.0-43.43 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply linux-libc-dev 7.0.0-43.43 |
| CVE-2026-84782 | HIGH | openssl-provider-legacy | 3.5.5-1ubuntu3.5 | 3.5.5-1ubuntu3.6 | not reported | U | sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4 | U/fixed: upstream image must supply openssl-provider-legacy 3.5.5-1ubuntu3.6 |

Target: `usr/bin/pebble`; type: `gobinary`; rows: 12.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-111943 | HIGH | stdlib | v1.26.5 | 1.26.10, 1.27.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.26.10, 1.27.3 |
| CVE-2026-33818 | HIGH | stdlib | v1.26.5 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-39821 | HIGH | stdlib | v1.26.5 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-46600 | HIGH | stdlib | v1.26.5 | 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56853 | HIGH | stdlib | v1.26.5 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56858 | HIGH | stdlib | v1.26.5 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56859 | HIGH | stdlib | v1.26.5 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56860 | HIGH | stdlib | v1.26.5 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56862 | HIGH | stdlib | v1.26.5 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-78667 | HIGH | stdlib | v1.26.5 | 1.26.9, 1.27.2 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-78669 | HIGH | stdlib | v1.26.5 | 1.26.9, 1.27.2 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-97031 | HIGH | stdlib | v1.26.5 | 1.26.9, 1.27.2 | not reported | U | sha256:feefe6a173bdb7374d50d062fc8edf1c351e153045a32db205b1e7af3d3df90f | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |

### supabase/postgres:17.6.1.136

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json supabase/postgres:17.6.1.136`

Exit: 0

Rows: HIGH 61; CRITICAL 1. OS: `{'Family': 'alpine', 'Name': '3.23.4'}`. Scan time: `2026-12-07T01:21:45.331043-06:00`.

Image ID: `sha256:f371b5f3f2ac0a05703f33d6e6134515fb2498cab708fb948a0aeb7481467c00`

RepoDigest(s): `supabase/postgres@sha256:f371b5f3f2ac0a05703f33d6e6134515fb2498cab708fb948a0aeb7481467c00`

Scanner diagnostics:

```text
2026-12-07T01:20:54-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:21:44-06:00	INFO	Detected OS	family="alpine" version="3.23.4"
2026-12-07T01:21:44-06:00	INFO	[alpine] Detecting vulnerabilities...	os_version="3.23" repository="3.23" pkg_num=40
2026-12-07T01:21:45-06:00	INFO	Number of language-specific files	num=3
2026-12-07T01:21:45-06:00	INFO	[cargo] Detecting vulnerabilities...
2026-12-07T01:21:45-06:00	INFO	[gobinary] Detecting vulnerabilities...
2026-12-07T01:21:45-06:00	INFO	[node-pkg] Detecting vulnerabilities...
2026-12-07T01:21:45-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
```

Target: `supabase/postgres:17.6.1.136 (alpine 3.23.4)`; type: `alpine`; rows: 38.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-111497 | CRITICAL | brotli-libs | 1.2.0-r0 | 1.2.1-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply brotli-libs 1.2.1-r0 |
| CVE-2026-140044 | HIGH | busybox | 1.37.0-r30 | 1.37.0-r31 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply busybox 1.37.0-r31 |
| CVE-2026-140044 | HIGH | busybox-binsh | 1.37.0-r30 | 1.37.0-r31 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply busybox-binsh 1.37.0-r31 |
| CVE-2026-33630 | HIGH | c-ares | 1.34.6-r0 | 1.34.8-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply c-ares 1.34.8-r0 |
| CVE-2026-11352 | HIGH | curl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.22.0-r0 |
| CVE-2026-11586 | HIGH | curl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.22.0-r0 |
| CVE-2026-12064 | HIGH | curl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.22.0-r0 |
| CVE-2026-5773 | HIGH | curl | 8.19.0-r0 | 8.20.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.20.0-r0 |
| CVE-2026-6276 | HIGH | curl | 8.19.0-r0 | 8.20.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.20.0-r0 |
| CVE-2026-8286 | HIGH | curl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.22.0-r0 |
| CVE-2026-8458 | HIGH | curl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.22.0-r0 |
| CVE-2026-8925 | HIGH | curl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.22.0-r0 |
| CVE-2026-8927 | HIGH | curl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.22.0-r0 |
| CVE-2026-92392 | HIGH | curl | 8.19.0-r0 | 8.23.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.23.0-r0 |
| CVE-2026-9547 | HIGH | curl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply curl 8.22.0-r0 |
| CVE-2026-107494 | HIGH | libcrypto3 | 3.5.6-r0 | 3.5.10-r0 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply libcrypto3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libcrypto3 | 3.5.6-r0 | 3.5.10-r0 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply libcrypto3 3.5.10-r0 |
| CVE-2026-14456 | HIGH | libcrypto3 | 3.5.6-r0 | 3.5.8-r0 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply libcrypto3 3.5.8-r0 |
| CVE-2026-45447 | HIGH | libcrypto3 | 3.5.6-r0 | 3.5.7-r0 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply libcrypto3 3.5.7-r0 |
| CVE-2026-11352 | HIGH | libcurl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.22.0-r0 |
| CVE-2026-11586 | HIGH | libcurl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.22.0-r0 |
| CVE-2026-12064 | HIGH | libcurl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.22.0-r0 |
| CVE-2026-5773 | HIGH | libcurl | 8.19.0-r0 | 8.20.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.20.0-r0 |
| CVE-2026-6276 | HIGH | libcurl | 8.19.0-r0 | 8.20.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.20.0-r0 |
| CVE-2026-8286 | HIGH | libcurl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.22.0-r0 |
| CVE-2026-8458 | HIGH | libcurl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.22.0-r0 |
| CVE-2026-8925 | HIGH | libcurl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.22.0-r0 |
| CVE-2026-8927 | HIGH | libcurl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.22.0-r0 |
| CVE-2026-92392 | HIGH | libcurl | 8.19.0-r0 | 8.23.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.23.0-r0 |
| CVE-2026-9547 | HIGH | libcurl | 8.19.0-r0 | 8.22.0-r0 | not reported | U | sha256:7afdfa7248837a46ab76a29cd28bed6c90187865f144910f67a5dcde10df7101 | U/fixed: upstream image must supply libcurl 8.22.0-r0 |
| CVE-2026-107494 | HIGH | libssl3 | 3.5.6-r0 | 3.5.10-r0 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply libssl3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libssl3 | 3.5.6-r0 | 3.5.10-r0 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply libssl3 3.5.10-r0 |
| CVE-2026-14456 | HIGH | libssl3 | 3.5.6-r0 | 3.5.8-r0 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply libssl3 3.5.8-r0 |
| CVE-2026-45447 | HIGH | libssl3 | 3.5.6-r0 | 3.5.7-r0 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply libssl3 3.5.7-r0 |
| CVE-2026-107891 | HIGH | musl | 1.2.5-r23 | 1.2.5-r24 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply musl 1.2.5-r24 |
| CVE-2026-107891 | HIGH | musl-utils | 1.2.5-r23 | 1.2.5-r24 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply musl-utils 1.2.5-r24 |
| CVE-2026-140044 | HIGH | ssl_client | 1.37.0-r30 | 1.37.0-r31 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply ssl_client 1.37.0-r31 |
| CVE-2026-85091 | HIGH | zlib | 1.3.2-r0 | 1.3.2-r1 | not reported | U | sha256:a8d26d037006414043b277ecb95287692d0960219289d9e27b0bcea0ce233b02 | U/fixed: upstream image must supply zlib 1.3.2-r1 |

Target: `Node.js`; type: `node-pkg`; rows: 0.

Target: `nix/store/ah8dsz4x71czpqiwnkysqfbb0x3xqvrm-source/Cargo.lock`; type: `cargo`; rows: 0.

Target: `usr/local/bin/gosu`; type: `gobinary`; rows: 24.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-111943 | HIGH | stdlib | v1.26.1 | 1.26.10, 1.27.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.26.10, 1.27.3 |
| CVE-2026-27145 | HIGH | stdlib | v1.26.1 | 1.25.11, 1.26.4 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.11, 1.26.4 |
| CVE-2026-32280 | HIGH | stdlib | v1.26.1 | 1.25.9, 1.26.2 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-32281 | HIGH | stdlib | v1.26.1 | 1.25.9, 1.26.2 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-32283 | HIGH | stdlib | v1.26.1 | 1.25.9, 1.26.2 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.9, 1.26.2 |
| CVE-2026-33810 | HIGH | stdlib | v1.26.1 | 1.26.2 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.26.2 |
| CVE-2026-33811 | HIGH | stdlib | v1.26.1 | 1.25.10, 1.26.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-33814 | HIGH | stdlib | v1.26.1 | 1.25.10, 1.26.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-33818 | HIGH | stdlib | v1.26.1 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-39820 | HIGH | stdlib | v1.26.1 | 1.25.10, 1.26.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-39821 | HIGH | stdlib | v1.26.1 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-39822 | HIGH | stdlib | v1.26.1 | 1.25.12, 1.26.5, 1.27.0-rc.2 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.12, 1.26.5, 1.27.0-rc.2 |
| CVE-2026-39836 | HIGH | stdlib | v1.26.1 | 1.25.10, 1.26.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-42499 | HIGH | stdlib | v1.26.1 | 1.25.10, 1.26.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.10, 1.26.3 |
| CVE-2026-42504 | HIGH | stdlib | v1.26.1 | 1.25.11, 1.26.4 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.11, 1.26.4 |
| CVE-2026-46600 | HIGH | stdlib | v1.26.1 | 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56853 | HIGH | stdlib | v1.26.1 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56858 | HIGH | stdlib | v1.26.1 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56859 | HIGH | stdlib | v1.26.1 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56860 | HIGH | stdlib | v1.26.1 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-56862 | HIGH | stdlib | v1.26.1 | 1.25.13, 1.26.6, 1.27.0-rc.3 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.25.13, 1.26.6, 1.27.0-rc.3 |
| CVE-2026-78667 | HIGH | stdlib | v1.26.1 | 1.26.9, 1.27.2 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-78669 | HIGH | stdlib | v1.26.1 | 1.26.9, 1.27.2 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |
| CVE-2026-97031 | HIGH | stdlib | v1.26.1 | 1.26.9, 1.27.2 | not reported | U | sha256:88848c1f56b6e0001b568a7f974d309a2e998f55306d0c257f96fba4c1cb7d5b | U/fixed: rebuild upstream binary using Go 1.26.9, 1.27.2 |

### brightpath-backend:selfhost

Command: `trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker --skip-db-update --skip-files '**/.env*' --ignorefile '' --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false --format json brightpath-backend:selfhost`

Exit: 0

Rows: HIGH 38; CRITICAL 0. OS: `{'Family': 'alpine', 'Name': '3.24.3'}`. Scan time: `2026-12-07T01:22:28.137816-06:00`.

Image ID: `sha256:63ede7b1c90a8247da5958a49555105bf5c7a00bb2dd179c7b1ad18fc3e35af3`

RepoDigest(s): `brightpath-backend@sha256:63ede7b1c90a8247da5958a49555105bf5c7a00bb2dd179c7b1ad18fc3e35af3`

Scanner diagnostics:

```text
2026-12-07T01:21:47-06:00	INFO	[vuln] Vulnerability scanning is enabled
2026-12-07T01:22:27-06:00	INFO	Detected OS	family="alpine" version="3.24.3"
2026-12-07T01:22:27-06:00	INFO	[alpine] Detecting vulnerabilities...	os_version="3.24" repository="3.24" pkg_num=19
2026-12-07T01:22:28-06:00	INFO	Number of language-specific files	num=1
2026-12-07T01:22:28-06:00	INFO	[node-pkg] Detecting vulnerabilities...
2026-12-07T01:22:28-06:00	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.77/guide/scanner/vulnerability#severity-selection for details.
```

Target: `brightpath-backend:selfhost (alpine 3.24.3)`; type: `alpine`; rows: 7.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-140044 | HIGH | busybox | 1.37.0-r31 | 1.37.0-r32 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply busybox 1.37.0-r32 |
| CVE-2026-140044 | HIGH | busybox-binsh | 1.37.0-r31 | 1.37.0-r32 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply busybox-binsh 1.37.0-r32 |
| CVE-2026-107494 | HIGH | libcrypto3 | 3.5.9-r0 | 3.5.10-r0 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply libcrypto3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libcrypto3 | 3.5.9-r0 | 3.5.9-r2 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply libcrypto3 3.5.9-r2 |
| CVE-2026-107494 | HIGH | libssl3 | 3.5.9-r0 | 3.5.10-r0 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply libssl3 3.5.10-r0 |
| CVE-2026-124709 | HIGH | libssl3 | 3.5.9-r0 | 3.5.9-r2 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply libssl3 3.5.9-r2 |
| CVE-2026-140044 | HIGH | ssl_client | 1.37.0-r31 | 1.37.0-r32 | not reported | B | sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b | B/fixed: base/npm must supply ssl_client 1.37.0-r32 |

Target: `Node.js`; type: `node-pkg`; rows: 31.

| Advisory | Severity | Package | Installed | Fixed (verbatim alternatives) | Package path | Origin | Layer DiffID | Smallest proposed removal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CVE-2026-102276 | HIGH | brace-expansion | 5.0.9 | 5.0.10, 3.0.7, 2.1.5, 1.1.19 | usr/local/lib/node_modules/npm/node_modules/brace-expansion/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply brace-expansion 5.0.10, 3.0.7, 2.1.5, 1.1.19 |
| CVE-2026-102278 | HIGH | brace-expansion | 5.0.9 | 5.0.11, 3.0.8, 2.1.6, 1.1.20 | usr/local/lib/node_modules/npm/node_modules/brace-expansion/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply brace-expansion 5.0.11, 3.0.8, 2.1.6, 1.1.20 |
| CVE-2026-137197 | HIGH | cross-spawn | 7.1.0 | 7.1.1, 6.0.8 | app/node_modules/cross-spawn/package.json | O | sha256:e1ba29fa0d0642826d317bcf589f5d69f6e17bbb6c204560ec600c50baf6dedb | O/fixed: resolve cross-spawn to 7.1.1, 6.0.8 |
| CVE-2026-144292 | HIGH | dompurify | 3.4.17 | 3.5.0 | app/node_modules/dompurify/package.json | O | sha256:e1ba29fa0d0642826d317bcf589f5d69f6e17bbb6c204560ec600c50baf6dedb | O/fixed: resolve dompurify to 3.5.0 |
| CVE-2026-140229 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140230 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140231 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140234 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140235 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140236 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140238 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140239 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140240 | HIGH | tar | 7.5.22 | 8.0.2 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.2 |
| CVE-2026-140241 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140242 | HIGH | tar | 7.5.22 | 7.5.24 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 7.5.24 |
| CVE-2026-140244 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140245 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140246 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140247 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140248 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140249 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140250 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140251 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-140252 | HIGH | tar | 7.5.22 | 8.0.0 | usr/local/lib/node_modules/npm/node_modules/tar/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply tar 8.0.0 |
| CVE-2026-109383 | HIGH | undici | 6.28.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply undici 6.29.1, 7.30.1, 8.12.2 |
| CVE-2026-109869 | HIGH | undici | 6.28.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply undici 6.29.1, 7.30.1, 8.12.2 |
| CVE-2026-19534 | HIGH | undici | 6.28.0 | 6.28.1, 7.29.1, 8.10.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply undici 6.28.1, 7.29.1, 8.10.2 |
| CVE-2026-87018 | HIGH | undici | 6.28.0 | 6.29.1, 7.30.1, 8.12.2 | usr/local/lib/node_modules/npm/node_modules/undici/package.json | B | sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2 | B/fixed: base/npm must supply undici 6.29.1, 7.30.1, 8.12.2 |
| CVE-2026-140000 | HIGH | websocket-driver | 0.8.1 | 0.8.2 | app/node_modules/websocket-driver/package.json | O | sha256:e1ba29fa0d0642826d317bcf589f5d69f6e17bbb6c204560ec600c50baf6dedb | O/fixed: resolve websocket-driver to 0.8.2 |
| CVE-2026-144302 | HIGH | websocket-driver | 0.8.1 | 0.8.3 | app/node_modules/websocket-driver/package.json | O | sha256:e1ba29fa0d0642826d317bcf589f5d69f6e17bbb6c204560ec600c50baf6dedb | O/fixed: resolve websocket-driver to 0.8.3 |
| CVE-2026-144303 | HIGH | websocket-driver | 0.8.1 | 0.8.3 | app/node_modules/websocket-driver/package.json | O | sha256:e1ba29fa0d0642826d317bcf589f5d69f6e17bbb6c204560ec600c50baf6dedb | O/fixed: resolve websocket-driver to 0.8.3 |

## Fresh-DB configuration rerun: invocation completed, coverage NOT RUN

Command (exit 0):

```sh
trivy config --severity HIGH,CRITICAL --skip-files '**/.env*' --ignorefile '' --disable-telemetry --include-non-failures --format json deploy/
```

Exact diagnostics:

```text
2026-12-07T01:23:11-06:00	INFO	[misconfig] Misconfiguration scanning is enabled
2026-12-07T01:23:11-06:00	INFO	[checks-client] Using existing checks from cache	path="/Users/milto/Library/Caches/trivy/policy/content"
2026-12-07T01:23:23-06:00	INFO	Detected config files	num=0
```

Returned JSON (no `Results` member):

```json
{
  "SchemaVersion": 2,
  "Trivy": { "Version": "0.77.0" },
  "ReportID": "01a24f62-c7a6-72f1-a808-85ab207ce877",
  "CreatedAt": "2026-12-07T01:23:23.430198-06:00",
  "ArtifactName": "deploy",
  "ArtifactType": "filesystem"
}
```

This is NOT a passing Compose security assessment. `trivy config --help` lists the default scanners as `azure-arm,cloudformation,dockerfile,helm,kubernetes,terraform,terraformplan-json,terraformplan-snapshot,ansible`; Compose is not in that list. The fresh vulnerability DB does not provide configuration rules: the invocation used the existing check bundle identified above. No supported files were recognized under `deploy/`. A separately authorized Compose-aware assessment is owed; rendering with real environment files was not attempted.

## Ordered fix list (proposals only; no fixes applied)

Ordering combines service exposure and package severity, not just the raw row count. No exploitability, reachability, replacement-image availability or live remediation is established by this scan.

1. Caddy reverse proxy: update the upstream image at `deploy/selfhost/docker-compose.yml:407` to a compatible release that closes all 112 listed rows. Critical components include `libcrypto3`/`libssl3` 3.5.5-r0 (critical advisory fix 3.5.6-r0), `github.com/smallstep/certificates` v0.28.4 (critical fixes 0.29.0 and 0.30.0), `google.golang.org/grpc` v1.73.0 (1.79.3), and Go stdlib v1.25.0 (critical fixed alternatives 1.24.13, 1.25.7, 1.26.0-rc.3). These are individual advisory floors, not a claim that those versions close the other HIGH rows; satisfy every matching row below. Rebuild the upstream binary with a stable supported Go toolchain satisfying all stdlib advisories. `github.com/go-jose/go-jose/v3` has a HIGH row with no published fix: obtain a supported replacement/fix rather than suppressing it.

2. Storage API: update the upstream image at `docker-compose.yml:144`. Its bundled `cross-spawn` 7.0.6 has a CRITICAL advisory fixed in 7.1.0 / 6.0.7 and a newer HIGH advisory whose 7.x fix is 7.1.1; select a build reaching 7.1.1 on that branch, not merely 7.1.0. Close the remaining Node/Alpine rows as well. This package is in the upstream service image, not our backend dependency layer; changing BrightPath's root override alone will not remove it.

3. PostgREST: investigate and trim the upstream runtime image at `docker-compose.yml:116` before treating 1502 scanner rows as 1502 exploitable service flaws. The repeat scan confirmed `linux-libc-dev` 7.0.0-31.31 accounts for 1485 rows, all 91 CRITICAL rows, and 407 rows without a published fix (376 HIGH / 31 CRITICAL). Its reported DiffID is `sha256:fc85998c99e631f5539dd4d7187b583f2639e64bad1b3f3fb520f1b4db2266a4`. The smallest candidate removal is an upstream runtime image without unnecessary development headers, after verifying runtime dependencies; otherwise select an Ubuntu package build meeting every available per-row fix and retain the unresolved rows. Header advisories do not establish host-kernel vulnerability or runtime reachability. Also update apt/libapt, OpenSSL packages and the Go-built `/usr/bin/pebble` component according to their rows. No claim is made about why this local image includes these components.

4. Other upstream CRITICAL packages: update Meilisearch (`docker-compose.staging.yml:45`) and Mailpit (`:142`) images to supported bases; Trivy flags their Alpine 3.20.6 / 3.21.0 bases EOSL. Both include OpenSSL CRITICAL findings (`libcrypto3`/`libssl3` critical fixed version 3.3.7-r0); Mailpit also needs a rebuilt Go binary. These individual floors do not substitute for meeting all HIGH rows. Update Postgres (`docker-compose.yml:28`) for `brotli-libs` 1.2.0-r0 → 1.2.1-r0 plus all other listed packages and its `gosu` Go toolchain. Database-image rollout, backup compatibility and any deployment are outside this triage authorization.

5. BrightPath's own backend layer: for both local backend images, update the backend npm production resolution of `cross-spawn` 7.1.0 → 7.1.1 (`CVE-2026-137197`). The additional, non-running `selfhost` image also contains `dompurify` 3.4.17 → at least 3.5.0 and `websocket-driver` 0.8.1 → 0.8.3 (the latter closes all three listed advisories, not just the one fixed at 0.8.2). Use `backend/package.json` / `backend/package-lock.json` and rebuild under separate authorization; do not assume a current root pnpm override changes already built image bytes. The running staging image's `/app` tree reports only the cross-spawn row, so do not transfer the other alias's findings to it.

6. Backend inherited base/global npm layer: consistently refresh all `node:24.22.1-alpine` FROM references at `backend/Dockerfile.selfhost:13,30,37` to a compatible base providing the listed BusyBox/OpenSSL fixes and patched global npm dependencies. Both backend images share the reported affected base DiffIDs `sha256:687240e91b4b40e423ae7d290c39e0587e379e49eb1dd56ae2d6d0bacedcefe2` and `sha256:a278e6f39431cd0ed74238a3d377893ad0d905d68b676bf9a65529080669756b`. Global npm's `brace-expansion`, `tar` and `undici` are separate from `/app/node_modules`; changing application dependencies does not fix them. Respect every per-row fixed version and branch compatibility; where fixing tar crosses a major version, validate the npm distribution instead of blindly overriding it. A precise replacement base digest is NOT verified by this triage.

7. Remaining upstream HIGH findings: refresh GoTrue (`docker-compose.yml:69`) for Alpine/Go findings; `github.com/jackc/pgproto3/v2` has no published fix in this snapshot, requiring an upstream fixed/replacement component. Refresh Envoy at both tag-only line 191 and digest-pinned line 344 for `apt` / `libapt-pkg6.0` 2.4.14 → 2.4.15ubuntu0.1. When updating Envoy, update and verify the digest rather than leaving the old immutable reference active. Finish the remaining HIGH packages in all per-image tables; no blanket base-only update can fix the embedded Go/npm trees.

8. Verification closure: re-scan every replacement image by its admitted immutable identity with a current advisory DB; compare image IDs to the actual running containers after a separately authorized rollout. Add a Compose-aware configuration assessment, and scan the presently absent Edge Runtime and cloudflared images if those profiles will be enabled. Do not close F02 or claim clean configuration merely because this report exists. Tracker and historical scanner evidence remain unchanged.

Paths without a directory prefix in this list are under `deploy/selfhost/`.

## NOT RUN / remaining evidence gaps

| Target/check | State | Exact observation / boundary |
| --- | --- | --- |
| supabase/edge-runtime:v1.77.9@sha256:6b850a2ccf0bf50ecac9accff8098095cd191c389c2a53c59b857aa0f53a8343 | NOT RUN: not local | `docker image inspect --format '{{.Id}}'` on that exact reference exited 1: `Error response from daemon: No such image: supabase/edge-runtime:v1.77.9@sha256:6b850a2ccf0bf50ecac9accff8098095cd191c389c2a53c59b857aa0f53a8343`. Source lines 361 and 389. No pull attempted. |
| cloudflare/cloudflared:2026.2.0 | NOT RUN: not local | `docker image inspect --format '{{.Id}}' cloudflare/cloudflared:2026.2.0` exited 1: `Error response from daemon: No such image: cloudflare/cloudflared:2026.2.0`. Source line 424. No pull attempted. |
| Compose configuration security coverage | NOT RUN: no supported targets detected | Configuration command exited 0 but emitted `Detected config files` with `num=0`; its JSON has no Results. This is not a clean scan. |
| Independent backend base-image chain match | NOT RUN: no local base image | `docker image ls --format '{{.Repository}}:{{.Tag}}\t{{.ID}}' --filter 'reference=node*'` produced no image rows. Base-origin assignments use package type/path, shared reported DiffIDs and Dockerfile COPY/FROM lines, not an independently verified base chain. |
| Replacement-image selection, exploitability/reachability, remediation and post-rollout verification | NOT RUN: triage-only scope | No product code/configuration changed; no containers started, stopped, rebuilt or pulled; no rollout, migration or provider access performed. Proposed versions are scanner advisory fixes, not proven replacement artifacts. |
| Product test/lint/build suites | NOT RUN: evidence-only change | No product implementation was changed. No product correctness or canonical release gate is claimed. |

No sandbox refusal occurred: Docker and Trivy were reachable and the advisory DB refresh exited 0. The initial cache-lock error was recorded and followed by a sequential successful backend rerun; it is not silently counted as a successful scan. The absent-image errors are ordinary local inventory results, not evidence that a sandbox denied the scanner.

## Identity and verification notes

After scanning, `docker inspect --type container --format '{{.Name}} {{.Config.Image}} {{.Image}}'` on the nine named staging containers returned exactly the image identities recorded above; the additional Compose backend alias has identity `sha256:63ede7b1c90a8247da5958a49555105bf5c7a00bb2dd179c7b1ad18fc3e35af3`. `trivy --version` after the scans still reported the same vulnerability DB UpdatedAt, NextUpdate, DownloadedAt and check-bundle digest. All nine running-image references were `linux/arm64` in the initial image inventory; the extra backend alias's architecture was not part of that initial inventory.

The large PostgREST result was repeated with the exact image command in its section; it again exited 0 with HIGH 1411 / CRITICAL 91 / total 1502. The repetition supports reproducibility, not reachability or a false-positive dismissal. All 1926 detailed rows are retained, including unfixed header advisories.

Only this evidence document is the intended tracked change. The final session report separately records the actual structural verification and commit outputs; this document does not pre-claim those future results.

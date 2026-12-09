# F02 image pins — 2026-12-07

Status: PARTIAL. The five original backend application-layer Trivy rows are absent
from a real rebuilt image. Upstream deployment inputs are now immutable, but
upstream service-version remediation, minimum compatible fixed revision selection
and the dependency security gate remain OPEN. This is not release approval,
code convergence or live remediation. Partial upstream reductions below were
investigated, NOT applied or counted as fixes.

## Scope and source binding

- Worker task: `20261207-225216-codex-gate-def-f02-image-pins-b-c2`.
- Checkout `744c0648c6`; current branch
  `fix/def-f02-selfhost-image-pins-20261207`; initial status was clean.
- Source triage read in full: 2439 lines, all 1926 vulnerability rows parsed:
  `/Users/milto/Projects/BrightPath-runtime/work/w-def-f02-trivy-images-1206/docs/evidence/defense-f02-trivy-images-20261206.md`.
  SHA-256: `5e802ab7ed27ba86a469e83edc0e8dda2d3f490faeae526764b0d993e1d2044b`.
- Outcome: remove fixed HIGH/CRITICAL findings without major upgrades,
  unofficial replacements, finding suppression or a deployment. Remaining rows,
  missing scan coverage, an uncovered audit finding or unverified minimum and
  compatibility falsify completion; the work is explicitly partial.
- Changed boundary: dependency/lock resolution, digest inputs, offline source
  contracts and evidence. No API, migration or lifecycle state changed. Existing
  staging projects, containers, volumes and production services were not operated
  on. Docker operations were exact candidate pulls, isolated builds and the
  regression runner's own network-isolated Caddy probes.
- Recovery: reverse input changes through a later reviewed change; no live state
  needs reversing. Any future database-image upgrade still needs independent
  owner backup/restore and compatibility evidence. No rollout was attempted.

## Own layer first: five original rows

| Advisory | Historical image package | Listed compatible fix | Final npm lock |
| --- | --- | --- | --- |
| CVE-2026-137197 | cross-spawn 7.1.0 | 7.1.1 on 7.x | 7.1.1 |
| CVE-2026-144292 | dompurify 3.4.17 | 3.5.0 | 3.5.1 |
| CVE-2026-140000 | websocket-driver 0.8.1 | 0.8.2 | 0.8.3 |
| CVE-2026-144302 | websocket-driver 0.8.1 | 0.8.3 | 0.8.3 |
| CVE-2026-144303 | websocket-driver 0.8.1 | 0.8.3 | 0.8.3 |

cross-spawn is bumped in both override contracts and regenerated locks to the
smallest listed compatible 7.x fix. dompurify 3.5.1 and websocket-driver 0.8.3
were ALREADY in both current manifests and the npm lock: they were retained,
not downgraded or needlessly bumped. The historical image's older versions were
stale built bytes. The new image exercises the current fixed production lock.

Actual regeneration commands:

```sh
pnpm install --lockfile-only --prefer-offline --ignore-scripts
# backend/ working directory:
npm install --package-lock-only --ignore-scripts
# repository root:
git diff --numstat -- backend/package-lock.json
git diff -- backend/package-lock.json
```

`pnpm --version` returned `9.15.4`; `npm --version` returned `12.2.3`.
`git diff --numstat -- backend/package-lock.json` returned
`3	3	backend/package-lock.json`. A programmatic comparison against the HEAD
npm lock confirmed:

    PASS npm lockfileVersion=3; only node_modules/cross-spawn version/resolved/integrity changed
    cross-spawn=7.1.1
    dompurify=3.5.1
    websocket-driver=0.8.3

No npm-lock fallback was needed. The pnpm diff likewise changes only that
package's override, resolution and graph edges. pnpm reported deprecated
packages and the existing @swc/cli/chokidar peer mismatch; no suppression was
added. The host runs Node 26.14.0, not CI's Node 24.21.0; the actual backend
image uses the declared Node 24 base, not the host runtime.

## Registry and scan method

`python3 scripts/def-f02-registry-probe.py <official-repository> --after <old-tag>
--major <major>` reads anonymous public Docker Hub tags, with pagination.
`--tag <tag>` resolves the official index and platform digests. It reads no
Docker credential file and only visits auth.docker.io/registry-1.docker.io.
Every pinned upstream index exposes linux/arm64. Package-manager regeneration,
audit and SBOM operations are the separately requested dependency commands.

`python3 scripts/def-f02-scan-candidate.py <repository:tag> "$F02_WORK"` pulls
exactly that candidate plus its resolved index digest for linux/arm64, never
runs the candidate, then executes the source triage's vulnerability invocation:

```sh
trivy image --scanners vuln --severity HIGH,CRITICAL --image-src docker   --skip-db-update --skip-files '**/.env*' --ignorefile ''   --disable-telemetry --parallel 2 --no-progress --list-all-pkgs=false   --format json '<exact-image-reference>'
```

All completed scan invocations returned zero: scanner completion, NOT absence
of findings. Unfixed vulnerabilities remain included. Trivy 0.77.0 and the
source advisory snapshot were retained; `trivy --version` still returned:

    UpdatedAt: 2026-12-07 01:06:13.139285824 +0000 UTC
    NextUpdate: 2026-12-08 01:06:13.139285603 +0000 UTC
    DownloadedAt: 2026-12-07 07:13:46.705005 +0000 UTC

The adjacent `.scans.json` durably preserves all 35 completed runs: exact
identity, time/version, original report SHA-256, OS diagnostics, counts and
EVERY advisory/package/installed/fixed/path row. Image environment/configuration
is excluded. Raw temporary reports are at
`/Users/milto/.hermes/cache/scratch/bp-f02-image-pins.2Q9g0r/`; they may be pruned,
so the committed projection does not depend on their retention.

### Rejected apparent Node 24.23.0 reduction

The first built candidate used Node 24.23.0-alpine and returned 20 HIGH / 0
CRITICAL. Reading stderr exposed incomplete Alpine 3.25 coverage:

    WARN This OS version is not on the EOL list family="alpine" version="3.25"
    INFO [alpine] Detecting vulnerabilities... os_version="3.25" repository="" pkg_num=19

Exact timestamped diagnostics are in the receipt. Both that base and the first
backend build are marked `os_coverage: incomplete`; the apparent reduction is
NOT accepted as 13 OS fixes. The Dockerfile and its test were corrected back to
immutable Node 24.22.1, then the FINAL image was rebuilt and rescanned with
Alpine 3.24 coverage. Newer exact patch candidates 24.22.2 and 24.22.3 both
retain 33 HIGH / 0 CRITICAL. No improved base is claimed.

## Before / after: actual selected inputs

Counts are advisory/package/location rows, not unique CVEs. Before is the bound
source triage, after is this session. Third-party service versions are retained;
digest-only pinning is NOT vulnerability remediation. The backend after is a
new build of Compose's recipe, not the running staging backend label.
`brightpath-backend:selfhost-b-20261127` was not rebuilt or re-labelled.
Edge Runtime/cloudflared were previously NOT RUN, never zero-before.

| Input / final build | Before HIGH | Before CRITICAL | After HIGH | After CRITICAL |
| --- | --- | --- | --- | --- |
| `caddy:2.10.2-alpine` | 106 | 6 | 106 | 6 |
| `axllent/mailpit:v1.21` | 81 | 3 | 81 | 3 |
| `getmeili/meilisearch:v1.15` | 17 | 2 | 17 | 2 |
| `envoyproxy/envoy:v1.39.6` | 2 | 0 | 2 | 0 |
| `supabase/storage-api:v1.89.12` | 50 | 1 | 50 | 1 |
| `supabase/gotrue:v2.197.0` | 22 | 0 | 22 | 0 |
| `postgrest/postgrest:v14.18` | 1411 | 91 | 1411 | 91 |
| `supabase/postgres:17.6.1.136` | 61 | 1 | 61 | 1 |
| `brightpath-backend:f02-image-pins-20261207-final` | 38 | 0 | 33 | 0 |
| `supabase/edge-runtime:v1.77.9` | NOT RUN | NOT RUN | 24 | 1 |
| `cloudflare/cloudflared:2026.2.0` | NOT RUN | NOT RUN | 61 | 2 |

All upstream Compose references and all three external backend FROM inputs are
now digest pinned. Already-pinned Edge Runtime and loopback Envoy identities
are preserved; gateway/loopback Envoy agree. The one non-upstream exception is
`brightpath-backend:selfhost`: a local build label, not a published registry
artifact. Registry pinning it needs a publication workflow, not an invented
remote digest. Its separately built and tested identity is below. No push ran.

Actual final build/scan commands:

```sh
docker build --platform linux/arm64 --progress plain   -f backend/Dockerfile.selfhost   -t brightpath-backend:f02-image-pins-20261207-final backend
python3 scripts/def-f02-scan-candidate.py   brightpath-backend:f02-image-pins-20261207-final "$F02_WORK" --local
```

The final Docker build exited zero. Its production Nest build emitted:

    PASS: backend build artifact is complete (7801 source modules, 7801 emitted modules, 28473 local edges)
    PASS: operation catalogue matches the built artifact (sha256:1c8499180c1024a6fd9ad805b38ae8c5a5bd77d51f69ec9660fcd5ef3a0990e0 count=3317 built_routes=2908 withheld=325); receipt dist/operation-catalogue.build.json

Final image ID:
`sha256:35afd250a7a274c09173932ca14ee88655abd32e27dd5e54ce61711467814092`;
linux/arm64, USER=node. Its 33 HIGH rows are inherited: BusyBox variants 3,
OpenSSL variants 4, global npm brace-expansion 2, tar 20, undici 4. This Trivy
snapshot reports no rows under `app/node_modules/`. That does NOT mean no npm
advisory exists: the live audit below detects the separate newer unzipper issue.

## Candidate investigation: not applied upgrades

No newer v14 PostgREST tag was returned; v16 exists but crosses the prohibited
major boundary. Newer exact Node 24 Alpine patches observed were 24.22.2,
24.22.3 and 24.23.0. Newer GoTrue tags were v2.198.0/v2.199.0; newer Envoy tags
were v1.40.0/v1.40.1/v1.40.2. Latest stable same-major tags and the additional
specific candidates below were scanned. This is NOT an exhaustive scan of all
older tags and is NOT proof that no unscanned tag could be fixed. No smallest
fully fixed compatible service revision was established; step 2 is incomplete,
not silently replaced with “use latest”.

| Exact scanned input or candidate | HIGH | CRITICAL | OS coverage |
| --- | --- | --- | --- |
| `axllent/mailpit:v1.21@sha256:81370195cd4a0eab9604d17c2617a7525b0486f9365555253b6c5376c6350f1a` | 81 | 3 | detected |
| `axllent/mailpit:v1.34.0@sha256:23a2ef85bc50853ab3093645d1d64679afd8887e89da5e48a88940c172591a4e` | 7 | 0 | detected |
| `axllent/mailpit:v1.34.1@sha256:1c0beb8db617aa61841cfcbb166529a6c246f606059038e3b0bf08d609fbfb3d` | 7 | 0 | detected |
| `brightpath-backend:f02-image-pins-20261207` | 20 | 0 | incomplete |
| `caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d` | 106 | 6 | detected |
| `caddy:2.11.4-alpine@sha256:6aeddd44c3078b0f9a35206472a11420648a79c184603ef95957d0a20044cb2b` | 40 | 1 | detected |
| `caddy:2.11.8-alpine@sha256:f6228111e5fafa1a5238258d0858e103f10599b8d1659a146e7726681a002bb9` | 10 | 0 | detected |
| `caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0` | 9 | 0 | detected |
| `cloudflare/cloudflared:2026.11.2@sha256:55c7e3e8d89d5e8d20b75a82f3602cbf98e06db406e73e282073cfdc5a9a3af6` | 3 | 0 | detected |
| `cloudflare/cloudflared:2026.12.0@sha256:cfe98613e211b393c5dd7dfd7adc4d302a16d87d7601b5f193edf343cc1e0254` | 2 | 0 | detected |
| `cloudflare/cloudflared:2026.2.0@sha256:404528c1cd63c3eb882c257ae524919e4376115e6fe57befca8d603656a91a4c` | 61 | 2 | detected |
| `envoyproxy/envoy:v1.39.6@sha256:1fde8efee875e4e4f6a39a90fe49d9338e1caacce5762034ef9fb4bbb9ad6aed` | 2 | 0 | detected |
| `envoyproxy/envoy:v1.40.0@sha256:459f2a6404c340fe6afccd69d85527012d47f3c036765493e6f8f3113fa384de` | 2 | 0 | detected |
| `envoyproxy/envoy:v1.40.2@sha256:8de97e654644827d62afdbf7e1d3dc9fee01a8690d410dd1c63a30dc6b6cecbb` | 2 | 0 | detected |
| `getmeili/meilisearch:v1.15@sha256:fe500cf9cca05cb9f027981583f28eccf17d35d94499c1f8b7b844e7418152fc` | 17 | 2 | detected |
| `getmeili/meilisearch:v1.59.0@sha256:159db8c7967f7443f7f4b73fe0382e31cbdc27727641d9867d246c71685ad0e5` | 5 | 0 | detected |
| `getmeili/meilisearch:v1.60.0@sha256:baad19324a589607f2d3782923ebbfecc20c1fd57e09a2491234256d35f269c3` | 3 | 0 | detected |
| `node:24.22.1-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53` | 33 | 0 | detected |
| `node:24.22.2-alpine@sha256:a34ab6d7f6f4813f4d0c5469d74685604b962fbdbf5793a7bc7b4998ecb867c8` | 33 | 0 | detected |
| `node:24.22.3-alpine@sha256:116b800c3754b440ee0aa3ed2f20f5bf3d99a554bfd9adeea09ea8017f6e85f5` | 33 | 0 | detected |
| `node:24.23.0-alpine@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54` | 20 | 0 | incomplete |
| `postgrest/postgrest:v14.18@sha256:c7cd7e265a85b05248abf53f4473fcec7e327c282d0bd0cf60f1551996d09fcf` | 1411 | 91 | detected |
| `supabase/edge-runtime:v1.77.9@sha256:6b850a2ccf0bf50ecac9accff8098095cd191c389c2a53c59b857aa0f53a8343` | 24 | 1 | detected |
| `supabase/edge-runtime:v1.78.0@sha256:0d21a556a2bf1c090d4558f3fcf2897b93de46036f0e8a973444c614ecca2d91` | 24 | 1 | detected |
| `supabase/edge-runtime:v1.81.0@sha256:983aae7961cf5bded37453013831f4764cd00c91c3cde2eb330b8287fa6f7cc3` | 22 | 1 | detected |
| `supabase/gotrue:v2.197.0@sha256:1736a63078f5922b198c4cbe50f80ab9a2d3b54fe8b7b6cfb2e9dc5dbbc12c6b` | 22 | 0 | detected |
| `supabase/gotrue:v2.198.0@sha256:ba8c0c82c574756c835c696df2a2c698020cc408a42034013d3712e34de7964d` | 11 | 0 | detected |
| `supabase/gotrue:v2.199.0@sha256:85c8323c05854ba911a8b2968c513e7e1b4cf7ebf75a30124ae923e7127cf01f` | 10 | 0 | detected |
| `supabase/postgres:17.12.0.006@sha256:1fe65f6411963e7aee04b9bbf4dbec784879cf179e447ca54b040454bb01e6a7` | 7 | 0 | detected |
| `supabase/postgres:17.6.1.136@sha256:f371b5f3f2ac0a05703f33d6e6134515fb2498cab708fb948a0aeb7481467c00` | 61 | 1 | detected |
| `supabase/postgres:17.6.1.138@sha256:4abd7d09f604d93881970ace97f83dbdac5871889f9a7bcc19162907834e4d74` | 61 | 1 | detected |
| `supabase/storage-api:v1.104.7@sha256:51f3902dd01c770da13f31bd9f411c8d8b9a5618e3e16d7e4165b02d6b455c8a` | 44 | 1 | detected |
| `supabase/storage-api:v1.89.12@sha256:8526956cb462e9f7d392e9848ec77133b2769982ed614e9753cc687e8e4339a6` | 50 | 1 | detected |
| `supabase/storage-api:v1.89.13@sha256:5751f8a1536dca1eecf4b0832bd4696adc18b144ed958002b1363d9bcbffe346` | 50 | 1 | detected |
| `brightpath-backend:f02-image-pins-20261207-final` | 33 | 0 | detected |

## Dated owner exception / unfinished-work list — 2026-12-07

Owner: CTO / self-host dependency owner. These are OPEN documentary findings,
NOT risk acceptance, ignore entries or live exception-register entries. Retained
findings and exact fixed-version alternatives remain in the JSON receipt.
Partial service upgrades are available but not admitted; their minimum and
compatibility validation remain unfinished rather than being claimed complete.

| Boundary | Remaining evidence and reason | Required owner follow-through |
| --- | --- | --- |
| Backend base | 24.22.1/24.22.2/24.22.3 retain 33 HIGH. 24.23.0 lacks bound Alpine OS coverage. | Fixed upstream bytes with supported scan coverage, or independently establish package coverage before admitting 24.23.0. |
| Backend global npm tar | 20 HIGH at 7.5.22. One row lists 7.5.24; the others require 8.0.0 / 8.0.2. | No tar major override applied. Obtain a supported upstream npm/Node distribution; application overrides cannot fix global npm. |
| Caddy | Latest 2.11.9-alpine retains 9 HIGH: BusyBox/OpenSSL, x/net 0.60.0 needing 0.62.0, go-jose/v3 without published fix. 2.11.8 retains 10; 2.11.4 is 40/1. | Minimum compatible fully fixed image not verified. Partial reductions available, not applied; current input stays 106/6. |
| Mailpit | v1.34.0/v1.34.1 retain 7 HIGH BusyBox/OpenSSL. | Upstream rebuilt packages and minimum compatibility remain open; current input stays 81/3, old Alpine EOSL. |
| Meilisearch | v1.60.0 retains 3 HIGH BusyBox; v1.59.0 retains 5 with OpenSSL. | Minimum compatible upgrade/index path and upstream BusyBox fix remain open; current input stays 17/2, EOSL. |
| Envoy, both consumers | v1.40.0/v1.40.2 retain apt/libapt 2.4.14 needing 2.4.15ubuntu0.1; same 2 HIGH as v1.39.6. | No fixed candidate verified; keep both consumers on the same immutable identity until upstream rebuilt bytes are available. |
| Storage API | Latest v1.104.7 is 44/1, including app cross-spawn 7.0.6 needing 7.1.1 and global npm tar. v1.89.13 stays 50/1. | Upstream dependency/base rebuild and minimum compatibility remain open; BrightPath overrides cannot patch the third-party image. |
| GoTrue | Latest v2.199.0 retains 10 HIGH, including BusyBox/OpenSSL, go-jose/v4 needing 4.1.6, x/net needing 0.62.0, pgproto3/v2 without published fix. | Upstream fixes/replacement components and minimum compatibility remain open; current input stays 22/0. |
| PostgREST | No newer v14; v16 is a major upgrade. v14.18 stays 1411/91; 376 HIGH / 31 CRITICAL rows have no published fix. | Upstream v14 runtime/header cleanup or separately approved major work. Development-header findings do not establish exploitable host-kernel exposure. |
| Supabase Postgres | Latest 17.12.0.006 retains 7 HIGH BusyBox/OpenSSL. 17.6.1.138 stays 61/1. | Upstream rebuild, minimum compatibility, independent backup/restore evidence; current input stays 61/1. |
| Edge Runtime | Old v1.77.9 now measures 24/1. Latest v1.81.0 is 22/1: 16 HIGH and 1 CRITICAL have no published fix. Critical CVE-2023-45853 is zlib1g. Other package fixes exist but are not bundled. | Upstream fixes and minimum compatibility remain open. Now scannable, not an absent-image exception. |
| cloudflared | Old 2026.2.0 now measures 61/2. Latest 2026.12.0 retains 2 HIGH libssl3t64, 3.5.9-1~deb13u1 needing 3.5.10-1~deb13u1. 2026.11.2 retains 3 HIGH. | Upstream rebuilt image and minimum compatibility remain open; no zero-before or major/year jump claimed. |
| New dependency gate finding | `supply-chain-exceptions: FAIL FINDING_ABOVE_THRESHOLD pnpm-audit:GHSA-2756-j7rr-9464` — unzipper 0.10.14 via exceljs, backend and portal. Audit patched range >=0.12.4; registry lookup returned 0.12.4. | New advisory outside the five source rows. Pre-1.0 minor/dependency-graph compatibility change not silently added to the narrow original bump; coordinate validated unzipper/ExcelJS fix. No ignore added; HIGH gate fails. |
| Canonical config scanner | `FAIL: trivy 0.77.0 found; the gate is pinned to 0.71.2.` | Supply the required scanner without weakening its pin. Source-triage image scanner 0.77.0 does not establish gate [81] PASS. |

## Verification actually run

After rejecting the Alpine 3.25 candidate, the final tree ran:

```sh
node --test --test-concurrency=3   deploy/selfhost/tests/image-pins.test.mjs   deploy/selfhost/tests/backend-env-passthrough.test.mjs   deploy/selfhost/tests/crontab-example.test.mjs   deploy/selfhost/tests/edge-functions-profile.test.mjs   deploy/selfhost/tests/envoy-query-apikey.test.mjs   deploy/selfhost/tests/release-authority-preflight.test.mjs   deploy/selfhost/tests/staging-release-root.test.mjs   deploy/selfhost/tests/synthetic-seed.test.mjs   deploy/selfhost/tests/seed/e2e-principals-p7-seed.test.mjs
```

Output: `tests 77`, `pass 77`, `fail 0`, `skipped 0`. P7 migration replay is
in-process PGlite, not shared Supabase. Real backup-restore testing was excluded
because it discovers an existing stack and creates databases inside it.

The shell runner returned `regression: 35 passed, 0 failed` on the explicit
non-stack selection below. It accepts the space-separated list as one argument:

```
test_b1_access_log_drops_query test_b1_runtime_log_has_no_token
test_b1_runtime_headers_have_no_token test_b2_filled_templates_ignored
test_b3_postgrest_not_public test_b4_offsite_targets_enforced test_b5_images_pinned
test_l1_failed_encryption_publishes_nothing test_l1_success_publishes_verified_archive
test_l2_signup_disabled_by_default test_l3_db_isolated_from_edge test_l4_secrets_not_on_argv
test_drill_removal_failure_surfaces test_restore_skips_image_extensions_schema
test_cleanup_rmdir_guarded test_caddy_postgrest_comment_matches_gap test_static_shell
test_gotrue_issuer_matches_backend test_snapshot_failure_publishes_nothing
test_manifest_matches_dump_snapshot test_crontab_example_contract test_synthetic_seed_contract
test_p7_fixtures_idempotent test_envoy_query_apikey_linear test_nightly_keeps_newest_seven
test_nightly_failure_is_loud_and_prunes_nothing test_nightly_rejects_bad_keep
test_nightly_retention_outlives_age_prune test_nightly_crontab_example
test_backup_reaches_db_without_a_host_name test_dec_settings_staging_gotrue_limiter
test_backend_required_env_provisioned test_data013_restore_creates_only_missing_roles
test_data013_restore_refuses_odd_role_name test_data013_restore_refuses_odd_attributes
```

On final inputs, `bash deploy/selfhost/tests/regression.sh test_b5_images_pinned`
was rerun: `regression: 1 passed, 0 failed`. The edited regex tightens to full
SHA-256 digests, retains assertions, and invokes the new four-case contract
covering staging/optional images, paired images, all backend FROMs, malformed
pins and original own-layer resolutions. `bash -n` and `shellcheck -x` on the
edited shell passed. The full shell suite includes additional database probes
and a forbidden recursive force-delete helper, so was not used; no assertion
was weakened or hidden to bypass that worker boundary.

Supply-chain [75]-[81] commands were read and exercised individually, NOT claimed
as a complete CI mirror:

- Ten fixture files ran with Node concurrency 3: FR-007, G6.2 canary, FR-010,
  FR-012 scanner evidence, US-80.3, FR-021, G6.2 SBOM, FR-022, cross-rule proofs,
  FR-012 container/IaC. Output: `tests 79`, `pass 79`, `fail 0`, `skipped 0`.
- Prefix selftest and real tree scan:
  `public-secret-prefix: PASS files=8296 names=40`.
- Canary selftest:
  `secret-canary-scan: SELFTEST PASS fixture canaries detected in every form; clean outputs pass`.
- Override selftest and real check: `override-consistency: PASS overrides=104`.
- Container/IaC selftest:
  `container-iac-scan: PASS self-test — 26 cases (22 rejected, 4 clean accepted)`.
- `pnpm audit --prod --json`, exception selftest, actual adapter with captured
  `--audit-status 1 --threshold HIGH`: uncovered unzipper HIGH fails as quoted
  above. The containing compound command's final status was zero because the
  subsequent SBOM command succeeded; that DOES NOT make the audit pass.
- `node scripts/sbom.mjs --selftest` and
  `node scripts/sbom.mjs all "$F02_WORK/sbom"` ran pinned generators and verified
  every production closure: backend components=687 closure=748..750, portal
  components=550 closure=547..552, marketing components=106 closure=104..109.
  Full hash-bearing PASS lines are in the session log. The configured npm
  generator emitted ELSPROBLEMS diagnostics before independent closure accepted
  its output; those warnings are not omitted or called a clean npm tree.
- NOT RUN: client canary production builds, which write outside allowed paths
  (`apps/marketing/.next`) and can load client env files. Selftests do not replace
  this missing real build evidence.
- NOT RUN: sec-ops-hardening fixture invoking a deployment script, under this
  worker's no-deploy boundary; actual canonical config scan is blocked by the
  exact scanner-version mismatch. The pin was not weakened.
- NOT RUN: full backend suite/canonical receipt, full CI mirror, live provider
  probes, rollout/live identity checks or release acceptance. The worker forbids
  the full backend suite and live-stack work.

No clean-image, all-HIGH/CRITICAL-removed, minimum-fixed-upstream, compatibility,
`GATES: ALL PASS`, convergence, deployment or production-readiness claim is made.
The owner must follow through on the explicit incomplete requirements above.

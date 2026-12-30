# SEC-125 runtime npm removal — 2026-12-15

## Scope and completion boundary

Authorized scope: the two backend Dockerfiles, runtime invocation census,
regression gate and invariant. No deployment, compose project, migration apply,
existing-container operation, dependency-floor change or scanner exception was
performed. Candidate images were built locally and removed after inspection.
This is local implementation/image evidence, not release approval.

The requested regression and both builds/probes succeeded. An additional existing
image-pin suite could not complete because this checkout lacks the portal's Vite
installation. That failure is retained below; gate [71] as a whole is NOT claimed
passing. No dependency installation outside the authorized paths was attempted.

## Runtime execution census (repository file:line)

The premise that the root compose files use `backend/Dockerfile` is not true in
this checkout. This discrepancy is recorded, not silently repaired outside the
worker's write lanes.

| Surface | Source and execution |
| --- | --- |
| Self-host default | `backend/Dockerfile.selfhost:37` imports the pinned Node image and its inherited `docker-entrypoint.sh`; `:74` sets `CMD ["node", "dist/main.js"]`. `:69-70` healthcheck uses wget, not a package manager. Image inspection below confirms the inherited entrypoint. |
| Backend default | `backend/Dockerfile:23` imports the same pinned image/entrypoint; `:65` sets `CMD ["node", "dist/main.js"]`. `:61-62` healthcheck uses wget. |
| Self-host compose | `deploy/selfhost/docker-compose.yml:246-265`: the only backend-image service is `backend`, built from `../../backend`, `Dockerfile.selfhost`, tagged `brightpath-backend:selfhost`; no command/entrypoint override. Healthcheck is wget. |
| Staging overlay | `deploy/selfhost/docker-compose.staging.yml:58-79`: overlays that backend's environment/dependencies; inherits the same image and Node command. |
| Practice overlay | `deploy/selfhost/docker-compose.practice-release.yml:30-46`: overlays that backend's environment/mounts; inherits the same image and command. |
| Root development compose | `docker-compose.yml:16-20`: service `backend` builds root context `.` with root `Dockerfile`, NOT `backend/Dockerfile`. Root `Dockerfile:2,20` still uses `node:20-alpine`; `:50` runs `node dist/main.js`. Root Dockerfile is outside this task's write lanes. |
| Root production compose | `docker-compose.production.yml:7-13`: service `app` likewise builds root `Dockerfile`; `:24-25` healthcheck invokes curl. It does not reference either changed backend Dockerfile. |
| Migration | `deploy/selfhost/migrate.sh:62-63` invokes `db_exec psql`; `deploy/selfhost/lib-db.sh:24-46` resolves the DB container and execs into it. NOT a backend-image npm/npx migration. HOSTED_RUNBOOK `:1599-1621` also selects `db` and invokes that host shell script. |
| Synthetic seed SQL | `deploy/selfhost/seed.sh:71-84` uses DB psql; not the package.json seed script. |
| Synthetic operator bootstrap | `deploy/selfhost/seed.sh:30-35` execs into the selected backend or compose backend; `:107` uses printenv; `:121-123` invokes `env ... node dist/cli/bootstrap-platform-operator.js`. `deploy/selfhost/README.md:503` documents the same direct Node CLI. |
| Scheduler one-shots | `deploy/selfhost/crontab.example:18-19` documents `docker run ... node dist/cli/run-cron.js <job>`; `:30-57` lists every host-cron job using the same Node CLI. No npm script is called. |
| Health/operator inspection | `deploy/selfhost/README.md:208` execs wget into backend. `deploy/selfhost/tests/asymmetric-jwt-proof.mjs:280-290` selects the backend and execs `node -e` verification. |
| Practice generator | `deploy/selfhost/practice/README.md:69` runs the image with `node /gen/gen-practice-release-root.mjs`. Its helper `practice-root-core.cjs:64-80` spawns `process.execPath`, not npm. |
| Hosted operator provisioning | `docs/deployment/HOSTED_RUNBOOK.md:1693-1695` execs backend `node -e` provider setup; `:1723-1754` runs a one-shot backend with mounted scripts and `node /app/scripts/bootstrap-hosted-operator.mjs`; `:1774-1778` repeats that same direct-node invocation to prove refusal. |
| Hosted scheduler | HOSTED_RUNBOOK `:1801-1808` execs backend `node -e` catalogue inspection; `:1811-1824` runs one-shot backend `node -e`, spawning each `dist/cli/run-cron.js` with `process.execPath`. |
| Hosted identity diagnostics | HOSTED_RUNBOOK `:1841-1867` execs backend `node -e` identity verification. |
| Hosted binding computations | HOSTED_RUNBOOK `:2088-2103` and `:2133-2139` exec backend `node -e` provisioning and release-operation binding computations. |
| Hosted root measurement | HOSTED_RUNBOOK `:2208-2243` runs candidate image `node /gen/gen-practice-release-root.mjs` with mounted helpers; `:2244-2259` runs image `node -e` buildAllowlist measurement. |
| Hosted server startup/diagnostic | HOSTED_RUNBOOK `:2300-2317` starts backend or a one-shot backend diagnostic with the inherited Node CMD. Restart/configuration steps `:1626-1637` and `:1882-1890` preserve that CMD. |

No enumerated runtime invocation calls npm, npx, corepack or yarn, so no runtime
call translation was necessary. No runtime invocation delegates to a package.json
script. `backend/package.json:15` documents `start:prod` as `node dist/main` but
neither Docker CMD invokes it through npm.

Package-manager calls found outside runtime execution:

- `backend/Dockerfile.selfhost:18,24,27,35`: builder/dependency-stage npm ci,
  npx prisma generate, npm run build, production dependency npm ci.
- `backend/Dockerfile:11,17,20,33`: corresponding build-time dependency,
  generation and compile steps, all before runtime removal.
- `backend/package.json:9-10`: postinstall `prisma generate`; build runs Nest
  and Node artifact/catalogue verification. Schema and prisma.config.ts now
  precede both npm ci steps in `backend/Dockerfile`, matching self-host order.
- HOSTED_RUNBOOK `:334` runs npm build on the HOST; `:1117` runs npx Jest on
  the HOST for repo-contract verification. Neither executes in a runtime image.
  Its pnpm commands `:72,193` are host prerequisites/portal builds.
- `backend/package.json:30` uses npm in swagger export, and `:28,214` seed
  uses ts-node. These scripts are not called by the runtime paths above.

## Change and guard

Both runtimes remove `/usr/local/lib/node_modules/npm`, corepack/yarn/pnpm module
directories, `/opt/yarn*`, and npm/npx/corepack/yarn/yarnpkg/pnpm/pnpx bin links.
Removal is the last filesystem-changing instruction, before USER/health/CMD.
Build stages retain their installation toolchain. Backend bases now match the
self-host Node 24.22.1 Alpine index digest.

NEW-CLAUSE INV-SEC-264 states the runtime-toolchain exclusion. Gate [71] runs
`scripts/runtime-toolchain.test.mjs` with `node_test_floor` 10. The parser checks
every FROM, resolves prior-stage aliases, requires exact terminal removal and
rejects filesystem/environment instructions after it. Fixtures remove each of
twelve directory/link operands, forge cleanup in comments/echo, inject later
RUN/COPY/ADD/ONBUILD/ENV instructions, and mutate pins/final stages.

## Command evidence

All commands ran in this checkout during this worker session. Exit statuses are
those returned by the terminal tool. Guard admission immediately preceded each
build; no compose project was started. Candidate tags were the only images built.

| Command | Exit | Decisive verbatim output |
| --- | --- | --- |
| `git status --short && git branch --show-current` | 0 | `feature/b80-dependency-floors-20261215` (no status entries) |
| `docker info --format '{{.ServerVersion}}' && command -v trivy` | 0 | `29.10.1`; `/opt/homebrew/bin/trivy` |
| `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 docker build --tag bp-job-sec125-selfhost:candidate --file backend/Dockerfile.selfhost backend` | 0 | `OK level=1 swap_rate=0p/s available=69.8GB swap_used=4.2GB`; `#24 naming to docker.io/library/bp-job-sec125-selfhost:candidate done` |
| `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 docker build --tag bp-job-sec125-backend:candidate --file backend/Dockerfile backend` | 0 | `OK level=1 swap_rate=17p/s available=71.6GB swap_used=4.1GB`; `#21 naming to docker.io/library/bp-job-sec125-backend:candidate done` |
| `node --test --test-concurrency=3 scripts/runtime-toolchain.test.mjs` (restored real sources) | 0 | `ℹ tests 10`; `ℹ pass 10`; `ℹ fail 0`; `ℹ skipped 0` |
| `node scripts/check-runtime-toolchain.mjs` | 0 | `PASS backend/Dockerfile: pinned Node 24 stages; terminal runtime toolchain removal`; `PASS backend/Dockerfile.selfhost: pinned Node 24 stages; terminal runtime toolchain removal` |
| Actual `node_test_floor` definition read from `scripts/ci-local-gates.sh:224-249`, passed to terminal unchanged, followed by `node_test_floor 'runtime package-manager exclusion (INV-SEC-264)' scripts/runtime-toolchain.test.mjs 10` | 0 | `PASS (10/10, floor 10)` |
| `bash -n scripts/ci-local-gates.sh && git diff --check` (tail of passing combined regression command) | 0 | No output; the combined command returned exit 0. |
| `trivy --version` | 0 | `Version: 0.77.0`; `  UpdatedAt: 2026-12-15 01:13:46.649904606 +0000 UTC` |
| `trivy image --scanners vuln --severity HIGH,CRITICAL --format json --output docs/evidence/sec125-selfhost-trivy-20261215.json bp-job-sec125-selfhost:candidate` | 0 | `[alpine] Detecting vulnerabilities...` (timestamped scanner line); JSON report written. |
| `trivy image --scanners vuln --severity HIGH,CRITICAL --format json --output docs/evidence/sec125-backend-trivy-20261215.json bp-job-sec125-backend:candidate` | 0 | `[node-pkg] Detecting vulnerabilities...` (timestamped scanner line); JSON report written. |
| Both preceding scan commands repeated with `--list-all-pkgs=false` (same output paths, same severity/scanner scope) | 0 | `INFO` scanner lines for Alpine and node-pkg; committed reports retain every finding but omit unrelated package inventory. |
| Node report summarization shown below | 0 | `selfhost: HIGH/CRITICAL=7; bundled-npm=0`; `backend: HIGH/CRITICAL=7; bundled-npm=0` |
| `docker image rm bp-job-sec125-selfhost:candidate bp-job-sec125-backend:candidate` | 0 | `Untagged: bp-job-sec125-selfhost:candidate`; `Untagged: bp-job-sec125-backend:candidate` |
| `docker image ls --filter 'reference=bp-job-sec125-*:candidate' --format '{{.Repository}}:{{.Tag}}'` | 0 | No output (candidate tags absent). |

Both image builds also emitted their production artifact checks:

    #14 57.78 PASS: backend build artifact is complete (7968 source modules, 7968 emitted modules, 29418 local edges)
    #14 58.34 PASS: backend build artifact is complete (7968 source modules, 7968 emitted modules, 29418 local edges)

Image configuration command:

    docker image inspect bp-job-sec125-selfhost:candidate bp-job-sec125-backend:candidate --format '{{.RepoTags}} entrypoint={{json .Config.Entrypoint}} cmd={{json .Config.Cmd}} id={{.Id}}'

Exit 0:

    [bp-job-sec125-selfhost:candidate] entrypoint=["docker-entrypoint.sh"] cmd=["node","dist/main.js"] id=sha256:15c5073c21ac8b2bcebbfd663d4b66f366eb55b514565851d6882a7e3a34fa20
    [bp-job-sec125-backend:candidate] entrypoint=["docker-entrypoint.sh"] cmd=["node","dist/main.js"] id=sha256:6a5d6379b8c3e95388f5f7fb9c8f847755c3fa6d420d7c0ee0b563627bd9f9e2

The first probe ran `docker run --rm --network none --entrypoint sh <image>` for
each image, checking `command -v npm npx corepack yarn` printed nothing and
`node -e "require.resolve('@nestjs/core')"` succeeded. Exit 0, exact output:

    PASS selfhost: @nestjs/core resolves; package-manager lookup printed nothing
    PASS backend: @nestjs/core resolves; package-manager lookup printed nothing

The stronger final probe retained the inherited entrypoint and used the exact
command below. Both iterations exited 0 and printed:

    PASS image probe: inherited entrypoint executes Node; managers, directories and bin links absent; @nestjs/core resolves

    for image in bp-job-sec125-selfhost:candidate bp-job-sec125-backend:candidate; do docker run --rm --network none "$image" node -e 'const fs=require("node:fs"),cp=require("node:child_process");const lookup=cp.spawnSync("sh",["-c","command -v npm npx corepack yarn"],{encoding:"utf8"});if(lookup.stdout!=="")throw Error(lookup.stdout);for(const p of ["/usr/local/lib/node_modules/npm","/usr/local/lib/node_modules/corepack","/usr/local/lib/node_modules/yarn","/usr/local/lib/node_modules/pnpm",...fs.readdirSync("/opt").filter(p=>p.startsWith("yarn")).map(p=>"/opt/"+p),...["npm","npx","corepack","yarn","yarnpkg","pnpm","pnpx"].map(p=>"/usr/local/bin/"+p)]){try{fs.lstatSync(p);throw Error("remaining "+p);}catch(e){if(e.code!=="ENOENT")throw e;}}require.resolve("@nestjs/core");console.log("PASS image probe: inherited entrypoint executes Node; managers, directories and bin links absent; @nestjs/core resolves");' || exit; done

Expected failing mutation command (in-memory removal only; production files were
not mutated), exit 1:

    node --input-type=module -e 'import {readFileSync} from "node:fs"; import {assertRuntimeToolchain,instructions} from "./scripts/check-runtime-toolchain.mjs"; const original=readFileSync("backend/Dockerfile.selfhost","utf8"); const mutant=instructions(original).filter(i=>!(i.op==="RUN"&&i.value.startsWith("rm -r /usr/local/lib/node_modules/npm"))).map(i=>`${i.op} ${i.value}`).join("\n"); try {assertRuntimeToolchain(mutant);} catch(error) {console.error(`EXPECTED MUTATION FAILURE: ${error.message}`);process.exit(1);}'

    EXPECTED MUTATION FAILURE: Runtime package-manager removal missing or incomplete

Separate restored-source run, exit 0: `node --test --test-concurrency=3 scripts/runtime-toolchain.test.mjs` printed `ℹ pass 10`, `ℹ fail 0`.

## Every remaining HIGH/CRITICAL finding

Both committed Trivy JSON reports contain exactly these seven HIGH findings per
image and no CRITICAL findings. None are ignored or muted. OS scanner targets are
`bp-job-sec125-selfhost:candidate (alpine 3.24.3)` and
`bp-job-sec125-backend:candidate (alpine 3.24.3)`. Package file paths below come
from the image's `apk info -L busybox busybox-binsh libcrypto3 libssl3 ssl_client`
(exit 0), not invented npm paths. OpenSSL package configuration/module files are
also listed by that command; the affected runtime library is identified here.

| Image | Advisory | Package | Installed | Runtime path | Fixed |
| --- | --- | --- | --- | --- | --- |
| selfhost and backend, separately | CVE-2026-140044 | busybox | 1.37.0-r31 | /bin/busybox | 1.37.0-r32 |
| selfhost and backend, separately | CVE-2026-140044 | busybox-binsh | 1.37.0-r31 | /bin/sh | 1.37.0-r32 |
| selfhost and backend, separately | CVE-2026-107494 | libcrypto3 | 3.5.9-r0 | /usr/lib/libcrypto.so.3 | 3.5.10-r0 |
| selfhost and backend, separately | CVE-2026-124709 | libcrypto3 | 3.5.9-r0 | /usr/lib/libcrypto.so.3 | 3.5.9-r2 |
| selfhost and backend, separately | CVE-2026-107494 | libssl3 | 3.5.9-r0 | /usr/lib/libssl.so.3 | 3.5.10-r0 |
| selfhost and backend, separately | CVE-2026-124709 | libssl3 | 3.5.9-r0 | /usr/lib/libssl.so.3 | 3.5.9-r2 |
| selfhost and backend, separately | CVE-2026-140044 | ssl_client | 1.37.0-r31 | /usr/bin/ssl_client | 1.37.0-r32 |

Report summarization command, exit 0 (repeated after compact-report scans):

    node -e 'const fs=require("node:fs");for(const name of ["selfhost","backend"]){const r=JSON.parse(fs.readFileSync(`docs/evidence/sec125-${name}-trivy-20261215.json`));const rows=(r.Results||[]).flatMap(x=>(x.Vulnerabilities||[]).map(v=>({id:v.VulnerabilityID,package:v.PkgName,version:v.InstalledVersion,path:v.PkgPath||x.Target,fixed:v.FixedVersion||"unfixed",severity:v.Severity})));console.log(`${name}: HIGH/CRITICAL=${rows.length}; bundled-npm=${rows.filter(v=>v.path.includes("usr/local/lib/node_modules/npm")).length}`);for(const v of rows)console.log(JSON.stringify(v));}'

    selfhost: HIGH/CRITICAL=7; bundled-npm=0
    backend: HIGH/CRITICAL=7; bundled-npm=0

OS package updates are not concealed by this npm-specific fix; they remain
owner-visible follow-up work under the requested pinned base.

## Additional-suite blocker (not a passing gate)

Command:

    node --test --test-concurrency=3 deploy/selfhost/tests/image-pins.test.mjs deploy/selfhost/tests/crontab-example.test.mjs && node scripts/check-spec-traceability.mjs

Exit 1. Exact decisive output:

    ℹ tests 14
    ℹ pass 13
    ℹ fail 1
    Error: Cannot find module '/Users/milto/Projects/BrightPath-runtime/work/w-b80-floors-1215/apps/portal/node_modules/vite/bin/vite.js'

The image-pin suite's gate-registration test executes the gate preamble, which
builds the portal. That unavailable dependency prevented the auxiliary suite
from completing. The chained traceability command consequently did not run.
The new standalone regression and its real node_test_floor function did pass;
that does not establish whole-gate or CI-wide success. Work stops without an
out-of-lane dependency installation. The root Dockerfile/compose mismatch and
seven OS advisories per image remain explicitly reported, not fixed by scope
expansion.

## Resumed OS-scope addendum session — blocked handoff

This section supersedes the preceding session's base version, scan counts and
test floor for the current working tree. Earlier command evidence remains
historical; it was not rerun or represented as this session's output.

The resumed session began with HEAD `5a0c311769` and four modified/four untracked
paths. During this session, HEAD advanced independently to `48d701a3c9` while
the worker was building/verifying the OS-scope addendum. The worker did not run
any commit, amend, reset or history-rewriting command. It stops with uncommitted
addendum changes rather than violating the required single-commit handoff or
rewriting the independently created commit. Owner reconciliation is required.

Current changes: all five external bases in the two backend Dockerfiles use
`node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4`.
The existing self-host image-pin assertion is updated without weakening it.
The runtime guard now also rejects package-manager CMD/ENTRYPOINT/HEALTHCHECK
invocations; its floor rises to eleven tests. INV-SEC-264 explicitly includes
the BusyBox/OpenSSL fixed-base requirement. No runtime package-manager call
was found requiring translation; the execution census above still applies.
The inherited image entrypoint was additionally read from the built image:
`/usr/local/bin/docker-entrypoint.sh:7-11` selects Node when needed and ends
with `exec "$@"`; it does not invoke a package manager.

### Published base discovery and OS packages

Commands executed in this resumed session:

- `docker buildx imagetools inspect node:24-alpine`, exit 0:
  `Digest:    sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4`.
- `docker buildx imagetools inspect node:24.24.0-alpine --format '{{.Manifest.Digest}}'`,
  exit 0, confirmed the same digest.
- The latest Alpine 3.24 variant was also inspected and pulled:
  `node:24.24.0-alpine3.24@sha256:0a86784c21bbebb1d901d01fcfb06659da580c0d7e81a712d93e4fa2fb3a89f0`.
  Its offline `apk list --installed busybox busybox-binsh ssl_client libcrypto3 libssl3`
  still showed `busybox-1.37.0-r31` and `libcrypto3-3.5.9-r0`.
- Offline package inspection of the selected Alpine 3.25 image showed:
  `busybox-1.38.0-r9 aarch64 {busybox} (GPL-2.0-only) [installed]` and
  `libcrypto3-3.5.10-r0 aarch64 {openssl} (Apache-2.0) [installed]`.
  busybox-binsh/ssl_client share 1.38.0-r9; libssl3 shares 3.5.10-r0.
  The newer published base already carries the fixes, so no apk upgrade is needed.

### Guard and production builds

Immediately before EACH of the two builds, this command ran, exit 0:

    python3 -c 'import subprocess,re; m=subprocess.check_output(["memory_pressure","-Q"],text=True); print(m); assert int(re.search(r"free percentage: (\d+)%",m)[1]) >= 20, "memory guard: less than 20% free"; p=subprocess.run(["pgrep","-fl","buildkit|docker.*build"],capture_output=True,text=True); print(p.stdout); builds=[l for l in p.stdout.splitlines() if "/Applications/Docker.app/Contents/MacOS/com.docker.build --log-no-timestamp" not in l and "python3 -c" not in l]; assert not builds, "another image build is running"; print("PASS SEC-125 memory/build guard")'

The first guard command included an additional unused `sys` import; both ran
the same checks. Decisive output on both: `System-wide memory free percentage: 88%`
and `PASS SEC-125 memory/build guard`. The pgrep result was only Docker Desktop's
persistent `com.docker.build --log-no-timestamp` daemon, not an active backend
image build. The build was chained with `&&`, so guard failure would block it.

| Command after guard | Exit | Decisive verbatim output |
| --- | --- | --- |
| `docker build --progress=plain -f backend/Dockerfile.selfhost -t bp-job-sec125-selfhost:candidate backend` | 0 | `#23 naming to docker.io/library/bp-job-sec125-selfhost:candidate done` |
| Same self-host build | 0 | `#15 69.30 PASS: backend build artifact is complete (7968 source modules, 7968 emitted modules, 29418 local edges)` |
| `docker build --progress=plain -f backend/Dockerfile -t bp-job-sec125-backend:candidate backend` | 0 | `#22 naming to docker.io/library/bp-job-sec125-backend:candidate done` |
| Same backend build | 0 | `#15 75.51 PASS: backend build artifact is complete (7968 source modules, 7968 emitted modules, 29418 local edges)` |

Both builds emitted npm peer/deprecation/install-script notices and moderate
audit findings (production tree: five moderate; full build tree: 34 moderate).
Those messages are not claimed resolved by removing the runtime toolchain.

### Runtime proof

For EACH candidate image, this command body ran under
`docker run --rm --network none --entrypoint sh "$image" -c`, exit 0:

    managers="$(command -v npm npx corepack yarn 2>/dev/null || true)"; test -z "$managers" || { printf "%s\n" "$managers"; exit 1; }; command -v npm npx corepack yarn || true; for path in /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/lib/node_modules/yarn /opt/yarn*; do test ! -e "$path" || exit 1; done; node -e "require.resolve('@nestjs/core'); console.log('PASS NestJS resolves without runtime package managers')"; apk list --installed busybox busybox-binsh ssl_client libcrypto3 libssl3

`command -v` printed nothing. Both iterations printed exactly:

    PASS NestJS resolves without runtime package managers

Image inspection (`docker image inspect --format '{{json .Config.Entrypoint}} {{json .Config.Cmd}} {{.Id}}' "$image"`), exit 0, returned:

    ["docker-entrypoint.sh"] ["node","dist/main.js"] sha256:745c9a255ae18cf661863c4e034baa42548694c3b7a8a46dced7094f090dc96d
    ["docker-entrypoint.sh"] ["node","dist/main.js"] sha256:ba0532374ebf878aa48479804ea55f30fe4b66535e2637916a64624711b44211

An additional probe retained the inherited entrypoint:

    for image in bp-job-sec125-selfhost:candidate bp-job-sec125-backend:candidate; do docker run --rm --network none "$image" node -e 'require.resolve("@nestjs/core"); console.log("PASS inherited entrypoint: NestJS resolves")' || exit; done

Exit 0; each iteration printed `PASS inherited entrypoint: NestJS resolves`.

### Full unmuted image scans

Both commands exited 0, with NO package-type filter, ignores or exceptions added:

    trivy image --scanners vuln --severity HIGH,CRITICAL --format json --output docs/evidence/sec125-selfhost-trivy-20261215.json bp-job-sec125-selfhost:candidate
    trivy image --scanners vuln --severity HIGH,CRITICAL --format json --output docs/evidence/sec125-backend-trivy-20261215.json bp-job-sec125-backend:candidate

These replace the preceding session's JSON reports with reports for the image IDs
above. The reports include the full package inventory. Parsing every result's
Vulnerabilities array returned:

    SCAN selfhost: HIGH/CRITICAL=0 npm-path=0 OS=3.25.0
    SCAN backend: HIGH/CRITICAL=0 npm-path=0 OS=3.25.0

No HIGH/CRITICAL finding remains in either rebuilt image, so there are no
remaining package/version/path/fixed-version rows to report for these images.
Trivy 0.77.0 emitted the unmuted warning `This OS version is not on the EOL list`
for Alpine 3.25, and explicitly ran `[alpine] Detecting vulnerabilities...`
with `os_version="3.25"` and `pkg_num=19`, followed by node-pkg scanning.
The scanner result is not a claim of EOL metadata completeness, future advisory
absence, production readiness or remediation of the out-of-scope root Dockerfile.

The first two attempts to parse captured scanner stdout failed because the
terminal mixed logs with JSON or truncated it. Those were NOT treated as scans
passing; the evidence above uses the subsequent complete on-disk JSON reports.

### Regression, mutation and validation limit

Expected failing in-memory mutation, exit 1:

    node --input-type=module -e 'import {readFileSync} from "node:fs"; import {assertRuntimeToolchain,instructions} from "./scripts/check-runtime-toolchain.mjs"; const source=instructions(readFileSync("backend/Dockerfile.selfhost","utf8")).filter(i=>!(i.op==="RUN" && i.value.startsWith("rm -r /usr/local/lib/node_modules/npm"))).map(i=>`${i.op} ${i.value}`).join("\n"); assertRuntimeToolchain(source);'

Decisive line: `Error: Runtime package-manager removal missing or incomplete`.

Restored real-source command, exit 0:

    node scripts/check-runtime-toolchain.mjs && node --test --test-concurrency=3 scripts/runtime-toolchain.test.mjs && bash -n scripts/ci-local-gates.sh && git diff --check

Decisive lines: `ℹ tests 11`, `ℹ pass 11`, `ℹ fail 0`, `ℹ skipped 0`.
The unchanged actual `node_test_floor` function was read from
`scripts/ci-local-gates.sh:224-249` and executed followed by
`node_test_floor "runtime package-manager exclusion (INV-SEC-264)" scripts/runtime-toolchain.test.mjs 11`.
Exit 0; decisive line: `PASS (11/11, floor 11)`.

The auxiliary combined run
`node --test --test-concurrency=3 scripts/runtime-toolchain.test.mjs deploy/selfhost/tests/image-pins.test.mjs`
failed with `ℹ tests 20`, `ℹ pass 19`, `ℹ fail 1` and exactly:

    Error: Cannot find module '/Users/milto/Projects/BrightPath-runtime/work/w-b80-floors-1215/apps/portal/node_modules/vite/bin/vite.js'

That diagnostic shell command continued with `bash -n`, so its overall shell
exit was 0; the Node test run itself failed. Whole-gate/image-pin-suite success
is NOT claimed. No out-of-lane dependency installation was attempted.

### Concurrent-HEAD blocker and cleanup

`git log -4 --oneline; git status --short; git diff --cached --stat; git show --format=fuller --no-patch HEAD`, exit 0:

    48d701a3c9 fix(security): remove vulnerable npm toolchains proven by image scans
    5a0c311769 test(security): hold SEC-080 and SEC-081 with lockfile advisory floors

The resumed worker leaves its addendum edits uncommitted for owner reconciliation.
The root compose/Dockerfile write-lane discrepancy remains as recorded above.

`docker image rm bp-job-sec125-selfhost:candidate bp-job-sec125-backend:candidate`, exit 0:

    Untagged: bp-job-sec125-selfhost:candidate
    Untagged: bp-job-sec125-backend:candidate

A chained Python subprocess check attempted `docker image inspect` on each exact
tag and required both to be absent. Exit 0:

    CLEANUP SEC-125 candidate tags remaining=0

## Sweep 2026-12-15

Exact executed commands, exit statuses and decisive output (including the
JSON validation and cleanup subprocess commands) are retained in
`sec125-sweep-command-log-20261215.txt`. Oversized initial ENOBUFS diagnostics
retain the error lines rather than the dumped tracked-path buffer.

Bounded SEC-125 / INV-SEC-264 sweep on
`feature/b80-dependency-floors-20261215`. This section supersedes the historical
root-Dockerfile scope limitation above. Local image/static evidence only; no
release or live-environment approval. The two backend Dockerfiles are unchanged.
The root runtime and provider-edge now use the approved Node 24.24.0 Alpine
digest and terminal manager removal. Root Prisma schema/config are copied before
each npm ci because package postinstall generates Prisma, matching the backend.
The root port, wget healthcheck, direct Node command and provider-edge health/CMD
remain unchanged. Compose files were not edited.

### Corpus, regression and mutation

`git status --short; git branch --show-current; git ls-files '*Dockerfile*' '*AGENTS.md'`
(exit 0): initial status was empty and branch output was
`feature/b80-dependency-floors-20261215`. The exact requested basename grammar
admits seven Dockerfiles (not the suffix-named ge-images build tooling).
Read-before-classification exemptions: portal final stage is nginx, portal e2e
is test-only, and ops runner is CI-only, not a shipped product image.

`node scripts/check-runtime-toolchain.mjs` (restored source, exit 0):

    PASS Dockerfile classification: 7 tracked; 4 CHECKED; 3 EXEMPT
    PASS backend/Dockerfile: pinned Node 24 stages; terminal runtime toolchain removal
    PASS backend/Dockerfile.selfhost: pinned Node 24 stages; terminal runtime toolchain removal
    PASS deploy/selfhost/provider-edge/Dockerfile: pinned Node 24 stages; terminal runtime toolchain removal
    PASS Dockerfile: pinned Node 24 stages; terminal runtime toolchain removal

The initial checker/test runs failed with `Error: spawnSync git ENOBUFS`:
the default child-process output limit was too small for this repository's
tracked paths. Both enumerations now explicitly allow 256 MiB, as the existing
container-IaC enumerator does. No population filtering was weakened.

`node --test scripts/runtime-toolchain.test.mjs` (exit 0 before mutation):

    ℹ tests 19
    ℹ pass 19
    ℹ fail 0

Mutation: temporarily deleted only the unclassified-path refusal loop from the
production classifier, leaving every assertion intact. Same command, EXPECTED
exit 1:

    ✖ an unclassified new Dockerfile path fails closed with its path (14.235792ms)
    AssertionError [ERR_ASSERTION]: Missing expected exception.
    ℹ pass 18
    ℹ fail 1

Restored the production refusal. Same command, exit 0:

    ℹ tests 19
    ℹ pass 19
    ℹ fail 0
    ℹ skipped 0

Gate [71] and its registration assertion now retain a nineteen-test floor.
Tests include exact classification coverage, a new unclassified path, both
additional real Dockerfiles, and each additional image's removed-cleanup and
previous-base mutations.

### Builds and runtime probes

Before each build:
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py"`
(both exits 0), decisive lines respectively:

    OK level=1 swap_rate=0p/s available=69.3GB swap_used=3.8GB
    OK level=1 swap_rate=14p/s available=69.5GB swap_used=3.8GB

Before each build, process inspection command (both exits 0):

    ps -axo pid,comm,args | python3 -c 'import sys; rows=[s.rstrip() for s in sys.stdin if "docker build" in s and "python3 -c" not in s]; print("\n".join(rows) if rows else "No other docker build process found")'

Both returned `No other docker build process found`. Builds ran sequentially.

`docker build --progress=plain -t bp-job-sec125s-provider-edge:candidate deploy/selfhost/provider-edge`
(exit 0):

    #10 naming to docker.io/library/bp-job-sec125s-provider-edge:candidate done

`docker build --progress=plain -t bp-job-sec125s-root:candidate .`
(background PID 39248; process wait confirmed exit 0):

    #24 naming to docker.io/library/bp-job-sec125s-root:candidate done
    #24 DONE 17.9s

Each exact image was probed using this command (substitute `provider-edge` or
`root` for NAME; both exits 0, no manager paths printed):

    docker run --rm --network none --entrypoint sh bp-job-sec125s-NAME:candidate -c 'found=$(command -v npm npx corepack yarn pnpm); printf "%s" "$found"; test -z "$found" && printf "PASS NAME: command -v npm npx corepack yarn pnpm produced no paths\n"'

    PASS provider-edge: command -v npm npx corepack yarn pnpm produced no paths
    PASS root: command -v npm npx corepack yarn pnpm produced no paths

`docker image inspect bp-job-sec125s-provider-edge:candidate bp-job-sec125s-root:candidate --format '{{json .RepoTags}} user={{.Config.User}} ports={{json .Config.ExposedPorts}} health={{json .Config.Healthcheck.Test}} cmd={{json .Config.Cmd}}'`
(exit 0) confirmed:

    ["bp-job-sec125s-provider-edge:candidate"] user=node ports={"8081/tcp":{}} health=["CMD-SHELL","node -e \"fetch('http://127.0.0.1:8081/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))\""] cmd=["node","/guard/server.mjs"]
    ["bp-job-sec125s-root:candidate"] user=appuser ports={"3000/tcp":{}} health=["CMD-SHELL","wget -qO- http://localhost:3000/api/v1/health || exit 1"] cmd=["node","dist/main.js"]

### Unfiltered vulnerability scans

`trivy --version` (exit 0): `Version: 0.77.0`.
Commands (both exits 0, no package-type filter, ignore or added exception):

    trivy image --scanners vuln --severity HIGH,CRITICAL --format json --output docs/evidence/sec125-provider-edge-trivy-20261215.json bp-job-sec125s-provider-edge:candidate
    trivy image --scanners vuln --severity HIGH,CRITICAL --format json --output docs/evidence/sec125-root-trivy-20261215.json bp-job-sec125s-root:candidate

Both detected Alpine 3.25.0. Retained scanner warning, not suppressed:

    WARN This OS version is not on the EOL list family="alpine" version="3.25"

Provider-edge reported `Number of language-specific files num=0`; root reported
`Number of language-specific files num=1` and `[node-pkg] Detecting vulnerabilities...`.
Python JSON checks loaded each report, flattened every Results[].Vulnerabilities,
counted HIGH and CRITICAL severities and asserted an empty vulnerability list
(both exits 0). Decisive lines:

    PASS provider-edge Trivy: HIGH=0 CRITICAL=0 classes=os-pkgs
    root Trivy: HIGH=0 CRITICAL=0 classes=os-pkgs,lang-pkgs

### Adjacent gates and explicit environment limit

`node --test scripts/sec-ops-hardening.test.mjs` (exit 0):

    ℹ tests 9
    ℹ pass 9
    ℹ fail 0

`node scripts/check-container-iac-scan.mjs` without scanner inputs (exit 1),
correctly refused incomplete evidence:

    container-iac-scan: FAIL SCANNER_ERROR trivy exit status was not captured

Ran the real pinned config scanner with fresh gate-owned cache and captured its
status, then passed that report/status to the checker (combined exit 0):

    scan_dir=$(mktemp -d scripts/sec125-sweep-iac.XXXXXX); trivy --cache-dir "$scan_dir/cache" config --skip-check-update --quiet --format json --output docs/evidence/sec125-sweep-iac-trivy-20261215.json --skip-dirs '**/node_modules' .; scan_status=$?; printf 'Trivy config exit=%s\n' "$scan_status"; node scripts/check-container-iac-scan.mjs --trivy-report docs/evidence/sec125-sweep-iac-trivy-20261215.json --trivy-status "$scan_status" --threshold HIGH

    Trivy config exit=0
    container-iac-scan: PASS population=45 scanned=45 findings_below_threshold_or_excepted=7 excepted=1

The checker explicitly reported the already-existing CI runner DS-0002 exception;
this sweep did not add or modify any exception. That IaC exception is unrelated
to the image vulnerability scans, which contain zero HIGH/CRITICAL findings.

`node --test deploy/selfhost/tests/image-pins.test.mjs` (exit 1):

    ℹ tests 10
    ℹ pass 9
    ℹ fail 1
    ℹ skipped 0
    FAIL: self-host portal production build (exit 1)
    Error: Cannot find module '/Users/milto/Projects/BrightPath-runtime/work/w-b80-floors-1215/apps/portal/node_modules/vite/bin/vite.js'

Only the gate-[71] registration test failed on that missing portal dependency;
the other nine tests passed. No dependency install or out-of-lane edit was made.
Whole gate [71] is NOT claimed passing.

### Cleanup

`docker image rm bp-job-sec125s-provider-edge:candidate bp-job-sec125s-root:candidate`
(exit 0):

    Untagged: bp-job-sec125s-provider-edge:candidate
    Untagged: bp-job-sec125s-root:candidate

Python subprocess readback invoked `docker image inspect` on both exact tags,
required nonzero exits containing `No such image`, and exited 0:

    Error response from daemon: No such image: bp-job-sec125s-provider-edge:candidate
    Error response from daemon: No such image: bp-job-sec125s-root:candidate
    PASS candidate cleanup: both bp-job-sec125s candidate images are absent

`git diff --check; git diff --stat; git status --short` exited 0. No running
container or compose project was changed; only disposable network-disabled
probe containers were run.

## Raw scanner output, kept outside the repository

The five raw Trivy JSON files named in the commands above were committed on
2026-12-15 and removed the same day. Raw scanner output lists every installed
third-party package by name, and the repository's document gate
(INV-STRUCT-011, gate [68]) refuses third-party names in committed documents.
The files are kept byte for byte in the operator's runtime evidence archive
(`BrightPath-runtime/evidence/sec125-trivy-20261215/`); each copy was read
back and its sha256 matched before removal. The counts below were taken from
those bytes.

| File | sha256 | Artifact | Created (UTC) | HIGH/CRITICAL vulnerabilities | Misconfigurations |
| --- | --- | --- | --- | --- | --- |
| `sec125-backend-trivy-20261215.json` | `fceffc7f5b3134436fe9688545f9d741bd8df04f0b4bb69673edfa1a679d4722` | `bp-job-sec125-backend:candidate` | 2026-12-15T00:20:49 | 0 | 0 |
| `sec125-root-trivy-20261215.json` | `16c2437cc160e1fe3e30e9fb9a4321190ec1aa0a44c05da3cfc5e3b0dd61f53e` | `bp-job-sec125s-root:candidate` | 2026-12-15T00:34:50 | 0 | 0 |
| `sec125-selfhost-trivy-20261215.json` | `d536fca3586620aed9df51f6e37d41564dff7e9b503bedc481d474f241da4e83` | `bp-job-sec125-selfhost:candidate` | 2026-12-15T00:20:48 | 0 | 0 |
| `sec125-provider-edge-trivy-20261215.json` | `7746cd19a9c597ee325c01631dc44bb4d152297772b94fd948c3aeb75857005c` | `bp-job-sec125s-provider-edge:candidate` | 2026-12-15T00:32:47 | 0 | 0 |
| `sec125-sweep-iac-trivy-20261215.json` | `f76ac2b7ce8f16f2ecb9c73315625b773443d55571935dcaf9096e45025a5c36` | `repository (config scan)` | 2026-12-15T00:33:11 | 0 | 7 |

The config scan's seven misconfigurations are six LOW `DS-0026` (no
HEALTHCHECK) and one HIGH `DS-0002` on `scripts/ops/runner/Dockerfile`, which
the existing container-IaC exception already covers; the gate output above
records `container-iac-scan: PASS ... excepted=1`. This sweep added no
exception.

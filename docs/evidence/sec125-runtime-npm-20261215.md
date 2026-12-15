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

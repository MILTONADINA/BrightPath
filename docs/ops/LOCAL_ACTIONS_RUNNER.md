# Local GitHub Actions runner

## Why it exists

GitHub-hosted Actions minutes are exhausted, and Vercel and Supabase stay
unpaid until production. Until the minutes renew, non-privileged CI runs on
EPHEMERAL self-hosted runners (`bp-local-<slot>`, labels `self-hosted`, `Linux`,
`ARM64`, `bp-local`) in Docker on the owner's Mac.

## Image

`scripts/ops/runner/Dockerfile` builds on the same digest-pinned base as before
(`myoung34/github-runner@sha256:23e3a4a1...c07fa`, runner 2.338.2, Ubuntu noble).
That base lacks tools GitHub's hosted ubuntu image preinstalls, and the routed
jobs use them (for example `spawnSync ruby ENOENT` in Gate integrity). The
Dockerfile adds, by exact apt package name: `ruby`, `python3`, `python3-pip`,
`python3-venv`, `jq`, `shellcheck`, `unzip`, `zip`, `xz-utils`,
`build-essential`, `curl`, `git`, `ripgrep`, `rsync`, `openssh-client`, `wget`,
`ca-certificates`, `procps` and `uuid-runtime` (the last two are used by the
supervisor spec, which runs in-job), `openjdk-21-jdk-headless` (`java` for
OpenAPI Generator 7.20.0 in Local gates [27]; no gate pins a Java version, the
build asserts both Java and javac major 21) and `luajit` (the Envoy query-apikey filter test in
Local gates [71]). The apt lists are deleted in the same layer.

The image also installs `trivy` 0.77.0, the exact pin in
`scripts/check-container-iac-scan.mjs` that Local gates [81] compares, from the
upstream release tarball, refused unless its SHA-256 matches that release's
`trivy_0.77.0_checksums.txt` entry for the build architecture (arm64 or amd64).
The archive stores the binary as uid 1001, the job user here, so it and
`gitleaks` are extracted with `tar --no-same-owner` and stay root-owned.

The last root layer is a gate-tool check: the build fails unless every tool
`scripts/ci-local-gates-preflight.sh` demands, other than the ones the Local
gates job installs itself (`pnpm`, `deno`, `dart`, `flutter`, `semgrep`), is on
PATH, `openssl` is in a system directory and `docker compose` v2 answers.
`scripts/ci/runner-image-gate-tools.test.mjs` (Local gates [65]) derives the
demanded list by running the preflight with an empty tool PATH and fails when a
demanded tool or pinned version is provided by neither that check nor the Local
gates job. Job 154858428544 (c3de3d9e88) stopped before gate [1] on exactly
these three tools. The Local gates job also checks out full history
(`fetch-depth: 0`): the preflight needs `origin/dev` for gates [69] and [94] and
the pinned history commits of gates [73] and [98].

Chromium's OS dependencies are installed as root during the image build with
`npx -y playwright@1.64.0 install-deps chromium`, using the lockfile's Playwright
version; apt lists are cleaned in that layer. Jobs call
`bash scripts/ci/install-playwright-chromium.sh <pnpm-filter>`. Root or
passwordless-sudo hosted jobs install browser and OS dependencies together.
Non-root jobs download browsers only and validate the installed revision's
headless shell with `ldd`; missing libraries fail with an image-rebuild error.
Gate [65], `scripts/ci/install-playwright-chromium.test.mjs`, checks every local
runner job's parsed run steps and the image's lockfile-derived dependency pin.
The CTO owns image build, canary and cutover; this source change does not update
running images or establish runtime readiness.
After reviewed image or runbook edits, refresh only the permission inventory's
provenance with `node scripts/ci/refresh-runner-permission-hashes.mjs --write`.
The generator refuses source-set or permission-policy changes; it is not approval.

The image is tagged `bp-actions-runner:<first 10 chars of git hash-object of
the Dockerfile>`, so any Dockerfile edit produces a new tag and `start` rebuilds
automatically. Setup actions (`setup-node`, `setup-go`, `setup-deno`,
`supabase/setup-cli`) still install their own tools at run time.

The image also carries a system Node 24.21.0 with npm 11.19.0, copied from the digest-pinned
official `node:24.21.0-bookworm-slim` image: the same exact version every workflow's
`setup-node` step pins. `pnpm/action-setup` runs before `setup-node` in most jobs, and its
`@pnpm/exe` installer crashes on the base image's Node 18 (`ERR_INVALID_ARG_TYPE` in
`setup.js`), which failed `Enforcement machinery` on 2026-10-18. A job that skips
`setup-node` runs entirely on this Node: on 2026-12-10 a slot still on Node 22.20.0 / npm
10.9.3 rejected dev's lockfile, which installs cleanly on the pin.

The copy includes `/usr/local/lib/node_modules`, with `npm`, `npx` and `corepack`
symlinked into `/usr/local/bin`; the build fails unless `node --version` is exactly
`v24.21.0` and `npm --version` is exactly `11.19.0`. `/usr/local/bin` precedes the base
image's `/usr/bin` on PATH, so the pinned Node wins over the base Node 18. The image also
installs `typescript@5.9.3` (the repository's own pin) for `tsc`, and `gitleaks` 8.30.1 from
the upstream release, refused unless its SHA-256 matches that release's checksums entry.

`ACTIONS_RUNNER_HOOK_JOB_STARTED` points at `/opt/bp/job-started.sh`, which runs before a
job's first step and fails the job when the system `node`/`npm` differ from the pin or
`gitleaks`/`tsc` are missing. `scripts/workflow-node-pin.test.mjs` fails when the image tag,
its build check or the hook stops matching the workflows' `setup-node` pin. To bump Node,
move every workflow pin, the image tag with its `@sha256:` digest, the build check and the
hook together; the Dockerfile hash then changes the image tag and `start` rebuilds.

## Prerequisites

### Gate prerequisites on ephemeral checkouts

The Local gates workflow runs `nice -n 10 node
scripts/canonical-backend-verification.mjs run`, then `node
scripts/canonical-backend-verification.mjs check`, after dependency/tool setup
and before `scripts/ci-local-gates.sh`. This produces the receipt in the exact
checkout where gate [28] consumes it. A receipt copied from another HEAD or
tracked state is not reusable. The canonical runner retains its environment
isolation, coverage floors and two Jest workers; this is not a replacement
receipt or a weaker suite. It is the cheapest existing correct producer, not
a second implementation of backend verification.

Workflow guards installs Semgrep 1.190.0 into its job-local venv and exports
that bin directory before the proof step: the custody store proofs spawn it
as well as the later ratchet regression.

To rebuild just the image without restarting shared slots or registering a
runner, from this checkout on the Mac:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
    export DOCKER_HOST="unix://${HOME}/.colima/bp-ci/docker.sock"
    image_hash=$(git hash-object scripts/ops/runner/Dockerfile)
    nice -n 10 docker build -t "bp-actions-runner:${image_hash:0:10}" scripts/ops/runner

The CTO must push `feature/runner-toolchain-1220`, integrate it through the
normal PR to dev, and update/retrigger affected PR branches so they contain
these workflow and backend configuration changes. Retrigger Code Quality
Gates / Local gates, Workflow Guard Tests / workflow-guards and the backend
Vercel preview on those updated SHAs. Existing runner containers are not
changed by an image build: the CTO owns slot cutover/canary via the supervisor
runbook; this worker must not stop shared jobs or register runners.

### O10 pre-launch daily schedules on Hobby

The authorized backend drain schedule is `0 0 * * *` (UTC). This changes the
invocation cadence, not a job timestamp, lease, retry count or retention
calculation. `JobDrainService.countRemaining` selects pending rows with
`run_after <= now`; claims use the existing durable lease mechanism and the
same work/time budgets. Pending work remains pending, and the next invocation
can claim due work; daily scheduling does not mean all backlog fits a single
invocation. Provisioning reconciliation/cleanup and bulk imports share this
endpoint, so they also lose minute-level wakeups. This is pre-launch cadence,
not evidence of production queue-latency or revocation SLO compliance. The
controller's existing next-minute comment does not describe this deployment.

The runner-toolchain continuation authorizes the remaining nine schedules to
be daily under O10 (no hosted paid tier before launch readiness). Each keeps
its first UTC minute-of-hour and runs in hour 0: event-feed-retention at 00:15,
comm-evidence-expiry at 00:20, and payment-cleanup, subscription-lifecycle,
comm-outbox, principal-exit-fence, cohort-export-generate, audit-integrity and
tertiary-notice-dispatch at 00:00. The already-daily drain is unchanged.
This preserves each schedule's earliest daily occurrence rather than adding
another delay. It does not change service logic, leases, expiry or budgets.

Payment cleanup and subscription transitions now wake daily; retention and
evidence-expiry sweeps also run daily. Communication outbox retries, principal
exit fencing, cohort export generation and tertiary notice dispatch lose their
minute-level wakeups; integrity sweeps lose their quarter-hour cadence. Work
may wait until the next day and a bounded invocation may leave backlog. These
are pre-launch cost constraints, not proof of financial, security, delivery or
revocation timing compliance. A real Vercel preview must pass before claiming
preview deployment is unblocked.

The CTO must canary and then cut over every Linux `bp-local-<slot>` supervisor
to `bp-actions-runner:3fe5378015`, after its current job finishes, using the
supervisor procedure below. Do not cut over native `macos-local` runners to a
Linux image. Push both runner-toolchain commits on
`feature/runner-toolchain-1220`, integrate via its PR to dev, update affected
PR heads and retrigger Local gates, workflow-guards and the backend Vercel
preview. Building the image does not replace any running slot.

The supervisor needs, on the Mac that hosts the runners:

- `colima` (Homebrew), which runs the dedicated `bp-ci` VM;
- the `docker` CLI (it talks to the colima socket, not to Docker Desktop);
- `gh`, authenticated for your user with admin on `MILTONADINA/BrightPath`
  (it mints registration tokens and lists or deletes runners);
- `git` and `uuidgen` (image tag and workdir names).

Docker Desktop is not required and is not used.

## Ephemeral supervisor

    scripts/ops/local-actions-runner.sh start [n]   # n slots, default 1
    scripts/ops/local-actions-runner.sh stop        # stop supervisors, deregister
    scripts/ops/local-actions-runner.sh status      # supervisors, containers, GitHub state

Each slot is a host-side supervisor loop. Its pid file and log live in
`~/.local/state/bp-runner/` (override: `BP_RUNNER_STATE`) on the host, entirely
outside the VM. Job workdirs live on the VM's own disk under `/var/lib/bp-runner/`
(override: `BP_RUNNER_BASE`, a path inside the VM; the supervisor spec points it at
a host temp dir). `stop` and `status`
trust a pid file only if it holds digits and that process is this script's
`supervise` loop. Container output (for example an image that crashes at
startup) goes to the same log. Per iteration it:

1. reads the VM socket's group with a root helper and a read-only socket mount
   (`stat -c %g /var/run/docker.sock`); an unreadable or invalid GID backs off
   without starting a job, never falling back to root;
2. creates a fresh workdir `/var/lib/bp-runner/<slot>/<uuid>` on the VM's disk,
   through a throwaway `docker run --user 0:0 --entrypoint sh` against the VM
   daemon (no host share and no sudo involved), then chowns it to `1001:121`
   and chmods it `0750`;
3. mints a registration token inline with `gh api -X POST
   .../registration-token --jq .token` (held in a shell variable; never echoed,
   never written to a host file, passed to Docker by environment, not argv;
   the Docker daemon in the VM does keep container environment in its container
   config for the container's lifetime, see Security model);
4. runs `docker run --rm --user 1001:121 --group-add <socket gid>
   -e RUN_AS_ROOT=false -e EPHEMERAL=1 -e RUNNER_TOKEN ...` with that workdir
   mounted at the same path (so container jobs and service containers resolve
   workspace paths on the VM daemon). The runner takes one job, deregisters and the
   container exits;
5. deletes the workdir (again via an explicitly root throwaway container in the
   VM, including files written by root service containers) and loops.

Errors back off exponentially from 5 s to 300 s (token minting failures, and
containers that die in under 30 s). There is no persistent config volume and no
`--restart`. Resource caps default to `--memory 10g` and `--cpus 6`; override
with `BP_RUNNER_MEMORY` and `BP_RUNNER_CPUS`. Slots run inside the `bp-ci` colima
VM. The first `start` creates it with 8 CPUs, 24 GB memory, a 120 GB disk and
`--mount none` (no host share of any kind);
override with `BP_RUNNER_VM_CPUS` and `BP_RUNNER_VM_MEMORY` (GB, no unit), and
rename the profile with `BP_RUNNER_VM`. These apply only while the VM does not
exist; to resize, delete the VM (see Reverting) so `start` recreates it. Size
the slots to fit the VM, e.g. `BP_RUNNER_CPUS=3 BP_RUNNER_MEMORY=7g ... start 3`.
`stop` signals each supervisor, which `docker stop`s its container (the runner
deregisters on SIGTERM), then removes any runner under the configured name
prefix (default `bp-local-*`) still listed as offline.

`BP_RUNNER_LABELS` and `BP_RUNNER_NAME_PREFIX` override the defaults `bp-local`
and `bp-local` (runner names remain `<prefix>-<slot>`). A canary must also use
an isolated VM, state and workdir root, with a canary-only label; see the
non-root design in `docs/evidence/gate-81-runner-exception-20261127.md`.

Migrating from the old persistent runner: it lived in Docker Desktop and was
also named `bp-runner-1`. The `bp-ci` VM is a separate daemon, so there is no
name conflict; remove the old container and its `bp-runner-config` volume from
Docker Desktop once so its runner does not stay registered and offline.

Why the workdir is not on a host share: with the old layout (`/private/tmp/bp-runner`
shared into the VM over virtiofs) `actions/setup-node` failed untarring Node
(`tar: bin/npm: Cannot open: Permission denied`, likewise `bin/npx`,
`bin/corepack`; the tarball's symlinks). Reproduced 2026-10-18 in the VM: extracting
a tarball containing a symlink on the share fails for both root and uid 1001, and
succeeds on the VM disk. (A bare `ln -s a b` on the share does succeed as root; it is
`tar`'s symlink extraction that is refused.)

Migrating an existing `bp-ci` VM: it was created with a `--mount` of
`/private/tmp/bp-runner`, so `start` now exits 3 until it is recreated. Run `stop`,
then remove the VM (the two colima commands under Reverting, step 5), then `start`.
Runner images are lost with the VM and rebuilt by `start`.

## Switching: `BP_LINUX_RUNNER`

Routed jobs use:

    runs-on: ${{ fromJSON(vars.BP_LINUX_RUNNER || '"ubuntu-latest"') }}

    # route to the local runners
    gh variable set BP_LINUX_RUNNER --repo MILTONADINA/BrightPath --body '["self-hosted","bp-local"]'

    # back to GitHub-hosted (variable absent => "ubuntu-latest")
    gh variable delete BP_LINUX_RUNNER --repo MILTONADINA/BrightPath

Jobs queue until a matching runner is online; if the runners are down, set or
delete the variable rather than waiting.

Jobs pinned to `ubuntu-latest` regardless (each has a comment in the workflow):

- Secret-bearing or privileged (see Security model): every job with
  `environment:`, every `pull_request_target`, `workflow_run` or `issue_comment`
  workflow, any job reading `needs.<id>.outputs` of a job whose `outputs:` expose a secret,
  `deploy-production`,
  `deploy-staging`, `backup-database`, `branch-protection-check`,
  `pr-spec-contract` and `schema-validation` `advisor-gate` (references
  `secrets.`). `e2e-tests` `e2e-backend` is NOT here: it is secret-free
  (service-container Postgres, literal test values); see below.
- `e2e-tests` `e2e-backend` (a `pull_request` job) stays hosted although it is
  secret-free (CTO ruling R-CILA-1): `services:` containers and the dynamic
  service port were never proven on a bp-local runner (colima bp-ci; `act`
  cannot populate `job.services` ports), and its seed step fails on the
  `prisma/migrations`-only schema (`subjects.department_id` comes from
  `supabase/migrations/20260817021000_w008_hod_authority_and_scoping.sql`,
  which the job never applies). That failure is pre-existing and open. Routing
  it needs a real runner proof first. A test pins it secret-free. A proof must
  also cover the fixed `5432:5432` service port: runner containers use the VM's
  host network, so two concurrent slots (or any other 5432 listener in `bp-ci`)
  collide; a dynamic port (`- 5432` with `job.services.postgres.ports[5432]`)
  avoids that, and the image would need `postgresql-client` for the `psql` step.
- `android-build#build-android` (a `pull_request` job) stays hosted for two
  reasons: it is privileged (it reads three secrets, `secrets.SUPABASE_URL`,
  `secrets.SUPABASE_ANON_KEY` and `secrets.API_BASE_URL`, each with a literal
  fallback, so `privilegedRunnerProblems` forbids the shared runner), and Android
  SDK build-tools (aapt2) have no linux-arm64 build. The workflow comment gives both.
- `schema-validation#generated-types-freshness` (a `pull_request` job) stays
  hosted: `supabase db start` and `supabase gen types --local` start the full
  Supabase container set on linux-arm64 through the colima `bp-ci` socket, and no
  run of that on a `bp-local` runner is recorded. It is in `HOSTED_EXEMPTIONS`
  until a runner proof exists, the same standard as `e2e-backend`. Two hazards a
  proof must cover: `supabase/config.toml` fixes the project id and ports, so two
  concurrent slots on the one VM daemon collide; and the job has no `supabase stop`
  step, so on the shared VM daemon a container left by an earlier job could be
  reused and types generated from a stale database.
- `flutter-release` Android build: privileged (signing secrets).
- CodeQL: no linux-arm64 bundle; it runs on main push and dispatch only.
- `macos-latest` iOS build is privileged (it reads `secrets.SUPABASE_URL`,
  `secrets.SUPABASE_ANON_KEY` and `secrets.API_BASE_URL`, each with a literal
  fallback), so it may not use a self-hosted route.

Every other non-privileged `pull_request` job MUST use the routed expression.
`localRunnerRoutingProblems` in `scripts/privileged-runner-rule.mjs` enforces
this (INV-VERIFY-050). Its `HOSTED_EXEMPTIONS` holds only the non-privileged
`pull_request` jobs above that cannot run on the local runner or whose run there
is unproven: `e2e-tests#e2e-backend` and
`schema-validation#generated-types-freshness`. The privileged jobs, `android-build#build-android`, `flutter-release`,
CodeQL and `macos-latest` are not in it: they are excused by other rules
(privileged, not on `pull_request`, or macOS).

These consume hosted minutes and will not run while minutes are exhausted.
Required status contexts are unchanged: job names were not edited.

## Switching: `BP_MACOS_RUNNER` (native macOS route)

Non-privileged `pull_request` jobs that the linux-arm64 container cannot run but a
native macOS arm64 runner can (labels `self-hosted`, `macos-local`) use:

    runs-on: ${{ fromJSON(vars.BP_MACOS_RUNNER || '"ubuntu-latest"') }}

While `BP_MACOS_RUNNER` is unset these jobs stay on their previous GitHub-hosted
`ubuntu-latest` placement, so the route changes nothing until the variable is set.
The list is closed: `MACOS_ROUTED_JOBS` in `scripts/privileged-runner-rule.mjs`
holds each job with its reason, a job on the expression that is not listed fails,
and a listed job that moved, became privileged, left `pull_request` or no longer
exists fails. A privileged job can never use it.

- `ci-comprehensive#test` (16 shards): each vitest shard peaks at about 7-9 GB, too
  close to the default 10 GB per-container cap (`BP_RUNNER_MEMORY`) of the Linux
  slots.
- `flutter-ci#analyze-and-test`: `flutter build apk/appbundle` needs Android SDK
  build-tools (aapt2), which have a darwin-arm64 build but no linux-arm64 build.
- `performance#lighthouse`: Lighthouse CI and `apps/portal/scripts/check-preview.mjs`
  (`channel: 'chrome'`) need Google Chrome, which has a macOS arm64 build but no
  linux-arm64 build.

The jobs assume what the hosted image preinstalls, so the macOS runner host must
provide: Node.js 24.21.0 (with its bundled npm and `npx`) first on the `PATH` of the
runner service, the exact version every workflow's `setup-node` step pins, checked
with `node --version` printing `v24.21.0` from that service environment;
Google Chrome (lighthouse and `check-preview.mjs`), an Android SDK with
`ANDROID_HOME` set in the runner service environment (flutter-ci; the job has no
SDK setup step), Xcode command-line tools, and `curl`. Node is not optional:
`flutter-ci#analyze-and-test` has no `setup-node` step and runs
`bash scripts/mobile-dart-sdk.sh --check` (`npx --yes`) and `node --test` on the
host's Node, and `ci-comprehensive#test` and `performance#lighthouse` run
`pnpm/action-setup` before `setup-node`, whose installer crashed on an old Node
(see Image above). The Linux image pins this Node; nothing pins it on the Mac. The jobs pin `TZ: UTC` where
results can depend on the zone (vitest, flutter tests). `lighthouse` serves the
preview on fixed port 4173, so two lighthouse runs on one Mac at once collide; its
scores are measured on a shared, loaded host rather than a clean VM. Sixteen
vitest shards at 7-9 GB each compete with everything else on the Mac for memory.
One native runner takes one job at a time, so the 16 shards (each with a 60-minute
timeout) and the other two jobs queue behind each other: the required checks of a
PR finish only after the whole queue drains, and every concurrent PR waits behind
it. Register enough runners, or accept that wall-clock time, before setting the
variable.

The macOS runner is not provisioned by this repository and its isolation is not
proven here; `docs/security/agent-runner-permissions.json` declares no macOS runner.
The Linux security model below (no host share, ephemeral container) does not apply
to a native runner: a job runs as a user on the Mac itself, with no container.

The threat is third-party code, not only the PR author. Every same-repository pull
request runs these jobs, including the `dependabot/*` PRs that
`.github/dependabot.yml` opens for the npm, pub and GitHub Actions ecosystems. Those
jobs run `pnpm install` (pnpm 9 runs dependency lifecycle scripts; the repository
sets no `ignore-scripts` or `onlyBuiltDependencies`), `flutter pub get`, and
`npx --yes`, so a new or compromised dependency version executes its own code
natively on the Mac. Before setting the variable, all of the following are required:

1. A dedicated non-admin macOS account that runs only the runner service: not in
   the `admin` group, no sudo rule, no login-keychain secrets, no SSH keys, no `gh`
   or cloud CLI credentials, no other checkouts and no other users' files readable.
2. An independently reviewed macOS runner entry in
   `docs/security/agent-runner-permissions.json` that names that account, its work
   directory and the jobs above. The reviewer is not the operator.
3. A recorded read test from a job on that runner showing it cannot read
   `~/.ssh`, `~/.config/gh`, `.env` files or other users' checkouts (it prints no
   contents), and a canary run of each job above on it.

Without all three the route stays unset. Then:

    gh variable set BP_MACOS_RUNNER --repo MILTONADINA/BrightPath --body '["self-hosted","macos-local"]'

    # back to GitHub-hosted (variable absent => "ubuntu-latest")
    gh variable delete BP_MACOS_RUNNER --repo MILTONADINA/BrightPath

## Security model

The image's final `USER` and each job's explicit `--user` are `1001:121`
(`runner` in the pinned base). `RUN_AS_ROOT=false` keeps the entrypoint running
as that account. The root build layer removes `runner` from `sudo` with
`gpasswd -d runner sudo`: the base's passwordless `%sudo` rule therefore no
longer grants this account sudo access. The image keeps the docker group
(500); each iteration reads the mounted VM socket's real GID and passes
`--group-add` (measured as 991 on bp-ci, not assumed at runtime). The runner
owns `/actions-runner`, `/home/runner`, `/opt/hostedtoolcache` and `/_work`.
The entrypoint's sudo-based Docker-in-Docker service is not enabled; jobs use
the mounted VM socket instead.

This removes default root execution and passwordless sudo membership, not
root-equivalent access through Docker. A read-only bind of the socket in the
root metadata helper is not a Docker API authorization boundary. The socket
mounted into jobs still grants control of the dedicated VM and sibling slots.
The DS-0002 exception is removed, not renewed; the following compensating
controls remain the boundary, including trusted repository branches only.

Three decisions, accepted by the CTO:

1. **Secret-bearing or privileged jobs never run on the self-hosted runner.**
   That is every job with `environment:`, every `pull_request_target`,
   `workflow_run` or `issue_comment` workflow, any job reading
   `needs.<id>.outputs` of a job whose `outputs:` expose a secret, deploy-*, backup-database, branch-protection-check, pr-spec-contract, and any
   job that uses the `secrets` context other than `secrets.GITHUB_TOKEN` in any
   spelling (`secrets.X`, `secrets['X']`, `toJSON(secrets)`, a bare `secrets`,
   a `secrets:` block or `secrets: inherit`), or whose effective token requests
   any write permission (including `id-token: write`) or `write-all`. A job-level
   permission mapping replaces the workflow mapping; an empty mapping grants
   no token permissions. A reusable-workflow call (`uses:`) that is itself
   privileged by any of those (not by workflow name) makes every job of the
   callee privileged, transitively; a remote callee is refused because it cannot
   be inspected. `post-deploy-smoke`, called by the deploy workflows with only a
   `target_url` input, therefore stays on the runner variable. They are pinned to
   `ubuntu-latest` with the comment `# Stays GitHub-hosted: secret-bearing/privileged
   job; never runs on the shared self-hosted runner.` The guard
   `scripts/check-governance-bootstrap-source.mjs` (rule in
   `scripts/privileged-runner-rule.mjs`, clause INV-VERIFY-050) rejects any such
   job whose `runs-on` is not exactly `ubuntu-latest` (GitHub-hosted
   `macos-latest` is also admitted for the iOS build); a matrix or expression
   `runs-on` is refused.
2. **Runner containers are ephemeral**: one job per container, fresh workdir,
   then exit. Files a job writes inside the runner container (caches, tool
   installs, files outside the workspace) do not survive to the next job. That is
   all this guarantees: images, volumes, networks and containers a job creates
   through docker.sock persist in the `bp-ci` VM, and files written under
   `/var/lib/bp-runner` outside the job's own workdir persist on the VM disk
   (see the shared-directory note below).
3. **Jobs run in a dedicated colima VM, never in Docker Desktop.** Runner
   containers get the docker.sock of that VM (for docker steps such as the
   semgrep container; `services:` containers and `supabase db start` have no
   recorded run on a bp-local runner, so those jobs stay hosted), which
   is root-equivalent inside the VM. Docker Desktop is NOT used because it shares
   `/Users` with its VM by default: a job holding its socket could run
   `docker run -v /Users/<you>:/h` and read `~/.config/gh` (an admin token),
   `.env` files and everything else in the home directory. The `bp-ci` colima VM
   has NO host share (created with `--mount none`), and `start` refuses to launch
   slots (exit 3, printing how to recreate the VM) if `/proc/mounts` shows ANY
   virtiofs, 9p or sshfs mount; an empty `/Users` directory that docker auto-creates
   for a missing bind source is not a share. (Before 2026-10-18 the one permitted
   share was the workdir root; that was dropped, see the symlink note above.) Verified 2026-10-17: a container in the VM that bind-mounts
   `/Users/milto` sees an empty directory. The VM is started with
   `--activate=false` so it never becomes the default Docker context for other
   tooling. Never add host mounts to the `bp-ci` profile.

The registration token reaches the container as the `RUNNER_TOKEN` environment
variable. The image's `/entrypoint.sh` runs `export -n RUNNER_TOKEN`, so
processes it starts do not inherit it, and it unsets it only when
`UNSET_CONFIG_VARS=true` (not set here, because the exit-time deregistration
needs the token). Removing sudo membership does not protect it from a job
with the VM socket. The VM's Docker daemon also stores the container environment in
its container config while the container exists. A job holding docker.sock can
therefore `docker inspect` the sibling slots' containers and read their
`RUNNER_TOKEN`. Treat a compromised job as able to obtain registration tokens
(valid for one hour) and so to register a rogue runner for the repo.

The VM-local directory `/var/lib/bp-runner` is also visible to such a job: it can
read or tamper with other slots' workdirs (source checkouts, caches, artifacts)
while they run. Supervisor pid files and logs live on the host and are not
reachable from the VM at all, and the scripts verify a pid before signalling it, so a job cannot
make `stop` signal arbitrary host processes. Slots are isolated from each other
only by being ephemeral, not by any boundary against a job with docker.sock.

Runner containers use `--network host`, i.e. the `bp-ci` VM's network. Whether a
job can reach the Mac's loopback or LAN services through the VM's NAT gateway
has not been tested; assume it can and keep nothing unauthenticated listening
on the Mac that you would not expose to CI.

Fork PRs must never reach the runner, but no workflow job enforces that: the
jobs on the variable run on plain `pull_request` with no fork-head guard. The
control is repository settings: forking of the private repo disabled and the
private-fork Actions policy set to run no workflows from fork pull requests
(Settings > Actions > General, fork pull request workflows). Both are checked
by `.github/workflows/branch-protection-check.yml`, which fails when
`allow_forking` is not false or the private-fork policy permits runs, approval,
write tokens or secrets. If that verifier is red or has not run, treat the
runner as exposed to fork code. Never make the repo public while the variable
is set, and never register runners at org level shared with other repos.

Repository-only posture proof: `python3 -B scripts/security-build-posture.py
--workflows` checks the entire workflow corpus with the immutable-action and
privileged-runner guards, then executes the shipped governance verifier against
synthetic fork-policy and misplaced governance-credential API responses. It is
also run by `scripts/privileged-runner-rule.test.mjs`. It does not inspect real
account settings, host credentials, runner VM egress or production credentials.
The supply-chain guard carries no floating-action exception: every workflow
`uses:` reference must be a full commit SHA or the guard fails.

## Start at login (launchd)

`~/Library/LaunchAgents/com.brightpath.actions-runner.plist` (replace paths; the
agent needs `gh` already authenticated for your user and `colima` and `docker`
installed, see Prerequisites; `start` boots the `bp-ci` VM itself):

    <?xml version="1.0" encoding="UTF-8"?>
    <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
    <plist version="1.0">
    <dict>
      <key>Label</key><string>com.brightpath.actions-runner</string>
      <key>ProgramArguments</key>
      <array>
        <string>/Users/milton/Projects/BrightPath-runtime/work/ci-runner/scripts/ops/local-actions-runner.sh</string>
        <string>start</string>
        <string>1</string>
      </array>
      <key>EnvironmentVariables</key>
      <dict>
        <key>PATH</key><string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
      </dict>
      <key>RunAtLoad</key><true/>
      <key>AbandonProcessGroup</key><true/>
      <key>StandardOutPath</key><string>/Users/milton/.local/state/bp-runner/launchd.log</string>
      <key>StandardErrorPath</key><string>/Users/milton/.local/state/bp-runner/launchd.log</string>
    </dict>
    </plist>

    launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.brightpath.actions-runner.plist

`start` returns after launching the detached supervisors, hence
`AbandonProcessGroup`. Create `~/.local/state/bp-runner` once before bootstrapping
(launchd opens the log before `start` runs). After a reboot
the VM and supervisors are down; `stop` still works (it tolerates an unreachable
Docker daemon) and removes stale offline runners.
`start` fails if `colima`, `docker` or `gh` is not on the agent's PATH, if `gh`
is not authenticated, if the VM cannot boot, or if the `bp-ci` VM has any
host share at all (exit 3); read `launchd.log`. Once
running, the supervisors back off and retry through a VM or Docker restart.

## Capacity notes

- One slot runs one job at a time. Workflows with a PR trigger carry a
  `concurrency` group with `cancel-in-progress` true for PR runs only, so a
  running main/scheduled run is never cancelled. GitHub keeps at most one
  PENDING run per group even with `cancel-in-progress: false`, so only PR runs
  share a group (`github.workflow`-`github.ref`). Each push, schedule or
  dispatch run gets its own group keyed on `github.run_id`, so none is ever
  dropped while it waits for a slot. The exception is `backend-deploy`: its
  deploys of one ref share a group so they stay serialised, and a newer push
  replaces a still-pending deploy (latest wins).
- Jobs most likely to press the memory cap: `typecheck`
  and `backend-deploy` build-and-test. Raise `BP_RUNNER_MEMORY` or move a job to
  `ubuntu-latest` if it is OOM-killed.
- Jobs that start containers (semgrep,
  ZAP) use the `bp-ci` VM's Docker daemon, so they cannot collide with
  containers or ports in Docker Desktop.
- The Mac must be awake.

## Reverting when minutes renew

1. `gh variable delete BP_LINUX_RUNNER --repo MILTONADINA/BrightPath`.
2. Confirm a PR's jobs are picked up by GitHub-hosted runners.
3. `launchctl bootout gui/$(id -u)/com.brightpath.actions-runner` and delete the
   plist, if installed.
4. `scripts/ops/local-actions-runner.sh stop` (deregisters the runners).
5. Remove the VM, with its `bp-actions-runner:*` images and containers:
   `colima stop --profile bp-ci`, then `colima delete --profile bp-ci`.
6. Optional: delete `~/.local/state/bp-runner`. Job workdirs vanish with the VM.

The workflow edits can stay; with the variable unset they behave as before. That
includes `gitleaks.yml`: it skips its SARIF artifact upload whenever
`BP_LINUX_RUNNER` is set to any non-empty value, even `ubuntu-latest` (the upload needs the workspace under `$HOME`, which the
runner VM disk is not), and uploads as before when the variable is unset. The
secret-bearing job pins are permanent and correct either way. The governance guard
pins the required `Enforcement machinery` and `OpenAPI spec freshness` jobs to
exactly the variable expression, as stated in `INV-VERIFY-050`.

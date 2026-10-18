# Local GitHub Actions runner

## Why it exists

GitHub-hosted Actions minutes are exhausted, and Vercel and Supabase stay
unpaid until production. Until the minutes renew, non-privileged CI runs on
EPHEMERAL self-hosted runners (`bp-local-<slot>`, labels `self-hosted`, `Linux`,
`ARM64`, `bp-local`) in Docker on the owner's Mac.

## Image

`scripts/ops/runner/Dockerfile` builds on the same digest-pinned base as before
(`myoung34/github-runner@sha256:1b947d24...4101`, runner 2.337.0, Ubuntu noble).
That base lacks tools GitHub's hosted ubuntu image preinstalls, and the routed
jobs use them (for example `spawnSync ruby ENOENT` in Gate integrity). The
Dockerfile adds, by exact apt package name: `ruby`, `python3`, `python3-pip`,
`python3-venv`, `jq`, `shellcheck`, `unzip`, `zip`, `xz-utils`,
`build-essential`, `curl`, `git`, `ripgrep`, `rsync`, `openssh-client`, `wget`,
`ca-certificates`, `procps` and `uuid-runtime` (the last two are used by the
supervisor spec, which runs in-job). The apt lists are deleted in the same layer.

The image is tagged `bp-actions-runner:<first 10 chars of git hash-object of
the Dockerfile>`, so any Dockerfile edit produces a new tag and `start` rebuilds
automatically. Setup actions (`setup-node`, `setup-go`, `setup-deno`,
`supabase/setup-cli`) still install their own tools at run time.

## Prerequisites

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
`~/.local/state/bp-runner/` (override: `BP_RUNNER_STATE`), deliberately outside
`/private/tmp/bp-runner/` (override: `BP_RUNNER_BASE`, meant only for the supervisor spec on Linux), which the VM mounts writable. `stop` and `status`
trust a pid file only if it holds digits and that process is this script's
`supervise` loop. Container output (for example an image that crashes at
startup) goes to the same log. Per iteration it:

1. mints a registration token inline with `gh api -X POST
   .../registration-token --jq .token` (held in a shell variable; never echoed,
   never written to a host file, passed to Docker by environment, not argv;
   the Docker daemon in the VM does keep container environment in its container
   config for the container's lifetime, see Security model);
2. creates a fresh workdir `/private/tmp/bp-runner/<slot>/<uuid>`;
3. runs `docker run --rm -e EPHEMERAL=1 -e RUNNER_TOKEN ...` with that workdir
   mounted at the same path (so container jobs and service containers resolve
   workspace paths on the host). The runner takes one job, deregisters and the
   container exits;
4. deletes the workdir and loops.

Errors back off exponentially from 5 s to 300 s (token minting failures, and
containers that die in under 30 s). There is no persistent config volume and no
`--restart`. Resource caps default to `--memory 10g` and `--cpus 6`; override
with `BP_RUNNER_MEMORY` and `BP_RUNNER_CPUS`. Slots run inside the `bp-ci` colima
VM. The first `start` creates it with 8 CPUs, 24 GB memory and a 120 GB disk;
override with `BP_RUNNER_VM_CPUS` and `BP_RUNNER_VM_MEMORY` (GB, no unit), and
rename the profile with `BP_RUNNER_VM`. These apply only while the VM does not
exist; to resize, delete the VM (see Reverting) so `start` recreates it. Size
the slots to fit the VM, e.g. `BP_RUNNER_CPUS=3 BP_RUNNER_MEMORY=7g ... start 3`.
`stop` signals each supervisor, which `docker stop`s its container (the runner
deregisters on SIGTERM), then removes any `bp-local-*` runner still listed as
offline.

Migrating from the old persistent runner: it lived in Docker Desktop and was
also named `bp-runner-1`. The `bp-ci` VM is a separate daemon, so there is no
name conflict; remove the old container and its `bp-runner-config` volume from
Docker Desktop once so its runner does not stay registered and offline.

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
  `pr-spec-contract`, `e2e-tests` `e2e-backend` and `schema-validation`
  `advisor-gate` (both reference `secrets.`).
- Android builds (`android-build`, `flutter-ci` analyze-and-test,
  `flutter-release`): Android SDK build-tools have no linux-arm64 build.
- Lighthouse CI (needs Google Chrome) and CodeQL (no linux-arm64 bundle).
- The portal vitest `test` matrix in `ci-comprehensive`: each shard peaks at
  about 7-9 GB, too close to the default 10 GB per-container cap (`BP_RUNNER_MEMORY`).
- `macos-latest` iOS build is untouched.

These consume hosted minutes and will not run while minutes are exhausted.
Required status contexts are unchanged: job names were not edited.

## Security model

Three decisions, accepted by the CTO:

1. **Secret-bearing or privileged jobs never run on the self-hosted runner.**
   That is every job with `environment:`, every `pull_request_target`,
   `workflow_run` or `issue_comment` workflow, any job reading
   `needs.<id>.outputs` of a job whose `outputs:` expose a secret, deploy-*, backup-database, branch-protection-check, pr-spec-contract, and any
   job that uses the `secrets` context other than `secrets.GITHUB_TOKEN` in any
   spelling (`secrets.X`, `secrets['X']`, `toJSON(secrets)`, a bare `secrets`,
   a `secrets:` block or `secrets: inherit`), or requests `id-token: write` or
   `write-all` permissions. A reusable-workflow call (`uses:`) that is itself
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
   `/private/tmp/bp-runner` outside the job's own workdir persist on the host
   (see the shared-directory note below).
3. **Jobs run in a dedicated colima VM, never in Docker Desktop.** Runner
   containers get the docker.sock of that VM (needed for `services:` containers
   and docker steps such as `supabase db start` and the semgrep container), which
   is root-equivalent inside the VM. Docker Desktop is NOT used because it shares
   `/Users` with its VM by default: a job holding its socket could run
   `docker run -v /Users/<you>:/h` and read `~/.config/gh` (an admin token),
   `.env` files and everything else in the home directory. The `bp-ci` colima VM
   mounts ONLY `/private/tmp/bp-runner`, and `start` refuses to launch slots
   unless that is the VM's sole host share (checked from `/proc/mounts`; an empty
   `/Users` directory that docker auto-creates for a missing bind source is not a
   share). Verified 2026-10-17: a container in the VM that bind-mounts
   `/Users/milto` sees an empty directory. The VM is started with
   `--activate=false` so it never becomes the default Docker context for other
   tooling. Never add host mounts to the `bp-ci` profile.

The registration token reaches the container as the `RUNNER_TOKEN` environment
variable. The image's `/entrypoint.sh` runs `export -n RUNNER_TOKEN`, so
processes it starts do not inherit it, and it unsets it only when
`UNSET_CONFIG_VARS=true` (not set here, because the exit-time deregistration
needs the token). Whether a job with `sudo` can read it from `/proc/1/environ`
was not tested. The VM's Docker daemon also stores the container environment in
its container config while the container exists. A job holding docker.sock can
therefore `docker inspect` the sibling slots' containers and read their
`RUNNER_TOKEN`. Treat a compromised job as able to obtain registration tokens
(valid for one hour) and so to register a rogue runner for the repo.

The writable shared directory `/private/tmp/bp-runner` is also visible to such a
job: it can read or tamper with other slots' workdirs (source checkouts, caches,
artifacts) while they run. Supervisor pid files and logs are kept out of that
directory, and the scripts verify a pid before signalling it, so a job cannot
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
        <string>/Users/milto/Projects/BrightPath-runtime/work/ci-runner/scripts/ops/local-actions-runner.sh</string>
        <string>start</string>
        <string>1</string>
      </array>
      <key>EnvironmentVariables</key>
      <dict>
        <key>PATH</key><string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
      </dict>
      <key>RunAtLoad</key><true/>
      <key>AbandonProcessGroup</key><true/>
      <key>StandardOutPath</key><string>/private/tmp/bp-runner/launchd.log</string>
      <key>StandardErrorPath</key><string>/private/tmp/bp-runner/launchd.log</string>
    </dict>
    </plist>

    launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.brightpath.actions-runner.plist

`start` returns after launching the detached supervisors, hence
`AbandonProcessGroup`. `/private/tmp` can be cleared on reboot; `start` recreates it. After a reboot
the VM and supervisors are down; `stop` still works (it tolerates an unreachable
Docker daemon) and removes stale offline runners.
`start` fails if `colima`, `docker` or `gh` is not on the agent's PATH, if `gh`
is not authenticated, if the VM cannot boot, or if the `bp-ci` VM has any host
share other than `/private/tmp/bp-runner` (exit 3); read `launchd.log`. Once
running, the supervisors back off and retry through a VM or Docker restart.

## Capacity notes

- One slot runs one job at a time. Workflows with a PR trigger carry a
  `concurrency` group that cancels superseded PR runs only; main pushes and
  scheduled runs are never cancelled.
- Jobs most likely to press the memory cap: `typecheck`
  and `backend-deploy` build-and-test. Raise `BP_RUNNER_MEMORY` or move a job to
  `ubuntu-latest` if it is OOM-killed.
- Jobs that start containers (`schema-validation` `supabase db start`, semgrep,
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
6. Optional: delete `/private/tmp/bp-runner` and `~/.local/state/bp-runner`.

The workflow edits can stay; with the variable unset they behave as before. The
secret-bearing job pins are permanent and correct either way. The governance guard
pins the required `Enforcement machinery` and `OpenAPI spec freshness` jobs to
exactly the variable expression, as stated in `INV-VERIFY-050`.

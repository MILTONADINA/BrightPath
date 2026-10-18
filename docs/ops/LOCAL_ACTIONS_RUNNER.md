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
`ca-certificates`. The apt lists are deleted in the same layer.

The image is tagged `bp-actions-runner:<first 10 chars of git hash-object of
the Dockerfile>`, so any Dockerfile edit produces a new tag and `start` rebuilds
automatically. Setup actions (`setup-node`, `setup-go`, `setup-deno`,
`supabase/setup-cli`) still install their own tools at run time.

## Ephemeral supervisor

    scripts/ops/local-actions-runner.sh start [n]   # n slots, default 1
    scripts/ops/local-actions-runner.sh stop        # stop supervisors, deregister
    scripts/ops/local-actions-runner.sh status      # supervisors, containers, GitHub state

Each slot is a host-side supervisor loop (pid file and log under
`/private/tmp/bp-runner/`). Per iteration it:

1. mints a registration token inline with `gh api -X POST
   .../registration-token --jq .token` (held in a shell variable; never echoed,
   never written to disk, passed to Docker by environment, not argv);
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
VM (default 8 CPUs, 24 GB, override with `BP_RUNNER_VM_CPUS` and
`BP_RUNNER_VM_MEMORY` before its first start); size the slots to fit it, e.g.
`BP_RUNNER_CPUS=3 BP_RUNNER_MEMORY=7g ... start 3`.
`stop` signals each supervisor, which `docker stop`s its container (the runner
deregisters on SIGTERM), then removes any `bp-local-*` runner still listed as
offline.

Migrating from the old persistent runner: the old container is also named
`bp-runner-1`. Remove it and its `bp-runner-config` volume once, with Docker,
before the first `start`; otherwise the name conflict makes the supervisor back off.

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
  `environment:`, every `pull_request_target` workflow, `deploy-production`,
  `deploy-staging`, `backup-database`, `branch-protection-check`,
  `pr-spec-contract`, `e2e-tests` `e2e-backend` and `schema-validation`
  `advisor-gate` (both reference `secrets.`).
- Android builds (`android-build`, `flutter-ci` analyze-and-test,
  `flutter-release`): Android SDK build-tools have no linux-arm64 build.
- Lighthouse CI (needs Google Chrome) and CodeQL (no linux-arm64 bundle).
- The portal vitest `test` matrix in `ci-comprehensive`: each shard peaks at
  about 7-9 GB, too close to the 10 GB cap on a 12 GB Docker VM.
- `macos-latest` iOS build is untouched.

These consume hosted minutes and will not run while minutes are exhausted.
Required status contexts are unchanged: job names were not edited.

## Security model

Three decisions, accepted by the CTO:

1. **Secret-bearing or privileged jobs never run on the self-hosted runner.**
   That is every job with `environment:`, every `pull_request_target` workflow,
   deploy-*, backup-database, branch-protection-check, pr-spec-contract, and any
   job that references `secrets.X` other than `GITHUB_TOKEN`. They are pinned to
   `ubuntu-latest` with the comment `# Stays GitHub-hosted: secret-bearing/privileged
   job; never runs on the shared self-hosted runner.` The guard
   `scripts/check-governance-bootstrap-source.mjs` (rule in
   `scripts/privileged-runner-rule.mjs`, clause INV-VERIFY-050) rejects any such
   job whose `runs-on` is not `ubuntu-latest` (GitHub-hosted `macos-latest` is
   also admitted for the iOS build).
2. **Runners are ephemeral**: one job per container, fresh workdir, then exit.
   Nothing a job writes (caches, tool installs, files outside the workspace)
   survives to the next job.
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

Never enable the runners for fork PRs, never make the repo public while the
variable is set, and never register runners at org level shared with other repos.

## Start at login (launchd)

`~/Library/LaunchAgents/com.brightpath.actions-runner.plist` (replace paths; the
agent needs `gh` already authenticated for your user and `colima` installed;
`start` boots the `bp-ci` VM itself):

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
`AbandonProcessGroup`. `/private/tmp` can be cleared on reboot; `start` recreates it.
If Docker is not up yet at login, `start` fails; the supervisors themselves
survive Docker restarts by backing off and retrying.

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
5. Optional: delete `/private/tmp/bp-runner` and the `bp-actions-runner:*` images.

The workflow edits can stay; with the variable unset they behave as before. The
secret-bearing job pins are permanent and correct either way. The governance guard
pins the required `Enforcement machinery` and `OpenAPI spec freshness` jobs to
exactly the variable expression, as stated in `INV-VERIFY-050`.

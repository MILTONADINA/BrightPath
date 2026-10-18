# Local GitHub Actions runner

## Why it exists

GitHub-hosted Actions minutes are exhausted, and Vercel and Supabase stay
unpaid until production. Until the minutes renew, CI runs on a self-hosted
runner (`bp-local-1`, labels `self-hosted`, `Linux`, `ARM64`, `bp-local`) in
Docker on the owner's Mac.

Container: image `myoung34/github-runner` pinned by digest
(`sha256:1b947d24...4101`, runner 2.337.0 on Ubuntu noble), `--network host`,
the host Docker socket, 6 CPUs, 6 GB memory, `--restart unless-stopped`. The
work directory `/private/tmp/bp-runner/work` is mounted at the same path inside
the container so container jobs and service containers resolve workspace paths
on the host. Runner config lives in a Docker volume, so restarts do not
re-register.

## Switching: `BP_LINUX_RUNNER`

Every Linux job uses:

    runs-on: ${{ fromJSON(vars.BP_LINUX_RUNNER || '"ubuntu-latest"') }}

The repository variable `BP_LINUX_RUNNER` holds a JSON value.

    # route to the local runner
    gh variable set BP_LINUX_RUNNER --repo MILTONADINA/BrightPath --body '["self-hosted","bp-local"]'

    # back to GitHub-hosted (variable absent => "ubuntu-latest")
    gh variable delete BP_LINUX_RUNNER --repo MILTONADINA/BrightPath

Jobs queue until a matching runner is online; if the runner is down, set or
delete the variable rather than waiting.

Jobs that stay on `ubuntu-latest` regardless (each has a comment in the
workflow): Android builds (`android-build`, `flutter-ci` analyze-and-test,
`flutter-release`; Android SDK build-tools have no linux-arm64 build),
Lighthouse CI (needs Google Chrome, no linux-arm64 build), CodeQL (no
linux-arm64 bundle), and the portal vitest `test` matrix in `ci-comprehensive`
(each shard peaks at about 7-9 GB, above the 6 GB container limit). The
`macos-latest` iOS job is untouched. These consume hosted minutes and will not
run while minutes are exhausted.

Required status contexts are unchanged: job names were not edited.

## Managing the runner

    scripts/ops/local-actions-runner.sh start        # start or create runner 1
    scripts/ops/local-actions-runner.sh stop         # stop all bp-runner-* containers
    scripts/ops/local-actions-runner.sh status       # containers + GitHub-side state
    scripts/ops/local-actions-runner.sh add 2        # create runner bp-local-2
    scripts/ops/local-actions-runner.sh remove 2     # deregister and delete runner 2

Needs Docker running and `gh` authenticated with admin rights on the repo. The
script mints the registration token inline and hands it to Docker through the
environment; it is never printed or written to a file.

## Security model

- The repository is private and takes no fork PRs (see `BRANCHING_STRATEGY`).
  That is the only reason a self-hosted runner is acceptable.
- Jobs receive repository secrets and can reach the host Docker socket, which
  is root-equivalent on the Docker VM. Anyone who can run a workflow on this
  repo can run code on the owner's machine.
- Never enable the runner for fork PRs, never make the repo public while the
  variable is set, and never register the runner at org level shared with other
  repos.
- The runner runs as root inside its container; jobs share one persistent
  filesystem. Caches and tool installs outside `$GITHUB_WORKSPACE` (for example
  `$HOME/go` for nuclei) persist between runs.

## Capacity notes

- One runner runs one job at a time, so a PR's jobs run serially. Workflows
  with a PR trigger carry a `concurrency` group that cancels superseded PR
  runs only; main pushes and scheduled runs are never cancelled.
- Each runner container is capped at 6 CPUs and 6 GB. Extra runners
  (`add <n>`) each get their own 6 GB cap, so several busy runners can exceed
  Docker's VM memory; size Docker Desktop accordingly.
- Jobs most likely to press the 6 GB limit: `typecheck`, `e2e-backend`
  (`--max-old-space-size=8192`) and `backend-deploy` build-and-test. Move one
  to `ubuntu-latest` if it is OOM-killed.
- Jobs that start containers (`e2e-backend` Postgres service on port 5432,
  `schema-validation` `supabase db start`, semgrep, ZAP) use the host Docker
  daemon; stop any local Supabase stack that holds the same container names or
  ports first.
- The Mac must be awake and Docker running. The container restarts with Docker.

## Reverting when minutes renew

1. `gh variable delete BP_LINUX_RUNNER --repo MILTONADINA/BrightPath`.
2. Confirm a PR's jobs are picked up by GitHub-hosted runners.
3. `scripts/ops/local-actions-runner.sh remove 1` (and any extra runners).
4. Optional: delete the `/private/tmp/bp-runner` directory.

The workflow edits can stay; with the variable unset they behave as before.
The governance guard (`scripts/check-governance-bootstrap-source.mjs`) pins the
required `Enforcement machinery` and `OpenAPI spec freshness` jobs to exactly
this `runs-on` expression, as stated in `INV-VERIFY-050`.

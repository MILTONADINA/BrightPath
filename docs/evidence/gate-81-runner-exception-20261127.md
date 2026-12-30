# Gate [81]: time-boxed exception for the local runner image, non-root design

Date: 2026-11-27. Branch: `feature/gate-w-supply-chain-20261127b`.
Invariants: INV-SEC-071 (container/IaC scan fails closed), INV-SEC-087 (no root images).

## Decision

After the gate [81] commits on this branch (61b4b1d271, aec20e3261), the only finding left
is `trivy:DS-0002:scripts/ops/runner/Dockerfile` (HIGH, "image runs as root"). The
self-hosted runner `bp-local-1` runs the five required checks of every pull request, so its
start-up path cannot change while batches merge. CTO decision (roadmap decision log): a
time-boxed exception now; the non-root runner ships as a separate change.

- Register entry: `security/supply-chain-exceptions.json`, `finding_id`
  `trivy:DS-0002:scripts/ops/runner/Dockerfile`, owner `platform-ops`, `expires_at`
  `2026-12-18`. The checker accepts any future ISO-8601 date and has no minimum or
  maximum window, so the decided date is used. It is scoped to this one file: the same rule on any
  other Dockerfile still fails.
- From 2026-12-18 gate [81] fails with `EXCEPTION_EXPIRED` and `FINDING_ABOVE_THRESHOLD`
  again. Before then, either the non-root runner below lands or the entry is renewed in a
  reviewed diff.
- The gate no longer passes silently over a covered finding: `check-container-iac-scan.mjs`
  prints one `EXCEPTION_LIVE <finding> (<severity>) owner=… expires_at=… days_left=…` line
  per exception it applied, and `excepted=<n>` on the PASS line. A new test pins this
  behaviour, and the gate [81] test floor goes from 14 to 15.

## Why the image is root today

- The base `myoung34/github-runner` entrypoint registers and runs the runner as root by
  default (`RUN_AS_ROOT=true`). When the image has a non-root `USER` it stops with
  `RUN_AS_ROOT env var is set to true but the user has been overridden` (seen while
  testing 61b4b1d271).
- `scripts/ops/local-actions-runner.sh` (it lives in `scripts/ops/`, not
  `scripts/ops/runner/`) mounts the bp-ci colima VM's `/var/run/docker.sock` into each job
  container, because `services:` and docker steps need it. That socket is root-equivalent
  inside the VM in any case.
- The same script's `vm_sh` helper reuses this image (`docker run --rm --network none
  --entrypoint sh -v BASE:BASE <image>`) to `mkdir -p` and `find -delete` the per-job
  directories under the root-owned VM path `BASE=/var/lib/bp-runner`. If the image's
  default user stopped being root, `vm_mkdir` would fail and every slot would go into
  back-off.

## Non-root design (follow-up job)

Change the Dockerfile and `local-actions-runner.sh` together, in one commit:

1. Dockerfile: end with the base image's unprivileged runner account (`USER runner`, or
   the numeric uid:gid of that account; read it from the pinned base, do not assume it).
   Give that account ownership of any tool-cache path the image prepares (for example
   `/opt/hostedtoolcache`) and of the runner home. Leave the apt layer as root.
2. `vm_sh`: pass `--user 0:0` explicitly. Its mkdir and delete work in the root-owned VM
   `BASE` must stay root on purpose, and must not depend on the image default.
3. `vm_mkdir`: after `mkdir -p`, `chown <runner uid>:<runner gid>` the job directory, then
   `chmod 0750` it. The job container then owns `RUNNER_WORKDIR`. `vm_rmdir` stays root,
   so it can still delete files that service or docker-step containers wrote there as root.
4. Docker socket: read the socket's group inside the VM once per slot iteration
   (`vm_sh 'stat -c %g /var/run/docker.sock'` with the socket mounted read-only). Pass it to
   the job container as `--group-add <gid>`. Fail the iteration, with the usual back-off,
   if the GID cannot be read; never fall back to root.
5. Job container: add `-e RUN_AS_ROOT=false` and `--user <runner uid>:<runner gid>` to the
   `docker run` in the slot loop. Keep `EPHEMERAL=1`, `DISABLE_AUTO_UPDATE=1` and the
   environment-only token unchanged.
6. Make `LABELS=bp-local` and `RUNNER_NAME=bp-local-<slot>` overridable
   (`BP_RUNNER_LABELS`, `BP_RUNNER_NAME_PREFIX`), the same way `BP_RUNNER_VM`,
   `BP_RUNNER_BASE` and `BP_RUNNER_STATE` already are. A canary then cannot take real PR
   jobs.
7. Remove the register entry in the same commit. Gate [81] must then pass with
   `excepted=0` and no `EXCEPTION_LIVE` line.

### Testing without stopping the live runner

- Work in a separate clone. The image tag is the blob hash of the Dockerfile
  (`image_tag`), so the changed Dockerfile builds under a new tag. The running slots keep
  the tag they started with.
- Use an isolated VM and state, so nothing is shared with `bp-ci`:
  `BP_RUNNER_VM=bp-ci-canary BP_RUNNER_STATE=<fresh dir> BP_RUNNER_BASE=/var/lib/bp-runner-canary`.
  With `BP_RUNNER_LABELS=bp-local-canary`, no `runs-on: [self-hosted, ..., bp-local]` job
  can be routed to it.
- Offline checks in the canary VM (no registration token needed): run the new image with
  the same `--user`, `--group-add` and mounts as the slot loop, as
  `--entrypoint bash -c 'id; docker version; docker run --rm hello-world; touch "$RUNNER_WORKDIR/x"'`.
  Then confirm `vm_rmdir` deletes a job directory that holds a root-owned file written by
  a sibling container.
- Extend `scripts/local-actions-runner.test.mjs` (it already overrides `BP_RUNNER_BASE`).
  Assert that `vm_sh` passes `--user 0:0`, that the job `docker run` carries
  `RUN_AS_ROOT=false`, `--user` and `--group-add`, and that a GID read failure backs off
  instead of starting a root container.
- Online canary: register one canary slot with the canary label and run a
  `workflow_dispatch` of a feature-branch workflow that targets `bp-local-canary` and runs
  the five required-check commands. Watch especially for jobs that call `sudo` or write
  outside the work directory.
- Cut-over: between merge batches, run `local-actions-runner.sh stop` (it stops the
  containers with a 60 s grace period, so pick a moment when no job is in flight), then
  `start`, then check that one PR's five required checks pass on `bp-local-1`.

## Check: pnpm used for the gate [79] SBOMs

- The version and integrity pin live in `scripts/sbom.mjs`: `PNPM_SBOM_VERSION = '11.29.0'`
  and `PNPM_SBOM_INTEGRITY` (the registry `dist.integrity` sha512). `pinnedPnpm()` runs
  `npm pack pnpm@11.29.0 --pack-destination <mktemp dir>`, and refuses the tarball unless
  its sha512 equals the pin. It then unpacks the tarball and runs `package/bin/pnpm.mjs`
  through the current Node with `--pm-on-fail=ignore sbom ... --lockfile-only --prod`.
  The repository's own pnpm 9.15.4 (`packageManager`) is never replaced.
- The run installs nothing and rewrites nothing. After a full gate [79] run,
  `pnpm-lock.yaml` and `backend/package-lock.json` hash the same as before, no file under
  the repository is newer than the start marker, and `git status --short` lists only this
  change.
- pnpm 11 prints `The "pnpm" field in package.json is no longer read by pnpm ... "pnpm.overrides"`.
  This does not affect a lockfile-only SBOM: pnpm 10+ reads the `overrides:` block in
  `pnpm-workspace.yaml`, which gates [7]/[7c] keep identical to `package.json`, and the
  resolved versions come from the committed lockfile.
- pnpm 11 reads the pnpm 9 lockfile (`lockfileVersion: '9.0'`) correctly. Tested on a
  staged copy, never the repository lockfile:
  - The committed lockfile gives portal components=550, inside the closure 547..552.
  - With `is-number@7.0.0` planted as an extra production dependency of `apps/portal`:
    - The SBOM from the committed lockfile fails the closure check with
      `SBOM_COMPONENT_MISSING 1: is-number@7.0.0`.
    - pnpm 11.29.0 run on the planted lockfile lists the planted package and passes.
- End to end, the gate binds the SBOM to the working-tree lockfile digest. A planted
  dependency that is actually committed therefore appears in the regenerated SBOM. This is
  correct: the SBOM describes the lockfile.

## Check: GE launcher and the uid 10001 graph-tool images

- `~/Projects/BrightPath-runtime/ge.sh` passes no `--user`, mounts nothing and pins no
  image. It only runs `exec npx --yes @agile-graph/engine@latest -C <ge-workspace>`, which
  is unpinned and live from npm (the latest version is 0.8.0, the same as the cached copy
  read here).
- The engine (0.8.0, `dist/execution/docker.js`) starts each check with:
  - `docker run --rm --pull=never --network=none --cap-drop=ALL`;
  - `--user <host uid>:<host gid>` (it refuses to run when the host uid is 0);
  - `--mount type=bind,source=<fresh view>,target=/workspace --workdir /workspace`;
  - `--env HOME=/tmp`;
  - the image id found by `docker image inspect`.
- Because `--user` overrides the image `USER 10001:10001`, the uid change has no effect
  under this launcher. What matters is that everything the checks read under `/opt` is
  `a+rX` and that `HOME=/tmp`, and both hold.
- Digest pins: `.graph/project.json` (and the `ge-workspace` copy) pin image ids
  `sha256:7c360e05…`, `53c00957…`, `8c4082ba…` and `0a4ef0c3…`. Images that were already
  built keep their ids. A rebuild from the changed Dockerfiles gives new ids, which must
  be re-pinned in both files.
- None of the pinned ids exists on the `default`, `desktop-linux` or `colima-bp-ci` Docker
  contexts of this host. The engine would therefore stop with "Verification image must
  already be provisioned locally" whether or not this change is kept. All of these checks
  are `optional: true`.

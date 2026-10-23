# Pending governance-bound edits (prepared, not applied)

Several changes this lane needs touch governance-protected paths:
`.github/workflows/`, anything under `scripts/`, and
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`. The list the maintenance
tool enforces is `protected_paths` in `.github/branch-governance-root.json`; the
PR specification contract (`scripts/check-pr-spec-contract.mjs`,
`governanceProtectedPath`) rejects an ordinary pull request that changes a
workflow or anything under `scripts/` (`docs/ops/BRANCHING_STRATEGY.md`,
"Pull-request contract"). Such changes land only through the signed,
content-addressed maintenance transaction (`scripts/branch-governance-maintenance.mjs`),
which the owner executes. This directory holds each edit as a patch against the lane's
base commit `e75af030d` so that a reviewer can read it, `git apply --check` it
and carry it into that transaction unchanged. **Nothing here is active.**

Three things are protected even though they are new files or replacements, and
ride the maintenance route: **`scripts/ops/`** (the restore-rehearsal tool, its
tests and the staging smoke guard test; every path under `scripts/` is
protected), the replacement **`backup-database.yml`**, and the new
**`staging-smoke.yml`** (everything under `.github/workflows/` is protected).

| Patch or file | Protected path(s) it changes | Purpose | Prerequisite |
| --- | --- | --- | --- |
| `restore-rehearsal-governance.patch` | `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, `scripts/ci-local-gates.sh`, `scripts/.spec-unenforced-baseline`, `scripts/.spec-falsifiability-baseline` | Adds clause `INV-VERIFY-060` and gate `[61]` (the hermetic suite of the tool, floor 57). Only `INV-VERIFY-060` is added to the two baselines. Text of the clause: `INV-VERIFY-060.proposed.md` | `scripts/ops/` lands in the same transaction; `docs/ops/BACKUP_AND_RESTORE.md` is already on the target branch (the suite's documentation drift tests read it) |
| `backup-database.workflow.patch` (full file: `backup-database.yml.proposed`) | `.github/workflows/backup-database.yml` | Connection preflight, dump-instant marker, pg_dump completion-line check, gpg public-key encryption, 14-day retention, heartbeat, pinned runner | Owner answers `OPS-BACKUP-001/002`; the `BACKUP_GPG_PUBLIC_KEY` variable exists before the first run, otherwise the job fails by design |
| `staging-smoke.workflow.patch` (full file: `staging-smoke.yml.proposed`) | `.github/workflows/staging-smoke.yml` (a **new** file) | Manual smoke of the staging pair: the owner-origin guard, shell and manifest, the same-origin `/api` hop returning JSON, readiness and version, the contained-or-activated guard state, the registered 503 on a non-enabled route, and the BFF cookie contract. Inert until run by hand, and cannot pass until staging and its `staging` GitHub environment exist | `OPS-STAGING-001`, the staging projects, three environment **secrets** and two environment **variables** (`STAGING_PORTAL_ORIGIN`, `STAGING_BACKEND_ORIGIN`: the only origins the secrets may be sent to) |

Other files here, and who reads them:

| File | What it is | Read by |
| --- | --- | --- |
| `INV-VERIFY-060.proposed.md` | The clause text; the clause hunk of the governance patch is built from it | `regenerate-governance-patch.py`; the suite compares its environment allowlist with the code (it reads the spec once the clause landed, this file only until then) |
| `backup-database.yml.proposed` | The full replacement workflow | the suite checks that its verify step reads the same completion line, in the same window, as the tool (it reads the live workflow once the patch landed); `scripts/ops/staging-smoke-guard.test.mjs` checks that no run block names a repository script |
| `staging-smoke.yml.proposed` | The full new workflow | `scripts/ops/staging-smoke-guard.test.mjs` runs its first step; `staging-smoke-loopback-proof.py` runs the other three |
| `regenerate-governance-patch.py` | Re-captures the governance patch against a base checkout (see "Regenerating") | the owner or an agent building the transaction |
| `staging-smoke-loopback-proof.py` | 2 passing and 10 failing scenarios of the three request steps against loopback servers | anyone, locally |

The two suites read `INV-VERIFY-060.proposed.md` and `backup-database.yml.proposed`
only while the spec lacks the clause and the live workflow lacks the check, so
removing this directory after the transaction landed cannot break gate `[61]`;
until then both files must be on the branch the suite runs from (they are, in
step 1 of the route below).

The existing `deploy-staging.yml` is **left as it is** on purpose: `INV-VERIFY-035` and `scripts/test-deploy-smoke-workflows.py` pin its shape, and it is dormant (no `staging` environment and no secrets exist). Retiring it is a separate, clause-aware change.

## What was verified for each

- **Applies:** `git apply --check` against `e75af030d` succeeds for every patch,
  and all three apply together (re-run it after rebasing; hunks can drift).
- **All three together:** on a pristine worktree of `e75af030d` with the three
  patches applied and `scripts/ops/`, `BACKUP_AND_RESTORE.md` and the three
  `.proposed` files copied in (the suites read them), `node
  scripts/check-spec-traceability.mjs` **without `--update`** reports 239 clauses,
  67 gates, 207 mechanical, 8 PROCESS, `UNENFORCED` unchanged at 24, `PASS`;
  `scripts/test-deploy-smoke-workflows.py` passes; `scripts/test-verification-workflow-guards.py`
  and `node scripts/check-gate-floors.mjs` fail exactly as they do at the base (two
  lines about `code-quality-gates.yml`; four masterpiece sources), none of them
  ours. An earlier version of the backup workflow named a script path in a comment
  inside a run block, which made the traceability gate fail for the combination
  (it treats every `scripts/` path in a run block as an executed script);
  `scripts/ops/staging-smoke-guard.test.mjs` now pins that.
- **Gate `[61]`:** the gate script's own `node_test_floor` passes the suite, 57 of
  57 at floor 57; the end-to-end suite (opt-in) passes against a real container,
  7 of 7.
- **Staging smoke patch:** `scripts/ops/staging-smoke-guard.test.mjs` has 11 tests
  (10 for the target guard, 1 for the run-block rule above) and 6 recorded
  mutations (`S01` to `S06`), all killed; the request steps pass the loopback
  proof, 12 of 12 scenarios as intended (2 passing, 10 failing at the intended
  step with the intended message). It has never run against Vercel.
- **Workflow patch:** the step scripts were executed on Linux (Debian
  `postgres:17`, GNU tools, the same `/usr/lib/postgresql/17/bin` path, GnuPG
  2.4.7) against a synthetic database: preflight, dump, integrity check,
  encryption, heartbeat branches with a stub `curl`, and a dead URL failing the
  dump. The encrypted artifact it produced was then restored by
  `scripts/ops/restore-rehearsal.mjs` with the private key held outside the
  container, and passed with the dump instant read from the in-stream marker. The
  preflight classifies `ENOTFOUND` and a rejected password, and never prints a
  connection string. **The completion-line check added to the verify step was run
  again on Linux** (the Dump step unchanged, a real `pg_dump` of 130 tables from
  PostgreSQL 17): the complete dump passes; the same dump with its trailer
  removed (a valid gzip with the header and every table, which the earlier checks
  accept) and one cut at 60 percent fail with "lacks the pg_dump completion
  line"; an empty gzip fails the size floor. The rehearsal tool, run on those four
  files, agrees: the complete dump passes on the production-matching image
  `17.6.1.054` with no diagnostics, the two cut dumps fail `trailer-missing`
  (exit 4), the empty one `bytes-below-floor`. The other steps are unchanged and
  were not re-run.

## Gate number and clause number

**Status on `feature/launch-landing-20261018`:** gate `[61]` is already taken
there (`scripts/ci-local-gates.sh`, "Every executable entry point has exactly one
fresh catalogue entry"), and the hermetic suite of the restore-rehearsal tool is
already registered at gate `[30]` under `INV-VERIFY-062`, floor 57. The patch
below therefore cannot be applied as written against this branch: its gate block
must be renumbered (or dropped, since `[30]` already executes the suite) and
`INV-VERIFY-060` is still undefined in the spec. Both go through the signed
maintenance transaction, so this note records the collision and does not
resolve it.

`[61]` and `INV-VERIFY-060` are the next free values at the base commit that
avoid the numbers already claimed by sibling branches (`[59]`, and
`INV-VERIFY-059` on `origin/feature/approved-requirement-disposition`). If either
is taken when the transaction is built, renumber both clause file and gate block
(`regenerate-governance-patch.py` refuses to run when the clause id already
exists in the base spec), then re-capture the patch; the checker accepts gaps in
the numbering.

## Regenerating

```bash
# the two workflow patches
diff -u --label a/.github/workflows/backup-database.yml --label b/.github/workflows/backup-database.yml \
  .github/workflows/backup-database.yml docs/ops/pending-bound-edits/backup-database.yml.proposed \
  > docs/ops/pending-bound-edits/backup-database.workflow.patch
# staging smoke (a new file): in a worktree of the base, copy it to .github/workflows/staging-smoke.yml,
#   git add -N it, and `git diff -- .github/workflows/staging-smoke.yml` > staging-smoke.workflow.patch

# the governance patch: from the clause file and the gate block, against the base the transaction is built on
git worktree add --detach /tmp/bp-base <base commit>
python3 docs/ops/pending-bound-edits/regenerate-governance-patch.py /tmp/bp-base --floor <tests the suite reports>
```

**Do not run `node scripts/check-spec-traceability.mjs --update` to re-capture
the baselines.** At `e75af030d` twelve other clauses are in the spec but not in
the baselines (the checker announces them as "new clauses this round" and
passes); `--update` would also write those twelve into two protected files the
owner signs, an undisclosed catch-up of other people's clauses that would collide
with any sibling transaction doing the same. The script adds only
`INV-VERIFY-060`. To check the result, apply the patches to the base worktree,
copy in `scripts/ops/`, `docs/ops/BACKUP_AND_RESTORE.md` and the three
`.proposed` files, and run the checker **without** `--update`.

## How this branch reaches `main`

`feature/ops-readiness` holds both kinds of file, so it **cannot be merged as one
ordinary pull request**: every commit that touches `scripts/ops/` (list them with
`git log --oneline e75af030d..HEAD -- scripts/ops`; all but the first two say
"[touches protected scripts/ops/]" at the end of the subject) changes a path the
PR specification contract rejects. The documentation, the mutation harness and the patches in this
directory are ordinary content; a maintenance transaction may carry only protected
paths (`changed_paths` must each match `protected_paths`). So the route has two
parts:

1. An ordinary pull request to `dev` carrying only `docs/ops/`: branch from
   `dev`, then `git restore --source=origin/feature/ops-readiness --staged --worktree -- docs/ops`,
   and promote `dev` to `main` in the normal way. No gate reads these files, but
   the link to the tool in `docs/ops/README.md` points at `scripts/ops/` and
   resolves only after step 2.
2. The maintenance transaction (below), which needs step 1 on `main` first
   because the suite's documentation drift tests read `BACKUP_AND_RESTORE.md`.

## Order

1. Owner answers `OPS-BACKUP-001` and `OPS-BACKUP-002` and creates the key pair
   (`BACKUP_GPG_PUBLIC_KEY` variable, private key custody).
2. One maintenance transaction carries: `scripts/ops/`, the governance patch and
   the backup workflow patch together, so the gate, the clause and the tool arrive
   with the workflow whose artifacts the tool restores. The staging smoke patch
   can ride the same transaction or a later one; it does nothing until staging
   exists.
3. After it lands: run the backup workflow once by hand, then
   `node scripts/ops/restore-rehearsal.mjs` on its artifact (the first receipt).

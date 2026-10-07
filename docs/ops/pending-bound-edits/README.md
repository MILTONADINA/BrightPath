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
ride the maintenance route: **`scripts/ops/`** (the restore-rehearsal tool and its
tests; every path under `scripts/` is protected), the replacement
**`backup-database.yml`**, and the new **`staging-smoke.yml`** (everything under
`.github/workflows/` is protected).

| Patch or file | Protected path(s) it changes | Purpose | Prerequisite |
| --- | --- | --- | --- |
| `restore-rehearsal-governance.patch` | `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, `scripts/ci-local-gates.sh`, `scripts/.spec-unenforced-baseline`, `scripts/.spec-falsifiability-baseline` | Adds clause `INV-VERIFY-060` and gate `[61]` (the hermetic suite of the tool, floor 33). Text of the clause: `INV-VERIFY-060.proposed.md` | `scripts/ops/` lands in the same transaction; `docs/ops/BACKUP_AND_RESTORE.md` is already on the target branch (the suite's documentation drift test reads it) |
| `backup-database.workflow.patch` (full file: `backup-database.yml.proposed`) | `.github/workflows/backup-database.yml` | Connection preflight, dump-instant marker, gpg public-key encryption, 14-day retention, heartbeat, pinned runner | Owner answers `OPS-BACKUP-001/002`; the `BACKUP_GPG_PUBLIC_KEY` variable exists before the first run, otherwise the job fails by design |
| `staging-smoke.workflow.patch` (full file: `staging-smoke.yml.proposed`) | `.github/workflows/staging-smoke.yml` (a **new** file) | Manual smoke of the staging pair: shell and manifest, the same-origin `/api` hop returning JSON, readiness and version, the contained-or-activated guard state, the registered 503 on a non-enabled route, and the BFF cookie contract. Inert until run by hand, and cannot pass until staging and its `staging` GitHub environment exist | `OPS-STAGING-001`, the staging projects, three environment secrets |

The existing `deploy-staging.yml` is **left as it is** on purpose: `INV-VERIFY-035` and `scripts/test-deploy-smoke-workflows.py` pin its shape, and it is dormant (no `staging` environment and no secrets exist). Retiring it is a separate, clause-aware change.

## What was verified for each

- **Applies:** `git apply --check` against `e75af030d` succeeds for every patch
  (re-run it after rebasing; hunks can drift).
- **Governance patch:** applied in a scratch worktree, `node scripts/check-spec-traceability.mjs`
  reports 239 clauses, 67 gates, `UNENFORCED` unchanged at 24, `PASS`;
  `node scripts/check-gate-floors.mjs` lists only the four masterpiece sources
  that already fail at the base (none of the new sources); the gated suite
  passes 33 of 33 (`node --test scripts/ops/restore-rehearsal.test.mjs`).
- **Staging smoke patch:** applied in a scratch worktree beside the governance
  patch; `scripts/test-deploy-smoke-workflows.py` passes and
  `scripts/test-verification-workflow-guards.py` reports the same two failures it
  reports at the base (`code-quality-gates.yml`, unrelated), none for the new
  file. Its four step scripts were run in a Linux container against two loopback
  servers emulating the portal and the backend: 2 passing scenarios and 10
  failing ones, each failing at the intended step with the intended message
  (`STAGING_ENVIRONMENT.md` section 6). It has never run against Vercel.
- **Workflow patch:** every step script was executed on Linux (Debian
  `postgres:17`, GNU tools, the same `/usr/lib/postgresql/17/bin` path, GnuPG
  2.4.7) against a synthetic database: preflight, dump, integrity check,
  encryption, heartbeat branches with a stub `curl`, and a dead URL failing the
  dump. The encrypted artifact it produced was then restored by
  `scripts/ops/restore-rehearsal.mjs` with the private key held outside the
  container, and passed with the dump instant read from the in-stream marker.
  The preflight classifies `ENOTFOUND` and a rejected password, and never
  prints a connection string.

## Gate number and clause number

`[61]` and `INV-VERIFY-060` are the next free values at the base commit that
avoid the numbers already claimed by sibling branches (`[59]`, and
`INV-VERIFY-059` on `origin/feature/approved-requirement-disposition`). If either
is taken when the transaction is built, renumber both patch and clause together,
then run `node scripts/check-spec-traceability.mjs --update` and re-capture the
patch; the checker accepts gaps in the numbering.

## Regenerating

```bash
# workflow
diff -u --label a/.github/workflows/backup-database.yml --label b/.github/workflows/backup-database.yml \
  .github/workflows/backup-database.yml docs/ops/pending-bound-edits/backup-database.yml.proposed \
  > docs/ops/pending-bound-edits/backup-database.workflow.patch
# governance: apply the clause and the gate block in a scratch worktree, then
git worktree add --detach "$SCRATCH" <base> && (cd "$SCRATCH" && ...edit... \
  && node scripts/check-spec-traceability.mjs --update && git diff)
```

## How this branch reaches `main`

`feature/ops-readiness` holds both kinds of file, so it **cannot be merged as one
ordinary pull request**: commits `d8cf0f283` and `1d7290784` change
`scripts/ops/`, which the PR specification contract rejects. The documentation,
the mutation harness and the patches in this directory are ordinary content; a
maintenance transaction may carry only protected paths (`changed_paths` must each
match `protected_paths`). So the route has two parts:

1. An ordinary pull request to `dev` carrying only `docs/ops/`: branch from
   `dev`, then `git restore --source=origin/feature/ops-readiness --staged --worktree -- docs/ops`,
   and promote `dev` to `main` in the normal way. No gate reads these files, but
   the link to the tool in `docs/ops/README.md` points at `scripts/ops/` and
   resolves only after step 2.
2. The maintenance transaction (below), which needs step 1 on `main` first
   because the suite's documentation drift test reads `BACKUP_AND_RESTORE.md`.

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

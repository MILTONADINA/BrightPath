# Pending governance-bound edits (prepared, not applied)

Several changes this lane needs touch paths that an ordinary pull request may
not change: `.github/workflows/`, anything under `scripts/`, and
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (`scripts/check-pr-spec-contract.mjs`,
`governanceProtectedPath` and `PROTECTED_GOVERNANCE_PATHS`; `docs/ops/BRANCHING_STRATEGY.md`,
"Pull-request contract"). They land only through the signed, content-addressed
maintenance transaction (`scripts/branch-governance-maintenance.mjs`), which the
owner executes. This directory holds each edit as a patch against the lane's
base commit `e75af030d` so that a reviewer can read it, `git apply --check` it
and carry it into that transaction unchanged. **Nothing here is active.**

Two things are protected even though they are new files, and ride the same
transaction: **`scripts/ops/`** (the restore-rehearsal tool and its tests; every
path under `scripts/` is protected) and the workflow replacement.

| Patch or file | Protected path(s) it changes | Purpose | Prerequisite |
| --- | --- | --- | --- |
| `restore-rehearsal-governance.patch` | `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, `scripts/ci-local-gates.sh`, `scripts/.spec-unenforced-baseline`, `scripts/.spec-falsifiability-baseline` | Adds clause `INV-VERIFY-060` and gate `[61]` (the hermetic suite of the tool, floor 32). Text of the clause: `INV-VERIFY-060.proposed.md` | `scripts/ops/` lands in the same transaction |
| `backup-database.workflow.patch` (full file: `backup-database.yml.proposed`) | `.github/workflows/backup-database.yml` | Connection preflight, dump-instant marker, gpg public-key encryption, 14-day retention, heartbeat, pinned runner | Owner answers `OPS-BACKUP-001/002`; the `BACKUP_GPG_PUBLIC_KEY` variable exists before the first run, otherwise the job fails by design |
| `deploy-staging.workflow.patch` | `.github/workflows/deploy-staging.yml` | Staging design of `docs/ops/STAGING_ENVIRONMENT.md` (disabled until its prerequisites exist) | LB-09 and `OPS-STAGING-001` |

## What was verified for each

- **Applies:** `git apply --check` against `e75af030d` succeeds for every patch
  (re-run it after rebasing; hunks can drift).
- **Governance patch:** applied in a scratch worktree, `node scripts/check-spec-traceability.mjs`
  reports 239 clauses, 67 gates, `UNENFORCED` unchanged at 24, `PASS`;
  `node scripts/check-gate-floors.mjs` lists only the four masterpiece sources
  that already fail at the base (none of the new sources); the gated suite
  passes 32 of 32 (`node --test scripts/ops/restore-rehearsal.test.mjs`).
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

## Order

1. Owner answers `OPS-BACKUP-001` and `OPS-BACKUP-002` and creates the key pair
   (`BACKUP_GPG_PUBLIC_KEY` variable, private key custody).
2. One maintenance transaction carries: `scripts/ops/`, the governance patch and
   the workflow patch together, so the gate, the clause and the tool arrive
   with the workflow whose artifacts the tool restores.
3. After it lands: run the workflow once by hand, then
   `node scripts/ops/restore-rehearsal.mjs` on its artifact (the first receipt).

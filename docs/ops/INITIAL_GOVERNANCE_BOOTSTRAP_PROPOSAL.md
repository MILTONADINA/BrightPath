# Initial branch-governance bootstrap proposal

Status: review candidate only. This file grants no exception, approval, or release authority.

## Source binding

- Live `main` and `dev` at preparation: `0c3ec357ec60f109d2cd0e24dbbc86d66ac3c6f0` (`git ls-remote`, 2026-09-23).
- Unpublished source snapshot: `3653a3bde4e71a5560f7b17641f4db47c556ed52` on `chore/masterpiece-r124`.
- This branch starts at the live `dev` SHA. The following files are byte-for-byte copies from the source snapshot: `.github/branch-governance-root.json`, `.github/pull_request_template.md`, `.github/workflows/branch-protection-check.yml`, `.github/workflows/pr-spec-contract.yml`, `docs/architecture/ADR/ADR-004-PROTECTED-BRANCH-GRAPH-PRESERVATION.md`, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, `docs/ops/BRANCHING_STRATEGY.md`, `scripts/branch-governance-maintenance.mjs`, `scripts/branch-governance-maintenance.test.mjs`, `scripts/check-pr-spec-contract.mjs`, `scripts/check-pr-spec-contract.test.mjs`, `scripts/fixtures/github-ruleset-response.json`, `scripts/fixtures/github-ruleset-response.provenance.md`, and `scripts/spec-clause-grammar.mjs`.
- The most recent source commit for all fourteen copied files is the canonical snapshot `fa097efd152da28086cae39a38c82ffe1a1df2e1`; the platform spec has 18 commits and the branch verifier five commits in `origin/dev..3653a3bde` history. This content copy does not rewrite or replace that history; keep the unpublished source branch and its retained graph receipts intact.
- Three workflows start from the live `dev` versions and receive only the bootstrap changes: `.github/workflows/security.yml` adds `dev` to its PR trigger; `.github/workflows/security-scan.yml` replaces nonexistent `develop` with `dev` in its push and PR triggers; `.github/workflows/code-quality-gates.yml` installs Semgrep and makes the canonical gate step run `semgrep --version` before `bash scripts/ci-local-gates.sh`, matching the v3 validator's command digest.

## Exceptional first-root route requiring owner approval

The current `main` has neither `.github/branch-governance-root.json` nor an active ruleset. The documented v2 maintenance tool requires both on its base commit, so it cannot install this first trust root. The default-branch PR contract is also absent, and its eventual validator rejects ordinary workflow/governance changes. This candidate therefore needs an explicit, one-time owner-reviewed bootstrap exception before any protected-branch merge. No exception is inferred from this proposal.

The proposed guarded order is: prepare a draft PR from this branch to `dev`; obtain hosted check evidence; activate and read back one temporary repository ruleset protecting exactly `main` and `dev` while retaining legacy main protection; owner merges the bootstrap PR to `dev`; remove legacy main protection only after the replacement is active and independently verified; owner merges exact-head `dev` to `main` with two parents; immediately reconcile exact-head `main` to `dev` with two parents. A reviewed recovery record must bind each remote SHA and ruleset response. No direct push, force push, or protected-branch merge is delegated to the coding agent.

## Deliberate limits before final governance

This first-root patch does not include `.github/workflows/gate-integrity.yml` or its missing detector/test dependency closure. The copied branch verifier will therefore fail closed on the absent `Enforcement machinery` job until a separately reviewed, complete gate-integrity installation. The final ten-check ruleset is not installable from this patch alone. The dedicated PR App variable names and environment key name exist, but the App token, permissions, events, and key validity have not been authenticated by a hosted run. The source manifest still says `BLOCKED_PENDING_OWNER_CONFIGURATION`; no live proof supersedes it.

The 682-commit source branch is not a valid ordinary v3 PR: it lacks the fixed conformance manifest, changes protected governance paths, and its pre-RED history is broader than the one allowed test/spec setup. Preserve its SHA and retained graph receipts; select and re-prove individual work on new branches from then-current `dev`. This bootstrap proposal does not admit those commits or claim masterpiece, release, or production readiness.

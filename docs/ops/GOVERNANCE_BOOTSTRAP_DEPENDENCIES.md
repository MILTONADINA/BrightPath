# Governance publication dependencies (proposal)

Status: planning evidence only. This document does not approve a ruleset, a protected-branch merge, an exception, or a product release.

The read-only live snapshot on 2026-09-23 had `main` and `dev` both at `0c3ec357ec60f109d2cd0e24dbbc86d66ac3c6f0`. The unpublished source branch was `chore/masterpiece-r124` at `3653a3bde4e71a5560f7b17641f4db47c556ed52`, 682 commits ahead. Preserve that branch and its retained evidence; this proposal copies only the named routing edits.

## PR 1: prerequisite reachability

The accompanying `chore/governance-prereqs-20260923` branch starts from the live `dev` SHA. Its five YAML changes are bounded as follows:

| Path | Source mapping | Effect |
| --- | --- | --- |
| `.github/dependabot.yml` | Four `target-branch: "dev"` lines copied from `3653a3bde` | Future configured update families request `dev` once this config reaches the default branch. Existing open PRs need separate review. |
| `.github/workflows/e2e-tests.yml` | PR trigger and backend `npm ci --workspaces=false --include-workspace-root=false` command match `3653a3bde` | Backend E2E runs on relevant PRs to `dev`; the isolated npm install can use `backend/package-lock.json`. Its path filter and `main` push behavior are unchanged. |
| `.github/workflows/code-quality-gates.yml` | Two backend `npm ci --workspaces=false --include-workspace-root=false` commands from `3653a3bde` | Existing OpenAPI freshness and local-gates jobs can use the backend lockfile on the root npm workspace. |
| `.github/workflows/security.yml` | PR trigger adapted from `origin/dev`; source branch has the same trigger | The `sast-semgrep` job can run on PRs to `dev`. |
| `.github/workflows/security-scan.yml` | `develop` replaced with `dev` in the two branch filters, matching the source branch | The `Secret & Credential Scanning` job can run on PRs to `dev` and on `dev` pushes. |

This PR does not install the default-main PR contract, branch verifier, gate-integrity job, or ruleset. It makes no governance-readiness claim. The current default workflows already make five `Code Quality Gates` jobs and the gitleaks `Scan for secrets` job reachable on PRs to both `main` and `dev`; this branch adds two more required security sources to that route and repairs three backend dependency-install steps that failed with npm EUSAGE on its first hosted head. Hosted runs on this PR must be assessed by exact head SHA before any merge.

## PR 2: first trusted root, after its prerequisites are complete

The separate unpublished candidate `chore/governance-bootstrap-20260923` at `02a363a221e0e2430ffeb81da4168318632f4646` records the first-root files from source snapshot `3653a3bde`. It is **not ready to publish**: the copied verifier requires the `Enforcement machinery` status, while the source `.github/workflows/gate-integrity.yml` cannot run on current `dev` without a broader reviewed dependency closure. The workflow directly names these source-only executables:

- `scripts/check-flutter-money-scale.py`, `scripts/check-masterpiece-lifecycle.mjs`, `scripts/check-masterpiece-lifecycle.test.mjs`, `scripts/check-openapi-response-schemas.test.mjs`, `scripts/check-ratchet-maintenance-policy.mjs`, `scripts/check-spec-traceability.mjs`, `scripts/flutter-size-gate-floor.test.mjs`, `scripts/portal-production-build.test.mjs`, `scripts/portal-stripe-typecheck.test.mjs`, `scripts/portal-typecheck-baseline.test.mjs`, `scripts/portal-typecheck-diagnostics.test.mjs`, `scripts/ratchet-bootstrap-proposals.test.mjs`, `scripts/scan-edge-unchecked-writes.mjs`, `scripts/scan-edge-unchecked-writes.test.mjs`, `scripts/semgrep-target-roots.py`, and `scripts/shrink-only-ratchet.test.mjs`.

The Edge scanner additionally imports source-only `scripts/shrink-only-ratchet.mjs` and reads a source-only zero-debt baseline. Its test requires TypeScript 5.9.3 at the workspace root, which is absent from current `dev`; the source and live `dev` also have materially different Edge corpora. The source workflow guard allowlists exact semantics of all ten required jobs and reads branch/document routing files beyond this PR. Copying the workflow name alone would create a false required-status proof. Resolve and review this closure, its recorded source commit mapping, and focused failure-path evidence before rebasing PR 2 onto the then-current `dev` and running hosted CI.

The current maintenance tool cannot seed the first root: it requires an active canonical ruleset and `.github/branch-governance-root.json` already on `main`, and neither exists. An owner-reviewed one-time bootstrap route must preserve protection throughout. The main classic rule currently demands linear history, so a two-parent `dev` to `main` promotion requires a verified replacement protection layer before classic removal. Protected-branch merges, repository settings, and any material exception remain owner decisions. Once the root is genuinely installed and the final sources are reachable, verify the exact ruleset and hosted status on a real PR, then reconcile every main advance to `dev` by a two-parent merge commit.

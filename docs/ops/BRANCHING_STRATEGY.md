# BrightPath Branching Strategy

BrightPath uses a spec-driven, two-stage promotion model.

| Branch | Lifetime | Purpose | Accepted changes |
|---|---|---|---|
| `main` | Permanent | Production-ready source | Pull requests promoted from `dev`; emergency `hotfix/*` pull requests |
| `dev` | Permanent | Integrated next release | Reviewed pull requests from short-lived work branches |
| `feature/*` | Short-lived | Product capability | Branch from `dev`; merge back to `dev` |
| `fix/*` | Short-lived | Non-emergency defect correction | Branch from `dev`; merge back to `dev` |
| `chore/*` | Short-lived | Tooling, dependency, or documentation work | Branch from `dev`; merge back to `dev` |
| `release/*` | Short-lived | Release-only stabilization when needed | Branch from `dev`; merge corrections to `dev`, then promote `dev` to `main` |
| `hotfix/*` | Short-lived | Urgent production correction | Branch from `main`; merge to `main`, then immediately reconcile `main` into `dev` |

There is no permanent branch literally named `feature`. The `feature/*`
namespace represents disposable branches so stale parallel product histories
cannot accumulate.

## Spec-driven change contract

Every pull request follows the repository's
`DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD` loop:

1. Link each finding or requirement to a clause in
   `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`.
2. If no clause applies, add a general, normative, falsifiable clause before or
   in the same commit as the implementation.
3. Implement the clause across its full affected class, not only the first
   observed instance.
4. Demonstrate that the relevant test or gate fails with the defect restored
   and passes with the correction present.
5. Record the clause identifiers and verification evidence in the pull request.

## Protection and promotion

- Direct pushes, force pushes, and branch deletion are blocked for `main` and
  `dev`.
- Both protected branches require a pull request, current required checks,
  and resolved review conversations.
- Feature/fix/chore pull requests target `dev`.
- Automated dependency branches use `dependabot/*` and target `dev`.
- A release reaches production only through a provenance-preserving two-parent
  `dev` → `main` merge commit; every resulting main advance is immediately
  reconciled by a two-parent `main` → `dev` merge commit.
- A hotfix targets `main`, then follows the same immediate two-parent
  reconciliation into `dev`.
- The scheduled branch-governance workflow verifies the live GitHub rules for
  both branches; repository documentation alone is not proof of protection.
- The repository default branch is `main`. Repository merge settings enable
  merge, squash, and rebase. Short-lived work uses squash/rebase; permanent
  branch promotion/reconciliation uses merge commits to preserve exact parents.
- BrightPath is private and does not accept fork pull requests. Contributors
  who are authorized to change it work on short-lived branches in the
  canonical repository. Repository forking and private-fork workflow execution,
  write-token forwarding, and secret forwarding remain disabled. This is an
  explicit closed contribution boundary, not a documented route that CI cannot
  execute.

Across the repository and inherited inventory, GitHub uses exactly one active
**branch** ruleset, the repository-owned `BrightPath protected branches`.
Its `source_type` is `Repository`, its source is
`MILTONADINA/BrightPath`, and `current_user_can_bypass` is `never`. Its ref
condition includes exactly
`refs/heads/main` and `refs/heads/dev`, has no exclusions or bypass actors, and
requires the repository's declared PR checks with each context source-bound to
GitHub Actions App ID `15368`. Required checks may be listed only when their
workflow job is reachable for pull requests to both protected branches; a
path-filtered job is not a universal required check. Additional active branch
rulesets and all active push rulesets are rejected, including inherited ones;
unrelated active tag rulesets are permitted. Disabled/evaluate rulesets are
inventoried but are not enforcement layers.

The ruleset contains exactly four rule types: pull request, non-fast-forward,
deletion, and required status checks. It deliberately omits linear history for
the recurrence reason recorded in
`docs/architecture/ADR/ADR-004-PROTECTED-BRANCH-GRAPH-PRESERVATION.md`. Pull requests
allow merge, squash, and rebase, dismiss stale approvals after a push, require
resolved conversations, and have no code-owner, last-push, dismissal-actor, or
required-reviewer sub-gate; contributor approvals are counted and no extra
approval is required for unattributed changes. Status
checks are strict and apply when refs are created. These explicit values matter:
GitHub can add optional rule parameters, and an unreviewed default must not
silently add a second approval that a solo maintainer cannot provide.
The exact response shape is calibrated against the dated, sanitized live REST
capture documented in
`scripts/fixtures/github-ruleset-response.provenance.md`; GitHub's live response
currently includes the contributor-approval and unattributed-change flags even
though its public OpenAPI description omits them.

The ruleset is the only protection layer on these refs; classic branch
protection must be removed after the ruleset is active. The scheduled verifier
requires environment secret `BRANCH_GOVERNANCE_TOKEN` in the
`branch-governance` environment—not a repository secret. Give that environment
one custom deployment branch policy matching exactly `main`; do not store the
same token at repository or organization scope. The secret contains a stored
fine-grained personal access token, not a short-lived GitHub App installation
token. Limit repository access to `MILTONADINA/BrightPath` and grant only
`Administration: Read and write`, `Actions: Read`, `Contents: Read and write`,
`Pull requests: Read`, and `Issues: Read and write` (Metadata read access is
automatic). Administration write is deliberate:
GitHub omits `bypass_actors` unless the token identity can write the ruleset.
Choose an expiry permitted by repository policy, rotate the secret before that
date, and revoke the prior token after a successful scheduled run. The workflow
runs only on a schedule or the default-branch-only
`branch_governance_verify` repository-dispatch event; it has no selectable-ref
`workflow_dispatch` route. It fails when the secret is absent or expired, the
environment/secret isolation differs, an API refuses a read, or GitHub omits
`bypass_actors`; none of those states proves that bypass is disabled.

The approval minimum is derived from live repository collaborators. It is zero
while fewer than two write-capable human accounts exist and exactly one once a
second such account is configured. This avoids an impossible self-approval gate
without silently leaving a team repository review-free. Required CI remains
mandatory at either setting, and independent code/audit review is still
required by the masterpiece protocol before evidence is accepted.

## Pull-request contract

The universal `PR specification contract` status enforces routing before merge.
Its workflow listens to `pull_request_target` for exactly `opened`, `reopened`,
`synchronize`, and `edited`, immediately marks the PR head status pending, and
checks out `github.workflow_sha`: the immutable current `main` commit that
supplied the privileged workflow. The workflow, validator, grammar, and hostile
tests therefore share one default-branch trust root even when the PR base is
`dev`. It never checks out, imports, sources, builds, evaluates, or executes
PR-head/base material with the privileged token; those commits are inert API
data only. The token can read Actions, contents, and PR metadata and can write
only commit statuses. Both `actions/checkout` and `actions/github-script` are
pinned to the approved full 40-character commit SHAs in
`.github/branch-governance-root.json`. The complete normalized privileged
workflow is digest-allowlisted, so an extra permission, step, write, mutable
action ref, `eval`/`Function`/dynamic import, fetched code, or head reference is
rejected. The automatic job is named `PR specification contract executor`,
deliberately different from the required custom commit-status context
`PR specification contract`; an obsolete successful executor therefore cannot
satisfy the ruleset. Per-PR cancellation plus a final live
PR/default-root/manifest re-read closes synchronize/edit races; the
API-authenticated PR `updated_at` value also binds same-head body edits, so an
obsolete run leaves the required custom status pending. All other required
workflows retain an unfiltered `pull_request` event (no `types`, path, or
branch-exclusion narrowing).

An ordinary PR is rejected if its head changes an Actions workflow or a
governance executable under `scripts/`/`.claude/semgrep/`. This prevents the
subject from replacing broader enforcement and presenting its own success.
Root changes use only `scripts/branch-governance-maintenance.mjs` and the exact
policy in `.github/branch-governance-root.json`. Version 2 deliberately uses
two GitHub-signed commits on one short-lived
`governance-maintenance/*` branch so the committed manifest never claims its
own impossible-to-precompute commit SHA. Create the pinned-actor planning issue
first so its stable issue number can be placed in the manifest. The first
content commit is the sole child of the snapshotted `main` and changes exactly
the declared protected paths. The second attestation commit is the sole child
of that content commit and changes only
`.github/branch-governance-maintenance.json`; its manifest names the content
commit, planning issue, and attestation branch, not its own SHA. The tool
resolves the branch head, authenticates both commits to the pinned maintainer
and GitHub/web-flow signer, and proves the second tree differs only by the
manifest. This makes the manifest genuinely signed and content-addressed
without a circular self-reference.

The exact `brightpath-governance-maintenance/v2` manifest also binds the
one-hour maximum window, current `main`/`dev` SHAs, exact changed paths,
protected pre/post tree digests, canonical ruleset ID/digest, active verifier,
and its own canonical payload SHA-256. After the attestation commit exists, add
one new, unedited comment to the bound open planning issue as the pinned
maintainer with exactly these seven lines (substitute real values):

```text
BRIGHTPATH-GOVERNANCE-MAINTENANCE/v2
Manifest SHA-256: <payload-sha256>
Manifest Git blob: <manifest-git-blob-sha>
Approved commit: <content-commit-sha>
Attestation ref: governance-maintenance/<transaction-name>
Attestation commit: <attestation-commit-sha>
Base commit: <original-main-sha>
```

Run the command from the attestation commit without `--apply` first; this is a
read-only authentication pass:

```bash
node scripts/branch-governance-maintenance.mjs \
  --manifest .github/branch-governance-maintenance.json
```

After independent review, the declared window uses the explicit interlock:

```bash
BRANCH_GOVERNANCE_APPLY=I_ACKNOWLEDGE_LIVE_WRITE \
  node scripts/branch-governance-maintenance.mjs \
  --manifest .github/branch-governance-maintenance.json --apply
```

The tool rechecks the `main`, `dev`, and attestation-ref CAS after
authentication, disables only the exact snapshotted ruleset, performs one
non-forced `main` ref update to the signed attestation commit, and restores the
exact ruleset in `finally`; only after post-state verification does it dispatch
the scheduled verifier through the default-branch-only repository-dispatch
event. This exceptional main advance must immediately be followed by the same
exact-head `main` → `dev` reconciliation PR as any other main advance; the
verifier rejects a current main commit that is neither incorporated in dev nor
covered by exactly one such open PR. Expired manifests, wrong actors/signers, extra commits
or files, stale branches, issue mismatch, or restoration drift fail closed.
Proposed head bytes are never executed with the `pull_request_target` token.

The validator enforces these routes and their commit ancestry:

- `feature/*`, `fix/*`, `chore/*`, `release/*`, and `dependabot/*` target `dev`.
- The exact live `dev` head targets `main` for production promotion.
- `hotfix/*` may target `main`; after every release or hotfix main advance, the
  exact live `main` head targets `dev` for reconciliation.

The two protected-branch routes are machine-attested transitions rather than
new implementation changes. They require the pinned governance actor as both PR
author and triggering event sender, exact live base/head SHAs, and every normal
required check, but do not demand an impossible new attestation commit on
`dev` or `main`. The original work/hotfix PR retains the change-level lifecycle
receipt. The scheduled verifier requires both cross-branch merges to preserve
the exact API-authenticated base and head as two parents. Its hostile graph
fixture executes two complete release/reconciliation cycles and rejects a
one-parent squash on either cycle.

Every human-authored change pull request uses `.github/pull_request_template.md`, but
body prose is descriptive only. Authorization lives at the fixed committed path
`.github/brightpath-pr-contract.json` with the exact
`brightpath-conformance/v3` schema. The developer commits the complete test/spec
state, captures its RED run, commits only the implementation mutation, captures
GREEN, then adds one attestation-only manifest commit. The current head must be
that single-parent child of GREEN and its tree may differ from GREEN only at the
manifest path.

The authenticated RED commit must itself descend from the current PR base. Its
pre-RED setup may change only the declared immutable proof-test file and the
platform specification; implementation or other executable changes made before
RED are rejected. This prevents an unrecorded implementation from hiding in the
test/spec setup history while a harmless later edit is presented as the fix.

Version 3 is deliberately breaking: version 2 had no mandatory per-clause
requirement-to-recovery chain, so accepting it would make lifecycle traceability
optional. Existing version 2 manifests must be regenerated, never upgraded by
adding unauthenticated prose.

The manifest has a substantive `change_summary` and 1–20 clause IDs. Each
referenced clause is parsed as inert head data by the same default-owned grammar
as spec traceability and must contain exactly one ordered, substantive
`Applies to`, `Normative`, `Falsified by`, `Why`, and `Enforced by` field;
heading-only or `UNENFORCED` clauses cannot authorize promotion. The source is
one canonical `code-quality-gates.yml` workflow ID/blob, job ID/name, step, and
exact command digest. Git's recursive RED/GREEN trees derive and bind the count
and SHA-256 of every unchanged tracked blob, so a future gate input cannot fall
outside a hand-maintained path list. Known workflow, script, config, baseline,
lock, test, masterpiece-workflow, and AI-adapter inputs are additionally
classified as immutable and may not be part of the RED-to-GREEN mutation. Every
implementation file is bound by path, status, before/after Git blob SHA,
before/after byte SHA-256, and an aggregate mutation digest.

The manifest also has exactly one lifecycle entry per declared clause, with
clause-set equality enforced. Each entry binds the clause's exact `Falsified by`
observable as its acceptance criterion; a tracked architecture decision (or a
substantive `N/A` reason plus canonical approver/comment reference); this PR and
the exact authenticated mutation paths; the manifest's authenticated
source/proof/mutation/RED/GREEN evidence; a tracked production signal with a
measurable threshold (or governed `N/A`); and a tracked rollback, containment,
or forward-recovery control. Missing, duplicate, mismatched, placeholder, or
unapproved links fail closed.

An `N/A` approver is not a name copied into JSON. Its exact object contains the
canonical governance maintainer login/ID and the canonical PR comment URL. The
referenced, unedited comment must be API-authenticated to that account and have
exactly this manifest-blob-bound body (substitute real values):

```text
BRIGHTPATH-LIFECYCLE-N-A/v1 manifest_blob=<git-blob-sha> pr=<number> clause=<INV-ID> link=<architecture_decision|production_signal_and_threshold>
```

Create that comment only after the final manifest bytes are known, then retrigger
the check with a PR edit. The validator reads comments with `issues: read` and
rechecks each approval at the final race barrier; an edit, deletion, wrong PR,
wrong signer, or changed manifest fails closed.

For both outcomes, the validator authenticates the run ID, job ID, check-suite
ID, canonical workflow ID/path, GitHub Actions App ID/slug, exact current PR
number, base/head refs, repository IDs, base/head SHAs, status, conclusion, and
named-step outcome. `run.pull_requests` and check-suite associations must each
contain exactly this PR—empty, multiple, stale, or cross-PR associations fail.
The RED log must contain exactly one deterministic RED fingerprint binding the
clause set, named test and immutable test blob, a recomputed SHA-256 over every
exact clause acceptance failure, exact planned mutation digest, exact command
digest, and complete closure digest; GREEN must contain the
corresponding GREEN fingerprint, and the opposite fingerprint is forbidden.
Before RED, derive the intended after-bytes/Git blobs and closure so the
unchanged proof test can emit that complete fingerprint in both runs. The
manifest and live Git trees independently recompute every bound value. Thus an
unrelated failure, wrong clause/input, copied exit, contradictory word,
nonexistent command, or shell-masked command cannot satisfy the contract.

Dependabot uses a separate narrow route because it cannot manufacture a prior
failing product commit. That route applies only when the PR author is GitHub's
pinned `dependabot[bot]` account ID `49699333`, the head is a canonical
`dependabot/*` branch targeting `dev`, every commit is REST-verified with the
exact Dependabot raw author and GitHub/web-flow committer metadata and GraphQL
`signature.isValid: true`, `wasSignedByGitHub: true`, signer `web-flow` ID
`19864447`, and author ID `49699333`. The current head descends from the current
`dev` SHA, and all
changed files fall into exactly one configured ecosystem manifest/lockfile
allowlist:

- root npm: `package.json`, `pnpm-lock.yaml`, and the workspace manifests in
  `apps/marketing`, `apps/portal`, `backend`, and `packages/shared`;
- GitHub Actions: direct `.yml`/`.yaml` files under `.github/workflows/` only,
  parsed as YAML so only an existing external step's same-action `uses:` ref
  and version comment may change—triggers, permissions, jobs, steps, `run`,
  local actions, or a different action identity are forbidden;
- Flutter pub: `apps/flutter/pubspec.yaml` and `pubspec.lock` only; or
- Dart SDK pub: `packages/dart-sdk/pubspec.yaml` and `pubspec.lock` only.

The same immutable default-root validator is the machine-run command. It also
authenticates the latest completed run of the active canonical
`code-quality-gates.yml` workflow for the exact PR/head, its unique PR and
repository association, GitHub Actions check suite/App, and successful exact
command-bearing job/step. The remaining required checks attest the dependency
result. A human using a `dependabot/*` name, and an authenticated Dependabot PR
outside one exact ecosystem allowlist, follows the full human receipt contract
instead; invalid signature or machine-run evidence fails. There is no broad bot
exemption.

For each ordinary work route, the current base SHA must be an ancestor of the
head. A protected-branch transition may be genuinely diverged but must contain
a source commit absent from its base. The scheduled verifier fails unless every
merged canonical `dev` or `hotfix/*` main advance has exactly one canonical
reconciliation before the next main advance. For the newest main advance that
may be either an open `main` → `dev` PR bound to both current branch-head SHAs,
or a provenance-preserving two-parent merged reconciliation whose result
remains reachable from current `dev`; every earlier advance requires the latter
before its successor.

The live verifier also resolves every required workflow through GitHub's API
and requires `state: active`. GitHub does not expose availability of hosted
runners as a repository setting; a completed workflow run is the mechanical
runner evidence, while a missing/cancelled required run remains non-green.

---

## Retained initial bootstrap profile (INV-VERIFY-059)

The initial bootstrap source contract below preserves its distinct App binding,
graph-proof requirements and explicit implementation limitations. The r124
contract above remains canonical under INV-VERIFY-050. These retained source
requirements do not claim that the bootstrap exceptions are admitted by the
canonical runner or that owner-controlled governance is configured.

### BrightPath Branching Strategy

BrightPath uses a spec-driven, two-stage promotion model.

| Branch | Lifetime | Purpose | Accepted changes |
|---|---|---|---|
| `main` | Permanent | Production-ready source | Pull requests promoted from `dev`; emergency `hotfix/*` pull requests |
| `dev` | Permanent | Integrated next release | Reviewed pull requests from short-lived work branches |
| `feature/*` | Short-lived | Product capability | Branch from `dev`; merge back to `dev` |
| `fix/*` | Short-lived | Non-emergency defect correction | Branch from `dev`; merge back to `dev` |
| `chore/*` | Short-lived | Tooling, dependency, or documentation work | Branch from `dev`; merge back to `dev` |
| `release/*` | Short-lived | Release-only stabilization when needed | Branch from `dev`; merge corrections to `dev`, then promote `dev` to `main` |
| `hotfix/*` | Short-lived | Urgent production correction | Branch from `main`; merge to `main`, then immediately reconcile `main` into `dev` |

There is no permanent branch literally named `feature`. The `feature/*`
namespace represents disposable branches so stale parallel product histories
cannot accumulate.

## Spec-driven change contract

Every pull request follows the repository's
`DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD` loop:

1. Link each finding or requirement to a clause in
   `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`.
2. If no clause applies, add a general, normative, falsifiable clause before or
   in the same commit as the implementation.
3. Implement the clause across its full affected class, not only the first
   observed instance.
4. Demonstrate that the relevant test or gate fails with the defect restored
   and passes with the correction present.
5. Record the clause identifiers and verification evidence in the pull request.

## Protection and promotion

- Direct pushes, force pushes, and branch deletion are blocked for `main` and
  `dev`.
- Both protected branches require a pull request, current required checks,
  and resolved review conversations.
- Feature/fix/chore pull requests target `dev`.
- Automated dependency branches use `dependabot/*` and target `dev`.
- A release reaches production only through a provenance-preserving two-parent
  `dev` → `main` merge commit; every resulting main advance is immediately
  reconciled by a two-parent `main` → `dev` merge commit.
- A hotfix targets `main`, then follows the same immediate two-parent
  reconciliation into `dev`.
- The scheduled branch-governance workflow verifies the live GitHub rules for
  both branches; repository documentation alone is not proof of protection.
- The repository default branch is `main`. Repository merge settings enable
  merge, squash, and rebase. Short-lived work uses squash/rebase; permanent
  branch promotion/reconciliation uses merge commits to preserve exact parents.
- BrightPath is private and does not accept fork pull requests. Contributors
  who are authorized to change it work on short-lived branches in the
  canonical repository. Repository forking and private-fork workflow execution,
  write-token forwarding, and secret forwarding remain disabled. This is an
  explicit closed contribution boundary, not a documented route that CI cannot
  execute.

Across the repository and inherited inventory, GitHub uses exactly one active
**branch** ruleset, the repository-owned `BrightPath protected branches`.
Its `source_type` is `Repository`, its source is
`MILTONADINA/BrightPath`, and `current_user_can_bypass` is `never`. Its ref
condition includes exactly
`refs/heads/main` and `refs/heads/dev`, has no exclusions or bypass actors, and
requires the repository's declared PR checks. Ordinary workflow contexts are
source-bound to GitHub Actions App ID `15368`; the required custom
`PR specification contract` status is bound to the dedicated attestation App
ID configured as `PR_SPEC_APP_ID`, which must differ from `15368`.
Required checks may be listed only when their
workflow job is reachable for pull requests to both protected branches; a
path-filtered job is not a universal required check. Additional active branch
rulesets and all active push rulesets are rejected, including inherited ones;
unrelated active tag rulesets are permitted. Disabled/evaluate rulesets are
inventoried but are not enforcement layers.

The ruleset contains exactly four rule types: pull request, non-fast-forward,
deletion, and required status checks. It deliberately omits linear history for
the recurrence reason recorded in
`docs/architecture/ADR/ADR-004-PROTECTED-BRANCH-GRAPH-PRESERVATION.md`. Pull requests
allow merge, squash, and rebase, dismiss stale approvals after a push, require
resolved conversations, and have no code-owner, last-push, dismissal-actor, or
required-reviewer sub-gate; contributor approvals are counted and no extra
approval is required for unattributed changes. Status
checks are strict and apply when refs are created. These explicit values matter:
GitHub can add optional rule parameters, and an unreviewed default must not
silently add a second approval that a solo maintainer cannot provide.
The exact response shape is calibrated against the dated, sanitized live REST
capture documented in
`scripts/fixtures/github-ruleset-response.provenance.md`; GitHub's live response
currently includes the contributor-approval and unattributed-change flags even
though its public OpenAPI description omits them.

The ruleset is the only protection layer on these refs; classic branch
protection must be removed after the ruleset is active. The scheduled verifier
requires environment secret `BRANCH_GOVERNANCE_TOKEN` in the
`branch-governance` environment—not a repository secret. Give that environment
one custom deployment branch policy matching exactly `main`; do not store the
same token at repository or organization scope. The secret contains a stored
fine-grained personal access token, not a short-lived GitHub App installation
token. Limit repository access to `MILTONADINA/BrightPath` and grant only
`Administration: Read and write`, `Actions: Read`, `Contents: Read and write`,
`Pull requests: Read`, and `Issues: Read and write` (Metadata read access is
automatic). Administration write is deliberate:
GitHub omits `bypass_actors` unless the token identity can write the ruleset.
Choose an expiry permitted by repository policy, rotate the secret before that
date, and revoke the prior token after a successful scheduled run. The workflow
runs only on a schedule or the default-branch-only
`branch_governance_verify` repository-dispatch event; it has no selectable-ref
`workflow_dispatch` route. It fails when the secret is absent or expired, the
environment/secret isolation differs, an API refuses a read, or GitHub omits
`bypass_actors`; none of those states proves that bypass is disabled.

The approval minimum is derived from live repository collaborators. It is zero
while fewer than two write-capable human accounts exist and exactly one once a
second such account is configured. This avoids an impossible self-approval gate
without silently leaving a team repository review-free. Required CI remains
mandatory at either setting, and independent code/audit review is still
required by the masterpiece protocol before evidence is accepted.

## Pull-request contract

The universal `PR specification contract` status enforces routing before merge.
Its workflow listens to `pull_request_target` for exactly `opened`, `reopened`,
`synchronize`, and `edited`, immediately marks the PR head status pending, and
checks out `github.workflow_sha`: the immutable current `main` commit that
supplied the privileged workflow. The workflow, validator, grammar, and hostile
tests therefore share one default-branch trust root even when the PR base is
`dev`. It never checks out, imports, sources, builds, evaluates, or executes
PR-head/base material with the privileged token; those commits are inert API
data only. The token can read Actions, contents, and PR metadata and can write
only commit statuses. Both `actions/checkout` and `actions/github-script` are
pinned to the approved full 40-character commit SHAs in
`.github/branch-governance-root.json`. The complete normalized privileged
workflow is not yet digest-attested by the live verifier or the first-root
gate. An approved digest comparison and full required-job semantic allowlist
remain prerequisites to final governance admission. The first-root source gate
checks the current privileged action pins, but does not claim that all extra
permissions, steps, writes, dynamic code, or head references are rejected by
digest. The automatic job is named `PR specification contract executor`,
deliberately different from the required custom commit-status context
`PR specification contract`; an obsolete successful executor therefore cannot
satisfy the ruleset. Per-PR cancellation plus a final live
PR/default-root/manifest re-read closes synchronize/edit races; the
API-authenticated PR `updated_at` value also binds same-head body edits, so an
obsolete run leaves the required custom status pending. All other required
workflows retain an unfiltered `pull_request` event (no `types`, path, or
branch-exclusion narrowing).

An ordinary PR is rejected if its head changes an Actions workflow or a
governance executable under `scripts/`/`.claude/semgrep/`. The sole script
namespace exception is a canonical path under `scripts/masterpiece/` in an
ordinary v3 PR. Its implementation bytes may enter the authenticated RED-to-GREEN
mutation; graph tests, including `test_*.py`, remain immutable between those
trees and may enter only in the pre-RED proof-test setup. The exception does not
admit `scripts/ci-local-gates.sh`, default-owned PR/governance checkers, another
`scripts/` path, or a workflow. A namespace match is not graph task or scope
approval; the graph-owned publisher must separately replay its exact task,
scope, joined checks, and completion before publication. This prevents the
subject from replacing broader enforcement and presenting its own success.
For a graph PR, the Local gates job checks out the exact PR head and fetches
the exact PR base. The gate discovers exactly one changed
`scripts/masterpiece/test_*.py` from that diff; its single
`# BRIGHTPATH-GRAPH-PROOF-TEST: <module.Class.test_method>` marker selects one
unittest case. The immutable test must fail at RED and pass at GREEN. The gate
emits one selected path/case/blob/base/head/result receipt per run, which v3
binds to the manifest proof and authenticated RED/GREEN job logs. To mirror
this locally, set `GRAPH_PROOF_BASE_SHA` and `GRAPH_PROOF_HEAD_SHA` to those
exact commits before running `bash scripts/ci-local-gates.sh`; without them,
the graph proof is explicitly unobserved locally. The runner ignores ordinary
test output when determining the unittest result; arbitrary Python test code
is not sandboxed, so immutable pre-RED source and independent graph-owner
review remain the trust boundary.
Root changes use only `scripts/branch-governance-maintenance.mjs` and the exact
policy in `.github/branch-governance-root.json`. Version 2 deliberately uses
two GitHub-signed commits on one short-lived
`governance-maintenance/*` branch so the committed manifest never claims its
own impossible-to-precompute commit SHA. Create the pinned-actor planning issue
first so its stable issue number can be placed in the manifest. The first
content commit is the sole child of the snapshotted `main` and changes exactly
the declared protected paths. The second attestation commit is the sole child
of that content commit and changes only
`.github/branch-governance-maintenance.json`; its manifest names the content
commit, planning issue, and attestation branch, not its own SHA. The tool
resolves the branch head, authenticates both commits to the pinned maintainer
and GitHub/web-flow signer, and proves the second tree differs only by the
manifest. This makes the manifest genuinely signed and content-addressed
without a circular self-reference.

The exact `brightpath-governance-maintenance/v2` manifest also binds the
one-hour maximum window, current `main`/`dev` SHAs, exact changed paths,
protected pre/post tree digests, canonical ruleset ID/digest, active verifier,
and its own canonical payload SHA-256. After the attestation commit exists, add
one new, unedited comment to the bound open planning issue as the pinned
maintainer with exactly these seven lines (substitute real values):

```text
BRIGHTPATH-GOVERNANCE-MAINTENANCE/v2
Manifest SHA-256: <payload-sha256>
Manifest Git blob: <manifest-git-blob-sha>
Approved commit: <content-commit-sha>
Attestation ref: governance-maintenance/<transaction-name>
Attestation commit: <attestation-commit-sha>
Base commit: <original-main-sha>
```

Run the command from the attestation commit without `--apply` first; this is a
read-only authentication pass:

```bash
node scripts/branch-governance-maintenance.mjs \
  --manifest .github/branch-governance-maintenance.json
```

After independent review, the declared window uses the explicit interlock:

```bash
BRANCH_GOVERNANCE_APPLY=I_ACKNOWLEDGE_LIVE_WRITE \
  node scripts/branch-governance-maintenance.mjs \
  --manifest .github/branch-governance-maintenance.json --apply
```

The tool rechecks the `main`, `dev`, and attestation-ref CAS after
authentication, disables only the exact snapshotted ruleset, performs one
non-forced `main` ref update to the signed attestation commit, and restores the
exact ruleset in `finally`; only after post-state verification does it dispatch
the scheduled verifier through the default-branch-only repository-dispatch
event. This exceptional main advance must immediately be followed by the same
exact-head `main` → `dev` reconciliation PR as any other main advance; the
verifier rejects a current main commit that is neither incorporated in dev nor
covered by exactly one such open PR. Expired manifests, wrong actors/signers, extra commits
or files, stale branches, issue mismatch, or restoration drift fail closed.
Proposed head bytes are never executed with the `pull_request_target` token.

The validator enforces these routes and their commit ancestry:

- `feature/*`, `fix/*`, `chore/*`, `release/*`, and `dependabot/*` target `dev`.
- The exact live `dev` head targets `main` for production promotion.
- `hotfix/*` may target `main`; after every release or hotfix main advance, the
  exact live `main` head targets `dev` for reconciliation.

The two protected-branch routes are machine-attested transitions rather than
new implementation changes. They require the pinned governance actor as both PR
author and triggering event sender, exact live base/head SHAs, and every normal
required check, but do not demand an impossible new attestation commit on
`dev` or `main`. The original work/hotfix PR retains the change-level lifecycle
receipt. The scheduled verifier requires both cross-branch merges to preserve
the exact API-authenticated base and head as two parents. Its hostile graph
fixture executes two complete release/reconciliation cycles and rejects a
one-parent squash on either cycle.

Every human-authored change pull request uses `.github/pull_request_template.md`, but
body prose is descriptive only. Authorization lives at the fixed committed path
`.github/brightpath-pr-contract.json` with the exact
`brightpath-conformance/v3` schema. The developer commits the complete test/spec
state, captures its RED run, commits only the implementation mutation, captures
GREEN, then adds one attestation-only manifest commit. The current head must be
that single-parent child of GREEN and its tree may differ from GREEN only at the
manifest path.

The authenticated RED commit must itself descend from the current PR base. Its
pre-RED setup may change only the declared immutable proof-test file and the
platform specification; implementation or other executable changes made before
RED are rejected. This prevents an unrecorded implementation from hiding in the
test/spec setup history while a harmless later edit is presented as the fix.

Version 3 is deliberately breaking: version 2 had no mandatory per-clause
requirement-to-recovery chain, so accepting it would make lifecycle traceability
optional. Existing version 2 manifests must be regenerated, never upgraded by
adding unauthenticated prose.

The manifest has a substantive `change_summary` and 1–20 clause IDs. Each
referenced clause is parsed as inert head data by the same default-owned grammar
as spec traceability and must contain exactly one ordered, substantive
`Applies to`, `Normative`, `Falsified by`, `Why`, and `Enforced by` field;
heading-only or `UNENFORCED` clauses cannot authorize promotion. The source is
one canonical `code-quality-gates.yml` workflow ID/blob, job ID/name, step, and
exact command digest. Git's recursive RED/GREEN trees derive and bind the count
and SHA-256 of every unchanged tracked blob, so a future gate input cannot fall
outside a hand-maintained path list. Known workflow, script, config, baseline,
lock, test, masterpiece-workflow, and AI-adapter inputs are additionally
classified as immutable, except the exact `scripts/masterpiece/` graph
implementation mutation described above. Every
implementation file is bound by path, status, before/after Git blob SHA,
before/after byte SHA-256, and an aggregate mutation digest.

The manifest also has exactly one lifecycle entry per declared clause, with
clause-set equality enforced. Each entry binds the clause's exact `Falsified by`
observable as its acceptance criterion; a tracked architecture decision (or a
substantive `N/A` reason plus canonical approver/comment reference); this PR and
the exact authenticated mutation paths; the manifest's authenticated
source/proof/mutation/RED/GREEN evidence; a tracked production signal with a
measurable threshold (or governed `N/A`); and a tracked rollback, containment,
or forward-recovery control. Missing, duplicate, mismatched, placeholder, or
unapproved links fail closed.

An `N/A` approver is not a name copied into JSON. Its exact object contains the
canonical governance maintainer login/ID and the canonical PR comment URL. The
referenced, unedited comment must be API-authenticated to that account and have
exactly this manifest-blob-bound body (substitute real values):

```text
BRIGHTPATH-LIFECYCLE-N-A/v1 manifest_blob=<git-blob-sha> pr=<number> clause=<INV-ID> link=<architecture_decision|production_signal_and_threshold>
```

Create that comment only after the final manifest bytes are known, then retrigger
the check with a PR edit. The validator reads comments with `issues: read` and
rechecks each approval at the final race barrier; an edit, deletion, wrong PR,
wrong signer, or changed manifest fails closed.

For both outcomes, the validator authenticates the run ID, job ID, check-suite
ID, canonical workflow ID/path, GitHub Actions App ID/slug, exact current PR
number, base/head refs, repository IDs, base/head SHAs, status, conclusion, and
named-step outcome. `run.pull_requests` and check-suite associations must each
contain exactly this PR—empty, multiple, stale, or cross-PR associations fail.
The RED log must contain exactly one deterministic RED fingerprint binding the
clause set, named test and immutable test blob, a recomputed SHA-256 over every
exact clause acceptance failure, exact planned mutation digest, exact command
digest, and complete closure digest; GREEN must contain the
corresponding GREEN fingerprint, and the opposite fingerprint is forbidden.
Before RED, derive the intended after-bytes/Git blobs and closure so the
unchanged proof test can emit that complete fingerprint in both runs. The
manifest and live Git trees independently recompute every bound value. Thus an
unrelated failure, wrong clause/input, copied exit, contradictory word,
nonexistent command, or shell-masked command cannot satisfy the contract.

Dependabot uses a separate narrow route because it cannot manufacture a prior
failing product commit. That route applies only when the PR author is GitHub's
pinned `dependabot[bot]` account ID `49699333`, the head is a canonical
`dependabot/*` branch targeting `dev`, every commit is REST-verified with the
exact Dependabot raw author and GitHub/web-flow committer metadata and GraphQL
`signature.isValid: true`, `wasSignedByGitHub: true`, signer `web-flow` ID
`19864447`, and author ID `49699333`. The current head descends from the current
`dev` SHA, and all
changed files fall into exactly one configured ecosystem manifest/lockfile
allowlist:

- root npm: `package.json`, `pnpm-lock.yaml`, and the workspace manifests in
  `apps/marketing`, `apps/portal`, `backend`, and `packages/shared`;
- GitHub Actions: direct `.yml`/`.yaml` files under `.github/workflows/` only,
  parsed as YAML so only an existing external step's same-action `uses:` ref
  and version comment may change—triggers, permissions, jobs, steps, `run`,
  local actions, or a different action identity are forbidden;
- Flutter pub: `apps/flutter/pubspec.yaml` and `pubspec.lock` only; or
- Dart SDK pub: `packages/dart-sdk/pubspec.yaml` and `pubspec.lock` only.

The same immutable default-root validator is the machine-run command. It also
authenticates the latest completed run of the active canonical
`code-quality-gates.yml` workflow for the exact PR/head, its unique PR and
repository association, GitHub Actions check suite/App, and successful exact
command-bearing job/step. The remaining required checks attest the dependency
result. A human using a `dependabot/*` name, and an authenticated Dependabot PR
outside one exact ecosystem allowlist, follows the full human receipt contract
instead; invalid signature or machine-run evidence fails. There is no broad bot
exemption.

For each ordinary work route, the current base SHA must be an ancestor of the
head. A protected-branch transition may be genuinely diverged but must contain
a source commit absent from its base. The scheduled verifier fails unless every
merged canonical `dev` or `hotfix/*` main advance has exactly one canonical
reconciliation before the next main advance. For the newest main advance that
may be either an open `main` → `dev` PR bound to both current branch-head SHAs,
or a provenance-preserving two-parent merged reconciliation whose result
remains reachable from current `dev`; every earlier advance requires the latter
before its successor.

The live verifier also resolves every required workflow through GitHub's API
and requires `state: active`. GitHub does not expose availability of hosted
runners as a repository setting; a completed workflow run is the mechanical
runner evidence, while a missing/cancelled required run remains non-green.

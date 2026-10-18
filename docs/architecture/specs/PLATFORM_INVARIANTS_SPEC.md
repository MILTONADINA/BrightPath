# Platform invariants — initial governance bootstrap

This is the first-root governance clause admitted from the current `dev` base.
It is deliberately bounded to branch topology and PR evidence. The broader
product and engineering-graph specification remains on the retained unpublished
source branch and is not represented as implemented or enforced on `dev` by
this bootstrap. Later source-bound changes may add those clauses and their
actual proof paths; this file makes no product-release claim.

The bootstrap gate exercises the governance contract against deliberately broken
inputs and checks that its required workflow remains reachable on both protected
branches. Live owner-controlled configuration remains a separate observation.
Complete privileged-workflow digest attestation and global required-job semantic
allowlisting are not implemented by this first-root gate; they remain blockers
to final governance admission.

### INV-VERIFY-050 — Spec-driven promotion MUST use the protected branch topology

**Applies to:** repository governance, every product or verification change,
and every release promotion

**Normative:** The canonical remote MUST retain `main` as the production branch
and `dev` as the integration branch. Ordinary work MUST use a short-lived
`feature/*`, `fix/*`, or `chore/*` branch created from `dev` and return through a
pull request to `dev`; production promotion MUST use a `dev` to `main` pull
request. An urgent `hotfix/*` MAY branch from and return to `main`, but the exact
result MUST then be reconciled through a canonical `main` to `dev` pull request.
Automated dependency updates MAY use `dependabot/*` targeting `dev` only through
the authenticated route below. Every ordinary PR head MUST descend from its
current base SHA; `main` to `dev` reconciliation MAY be diverged but MUST contain
a current `main` commit absent from `dev`. There MUST NOT be a permanent branch
named `feature`.

The effective repository-plus-inherited inventory MUST contain exactly one
active branch ruleset: repository-owned `BrightPath protected branches`, with
`source_type: Repository`, source `MILTONADINA/BrightPath`, and
`current_user_can_bypass: never`. It MUST target exactly `refs/heads/main` and
`refs/heads/dev`, with no excluded refs or bypass actors. Additional active
branch rulesets and every active push ruleset, including inherited rulesets,
MUST be rejected; unrelated active tag rulesets MAY coexist. Classic branch
protection MUST be absent on both refs. The ruleset MUST require pull requests,
strict current status checks, resolved conversations, and rules
that block force pushes and deletion. The repository MUST be private, use
`main` as its default branch, and allow merge, squash, and rebase repository
merge modes. Short-lived work MUST use squash/rebase by convention; `dev` to
`main` promotion and `main` to `dev` reconciliation MUST use two-parent merge
commits preserving the exact authenticated PR base/head SHAs. Forking and private-fork workflow execution,
write-token forwarding, and secret forwarding MUST be disabled; fork PRs are
not a supported contribution route. A live governance verifier MUST use an
explicit Administration-readable credential whose identity has ruleset write
access, fail when that credential is absent or any required API read fails, and
reject a response that omits the bypass-actor field. It MUST verify repository
settings, private-fork Actions policy, the active state and canonical path of
every required workflow, and branch-graph reconciliation. That credential MUST
exist only as `BRANCH_GOVERNANCE_TOKEN` in a `branch-governance` environment
whose one custom deployment branch policy is exactly `main`; the same secret
MUST NOT exist at repository scope. The privileged verifier MUST have only
schedule and default-branch `branch_governance_verify` repository-dispatch
triggers and MUST NOT expose selectable-ref or pull-request execution. Every merged
canonical `dev` or `hotfix/*` main advance MUST have exactly one subsequent
canonical `main` to `dev` reconciliation whose head contains the main-advance
merge result before another main advance may merge. For the newest advance this
MAY be an open PR bound to both current branch-head SHAs; every earlier advance
MUST have a merged reconciliation whose result remains reachable from current
`dev`. Every merged main advance and reconciliation MUST have exactly the
recorded PR base/head commits as its two Git parents. The recurrence contract
MUST admit at least two complete release/reconciliation cycles without
force-push, deletion, or bypass. Any approved maintenance transaction that
advances `main` MUST likewise be incorporated into `dev` or have exactly one
open reconciliation PR bound to both live branch heads.

Every ordinary required status context MUST be reachable on an unfiltered
`pull_request` event to both protected branches without a `types`, path, or
branch-exclusion filter, job/step conditional, dependency, failure mask,
matrix/strategy fan-out, or environment gate. The metadata-sensitive
`PR specification contract` is the sole exception to the event-type rule: it
MUST run default-root-bound on `pull_request_target` for exactly `opened`, `reopened`,
`synchronize`, and `edited`, mark the PR head status pending before validation,
and publish the final head status only after a live identity recheck. Its
automatic workflow job display name MUST be distinct from the required custom
status context, so an obsolete successful executor cannot satisfy the ruleset.
It MUST
execute only `github.workflow_sha`, the immutable current `main` commit that
supplied the privileged workflow; base and head bytes MUST remain inert API
data. Every privileged action in the admitted workflows MUST use an approved
full 40-character commit SHA. Per-PR cancellation and a final
live PR/default-root/manifest re-read, including the exact PR `updated_at`, MUST
reject same-head edit and push interleavings. Every ordinary workflow status
MUST be source-bound to GitHub Actions App ID `15368`. The required custom
`PR specification contract` status MUST instead be source-bound to the
dedicated attestation App ID, distinct from `15368`, authenticated by the
default-root workflow. Static
GitHub Actions job display names MUST be globally unique so another job cannot
impersonate a required context. Bootstrap reachability for the required
`Enforcement machinery` and `OpenAPI spec freshness` jobs MUST be parsed from a
real YAML AST; quoted job IDs, comments, and flow mappings MUST NOT evade it.
Those two jobs MUST reject job or step conditionals and `continue-on-error`
masks. Full semantic allowlisting of every required job is still needed before final governance
admission.

An ordinary PR head MUST NOT change any Actions workflow or the default-owned
governance/checker executables, because that would let the subject replace a
broader enforcement source. The sole `scripts/` exception is an ordinary v3 PR
whose canonical changed path is under `scripts/masterpiece/`; only graph
implementation bytes MAY change between RED and GREEN. Graph proof tests,
including `test_*.py`, MUST remain unchanged between those trees. The v3
validator MUST still bind every exact mutation byte, clause lifecycle path,
unchanged proof-test blob, command/input closure, and hosted RED/GREEN run.
For graph proof, the unchanged test MUST be one changed pre-RED
`scripts/masterpiece/test_*.py` with one exact in-file unittest ID marker.
The canonical Local gates job MUST select that case from the exact PR base/head
tree difference, execute it once at RED and GREEN, and emit one receipt binding
path, test ID, blob, base, head and failing/passing result. The v3 validator
MUST require those exact receipts in the authenticated RED/GREEN logs and bind
them to the manifest; a general graph suite is not a substitute.
This receipt does not sandbox arbitrary Python test code or replace independent
review of the immutable pre-RED proof test.
This path exception MUST NOT admit another `scripts/` path, Actions workflow,
Semgrep policy, or default-owned governance source, and MUST NOT itself claim
graph task, independent scope, completion, or publication approval.
Root-of-trust changes MUST instead use the
documented executable, issue-recorded governance maintenance transaction. Its
manifest MUST be content-addressed and bind a pinned authenticated actor, exact
GitHub-signed approved content commit and parent, attestation branch, branch CAS
snapshot, short expiry, changed paths, protected pre/post trees, canonical
ruleset, and active verifier. A second GitHub-signed attestation commit MUST be
the sole child of the content commit, change only the manifest, and be resolved
from that bound short-lived branch, so the committed manifest never requires a
circular self-commit hash. The bound open pinned-actor planning issue MUST exist
before the manifest so its number is not circular; after attestation, one new
unedited pinned-actor record comment on that issue MUST bind the exact
payload/blob/base/content/attestation identities. The tool MUST dry-run first,
recheck `main`, `dev`, and attestation-ref CAS before one non-forced ref update
to the attestation commit, restore the exact ruleset in `finally`, verify
post-state, and only then dispatch the live verifier through a default-branch
repository event. Wrong actor/signature, stale state, extra commit/file, expiry,
or restoration drift MUST fail closed.
At no point MAY that transaction execute proposed head material with the
`pull_request_target` token. The authenticated Dependabot action-reference path
below is the only ordinary-PR exception.

The canonical ruleset MUST contain exactly `pull_request`, `non_fast_forward`, `deletion`, and
`required_status_checks` rules with no undeclared rule or parameter. Pull
requests MUST allow exactly merge, squash, and rebase, dismiss stale approvals, require
resolved conversations, count contributor approvals, and disable code-owner
review, last-push approval, extra approval for unattributed changes,
review-dismissal actor restrictions, and required reviewers. Required status
checks MUST be strict, apply on ref creation, and contain only the declared
context and its expected integration identifier. A stale, filtered, unbound,
ambiguous, or solo-deadlocking context or rule MUST NOT be accepted.

Every human-authored change pull request MUST follow the allowed head/base
routes above inside the canonical repository. PR-body text MUST NOT authorize it. The fixed
head path `.github/brightpath-pr-contract.json` MUST contain one exact
`brightpath-conformance/v3` manifest with a substantive change summary and at
least one existing clause, or a clause added as complete inert head data. The
default-owned shared grammar MUST require exactly one ordered, substantive
`Applies to`, `Normative`, `Falsified by`, `Why`, and `Enforced by` field;
heading-only, duplicate, placeholder, or `UNENFORCED` clauses MUST fail.

The manifest MUST contain exactly one unique lifecycle entry for every declared
clause and no other entry. Each entry MUST bind the clause's exact `Falsified
by` observable as its acceptance criterion; a tracked architecture decision or
a substantive `N/A` reason with a canonical approver/comment reference; this PR
and authenticated changed-path boundary; the authenticated
source/proof/mutation/RED/GREEN evidence; a tracked production signal and
measurable threshold or governed `N/A`; and a tracked rollback, containment, or
forward-recovery control. Missing, duplicate, mismatched, placeholder, or
unapproved lifecycle links MUST fail closed. Every `N/A` approval comment MUST
be API-authenticated to a default-root governance approver, bind the exact
manifest Git blob, PR, clause, and link, remain unedited, and remain identical
at the final live-state recheck.

The developer MUST commit the completed spec/test state and capture RED, commit
only the implementation mutation and capture GREEN, then create one
attestation-only child commit whose tree differs from GREEN only at the
manifest. RED MUST descend from the current PR base and its pre-RED tree
difference MUST contain only the declared proof test and platform specification;
an implementation or other executable change hidden before RED MUST fail. The
manifest MUST bind the canonical repository name/ID, active
workflow ID/path/blob, exact job ID/name, step and command digest; the complete
unchanged tracked-tree closure derived from the recursive RED/GREEN Git trees,
with known workflow/script/config/baseline/lock/test inputs classified as
immutable except the exact `scripts/masterpiece/` graph implementation
mutation above; every mutation path/status and before/after Git
blob and byte SHA-256; and an aggregate mutation digest. Each run and check
suite MUST be uniquely associated through GitHub's API with the current PR
number, canonical base/head repositories and IDs, exact refs/base/head SHAs,
claimed workflow/check-suite/job IDs, GitHub Actions App ID/slug, completed
conclusion, and named-step result. RED MUST be a strict ancestor of GREEN and
must fail; GREEN must succeed. Their logs MUST contain exactly one respective
deterministic fingerprint binding clause set, immutable named-test blob, exact
acceptance-failure digest, mutation digest, exact command digest, and complete
closure digest, with no
contradictory fingerprint. The manifest and live trees MUST independently
recompute those values. An unrelated failure, wrong clause/input, changed test/command
closure, prose observation, claimed exit, placeholder/nonexistent command, or
shell mask MUST NOT count as evidence.

The `dev` to `main` promotion and `main` to `dev` reconciliation routes are
protected-branch transitions, not new implementation changes, and MUST NOT
require an impossible attestation commit directly on either protected head.
They MUST instead bind the exact live source-branch SHA, current base SHA,
canonical repository, allowed event, and pinned governance actor as both PR
author and event sender; all ordinary required checks MUST still run. The
change-level lifecycle evidence MUST remain attributable to the source
work/hotfix PR. A source-branch movement or actor/SHA mismatch MUST fail.

The only dependency-update machine route is an untouched Dependabot PR. It MUST be
authored by GitHub account `dependabot[bot]` ID `49699333`, use a canonical
`dependabot/*` head targeting `dev`, and descend from current `dev`. Every
commit MUST have exact Dependabot raw author metadata and the pinned REST
web-flow committer; GraphQL MUST report `signature.isValid` and
`wasSignedByGitHub` true, author ID `49699333`, and signer `web-flow` ID
`19864447`. Changed files MUST fit exactly one configured ecosystem allowlist.
A GitHub Actions update MAY change only an existing external step's same-action
`uses:` reference and version comments after structural YAML comparison; it
MUST NOT change triggers, permissions, jobs, steps, `run`, local actions, or
action identity. The immutable default-root validator invocation is its machine
command and MUST authenticate the active canonical workflow's latest completed
run for the exact PR/head, unique PR/repository association, GitHub Actions
check suite/App, and successful exact command-bearing job/step. All other
required CI remains mandatory. Actor, repository, route, ancestry, signature,
command, run association, or file-scope mismatch MUST fall back to the full
human manifest contract or fail; a branch name or generic bot type alone MUST
grant no exemption.

Because GitHub does not count an author's approval of their own pull request,
the ruleset MUST require zero GitHub approval reviews while fewer than two
write-capable human collaborators exist and exactly one approval once at least
two exist. Required CI and the independent masterpiece review remain mandatory
at either setting. The live verifier MUST fail closed when branch, collaborator,
or ruleset state cannot be read.

**Falsified by:** a missing `dev` remote branch; workflow triggers or release
instructions naming a nonexistent `develop`; a direct feature push to `main`;
an unprotected integration branch; a permanent catch-all `feature` branch; a
one-parent squash/rebase used for a permanent-branch transition; a second
release/reconciliation cycle that cannot pass without history rewrite; an
inherited second branch rule or active push rule; a ruleset bypass actor; an
approval count inconsistent with the live human collaborator count; a hidden
classic protection layer; an omitted bypass field; an undeclared rule or
pull-request parameter; a solo-only reviewer requirement; an inactive,
unbound, duplicated, filtered, conditional, masked, or fan-out required check;
a repository-scoped Administration token or a privileged verifier selectable
on a feature/pull-request ref;
a self-authorizing base/head checkout or mutable privileged action under
`pull_request_target`; an API read error
reported as green; an enabled but non-executable fork route; a feature-to-main
or arbitrary-to-dev pull request; an untracked hotfix reconciliation; a release
merged locally around required checks; a human impersonating a Dependabot branch;
or an implementation merged with a heading-only clause, body-only receipt,
unrelated/contradictory RED/GREEN claims, wrong PR/check-suite association,
changed command/input closure, unbound mutation bytes, or an unauthenticated
maintenance transaction, including a self-referential manifest that cannot be
committed before its claimed commit SHA exists.

**Why:** The R124 governance review found that GitHub exposed only `main`, while
CI and release documentation referred to a nonexistent `develop` branch and
the live protection verifier inspected only `main`. That topology could neither
perform the documented integration flow nor prove that pre-production changes
passed the same specification gates. Requiring linear history plus squash or
rebase on both permanent branches also made a second promotion/reconciliation
cycle impossible because the first promotion discarded shared commit identity.

**Enforced by:** The source-level controls in
`.github/workflows/branch-protection-check.yml`,
`.github/workflows/pr-spec-contract.yml`,
`scripts/check-pr-spec-contract.mjs`, and
`scripts/branch-governance-maintenance.mjs`; their hostile cases in
`scripts/check-pr-spec-contract.test.mjs` and
`scripts/branch-governance-maintenance.test.mjs`;
`scripts/test-branch-graph-recurrence.py` for the actual verifier's two-cycle
graph behavior; and the unfiltered,
mutation-proven bootstrap job in `.github/workflows/gate-integrity.yml`.
The live branch verifier is deliberately fail-closed until its owner-controlled
App, secret, ruleset, and branch transitions are configured and observed.
Source checks and this bootstrap profile do not grant that approval or establish
production readiness.

### INV-DATA-001 — Committed migrations MUST rebuild the full schema from an empty database and cover the Prisma schema (forward drift)

**Applies to:** `supabase/migrations/`, `supabase/seed.sql`, `backend/prisma/schema.prisma`,
and every change that adds or alters a database object

**Normative:** Applying every committed migration and then `seed.sql` to an empty
local Supabase database MUST succeed with no error and no object created outside
`supabase/migrations/`. After that replay, introspecting the database MUST show no
table, column, enum, foreign key, or index declared by `backend/prisma/schema.prisma`
that the database lacks, and no divergent column or foreign-key definition other than
the entries enumerated in `scripts/migration-replay-known-divergence.txt`. That list
MUST NOT gain entries to make a change pass, and an entry that no longer diverges MUST
be removed. A migration MUST NOT reference a Prisma model name as a SQL table name
(`public_users` is the Prisma model for `public.users`). An unreachable Docker daemon
MUST fail the check, never pass it. A table in the replayed database with no Prisma model
MUST fail the check unless listed in `scripts/migration-replay-known-reverse-tables.txt`;
that list MUST NOT gain entries to make a change pass, and a listed table that gains a
model MUST be removed (STALE-REVERSE). Extra columns, foreign keys, indexes and enums in
the replayed database that schema.prisma lacks are NOT checked (reverse drift is tables only).

**Falsified by:** A fresh local Supabase start whose migration or seed replay errors;
or a table, column, enum, foreign key, or index in `backend/prisma/schema.prisma`
absent from the replayed database (an index counts as absent when its columns match but
its access method, e.g. `type: Gin`, differs) and not listed in the known-divergence file; or the
check passing after a table is dropped from the replayed database.

**Why:** A local E2E run on 2026-10-17 could not build the database from the repo: the
R122 migration required `public.public_users`, which is only a Prisma model name, and
no environment (new production project, disaster recovery, CI, local E2E) could be
rebuilt. A replay-versus-Prisma diff also found three indexes present in the hosted
schema and in no migration, plus 83 divergent definitions (67 columns — 56 in Section 1, 11 in Section 2 — 13 foreign keys and 3 indexes), of which only the 11 in Section 2 have a hosted state that cannot be
determined from the repository (the other 72 are decided by a committed migration; Section 1).

**Enforced by:** `scripts/check-migration-replay.sh` (replay from an empty database,
Prisma introspection, and the structural diff in `scripts/lib/prisma-schema-drift.mjs`
against `scripts/migration-replay-known-divergence.txt`, and the reverse-table ratchet
`scripts/migration-replay-known-reverse-tables.txt`), its `--selftest` that
plants nine drifts in the replayed database (a missing table, a missing column, a column
type change, a missing index, a changed foreign key onDelete and onUpdate, an index sort
order, an index access method and a lost primary key that turns the model into `@@ignore`)
and requires the diff to report every one, the per-attribute unit specs in
`scripts/prisma-schema-drift-attrs.test.mjs` (the full list of compared and deliberately
not compared Prisma attributes is in ADR-008), wired as
gate [29] of `scripts/ci-local-gates.sh`; rationale and the hosted-deploy procedure in
`docs/architecture/ADR/ADR-008-MIGRATION-REPLAY-PARITY.md`.

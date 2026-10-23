# ADR-004: Preserve the `main`/`dev` branch graph across releases

## Status

Accepted — 2026-09-04.

## Context

BrightPath keeps `main` as production and `dev` as integration. A single
ruleset previously required linear history, strict up-to-date checks, and only
squash/rebase merges on both branches. That combination cannot repeat: a
squash or GitHub rebase from `dev` to `main` creates new commit identities that
are absent from `dev`, while linear history forbids the two-parent merge needed
to reconcile `main` back into `dev`. The second release therefore deadlocks.

## Decision

The shared branch ruleset does not require linear history. The repository and
pull-request rule enable merge, squash, and rebase methods. Short-lived
`feature/*` work (the only short-lived human branch namespace) uses squash or
rebase by convention. Cross-branch `dev` to `main` promotion and `main` to `dev`
reconciliation use provenance-preserving merge commits whose two parents are
the exact API-authenticated PR base and head SHAs.

The PR metadata contract accepts those two protected-branch routes only when
the PR author and event sender are the pinned governance actor and the source
branch still equals the exact PR head SHA. They do not require a new attestation
commit on a protected head; the change-level lifecycle evidence remains on the
source `feature/*` PRs, while all required gates run again on the cross-branch
PR. The scheduled verifier rejects a squash/rebase main advance or a merged
reconciliation that does not preserve both exact parents, and requires a
current reconciliation after every main advance, not only an urgent production fix. An earlier
main advance must have exactly one merged reconciliation before the next main
advance; only the newest advance may instead have one current open
reconciliation PR.

## Consequences

- Two or more release/reconciliation cycles remain graph-reachable without a
  force push, deletion, bypass actor, or direct contributor push.
- Merge commits are permitted repository-wide because GitHub exposes merge
  methods at repository/ruleset scope rather than by head/base route.
- Selecting squash/rebase on a cross-branch PR is policy drift: the scheduled
  verifier detects it and opens the canonical governance incident.
- Work-branch history can remain compact through the documented squash/rebase
  convention without imposing an impossible linear-history rule on permanent
  branch synchronization.

## Falsification

Model two cycles as `D1 -> M1 -> D2 -> D3 -> M2 -> D4`, where `M1` has parents
`M0,D1`, `D2` has `D1,M1`, `M2` has `M1,D3`, and `D4` has `D3,M2`. The decision
is false if the verifier rejects that graph, accepts either cross-branch merge
with only one parent, or permits a source SHA other than the live protected
branch head.

# b1229 cloud re-check: wave c1, typed columns and the review link table, tenant data

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `feature/q-wave-c1-delta-20261223`; `git rev-parse HEAD` must print `0d9366b535` (if the branch moved, cut your branch at it on a clean
> tree). Deliver ONE new branch `feature/cloud-verify-wave-c1-0d9366-20261222` holding ONLY `docs/evidence/cloud-verify-wave-c1-0d9366-report.json`;
> push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. It answers the FIX at `e11897b401` (`feature/cloud-verify-wave-c1-delta-e11897-20261222`).
CHANGED: one new migration `20261223235300_tvet_typed_publication_and_invalidation_reviews`: `competency_rule_versions` gains
`certification_rule_version_id` (FK, same tenant and school), `author_id`, `effective_from`, `effective_until`, `publication_digest varchar(64)` with
a length check, `supersedes` (same-scope self FK); those keys leave `definition` and a CHECK stops them returning; `definition.publication` keeps only
`mapping_evidence_ref`, `source_evidence_ref`, `reason`; backfilled from the JSON, and a row that cannot be typed raises. New table
`competency_invalidation_reviews` (row security, `tenant_id`, `organization_id`, named FKs, no browser role, append-only triggers) written in the same
transaction as the audit row; both review reads and the replay read use it; no audit row is rewritten and there is NO JSON fallback: a review
recorded before this has no link row. `competency_outcome_invalidations.request_digest` (NOT NULL, backfilled from audit rows, refuses a missing one)
replaces the JSON digest read. Changed assertions: publication window cases use typed dates; the unreadable-date and malformed-JSON cases are gone.

JUDGE, each its own line in `criteria`, with file and line: (1) both grounds of the FIX closed; (2) the migration on a table that already holds rows
(backfill, refusals, no silent null, the CHECK); (3) the link table's scope and append-only rule; (4) did dropping the two malformed-input cases lose
a real protection (can such a value still arrive from anywhere)? (5) does "no link row for an old review" lose a review anyone must still see?
Run the spec tests, type check, `[36]` `[43]` `[44]`.
Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final message is one line starting with the verdict.

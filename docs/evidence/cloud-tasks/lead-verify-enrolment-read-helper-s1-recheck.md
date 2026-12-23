# b86 cloud re-check: enrolment read helper, the commits after the verified head

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/enrolment-read-helper-s1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `616c58c53f59c4e93b7d5b46222f4bbe6f381a27`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-enrolment-read-helper-s1-recheck-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-enrolment-read-helper-s1-recheck-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of money and tenant-scope code. You wrote none of this work. Change no product
file; a file mutated in place for a proof is restored exactly, and `git status --porcelain` shows only your report.

## What changed

`git log --stat 5be6aefcd2..616c58c53f`. An earlier verifier judged `5be6aefcd2`
(`origin/feature/cloud-verify-enrolment-read-helper-s1-r2-20261222`, report
`docs/evidence/cloud-verify-enrolment-read-helper-s1-r2-report.json`): its result stands for that head. You re-check the
commits after it. New, by decision under the owner's delegation: a withdrawn membership wins over an old enrolment row that
still says enrolled; the fee run does not bill that learner and prints the refusal reason `withdrawn_membership_old_row_enrolled`
(feature 96 FR-016; migration `20261223015002` widens the allowed refusal reasons on a finance table and writes no rows;
DTO, OpenAPI and portal wording updated). Builder report: `docs/evidence/enrolment-read-helper-s1-report.json`.

## The fixed list, each with its own line in `criteria`

1. The round's ruling items: each test fails without the change and passes with it.
2. The fee-run refusal on BOTH timings: withdrawn before capture, and withdrawn between capture and issue. No bill, the
   visible reason, no double or missing charge for anyone else.
3. Tenant and school predicates on the five journeys.
4. No stored row is rewritten (the database test that proves it fails when a write is added).
5. The ratchets [36], [43], [44] and every other section of `scripts/ci-local-gates.sh` the changed files feed that needs
   no Docker; each section's last line.

Also say, per finding of the earlier report, whether these commits closed it (under `follow_ups`; they change the verdict
only when they are of a blocking kind). The census pin (316 to the measured value) and sections [17] and [60] for the
migration are the join's.

A finding blocks only if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions;
the rest go under `follow_ups`.

## Verdict

Commit the report with `verdict` (ACCEPT or FIX), `head`, `criteria` (command and last line), `findings` (only what makes it
FIX), `follow_ups`, `not_done`. Your final message starts with the verdict line.

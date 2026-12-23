# b86 cloud verifier: portal enrolment screen

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/portal-enrolment-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `55957cf48bdbda91ac2fd273dcc249a9e84e7905`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-portal-enrolment-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-portal-enrolment-report.json`; push only that branch; open no pull
> request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. You wrote none of this work. Change no product file; `git status --porcelain`
shows only your report.

## What to read

The builder's report on your base under `docs/evidence/` (the portal enrolment job report), and the change under review:
`git log --stat origin/dev..55957cf48b` (say which commits are the piece's own).

## The fixed list, each with its own line in `criteria`

1. Each criterion of the builder's report: its test fails without the change and passes with it.
2. The screen calls only operations published in `backend/openapi.json`; a list is read only when the operation is admitted;
   a failed read is never shown as empty; another school's learners or classes can never be listed or enrolled.
3. The piece's own tests, and every section of `scripts/ci-local-gates.sh` its files feed that needs no Docker.
4. Say what still keeps the screen from being routed to users, and on which prerequisite.

A finding blocks only if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions;
the rest go under `follow_ups`.

## Verdict

Commit `docs/evidence/cloud-verify-portal-enrolment-report.json` with `verdict` (ACCEPT or FIX), `head`, `criteria`
(command and last line), `findings`, `follow_ups`, `not_done`. Your final message starts with the verdict line.

## Gate sections (CTO 12-23, binding; supersedes any list of single sections above)

Run EVERY section of `scripts/ci-local-gates.sh` that the piece's changed files feed and that needs no Docker. Whenever the
piece adds or changes a file under `backend/src`, that is at least the three ratchets [36] (every backend suite reaches
product), [43] (every table is defined in a migration) and [44] (no source-only proof). List each section's last line in
your report. A red the piece causes is a failure; add no baseline, allow or exception entry.

Also check that the piece stands alone against `origin/dev` (say how many commits and files it brings) and that its module
is registered.

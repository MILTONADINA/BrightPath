# b86 cloud verdict: bindings 2, department routes, permission code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-bindings-2-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `d678e02ed0`
> (short form); otherwise stop and report. Judge `git diff fc29d2b8e2..d678e02ed0` (it sits on the accepted reader list `6d853c6795` and the
> repaired bindings 1). Deliver ONE new branch `feature/cloud-verify-bindings-department-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-bindings-department-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. The binding opens 7 department routes, and the builder fixed 5 live school
gaps first: head staff now tenant + school (one bad head refuses the whole bulk); members filtered to granted schools on `GET /:id`; `PATCH`:
the row and the new school must be in the grant and the head must be staff of the new or current school; `DELETE` under a lock with
dependents by department + tenant; stats: grades, assessments, memberships and legacy staff now by school, rows with a NULL school no longer
counted.

Each with its own line in `criteria`, with file and line:
1. Judge EACH of the seven routes for tenant AND school predicates yourself; repeat the sibling-school case on three of them.
2. HOD, delegation and subject counts "have no school column and hang off the in-scope department": can a department of school A ever carry
   rows of school B?
3. Impersonation is refused.
4. Is dropping NULL-school rows from the counts right, or does it hide real data? Say which, in `null_school_ruling`.
5. Two expected queries in the updated service spec were "tightened": diff them: tightened or weakened?
6. Ten mutants went red for the builder: repeat two, one command each, then restore (`git status --porcelain` empty before the report).

Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `null_school_ruling`, `findings` (only HIGH or
CRITICAL, a tenant or school boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the
report at once, then go on. Your final message starts with the verdict line.

# b86 cloud re-check: bindings 2, department, the move after the HIGH (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-bindings-2-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `eae4850c99` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-bindings-department-r3-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-bindings-department-r3-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The FIX HIGH was on `37ad129cb9`
(`origin/feature/cloud-verify-bindings-department-r2-20261222:docs/evidence/cloud-verify-bindings-department-r2-report.json`). The builder says: a
move answers 409 and writes nothing while a live grade or assessment under the department's subjects is of another school or of none; staff
records are matched by id AND by the department's current name (the free-text field), read on the locked row, and the move is refused, not
rewritten; the school is now compared on the locked row, closing a concurrent-PATCH gap; feature 30's row says all of it; the test world seeds no
role label, and its `not` filter now excludes nulls as SQL does (without that the no-school branch had no proof). Spec 28 passed, four removed
refusals each red; service spec 37; tsc 0.

Each with its own line in `criteria`, with file and line:
1. Is the HIGH closed for EVERY path that changes a department's school (`PATCH`, any bulk or import path, a delete and re-create)?
2. The lock order (and can a grade, assessment or staff record be attached between the check and the write?).
3. The name match: case, whitespace, a department renamed in the same request.
4. Does the fake's `not` filter now match Prisma on a nullable column?
5. Run the piece's spec tests; one mutant of the no-school branch, restore.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.

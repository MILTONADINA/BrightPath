# b86 cloud verdict: reads 2d, the teacher assignment screen reads (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-piece2d-assign-teacher-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `2f1efcff5a` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-reads-2d-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-reads-2d-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The teacher assignment screen's reads: one commit on dev `bda4527579`. Route test 9 of 9 (failed first, 404); FR-047 in feature 31; catalogue
rows, pins and classifications written by hand. Known reds until the reads integration regenerates: the production-mode admission census (3,
"missing build operation") and openapi freshness. RULED BY THE CTO, judge against it: `POST /timetables/assign-teacher` stays WITHOUT a catalogue
row in this piece (it needs intent idempotency first: BM-118).

Each with its own line in `criteria`, with file and line:
1. Each hand-written catalogue row, pin and classification against the generator's rules.
2. Tenant AND school on each read.
3. A department-less subject is tenant-wide, as the write accepts: is that read safe for a two-school tenant?
4. An impersonated administrator is stopped by the two-step rule before the grant guard: is that refusal proven by a test?
5. The assignments read shows the STORED teacher and not yet the "still teaching" rule: say what a reader could wrongly conclude, in
   `stale_teacher_note`.
6. The admitting case runs the real guard chain with `access_grants` rows only (rules file).
Run the piece's tests only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.

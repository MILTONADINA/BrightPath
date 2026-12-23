# b86 cloud re-check: bindings 2, department, third round: review decided by each row's school (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-bindings-2-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `1c85701994`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-bindings-department-r4-20261222` cut from that head,
> holding ONLY `docs/evidence/cloud-verify-bindings-department-r4-report.json`; push only that branch; open no pull request; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. The FIX (one HIGH, one MEDIUM) was on `eae4850c99`
(`origin/feature/cloud-verify-bindings-department-r3-20261222:docs/evidence/cloud-verify-bindings-department-r3-report.json`).

Claimed. YOUR HIGH: review is now decided by each ROW's own school at read time (`organization_id`, else its class's school; neither: read by
nobody): real-route test failed first: after a move the new reviewer sees and verifies none of the old school's later marks; the old reviewer sees
and verifies both. YOUR MEDIUM: the department id is lower-cased once at the edge and staff records match id or name without case; every move
refusal is asked in both forms. TWO MORE from an automated security review: (a) a STALE SCHOOL: re-pointing an assessment to a class of another
school is now REFUSED (400) on both PATCH paths at their shared authorization, and `assessmentAtSchools` also requires the stored school and the
class's school to agree; (b) THE GATE AND THE ACT: the check refuses when any live grade of the assessments is outside the reviewer's schools, and
the publish and release-stamp writes carry the grade's school (tests failed first: 200 where 404; a re-point answered 200).
ONE ASSERTION REPLACED, ruled allowed because the HIGH ordered the boundary to move: `hod/hod-w008.spec.ts`: before
`subjects.is.departments.is.organization_id {in:['held-school']}`; after `{not:null}` plus
`AND:[{OR:[{organization_id:{in:['held-school']}},{organization_id:null, class_sections:{is:{OR:[{classes:..},{programs:..}]}}}]}]`, pinned with
`toEqual` on the whole filter, title updated, a behavioural case beside it: judge that replacement. Other changed assertions are "old filter plus
the school clause": `hod.service` x2, `hod-organization-authorization`, `hod-analytics`, `departments.service` stats x2, `grades.service` publish and
release. Callers of `assertHodOwnsSubject` are listed in the builder's message with a school predicate first on each: spot-check three. Limits it
wrote into the spec row: the old reviewer's capability list does not name a moved department, so no picker offers it; a school-less department shows
no coverage; a tenant-wide subject's marks are reviewed by the row's school. Totals: new spec 4, w008 15, service spec 37, grades.service 222; 69
files; tsc 0.

Each with its own line in `criteria`, with file and line: HIGH closed (walk every review read and write for the row-school rule, not only the ones
named); MEDIUM closed; (a); (b); the replaced assertion; the other changed assertions (old filter plus clause only); three callers of
`assertHodOwnsSubject`. Mutants, one command each, restore: the row-school clause of the review read; the grade-school predicate on the publish
write; the re-point refusal.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or permission
bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message is one line starting with the
verdict.

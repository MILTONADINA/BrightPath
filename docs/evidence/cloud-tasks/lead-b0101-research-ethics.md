# b0101 research-ethics: Finish J011 and J015: ethics approvals and research grants (J011 J015)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev. The session research-acts works at the same time on J012 to J014: take its pickers from origin/feature/cloud-b0101-research-acts when they are there, else build your own small ones.
> Deliver ONE new branch `feature/cloud-b0101-research-ethics`. Report `docs/evidence/cloud-reports/b0101-research-ethics-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch holds the finished part for J012 to J014 of the job codex-research-acts-1231; read its last commits first and use its pickers and menu form. The report docs/evidence/cloud-reports/b1231-j011-finish-report.json names the gaps.

A second cloud session worked on the same items: origin/feature/cloud-b1231-research-approvers-finish (ecda00ddcf), PARTIAL. Do not merge it (about 500 commits behind). Read its report under docs/evidence/cloud-reports and copy only what your branch lacks (catalogue rows, screens); your branch wins where both did the same.

## The task
Added 12-31 08:40, decided (PROVISIONAL): the named approver of the ethics family lists the requests of their own school that wait for them, and the named issuer of grants lists approved projects of their own school: title, stage, supervisor name, paged. Nobody else gets a new list. Look first at origin/feature/cloud-b1231-research-approvers-finish (ecda00ddcf) for what exists.
a. J011 research.ethics.approve: routes exist (university-research-ethics.controller.ts:43 and :70). Missing: a read that lists the ethics requests and approvals of a project (keyset page, school predicate), the screen and the menu entry.
b. J015 research.grant.issue: routes exist (university-research-grants.controller.ts:61 and :92). Missing: a list read, the recipient picker, the screen and the menu entry. A grant's amount and currency are typed columns, never in a JSON column; whoever issues is not the recipient.

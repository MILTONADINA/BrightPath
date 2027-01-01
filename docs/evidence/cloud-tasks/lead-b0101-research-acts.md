# b0101 research-acts: Finish J012 J013 J014: supervisor, result and examiner acts from the menu (J012 J013 J014)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-research-acts-20261231 at 4293abd497 (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-research-acts`. Report `docs/evidence/cloud-reports/b0101-research-acts-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch starts at 075636986b (cloud session of 12-31) with the newest dev merged; after that merge the generated files (operation catalogue, census pins, admission census) stand at the dev side, so run their writers first and commit that by itself; its report is docs/evidence/cloud-reports/b1231-j011-finish-report.json and names the gaps by file and line. Another job works on J016 to J019 (panel members, capability grants, qualifications, conflict declarations): do not build those.

A second cloud session worked on the same items: origin/feature/cloud-b1231-research-approvers-finish (ecda00ddcf), PARTIAL. Do not merge it (about 500 commits behind). Read its report under docs/evidence/cloud-reports and copy only what your branch lacks (catalogue rows, screens); your branch wins where both did the same.

## The task
Added 12-31 08:40: a cloud piece did part of this: origin/feature/cloud-b1231-research-approvers-finish at ecda00ddcf (menu entries of J012 to J014 for the named person, labels, the renamed id university.research_project_decision.issue). Take those parts over instead of building them again. Decided (PROVISIONAL): the approve permission for the three research approver families is published to the person who is really named, and to nobody else. A named approver or assigner may list the research projects of their own school that wait for exactly their act: title, stage, supervisor name, paged, nothing else about the student; J012 therefore shows them projects they do not supervise.
The routes and the screens are mounted (apps/portal/src/routes/support.routes.tsx:167 and 168); what lacks is the menu and the pickers.
a. J012: menu entry for the supervision screen; its staff picker needs a catalogued read.
b. J013: menu entry; research-examination/ExaminationPage.tsx takes a typed project id, DecisionPanel.tsx and DefenceRecordPanel.tsx typed ids: pickers.
c. J014: ExaminerAppointmentPanel.tsx (examiner) and ReviewReceiptsPanel.tsx (appointment): pickers.

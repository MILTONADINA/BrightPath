# b1231 J086 finish: course offerings carry their school

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base the newest `origin/dev` if it contains J103 (university course writer); otherwise `origin/feature/q-join-j103-20261231`. Deliver ONE new branch `feature/cloud-b1231-j086-finish`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-j086-finish-report.json` (verdict DONE or PARTIAL, head, `hand_written_lines`, done or missing with file:line, tests with last lines, questions).
> Never merge a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

Lift onto that base only J086's own files from 0efc0be9b1 (origin/feature/cloud-b1231-j086-timetable-mapping).
## The dead end (CTO ruling, PROVISIONAL)
No product writer sets course_offerings.organization_id (university-write.service.ts about 83, createOffering), so the mapping lists are empty in a real school.
1. On create the server derives the school from the course's department (academic_departments of the same tenant), NEVER from the request body; the actor needs the grant at THAT school; a course without a department, or a department without a school, is refused with a sentence.
2. Migration 20261230020800 (yours): existing offerings with an empty school are filled from course and department where unambiguous; the rest stay empty and out of the lists.
3. ONE test through the product routes all the way: course, offering, mapping list shows it, mapping saved, learner enrolled.
Also fix HIGH and MEDIUM findings of docs/evidence/cloud-reports/b1231-verify-j086-report.json on origin/feature/cloud-verify-b1231-j086 if it is there.
## Default 4 (CTO)
> The timetable grant reads and drafts mappings; publishing and withdrawing need a SEPARATE publish grant and another person, with step-up. An offering without a published mapping shows "no section is mapped yet", never its tagged slots. The school of an offering comes from the course's department.

For every list name the product route that writes its rows. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
WHO WRITES THE LIST: for every list and picker, name in the report who writes the table it reads and by which screen or signed act. No writer means not finished.

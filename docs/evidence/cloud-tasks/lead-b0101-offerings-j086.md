# b0101 offerings-j086: Course offerings on published courses, and the section mapping (J086) (J086)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-offerings-j086-20261231 at de4b49412a (finished parts of the earlier work; some of its last commits are an unchecked snapshot: read them before you trust them). Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-offerings-j086`. Report `docs/evidence/cloud-reports/b0101-offerings-j086-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: your branch stands at origin/feature/cloud-b1231-j086-finish (801ed95c19, PARTIAL); its report is docs/evidence/cloud-reports/b1231-j086-finish-report.json; read not_done and the questions.

## The task
Decided (PROVISIONAL): the school of an offering comes from the course record of J103 (table university_courses), whose writer guarantees the department and with it the school. No department column on the old table courses.
0. First merge origin/feature/q-join-j103-20261231 (2f032ce610) into your branch; J103's text wins in its own files.
1. An offering references the published J103 course; the server derives the school; an offering of a course of another school is refused. Old offerings without that reference stay readable and cannot be published until a holder picks the course; no guessed backfill.
2. Creating an offering reopens (the 409 for every course goes) for a holder of tertiary.course_offering.draft; publishing is a separate act of a second person with tertiary.course_offering.publish. Both are stored school capabilities in the form of the others, second factor on publish.
3. A section mapping takes effect only after a second person with the publish capability confirms it.
4. A learner's own timetable shows the mapped section; without a mapping it says so.
AC1. Course published (J103), offering drafted and published by two people, section mapped and confirmed, learner enrolled in the programme sees the section in the timetable: one test through the real routes.

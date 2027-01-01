# b0101 admission-screens: From a programme to an enrolled student, on screen (needed for J094)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-admission-screens`. Report `docs/evidence/cloud-reports/b0101-admission-screens-report.json`.
> No question is open: where something is silent take the narrower choice and write PROVISIONAL. Commit and push after every finished part.

The server routes of the tertiary admission chain are on dev and work for people who hold only the stored grant (backend/src/university, `/api/v1/tertiary/...`). The portal has the packet, the decision and a policy read, and nothing before them, so nobody can reach a decision from the menu. Another session repairs the semester and enrolment routes (J094): change no file it owns (tertiary-academic-period*, tertiary enrolment and progression helpers, dean calendar); use the routes as they are.

## The task (portal; server only where a list a picker needs is missing)
1. Policies: draft and publish by a second person of the admission policies the chain reads (the routes exist), the number-format policy for student numbers included if its route exists on dev; if not, say so with file:line and build the smallest governed one in the form of its neighbours.
2. Programmes: a published programme and its offering, draft and publication by another person; the inquiry list.
3. Application: an authorised member of staff records an application for a person picked from a list and submits it.
4. Offer: the answer to an offer (accept or decline) is recorded from the case, by the person the server admits for it.
5. The case page leads from one step to the next: application, review, decision, offer, answer, enrolment; each step is shown only to a holder of its duty.

Look first at what exists (`git grep` for the operation ids in apps/portal/src): what is there stays. MUI, files under 300 lines, every reference picked from a paged list, no typed identifier, pages in NOT_IN_RELEASE_BUILD and on no release list.

AC1. One test walks the whole chain from an empty school through the menu, with people who hold only the stored grants, over the real transport against the real routes: policy, programme, application, decision, offer, answer, enrolment.
AC2. For each write: lost answer, changed content, refusal and step-up keep or replace the intent as the rules say.
AC3. Portal type check 0 errors, lint clean on your files, no red in the portal suite that dev lacks, by name.

# b0101 registration-policies: Registration policy and late registration policy of an institution (J158, J159) (J158 J159)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-registration-policies`. Report `docs/evidence/cloud-reports/b0101-registration-policies-report.json`.
> Where the text says "your clone", "your branch" or "another job", it was written for a job that never ran to its end: the base above is that work. No question is open; what is silent is refused by default, written as PROVISIONAL.

Earlier work: the first brief of this name was wrong: it spoke of platform operators. Both items are records of the INSTITUTION: the tables tertiary_registration_policies and tertiary_late_transition_policies exist on dev and are read by backend/src/university/university-course-draft.helper.ts:134, university-registration-sources.helper.ts:108 and university-registration-late-override.helper.ts:137, but nothing on dev writes them, so registration can never open in a real institution. Read features/feature-88-tertiary-registration.md (US-88.1, FR-001 and the FRs of late changes) and the two table definitions first.

## The task
1. For each of the two policies: draft, publish by a second person, supersede by a newer version, list with pages, all of one institution (tenant and organization), in the form the governed policies on dev already have (look at backend/src/university/tertiary-academic-period.controller.ts and the publication policies of the academic area). Published versions are never edited. If a table lacks a draft or version column, add only new columns or a new draft table.
2. Duties: new named school capabilities tertiary.registration_policy.draft and .publish, tertiary.late_transition_policy.draft and .publish, unless dev already has one for the act. Publication needs a second factor and never the drafter. Platform operators get nothing here.
3. Fields: exactly what the three readers use, typed; no JSON for money, state, ids or keys. A value the readers cannot understand is refused at the draft.
4. Screens: one page "Registration rules" with both policies, under the tertiary menu, everything picked from lists (period, programme), no typed identifier.
5. The three readers find the published version, and only it, of the same institution and at the right date.

AC1. From an institution without any policy: draft, publication by the second person, and then the course draft of a student is decided by it (the real reader, not a stand-in); the late change likewise.

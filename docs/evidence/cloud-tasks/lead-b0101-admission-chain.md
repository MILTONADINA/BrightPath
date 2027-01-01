# b0101 admission-chain: From an empty school to an enrolled student (J094, second part)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: `origin/feature/base-admission-chain-0101`. It opens the tertiary admission, offer, enrolment, policy and programme routes to a stored grant (tertiary-authority.helper.ts, tertiary-replay.helper.ts) and adds the capabilities tertiary.application.submit, tertiary.offer.respond and tertiary.programme.inquiry. Start there, then merge `origin/feature/cloud-b0101-admission-screens` (offer answer and enrolment on the case page; its report says what is missing and why).
> Deliver ONE new branch `feature/cloud-b0101-admission-chain`. Report `docs/evidence/cloud-reports/b0101-admission-chain-report.json`.
> No question is open: where something is silent take the narrower choice and write PROVISIONAL. Commit and push after every finished part.

## Ruled (PROVISIONAL)
1. Tertiary policies (the number format included) and programme offerings are drafted by one person and published by ANOTHER who holds the publish capability. The one-person publish route refuses and names the new operation. Only the newest draft is published; an author never publishes the own draft, also from a second session.
2. The screens post to the tertiary routes an application reads (tertiary_programme_offerings), not to the university routes that fill other tables.
3. An application is recorded by staff who hold tertiary.application.submit, for a person picked from the school's own people.

## Build (failing test first)
1. Drafts and second-person publication for policies and offerings: append-only tables with tenant and school, row security as the neighbours, migration numbered after dev's newest; the live grant and factor read after the school grant lock and before a stored answer; refusals before the first write release the key.
2. Paged lists: published offerings, applicants the staff member may see, policies and drafts; a read of ONE case by its id within the school.
3. Portal: policies, offerings, application, then the existing case page through to enrolment. Menu entries bound to the read operations, shown to a person who holds the stored grant only.
4. The answer control asks for tertiary.offer.respond, the enrol control for tertiary.enrolment.create, each against the real route.

AC1. One journey test over HTTP on the real guard chain, every person holding stored grants only and no role label: empty school, policy, offering, application, review, decision, offer, answer, enrolment.
AC2. Refused with a test each, for every write: no grant, label only, other school, other tenant, support session, missing and expired step-up, the grant withdrawn between two sends.
AC3. Both type checks 0 errors, lint clean on your files, no red that the base lacks, by name.

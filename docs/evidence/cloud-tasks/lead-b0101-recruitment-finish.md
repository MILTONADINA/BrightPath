# b0101 recruitment-finish: Recruitment from policy to employment, nothing typed (P5-40)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. Merge the newest origin/dev once, first, only if it does not already contain it.
> Deliver ONE new branch `feature/cloud-b0101-recruitment-finish`. Report `docs/evidence/cloud-reports/b0101-recruitment-finish-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> The base already holds the first part. Read docs/evidence/cloud-reports/b0101-lane-2-closing-report.json first and do not rebuild what it lists as done.

## The task
1. ApplicantDecision.tsx "Decision reference" and OfferManage.tsx "Acceptance evidence reference" are picked from stored records of that application or offer, by a paged read under the act's own grant.
2. Application, assessment, offer and conversion writes read the live grant and the second factor again after the lock; a replay passes the same live read; a refusal before the first write frees the intent key.
3. One HTTP test runs policy, requisition, application, assessment, decision, offer, acceptance and conversion through the real guard chain by people who hold only stored grants, with a second person where the specification asks for one.
4. Portal intents for policy and requisition publication are kept per record and school.
AC1: no reference field is typed. AC2: the test of point 3 is green. AC3: each write of point 2 has a test in which the grant ends while the request waits for the lock, and nothing is written.

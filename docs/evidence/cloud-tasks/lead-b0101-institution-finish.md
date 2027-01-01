# b0101 institution-finish: Institution set-up and country profiles without typed references (institution set-up)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/ready-group3-20270101. Merge the newest origin/dev once, first, only if it does not already contain it.
> Deliver ONE new branch `feature/cloud-b0101-institution-finish`. Report `docs/evidence/cloud-reports/b0101-institution-finish-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.
> The base already holds the first part. Read docs/evidence/cloud-reports/b0101-institution-setup-report.json first and do not rebuild what it lists as done.

## The task
1. Country profile proposals: the evidence references and the device envelope reference are picked from stored records through a paged operator read; where no record exists yet, the operator drafts one with its title, date and source, and another operator verifies it.
2. An unclassified school gets its institution type through a draft and another person's publication (backend/src/tenancy-lifecycle/school-institution-type.service.ts still lets one person do it); dev's existing tests of an already classified school stay unchanged.
3. The screens say what is missing before a proposal can be published.
AC1: no reference is typed on the country profile form. AC2: the same person can never draft and publish a school's type, over HTTP through the real guard chain.

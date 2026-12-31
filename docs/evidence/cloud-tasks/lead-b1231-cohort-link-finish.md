# b1231 FINISH: cohort link (J001, P1-54), one verifier finding

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> CONTINUE branch `feature/build-cohort-link-20261230` (from 15ffde51d1; never amend or force-push). The repository is PUBLIC.

ONE round. Read `origin/feature/cloud-verify-b1229-q-cohort-link-15ffde`, file `docs/evidence/cloud-verify-b1229-q-cohort-link-15ffde-report.json`.
F1 HIGH: enrolment lists now return membership rows with nothing marking them, and the screen's delete (and by-id read) finds stored enrolment rows
only, so a listed row answers "not found" (EnrollmentsManager.tsx:117, enrollments-lists-membership.helper.ts:108,
enrollments-query.service.ts:30-57, enrollments-mutations.service.ts:115-116). Mark each row's source and offer only actions that work for it, in the
portal and in any phone screen that acts on the id. Failing test first. LOW: name for the ledger. Report
`docs/evidence/cloud-reports/b1231-cohort-link-finish-report.json` with verdict DONE or PARTIAL.

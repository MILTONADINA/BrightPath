# b1231 cloud verdict: P5-42 finish: LMS governance routes and screens (permission, tenant, learner records)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; this brief decides base, branch and delivery.
> Base branch `feature/cloud-b1231-p5-42-finish` (`git rev-parse HEAD` should start 045370a76b; name the head you judged). Deliver ONE new branch `feature/cloud-verify-b1231-p5-42-finish` holding ONLY `docs/evidence/cloud-reports/b1231-verify-p5-42-finish-report.json`. Push only that; no pull request; merge nothing. The repository is PUBLIC.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. Read lead-b1231-p5-42-finish.md (same folder, briefs branch) and docs/evidence/cloud-reports/b1231-p5-42-finish-report.json on the base. Judge changes since a73ba7ab82: routes, screens, admit and refuse tests: no tenant or school boundary can be crossed; no permission or sign-in check is weaker than on dev; money exact and never charged or recorded twice; admitting cases go over the real route with stored grants and refuse without the grant, for another school and for a support session; per item the report claims DONE, say whether a user can really do it. Run the spec tests and the type check of each changed package.

Report `verdict` (ACCEPT or FIX), `head`, `criteria` (one line each, file and line), `findings` (HIGH or CRITICAL only), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Final message: one line starting with the verdict.

## CTO (05:25)
Membership of a school IS a live staff role grant (feature 30 FR-022); the named grant comes on top, never instead. Refusing a named holder with no role grant is correct and is no finding. The spec does not change.

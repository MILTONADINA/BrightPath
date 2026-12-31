# b1231 schema variants: the missing code steps (J049)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> CONTINUE `feature/cloud-b1229-b3-schema-variant-screens` (head 7b2c4d52aafb5534265ac6ac2b78ea4b8709c07d) with new commits only. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-schema-variant-finish-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).

Read docs/evidence/cloud-reports/b1229-schema-variant-screens-report.json on the branch. Only these steps:
1. Merge f52c2315db (MENU-READY) and regenerate generated files with their generators, so the capability stand-in knows the named school grants.
2. J049: the level-structure supersede picker takes its variants from the new school in-force list (academic.level.read holder), not from GET /settings/locale-policy, which nobody can be granted. No new holder.
3. Institution type (PROVISIONAL, decide by the spec): a version published from the operator screen must not be refused INSTITUTION_TYPE_MISMATCH by the level-structure write. Follow feature 62's taxonomy; if the spec does not settle how organizations.type maps to it, keep refusing and say so.
Not yours: the school subject list (owner cells AC-005/AC-006), platform variant route catalogue rows.
Spec row first, then failing test on the real route (admit; refuse without grant, other school, support session), then code. Only the tests the spec names. No migration unless unavoidable: then report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts. Before the report: whole-project backend tsc and the portal type check pass.

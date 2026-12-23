# b86 cloud verdict: cohort derives class, the count path of attendance (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cohort-derives-class-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `e287477774` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-cohort-derives-class-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-cohort-derives-class-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Base is `origin/feature/q-read-helper-20261223` plus dev `d01e226abb`: ONE commit: judge `e287477774` only. THE CTO'S RULING (BM-085, BM-087):
the cohort IS the class: publishing or superseding a cohort version derives one class and one section in the same serializable transaction, keyed
by `(cohort_key, academic year)` and marked `source_cohort_key`; collisions are refused; no derived student rows; label routes may set only the
teacher and the room on a derived row. Migration `20261223224000` is additive (`source_cohort_key` on both tables, two partial unique indexes).
No route and no DTO change. Spec rows: feature 31 FR-005.b, feature 96 FR-016.a. Test:
`backend/src/academic-versions/feature31-FR-005b.cohort-class.repo-contract.test.ts` (`jest -c jest.repo-contract.config.js`; 8 of 8 failed before
the wiring, 8 of 8 after); three older cohort unit specs now mock the derive; the new test mocks only the batch authority check.

Each with its own line in `criteria`, with file and line. JUDGE HARDEST:
1. Tenant AND school on the derive and on both unique indexes: can a cohort of school A collide with or take over a class of school B or of another
   tenant?
2. Supersede: the same class row is reused, never a second one; two publishes racing.
3. The migration against gate `[72]` and the row-security rules; no stored row is rewritten.
CHOICES TO JUDGE:
4. Four dotted refusal codes registered in the error contract (`ACADEMIC.COHORT.CLASS_NAME_TOO_LONG` 422; `ACADEMIC.COHORT.CLASS_NAME_TAKEN`,
   `ACADEMIC.CLASS.DERIVED_READ_ONLY`, `ACADEMIC.CLASS_SECTION.DERIVED_NO_LEGACY_ENROLMENT` 409).
5. The portal edit form sends the whole class, so a derived class accepts unchanged values and writes only teacher and room: can ANY other column
   change through ANY class or section write route (walk each)?
6. The learner batch records `TARGET_INVALID` for a derived section and not a 409; class and section read responses carry the nullable
   `source_cohort_key`; a derived class is markable only when its academic year is current.
Mutants, one command each, restore: the school term of the collision check, the derived-row write guard, the year term of the key.
Known and not this commit's: gate `[73]` fails on its base for two older migrations; gate `[17]` was still running when it reported.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.

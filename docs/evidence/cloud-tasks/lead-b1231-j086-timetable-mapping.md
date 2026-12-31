# b1231 J086 timetable reads the offering mapping

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-j086-mapping` (75dd19767a). Deliver ONE new branch `feature/cloud-b1231-j086-timetable-mapping`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-j086-timetable-mapping-report.json` (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. Run `gitleaks git --log-opts=origin/dev..HEAD` and push only if it exits 0.

Merge current origin/dev before your first test.

Read docs/evidence/cloud-reports/b1229-j086-mapping-report.json. Finish J086:
1. The timetable projection reads the offering-to-section mapping and shows a learner ONLY the slots of what that learner is registered for (a class section carries every subject's slots: filter them).
2. Timetable routes admit a stored holder (dev binds deny-all): keep the existing timetable read for reading; add the named grant academic.timetable.manage for the mapping and every write.
3. Screen, menu entry, pickers, catalogue rows.
## Named grants (CTO ruling 2026-12-31, PROVISIONAL)
First reuse an existing catalogue id if one covers the act. A new named school grant: needs a second factor, has a label in the named-permissions labels, is held by nobody until granted, reads and writes the holder's own school only, refuses support and impersonated sessions. Record the ruling in the feature file.

Migration number, only if a migration is unavoidable: 20261230010000 (yours alone). New table: tenant_id not null and row security. Before adding a migration, compare its name (without the number) with those on origin/dev and on every origin/feature/q-lane-* and q-integration-8ac4 branch: if one exists, do not add a second copy (report it).
Spec row and acceptance criteria first, then the failing test, then code. Only the tests the spec names. A new operation gets its own pending id on no release list. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts. Generated files come from their generators (never the Dart client). Portal: MUI only.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

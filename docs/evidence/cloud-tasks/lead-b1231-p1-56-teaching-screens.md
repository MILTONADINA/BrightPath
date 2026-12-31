# b1231 P1-56 teaching screens

> CTO 12-31: do NOT change apps/portal/src/release/enabled-screens.ts (nor a release profile, the requirement register or receipts). Whether the screens show in a release build is the owner's; you make the routes use the gate and give every call its pending row. Report which screens stay hidden.

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`. Deliver ONE new branch `feature/cloud-b1231-p1-56-teaching-screens`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-p1-56-teaching-screens-report.json` (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. Run `gitleaks git --log-opts=origin/dev..HEAD` and push only if it exits 0.

Merge current origin/dev before your first test.

P1-56: teacher declarations and the gate exist, but the teaching routes do not use TeacherEntryGate, and in a release build the teaching screens stay hidden because each calls an uncatalogued operation. Make the routes use the gate, and give EVERY operation those screens call a catalogue row in the pending form (read the rules' catalogue section). Admit nobody new. Report screen by screen what a teacher with a declaration can now do.

No migration. If one is unavoidable, add none and report `migration_numbers_needed`.
Spec row and acceptance criteria first, then the failing test, then code. Only the tests the spec names. A new operation gets its own pending id on no release list. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts. Generated files come from their generators (never the Dart client). Portal: MUI only.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

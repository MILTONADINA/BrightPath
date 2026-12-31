# b1231 sign-up finish onto integration 8ac4 (P8-59..P8-64)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-integration-8ac4-20261231`. Deliver ONE new branch `feature/cloud-b1231-signup-delta`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-signup-delta-report.json` (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. Run `gitleaks git --log-opts=origin/dev..HEAD` and push only if it exits 0.

Merge current origin/dev before your first test.

Money and sign-up code. 8ac3/8ac4 already carry the sign-up and billing migrations. Bring ONLY the delta of the sign-up finish:
`git diff c7ce4ef7a5 a9dca378e5 | git apply -3`, committed as ORDINARY commits. NEVER merge or cherry-pick a9dca378e5 (banned history). Expected conflicts: FR-010.prototypeModulesAbsent.test.ts, navOperationBindings.ts, nav-bound-screens.ts.
Replace the EVENT_FEED_CURSOR_SECRET test value with 'x'.repeat(40) (and any other made-up secret value gitleaks reports).
Write four clauses in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md, one normative falsifiable sentence each naming the test that enforces it: INV-AUTHZ-590 PriceListPage.tsx, INV-AUTHZ-591 signup-price-preview.helper.ts, INV-AUTHZ-592 SchoolOfferPage.tsx, INV-AUTHZ-593 PracticePersonSignupPage.tsx.
ALSO: 8ac4's 16 new migrations are numbered before dev's last one (20261230003400). Renumber 14 of them in their present order, contents unchanged, with every reference in tests, allowlist and comments: 20261230011000 to 20261230012300 in steps of 100. The other two (comm_audience_lifecycle, comm_quiet_hours_policy_lifecycle) also come with the lanes4 join with identical content: name them exactly 20261230013000_comm_audience_lifecycle.sql and 20261230013100_comm_quiet_hours_policy_lifecycle.sql. If already so, change nothing.
If 8ac4 still has the feature 77 FR-026/FR-027 clash (one id naming two clauses), solve it with the text of origin/feature/cloud-b1231-exam-writers (1db2ed44e4: the two incoming requirements are FR-033 and FR-034); invent no new ids and never join 163dc950c7 by itself.
Close the FR-006, FR-007, FR-008 and wire-contract reds named in docs/evidence/cloud-reports/b1231-signup-finish-report.json. Regenerate openapi and projections.

No migration. If one is unavoidable, add none and report `migration_numbers_needed`.
Spec row and acceptance criteria first, then the failing test, then code. Only the tests the spec names. A new operation gets its own pending id on no release list. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts. Generated files come from their generators (never the Dart client). Portal: MUI only.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

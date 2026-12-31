# b1231 price list and school offer authority (P8-60)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1231-signup-delta` (05a2200b59). Merge `origin/feature/build-operator-claims-finish-20261231` (88164843ae) into it first. Deliver ONE new branch `feature/cloud-b1231-price-list-authority`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-price-list-authority-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## The fault (money verdict FIX, origin/feature/cloud-verify-b1231-8ac4-signup)
Price list and school offer draft/approve refuse every legitimate caller: backend/src/platform-pricing/price-list-authority.ts needs saas.catalog.manage / saas.catalog.approve on a tenantless grant and no product writer issues them.

## RULING (CTO). Spec row and failing tests first.
price-list-authority.ts admits EXACTLY like the commercial offer on 88164843ae: the verified signed roster names the capability AND a live platform operator grant, both read at every read and write; drafter and approver are two different people, also by linked identity if that check exists there; fresh step-up on writes; no role label, no tenant account, no support session; replay by intent. Use the SAME helper, not a copy.
All six platform.pricing.* rows carry `deny_only: true`.
Real-chain tests: the right person is admitted; roster only, grant only, revoked grant, same person approving: refused and nothing written.
The price list screen says in a plain sentence who may approve when the second person is missing.
No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
WHO WRITES THE LIST: for every list and picker, name in the report who writes the table it reads and by which screen or signed act. No writer means not finished.

## CTO (05:35)
backend/src/platform/plan-entitlement.service.ts asserts the same saas.catalog.manage / saas.catalog.approve: the SAME helper must admit there too (J091, J105), with one real-chain test for plan features.

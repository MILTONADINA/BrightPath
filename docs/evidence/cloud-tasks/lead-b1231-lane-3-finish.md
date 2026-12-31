# b1231 lane 3 finish: plan screens and billing usable

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-lane-3-clean-20261231` (54107365d5). Deliver ONE new branch `feature/cloud-b1231-lane-3-finish`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-lane-3-finish-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

Read docs/evidence/cloud-reports/b1231-lane-3-money-report.json and, on origin/feature/cloud-verify-b1231-lane-3, docs/evidence/cloud-reports/b1231-verify-lane-3-report.json. Fix all its findings. Money: no change to amounts or settlement beyond what is stated here.
FIRST merge 7847f83e2a (accepted plan screens). There '/platform-admin/plan-features' is bound to platform.plan_entitlements.list and published only to a person with a live roster entry AND a live platform operator grant.
1. Do the same for '/platform-admin/plan-catalogue' with platform.plan.catalogue.entry.list. The screens are not duplicates: plan features = which feature a plan has; plan catalogue = the entries offered. Both must read and write ONE plan table; if they do not, STOP and name both tables in the report.
2. Mount the billing module so that a new price version applies from the next billing period (P8-66).
3. J111 to J114 usable from the menu.
4. J176 to J182 (alumni) and J085 J161 (TVET) only if time is left; otherwise report them as not started. A clean split is better than one huge half-done change.
Also fix: SubscriptionPlansManager.tsx reads is_active, which the route does not return, so every plan shows Inactive.
No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

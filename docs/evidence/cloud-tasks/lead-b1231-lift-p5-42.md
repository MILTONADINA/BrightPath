# b1231 lift onto dev: LMS governance, access decisions and evidence (P5-42)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base the newest `origin/dev`. Deliver ONE new branch `feature/cloud-b1231-lift-p5-42`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-lift-p5-42-report.json` (verdict DONE or PARTIAL, head, `hand_written_lines`, checks with last lines, missing).
> Never merge a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

The ACCEPTED head is 045370a76b (origin/feature/cloud-b1231-p5-42-finish) (verdict: origin/feature/cloud-verify-b1231-p5-42-finish). Put ONLY the item's own files from it onto newest dev (copy or cherry-pick; do not merge the old lane). Build nothing new, fix nothing else.
Migrations 20261230014000, 014100, 014200, 014300, 014400 keep their numbers if they sort after dev's newest (20261230013100 or later: check).
On the lifted head, all green: exact lists and pins, the production admission census, both type checks (backend and portal), every touched spec, no migration of dev changed, no route or catalogue_operation_id twice, the unbounded-queries and god-files scans, gitleaks.
The verdict stays valid for identical lines. In the report's `hand_written_lines` list EVERY line you wrote by hand while lifting (file:line): a short delta check covers only those.
No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

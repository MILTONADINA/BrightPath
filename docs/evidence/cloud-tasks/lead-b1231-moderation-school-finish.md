# b1231 moderation finish: the case decides the school

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-capability-projection-read` (b235462f06). Deliver ONE new branch `feature/cloud-b1231-moderation-school`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-moderation-school-finish-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

Read docs/evidence/cloud-reports/b1231-capability-projection-close-report.json. Today every moderation permission check names no school, so a stored grant is always refused (comm-moderation-case-list.helper.ts about 57, comm-moderation.service.ts about 190, comm-moderation-decision.helper.ts about 42).

## RULING (CTO, PROVISIONAL). If features/feature-09 states another rule, the spec wins: say so.
The school is never chosen by the caller: the server derives it from the case. A case belongs to the school (organization) of the conversation or notice the reported message was sent in; if that has none, to the school of the reported message's author at the time of sending. The moderator needs the stored moderation grant at exactly that school, checked on list, detail and every act. The list shows only cases of schools where the caller holds it. A case that concerns two schools: the conversation's school decides; the other school gets no read by itself. No school derivable: refused to everybody, and counted in the list header of the tenant's grant approvers as "without a school"; never opened through a tenant-wide grant. The reporter, the author and any named party of the message never decide the case.

Write the rule into feature 09 first, then failing tests on the real guard chain (admit; refuse without grant, other school, support session, each party of the message), then code. Also fix the HIGH and MEDIUM findings of docs/evidence/cloud-reports/b1231-verify-capability-close-report.json on origin/feature/cloud-verify-b1231-capability-close if it is there when you look (look again before your report).
No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

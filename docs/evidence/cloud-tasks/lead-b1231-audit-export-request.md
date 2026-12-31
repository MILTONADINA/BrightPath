# b1231 P6-46 audit export: everything but the outside services

> CTO 12-31 (default 21): take only the access-grant and verify routes (P6-46, map security-audit). The export part stays refused.

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-audit-export-download` (97cc48da6d). Deliver ONE new branch `feature/cloud-b1231-audit-export-request`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-audit-export-request-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).

The signer and the write-once mirror need an outside service and stay the owner's. Do NOT build or fake them, and do NOT edit enabled-screens.ts. Build the rest of P6-46 (spec 78): the export request from the screen, two-person approval ONLY if the spec asks for it, the request's status and plain refusal texts, and the export act answering "Not available yet" plainly (never an empty or invented export). A person with a school role label who also holds the grant must see the screen (the portal route guard reads the grant projection only for people with no role label): fix without widening who is admitted. Menu entry, lists not typed ids, catalogue rows for every route the screen calls.
No migration; if unavoidable report `migration_numbers_needed`. Spec row first, then failing test, then code. Only the tests the spec names. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts. Never merge or base on 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5; `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

# b1231 operator roster loader and mark store (J005; all operator items need it)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `dev`. Deliver ONE new branch `feature/cloud-b1231-j005-operator-roster`; if it is on origin, continue it. No push to dev or main, no pull request, no amend,
> rebase, force-push, stash, restore or reset. The repository is PUBLIC: no key material, secret or personal data. Report
> `docs/evidence/cloud-reports/b1231-j005-operator-roster-report.json` (verdict DONE or PARTIAL, head, per item done or missing, tests with last lines, questions,
> and the text of one owner-decisions row and one ledger line for each PROVISIONAL ruling).

Spec row first, then failing test, then code. Only the tests the spec names. A screen is reached from the menu, things are chosen from lists, the
real guard chain admits the stored grant holder and refuses everyone else, another school and a support session; reads and writes have release
catalogue rows (own id, PENDING_REGISTRATION with reason, no release list, line added to PINNED; unmapped baseline only shrinks). Migrations only
with a number from main: none given, so name a new one with a provisional version after 20261229224000 and report it. No edit to gates, workflows,
baselines (except shrinking), release profile, requirement register or receipts.

Permission code. dev binds NoOperatorRoster and NoOperatorRosterMark (backend/src/auth/role-grants/authority-source.ports.ts), so every operator is refused.
Build: an OperatorRosterSource loader that reads the signed roster file from a configured path and verifies the signature against the installed boot
policy; it refuses when the file is missing, unreadable, expired or wrongly signed. Build the FR-056 mark store (feature 30): tenant-less, append-only
control-plane table, row security on, client roles granted nothing, read and raised in one transaction, raised only after the signature verified; a
read path never writes. Bind both instead of the No* classes. Proof: a TEST-signed roster whose key pair is created inside the test itself. No key
material in the repository. The owner's real signed roster stays outside; with none configured everything still refuses. The new table's closed-class
entry is reviewed separately: name it in the report, add none.

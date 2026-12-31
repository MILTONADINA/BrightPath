# b1231 restricted-fund allocation: pick a settled donation (money)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `feature/cloud-b1229-b3-alumni-tvet-money` at ba33a1fc501811c68b21366cf56ed040e1655bee. Deliver ONE new branch `feature/cloud-b1231-alumni-allocation-entry`; if on origin, continue it.
> No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-alumni-allocation-entry-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).

Feature 48. Today the portal entry for a restricted-fund allocation passes no settlement and no fund, so nothing can be submitted. Build:
1. The entry offers, to pick from, the settled donations of the caller's OWN school that still have an unallocated amount (no typed or pasted id), and passes the settlement.
2. The server checks the remaining amount and the fund restriction again at write time; a second allocation above the remainder is refused, also when two requests race.
3. Amounts in TND or LYD are refused with a plain text until the schema can store three decimals. Never round silently.
The read behind the list is scoped to the school on the server, paginated (max 100), admitted by the same stored grant as the allocation (no new holder or role), and has its
release catalogue row (own operation id, PENDING_REGISTRATION with a reason, on no release list, line added to PINNED; unmapped baseline lines only removed).
Spec row and acceptance criteria first, then failing test on the real route (admit, refuse without grant, refuse other school and support session, over-remainder), then code.
Only the tests the spec names. No migration unless unavoidable: then report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts.

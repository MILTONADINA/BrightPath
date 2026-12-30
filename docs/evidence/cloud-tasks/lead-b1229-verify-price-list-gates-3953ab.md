# b1229 cloud verify: price list dev gates, the whole head (MONEY; ledger BM-228)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/price-list-dev-gates-20261229`; `git rev-parse HEAD` must start with `3953ab3f45`, else stop and report. Deliver ONE new branch
> `feature/cloud-verify-b1229-price-list-gates-3953ab` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-b1229-price-list-gates-3953ab-report.json`; push only that branch; no pull request; merge nothing. No MCP tool.

You are an independent, READ-ONLY verifier of MONEY behaviour: try to prove the work wrong. Judge everything on this branch that is not on dev.
The briefs built are `lead-b1229-repair-price-list-dev-gates.md` and `-2.md` (briefs branch); the builder's report is
`docs/evidence/cloud-reports/b1229-repair-price-list-dev-gates-report.json`.

A. The CTO's conditions on the migration that moves stored price-list JSON into typed columns: added and backfilled first; the drop only after
   every row's typed values equal its JSON (count and value check inside the migration); a row with a JSON key that maps to no column makes it
   FAIL; money stays integer minor units with its currency; readers and writers switched in the same piece, none still expects JSON; each pinned by
   a PGlite test on seeded rows that would fail without the check. No merged migration is edited (compare with origin/dev byte for byte).
B. ONE SECTION PER TABLE (six `platform_*` tables) under `tables`: row security enabled; no browser role granted; readers and writers are
   server-only; no tenant data; no request value chooses the scope; SAFE or NOT SAFE. Look at the functions this branch created or replaced, too.
C. The allowlist entries and pins in `check-migration-rls` (each comment carries its reason, "Ledger BM-228",
   `merge-receipts/verifier-price-list-platform-tables.json` and "supervisor ruling 2026-12-23, owner confirms before main"), the reviewed
   contracts in the scope-class helper, the closed-list entry for `DenyAllPriceListAuthority` (does it really deny everyone?), the six catalogue
   rows (disabled), the review declarations, the generated files (regenerate and compare).
D. Which of the five gates and of f, g, h, e, [73] are still red, each with whose it is (compare with a run on origin/dev).

Run the spec tests, the PGlite tests and the type check of each changed package. Report `verdict` (ACCEPT or FIX), `head` (the full sha),
`tables`, `criteria`, `findings` (HIGH and MEDIUM, severity and title), `follow_ups`, `not_done`. A HIGH finding: push the report at once, then go
on. Your final message is one line starting with the verdict.

The earlier verdict on `c8122da121` (`origin/feature/cloud-verify-b1229-price-list-gates-c8122d`) was FIX HIGH: two money proof suites broken.
Judge that it is closed with no assertion weakened. Your report's `tables` section (one per table) is what the CTO files as
`merge-receipts/verifier-price-list-platform-tables.json`. Wire contract and [73] red from round 2 are known: say whose they are.

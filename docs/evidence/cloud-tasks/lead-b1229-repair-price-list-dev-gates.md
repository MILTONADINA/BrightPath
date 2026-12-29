# b1229 cloud repair: dev is red in five gates after the price list (ledger BM-228)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: current `origin/dev`. Deliver ONE new branch `fix/price-list-dev-gates-20261229`; push only that branch; open no pull request. Call no
> MCP tool.

The price list merged into dev (pull request 1058) and left five optional gates red. FIRST run each and paste its last lines (red before), then fix
each AT ITS SOURCE; at the end run each again (green after). No baseline, floor or unmapped list may grow; no gate script change except the list
entries named in (b).
a) gate `[72]` persistence contract (find the command in `scripts/ci-local-gates.sh`): new FR-008 findings on the `platform_*` pricing tables:
   make the tables satisfy FR-008 as the contract demands (typed columns, required keys), in a new migration; no baseline entry.
b) `node scripts/check-migration-rls.mjs`: unclassified `platform_*` tables. These are control-plane tables: each gets its closed class in the
   migration row-security allowlist ONLY if the independent review says SAFE for it:
   `origin/feature/cloud-verify-b1229-price-list-tables:docs/evidence/cloud-verify-b1229-price-list-tables-report.json`. Do this part LAST; fetch
   then; if the report is not there yet, wait a few minutes, else leave (b) and say so. Each entry carries its reason, "Ledger BM-228", the review
   file `merge-receipts/verifier-price-list-platform-tables.json` (the CTO files it) and the words "supervisor ruling 2026-12-23, owner confirms
   before main".
c) `node scripts/check-restore-note-dependencies.mjs` (the 20261110124452 note): regenerate the note with its generator.
d) the release catalogue check: unmapped pricing routes: each gets its catalogue row, disabled, with its own requirement id.
e) the wire-contract check: `platform_school_offers.amount_minor` is money: publish it under its own name where the offer is returned, or, if it
   never leaves the server, say exactly why and write `QUESTION:` (the unmapped list never grows).
Do not change how billable learners are counted: the CTO's question BM-222 is answered (dev does not have it).
Do not name migrations with reserved numbers: use any provisional version later than dev's newest and SAY SO; it is renamed at the final join.
Report `docs/evidence/cloud-reports/b1229-repair-price-list-dev-gates-report.json`: `verdict` (DONE or PARTIAL), `before_after` (five commands,
last lines), `migrations`, `questions`, `commits`, `not_done`. Your final message is one line starting with the verdict.

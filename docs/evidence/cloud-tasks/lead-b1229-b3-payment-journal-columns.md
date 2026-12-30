# b1229 cloud build: payment-journal-columns

> CLOUD FORM (CTO, 2026-12-29). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-platform-payments-egress-fix-fix1-20261222`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-payment-journal-columns`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

FIRST, before retyping: `git diff 6044e217d4..8244a63294` (the sibling branch `feature/cloud-platform-payments-r11-fix2-20261222`; same 30 source
files and adapters). Take over into your branch the fixes that exist only there (that branch's report names them); list each as file:line in your
report. That branch is then closed and never joined. Your base stays as above (CTO).

MONEY. An independent table review refused this branch's platform payment tables for dev. Retype them. Items P8-69, P8-70, P8-71, P8-62 wait on it.
Findings: `platform_payment_journal.entry` (JSON) holds state, ids and queried keys that code and SQL decide on
(`platform-payment-ledger.ts` about lines 22-37 and 376-432; `platform-payment-settlement.queries.ts` about 34, 48-55, 93;
`mpesa-platform-callback-postgres.ts` about 13-16; unique indexes on JSON expressions in the migrations numbered 211300 and 211400), and
`platform_payment_callback_receipts.tenant_id` is nullable with no reviewed table class.
DO: (1) every value that is queried or decided on becomes a typed column with its constraints and indexes on the column; the JSON column is removed, or
keeps only text nobody decides from. (2) Amount and currency are read from the quote only, never from a second copy. (3) The receipts table drops its
three scope columns, or is split into a matched table (scope NOT NULL) and an unmatched table. (4) None of these migrations has ever run anywhere:
REWRITE them in place; stack no new migration on top. Every money and idempotency rule keeps its strength: no constraint, unique rule, predicate,
RLS policy or append-only trigger is lost; where a rule moves from a JSON expression to a column, list old and new as file:line in the report.
BAR: `node scripts/check-domain-persistence-contract.mjs` shows no finding for these tables. Also type check, migration order check, prisma schema in
step, and the payment specs that exist for these files (run only those; keep them asserting the same behaviour).

The repository is public: no secret or personal data; never read .env or settings files. No requirement register, release profile, enabled-screens,
receipt, gate, baseline, workflow or protected file edit; no `as any`. Backend services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-payment-journal-columns-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`. Your final message is one line starting DONE or PARTIAL.

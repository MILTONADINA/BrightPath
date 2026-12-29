# b1229 cloud join: add the judged outbound-call entry (ledger BM-226)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-platform-payments-egress-fix-fix1-20261222` (head `ad615c1c81`): no new branch; push only that branch; no
> amend, rebase or force; open no pull request. Call no MCP tool. Merge current `origin/dev` as a plain merge first.

First read `origin/feature/cloud-verify-b1229-egress-entry-ad615c:docs/evidence/cloud-verify-b1229-egress-entry-ad615c-report.json`. Only if its
`egress_entry` section ends SAFE: add to ALLOWLIST in `scripts/lib/outbound-site-census.mjs` the entry for
`backend/src/platform-payments/platform-payment-transport.ts` with its reason, "Ledger BM-226", the review file
`merge-receipts/verifier-egress-platform-payment-transport.json` (the CTO files it; do not write it) and the words "supervisor ruling 2026-12-23,
owner confirms before main"; move the census pin to the MEASURED value; run `node scripts/security-inventories.mjs --write`, the census and
inventory tests, the piece's specs, type check, `[36]` `[43]` `[44]`. If NOT SAFE: add nothing and say so. No hosted call.
Report: append to `docs/evidence/cloud-reports/b1229-join-platform-payments-egress-report.json`. Your final message is one line starting with
DONE or PARTIAL.

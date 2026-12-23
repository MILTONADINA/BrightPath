# b86 cloud MONEY verdict: fee publish from items (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-fee-items-publish-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `bc6e844b2b` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-fee-items-publish-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-fee-items-publish-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

READ FIRST, the builder's own finding, a MONEY FAIL-OPEN found and fixed: the legacy bulk invoice route filtered fee-policy versions by content
BEFORE choosing each policy's latest, so a newer version that holds items, or that dropped a fee, was skipped and an OLDER version billed as
current; the same shape was in the NEW batch route: it charged whatever version id the caller named. All three reproduced with 201 and invoices
before the fix. NOW: bulk takes each policy's latest PUBLISHED version first; refuses with 409 `FINANCE.FEE_POLICY.VERSION_CONFLICT` (the policy
named by name) when that latest holds items, and refuses a fee the latest dropped; a NEW batch is issued only from the latest published version; a
captured batch keeps its version. Conservative choice: a policy that EVER held all the requested fees and whose latest holds items refuses the
request even if another structures-only policy covers them.
THE CTO'S RULING it builds on (BM-083): a fee policy is published from fee items. BEYOND the ruling, provisional, spec rows FR-015.a and FR-019.a,
judge EACH as a money rule: an item line is charged only to its grade; `source_fee_item_id` on each invoice line (the version stays on the
invoice); a visible `no_applicable_fee` refusal, never a zero charge; a term-bound line only by a batch for that term; the bulk refusal of item
versions; a new batch from the latest version only.
GUARDS per route, real chain (operation catalogue + Idempotency-Key; a release row from a staging boot policy signed with a per-run key; capability
from `access_grants` and revocations, tenant and leaf school): POST fee-items and `:id/supersede` (`BP-FEE-ITEM-001`, finance.fee.draft); POST and
PATCH fee-policy-drafts (`BP-FEE-POLICY-DRAFT-001`); POST `drafts/:id/publish` (`BP-FEE-POLICY-PUBLISH-001`, finance.fee.publish); POST
obligation-batches (`BP-INVOICE-ISSUE-001`); POST invoices/bulk (legacy, `RolesGuard`: only there the test has a label holder). Proof:
`fee-items-publish.FR-015a.route` 11 of 11 (six of the first seven red before the code; the seventh was vacuous until it got a positive control);
migration test 20 of 20 (`20261223224100` additive); type checks clean; push-checks four PASS. NOT done: no mutation run beyond red-first; some
groups were run before the stale-version fix (it says the fix does not touch them: check).

Each with its own line in `criteria`, with file and line. JUDGE HARDEST:
1. Every way a charge is computed: the version charged is always the latest published one of that policy at that instant (two publishes racing; a
   publish between capture and issue).
2. No path yields a zero or a partial charge silently.
3. Amounts stay Decimal and are strings on the wire; idempotent replay.
4. Preparer and approver are different people where the spec says so.
5. Tenant AND school everywhere; no oracle about another school's policy.
Mutants, one command each, restore: latest-version selection, the item-version refusal, the grade match of an item line, the term binding.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.

# b1229 cloud repair: billing periods, round after the PARTIAL at 36d1996f8d

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-billing` (head `36d1996f8d`): no new branch; push only that branch, no amend, rebase or
> force; open no pull request. Merge current `origin/dev` as a plain merge first. Report: `docs/evidence/cloud-reports/b1229-repair-billing-report.json`;
> read `b1229-billing-report.json` first. Nothing is admitted, enabled or activated. Call no MCP tool.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with
> `access_grants` only.

ROADMAP ITEMS: P8 67, P8 68, J108, J111, J112, J113, J114. Say, per item, which of the six points hold.

## Do, in this order
a. REPLACED 12-29 (CTO; the tenant-column ruling is withdrawn: this is a country-keyed platform table). `[62]` fails on
   `billing_term_calendars`. Add NO `tenant_id` and no migration for it. First do b, c and d. Then read the section
   `billing_term_calendars_entry` of the verifier's report on `origin/feature/cloud-verify-b1229-billing-36d199`
   (`docs/evidence/cloud-verify-b1229-billing-36d199-report.json`); if it is not there, check every 3 minutes for up to 20. ONLY if it says
   `SAFE`: add the table to `scripts/migration-rls-control-plane-allowlist.json` under its rule 1 and move that file's pin to the measured
   value, the entry carrying its reason, "Ledger BM-189", the review file `merge-receipts/verifier-billing-term-calendars.json` and the words
   "supervisor ruling 2026-12-23, owner confirms before main". This one entry and pin are allowed despite the rules file. If it says NOT SAFE
   or never arrives: add no entry, report it and leave the table.
b. The new guard tests had no red run: a mutation proof for each (remove the check, see the test fail, restore), recorded in the report.
c. Build J108 and J111 to J114 (plan instances, feature, parameter, add-on and pricing-rule lifecycles), spec rows first. The audit
   (`docs/evidence/unbuilt-product-audit-20261221/jobs.json`) notes an owner decision: take the safest default, mark it PROVISIONAL, list the
   question. A catalogue row follows the PROVISIONAL CATALOGUE ROWS rule (pending requirement id on no release list).
d. P8 67 and P8 68 are not described in the repository: write their spec rows FIRST, each marked
   `PROVISIONAL: awaiting the owner`, from the orders quoted below, quoting the words for each rule. Where the words do not settle a rule,
   write the rule as PROVISIONAL with the safest default (moves no money, admits nobody) and a `QUESTION:` line in the report. Never guess a
   money rule silently.

## The owner's orders (given by the supervising session on 2026-12-22, treated as the owner's)
P8 67, "BILLING: count active students from the enrolment store." "Added students are charged from the next period."
P8 68, "Failed payment: reminders, 14 days of full access, then read-only with export. Never delete data for non-payment. Payments are
idempotent, reconciled and audited."
Prices (the later list, replacing earlier amounts): "Per active student, prepaid, all modules, no setup fee, SMS at cost: - Kenya: KES 100
per term, minimum KES 7,500 per term. - Rest of Africa: USD 0.80 per term, minimum USD 60 per term. - Everywhere else: USD 2 per month,
minimum USD 100 per month. Region = the school's country. Amounts and the region map are versioned data."
Price list: "a versioned price list, unsigned, that operators can't edit in place. Prices are data, never constants in code. A new version
applies from a school's next billing period. Taxes: leave a field, assume no rate."
Trial (the latest order; it replaces "no free start"): "Every new school gets a 30-day free trial." "30 days by the server clock, from the
moment the school opens." "A school can pay early; its paid period then starts when the trial ends". "the school goes read-only with export,
and no data is deleted. Paying reopens it at once, on server-verified payment only. The 14 days of full access stay for a paid school that
misses a renewal, not for a trial that ends." "one trial per school and per verified owner email".

Not settled by these words (examples): who counts as an "active" student and on which day; the reminder days after a failed payment; when the
14 days start; how a minimum applies to a part period.

Report: `verdict` (DONE or PARTIAL), `items`, `spec_map`, `mutation_proofs`, `migrations`, `questions`, `join_steps`, `commits`, `not_done`.
Your final message is one line starting with the verdict.

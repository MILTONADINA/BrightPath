# b1229 cloud join: integration 8ab (payroll, sign-up, billing)

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev` (current head). Deliver ONE new branch `feature/q-integration-8ab-20261229`; push only that branch; open no pull request; merge
> nothing into dev; no rebase, no force. Call no MCP tool.

Pieces, one merge commit each:
1. payroll `bdaeaf37e1` (PAYROLL STAYS SWITCHED OFF).
2. sign-up: `71a9d47017`, or instead the head of origin/feature/cloud-b1229-b3-signup-tables-finish when it is delivered and an ACCEPT verifier report
   for that head is on an origin/feature/cloud-verify-* branch.
3. billing: `2624997ad5`, or instead the head of origin/feature/cloud-b1229-b3-billing-finish under the same ACCEPT condition.

TABLE REVIEW (governs): a piece that carries a REFUSED table is LEFT OUT, and you name the table. Refused: self_signup_registrations,
signup_safeguard_audit, billing_term_calendars, and any other table the review marks REFUSE. A finish may have fixed them: check its report against
these required fixes (registrations: an expired or failed sign-up must not block the email for good, and nothing raw is kept without an end;
safeguard audit: no school event in it, CHECK on action; calendar: service_role SELECT only, current version chosen before the date). `71a9d47017` and
`2624997ad5` carry them as reviewed, so expect them to be left out unless the finish is accepted. Do not build a fix here.

Merge only: `git merge`, generators and pin writers (never by hand), tsc, commit, push. No tests or sections. Never the Dart client. Keep migration
names; say how many are added and in which order. At most 20 minutes of conflict work per piece, else leave it out with one line. No guard, predicate
or test dropped. Run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; never register or baseline a
table. Merge the then-current origin/dev again before the last push. The repository is public: never read .env or settings files.
Report `docs/evidence/cloud-reports/b1229-join-integration-8ab-report.json`: `verdict`, `head`, `in`, `out` (reason, table names), `hand_lines`.
Your final message is one line: READY 8ab <head>: in, out, hand lines.

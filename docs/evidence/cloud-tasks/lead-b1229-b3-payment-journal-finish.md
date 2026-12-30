# b1229 cloud build: payment-journal-finish

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-payment-journal-columns`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-payment-journal-finish`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

TABLE REVIEW REFUSED platform_payment_callback_unmatched (migration 20261222203000_platform_payment_callback_receipts.sql, backend/src/platform-payments). Fix only these: (1) MEDIUM: a repeated callback is stored twice and one unmatched delivery writes two rows ('received' and 'uncorrelated'): UNIQUE (merchant, correlation_digest, body_digest), write ONE row with INSERT ... ON CONFLICT DO NOTHING; (2) add the spec row with retention, readers (platform operations; a future route needs live operator grant, fresh step-up, no support session); (3) say how an unmatched callback is matched later (from the provider statement, or keep typed provider references; INV-CONC-021). Adjust the specs and PGlite runners that expect the present inserts. Money is never marked received by this path. No allowlist entry by you. Also fix HIGH and MEDIUM findings of the verifier report on origin/feature/cloud-verify-b1229-q-payment-journal-columns-*.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-payment-journal-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

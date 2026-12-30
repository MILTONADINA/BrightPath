# b1229 cloud build: alumni-tvet-money

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-alumni-tvet-access-finish`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-alumni-tvet-money`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

FIRST LINE, HIGH money fault, before anything else (CTO ruling 12-30): the finance ledger's own currency table decides the minor digits everywhere, never Intl, so a cost-owner amount and its ledger entry are always the same number. The table is ISO_4217_MINOR_EXPONENT in backend/src/finance-adjustments/finance-adjustments-money.helper.ts. An unknown currency is refused, not guessed. The portal shows amounts the server formatted or uses digits the server sends (apps/portal/src/components/governed/values.ts toMinorUnits today takes them from Intl; also check apps/portal/src/lib/api/saas-lifecycle/money.ts and every other Intl minor-digit use on this branch's paths). Required test: MGA, SOS, one 0-digit and one 3-digit currency, each through request, approval and ledger entry, the same number at every step. Name in the report any currency the platform offers that the table lacks; add none. This branch does not join before this is done.

THEN only what the base branch report lists as missing that needs no owner act. This is a build, not a repair of other verifier findings. First search origin/dev and the pushed lane and build heads so nothing is built twice. Deny by default; open choices go in `questions`.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-alumni-tvet-money-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

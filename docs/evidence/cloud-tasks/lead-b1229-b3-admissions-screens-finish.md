# b1229 cloud build: admissions-screens-finish

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-admissions-screens`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-admissions-screens-finish`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

FINISH (CTO 12-30). Merge origin/feature/q-integration-8g2-20261229 (97b5699cf83f32d5f1641642c4b8345164194a9a) and current origin/dev. DROP this branch's own two profile_cell tables and migration 20261229213800_profile_cell_lifecycle.sql; point its screens at 8g2's cohort-profiles service and tables. Keep this branch's operator-grant guard and MFA marker, which 8g2 takes over. Then fix the HIGH and MEDIUM findings of the verifier report on origin/feature/cloud-verify-b1229-q-admissions-screens-b725b4 (LOW only if on the same lines).

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-admissions-screens-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

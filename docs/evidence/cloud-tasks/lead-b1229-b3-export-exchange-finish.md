# b1229 cloud build: export-exchange-finish

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-item-export-exchange`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-export-exchange-finish`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

FINISH this branch: fix every HIGH and MEDIUM finding of the verifier report on origin/feature/cloud-verify-b1229-q-export-exchange-880095 (LOW only if on the same lines), then build what the branch report lists as missing that needs no owner act. Items J193 J194 J195.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-export-exchange-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

SUCCESSOR AND JOIN NOTE (CTO 12-30): export-exchange (and its finish build) carries J193, J194 and J195; the connectors copy of those three is DROPPED at its join; J196 and J197 stay with connectors.

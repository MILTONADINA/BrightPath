# b1229 cloud build: security-ops-finish

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-security-ops`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-security-ops-finish`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

FINISH this branch: fix every HIGH and MEDIUM finding of the verifier report on origin/feature/cloud-verify-b1229-q-security-ops-97ca80 (LOW only if on the same lines), then build what the branch report lists as missing that needs no owner act. This finishes the security-ops build (J129 J130 J131 J132 J133 J134 J140 J169). For the four wave-b platform tables take the four table entries exactly as commit 98af496513 (on origin/feature/q-join-ready-20261230) has them, with its pin rewrites by their writer, and add NO other entry; this is the one exception to the rule below against adding class entries. The census and G3.3 findings are fixed by their own generators and by correct expectations, never by loosening a refusal.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-security-ops-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

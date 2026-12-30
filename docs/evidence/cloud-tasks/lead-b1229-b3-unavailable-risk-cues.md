# b1229 cloud build: unavailable-risk-cues

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-integration-8c2-20261230`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-unavailable-risk-cues`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

These items' screens say "not available" today. The base (045303266359675db1cb69b0ebfe57f984ebeead) has their portal bindings. Per item: reuse an existing operation if one fits and rebind, else build it; a screen reachable from the menu with no typed id; catalogue row; a test on the real route that admits a stored grant and refuses without it.

- **J062**: "[00:54] screen says ""not available"": needs an admitted backend operation plus portal wiring: individual risk score (dev shows cues only)"

PROVISIONAL (CTO): risk cues only, each with its reason shown, NO single score for a child (feature 63 FR-002, FR-007, O-63-1). Build the screen on that and amend the item requirement text in features/ as PROVISIONAL. J061 score source, if a route needs one, is the published-grades mean projection.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-unavailable-risk-cues-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

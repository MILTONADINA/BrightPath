# b1229 cloud build: school-ops-comm-rest

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-school-ops-comm`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-school-ops-comm-rest`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY what is listed here as missing. It is a snapshot: first search origin/dev AND the pushed lane and build heads on origin (feature/q-integration-*, feature/cloud-b1229-*, feature/build-*, feature/codex-*) for the item id and the main symbol; never write a second build of a thing that exists, record it instead. This is a build, not a repair of verifier findings. Deny by default: an open choice gets the safest answer, marked PROVISIONAL in the spec and named in `questions`. The branch report is the `missing` list in docs/evidence/cloud-reports on the base branch.

ITEMS P5-36 and P5-38. P5-36: SMS, WhatsApp and push PRACTICE adapters and their settings (no live provider, no credential, clearly practice only, never reports a delivery that did not happen), and the menu entry and initiation screen for /finance/payment-operations if it can be bound without weakening a reviewed pin. P5-38: the export grant moves from role-keyed to stored grants (actor, visibility predicate, route guard, re-authorization); every purpose stays disabled. P5-37 and P5-39 are not yours.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-school-ops-comm-rest-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

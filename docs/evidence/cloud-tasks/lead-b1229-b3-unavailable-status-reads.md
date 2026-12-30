# b1229 cloud build: unavailable-status-reads

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-integration-8c2-20261230`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-unavailable-status-reads`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

These items' screens say "not available" today. The base (045303266359675db1cb69b0ebfe57f984ebeead) has their portal bindings. Per item: reuse an existing operation if one fits and rebind, else build it; a screen reachable from the menu with no typed id; catalogue row; a test on the real route that admits a stored grant and refuses without it.

- **J076**: "[00:54] screen says ""not available"": needs an admitted backend operation plus portal wiring: payment status lookup with initiation identity reconciliation"
- **J082**: "[00:54] screen says ""not available"": needs an admitted backend operation plus portal wiring: current employment transition read"
- **J056**: "[00:54] screen says ""not available"": needs an admitted backend operation plus portal wiring: platform telemetry producer (GET /platform/performance)"

J076 payment status lookup: sandbox only; reconciles the initiation identity and never marks money received by itself. J082 employment transition read. J056 platform telemetry read: platform operator grant, no school data.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-unavailable-status-reads-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

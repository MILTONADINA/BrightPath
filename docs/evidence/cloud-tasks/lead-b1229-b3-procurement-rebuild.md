# b1229 cloud build: procurement-rebuild

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-procurement-rebuild`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

Items: J109 J110. Rebuild procurement from 9dbe709f13 (on origin/feature/cloud-bind-procurement-approver-20261222). It was taken off dev because free-form columns held unit prices and totals (ledger BM-061, BM-006, BM-009). Required (CTO, PROVISIONAL): line items in a TYPED table (decimal amount, currency, quantity, supplier id), totals computed by the server, amounts on the wire as decimal strings through the mapped wire types, NO money, currency, state, id or queried key in JSON; requester, approver and receiver are different people; portal screens with pickers. New tables: non-null tenant_id and row security. New migrations; never bring back the JSON columns. Read the earlier verifier report on origin/feature/cloud-verify-b1229-q-procurement-approver-9dbe70 and fix what it found. Search the pushed heads on origin first and do not build what a branch already has; name it instead. A question: deny-by-default, mark PROVISIONAL, name it, do not wait. Screens: MUI, reached from the menu, things chosen from lists (no typed id); every route has a real-guard admit and refuse test (no grant, other school, support session). Spec rows and failing tests first.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-procurement-rebuild-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

# b1229 cloud build: preflight-rows

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-preflight-rows`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

Items: P1-16 P7-49. Items P1-16 and P7-49: PREFLIGHT_CHECKLIST rows are largely unproven (G1.2, G1.5, G1.6, G2.1, G2.2, G3.3). For each row that can be proven by a test or product code without Docker, build and prove it and fix what the test finds. Never edit a gate, baseline, workflow or receipt and never mark a row passed without its evidence. Build every part that needs no Docker and no device: the written journey, its screens and routes, and a run on in-memory PostgreSQL (the repository already uses it in tests). What needs Docker, a device, a signature or a deployed environment is listed under `missing` as owed, never claimed. Item texts are in roadmap/roadmap.json. Before building, search the pushed heads on origin (`git branch -r`, `git log --all --oneline --grep=<id>`, `git grep` of the main symbol) and do not build what a branch already has; name it instead. A question: deny-by-default, mark PROVISIONAL, name it, do not wait. Every done item is reached from the menu, things are chosen from lists (no typed id), and a real-route test covers admit and refuse.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-preflight-rows-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

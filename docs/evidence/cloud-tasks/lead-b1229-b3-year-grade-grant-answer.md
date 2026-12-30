# b1229 cloud build: year-grade-grant-answer

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-year-grade-grant-finish`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-year-grade-grant-answer`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

Answer to the open question (who may create a grade level on a grant): only the holder of a stored named grant (BP-ACADEMIC-LEVEL-001) at that school. Build the grade-level create under it. Defaults (CTO 12-30, PROVISIONAL): a grant question = a stored named grant at the school, support sessions refused, no role label; anything that would admit more = deny. Read the earlier report on the branch; build only what its answer unblocks; screens reached from the menu with pickers; real-guard admit and refuse test per route.

CONDITION (CTO 12-30): prove with a test that a NEW school can get there by itself: a school administrator gives BP-ACADEMIC-LEVEL-001 to a staff member on the named-permissions screen and that person creates the first grade level. If it is not grantable there, make it grantable (catalogue row, step-up, never to oneself). Your route wins over feature/cloud-b1229-b3-grade-publish-finish: remove the role-label path on the grade-level create; no allowlist entry.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-year-grade-grant-answer-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

# b1229 cloud build: grade-acts-finish

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/build-grade-acts-20261230`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-grade-acts-finish`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

Items: J052 J053 J054 P1-7. FINISH BUILD. Base must be 8e76c816ef0bc08c8e9f7ea76ad7a7cdb0800884; merge origin/dev, then merge origin/feature/build-last-pieces-20261229 at 1283509a09 (its grade and review reads and learner names). Build: (1) the published grades table and the History tab show learner names and class, never a raw id, and History picks the learner from a list instead of a typed id (GradeLifecycleWorkspace.tsx:90); names only for a person allowed to see that learner's grade. (2) Release catalogue rows for GET /grades/scale-versions/current and GET /grades/gpa-rules/current, each with its own pending id. The other acts on that screen (appeals, moderation, GPA writes) either get their row and grant test or are hidden until they have one: no button that always refuses. (3) Keep the wider read (published grades also for the correct and withdraw duties): accepted by the CTO, PROVISIONAL, because history already shows them the same values. Check feature/cloud-b1229-b3-grade-publish-finish and do not build twice what it has. Search the pushed heads on origin first and do not build what a branch already has; name it instead. A question: deny-by-default, mark PROVISIONAL, name it, do not wait. Screens: MUI, reached from the menu, things chosen from lists (no typed id); every route has a real-guard admit and refuse test (no grant, other school, support session). Spec rows and failing tests first.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-grade-acts-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

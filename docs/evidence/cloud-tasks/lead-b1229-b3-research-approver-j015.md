# b1229 cloud build: research-approver-j015

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/build-research-approvers2-20261230`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-research-approver-j015`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD J015 (one small build). backend university-research-grants.controller.ts lines 62 and 92 still ask for a role label, so the person the school named is refused: the named approver alone decides (support sessions refused, not the drafter, own school); the label list goes; real-guard test. Your new operations take their own pending ids with ledger number BM-306 instead of the borrowed BM-139 (backend/src/auth/role-grants/pending-route-admissions.ts). Also look at the specs staging-approve-duty-admission and staging-route-admission, red at tenant-owner-records.store.ts:19 because the spec's fake lacks a table: if only the fake is out of date, complete it; delete or weaken no assertion.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-research-approver-j015-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

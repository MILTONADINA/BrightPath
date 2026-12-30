# b1229 cloud build: platform-contracts-answer

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-platform-contracts`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-platform-contracts-answer`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

Items J199 and the J201 platform routes (also J196 is NOT yours: connectors keeps it; drop this branch's J196 rows). First merge origin/feature/q-integration-operator-release-20261229 at 192eb4545547c9cda82b28e8adf440c3a8dcd411 (operator roster and guard).
RULING (CTO, PROVISIONAL): no new kind of identity. The actor is the signed-in platform operator: a live platform-operator grant that names the capability, a fresh step-up, support sessions refused; approval by a second operator. A job that runs later carries the approving operator's id and the publication id it executes and rechecks that grant when it starts; no grant, no run.
TABLE REVIEW REFUSED platform_default_subscription_policy_drafts (migration 20261229213500, models at schema.prisma:30433, code backend/src/subscriptions/policies). Fix all: (a) HIGH: published_policy_id points at subscription_policies which mixes platform and school rows: a trigger requires a row with tenant_id IS NULL; (b) trigger: terms and drafted_by immutable, publication set once from NULL, no DELETE or TRUNCATE; (c) CHECK the three publication columns are all NULL or all set; (d) REVOKE ALL from PUBLIC, anon, authenticated, service_role, then GRANT SELECT, INSERT and UPDATE of the three publication columns only; (e) spec data-model row (writers, readers, scope, grants) and scope-class header line; (f) control-plane audit fact on draft and publish; (g) a concurrent repeat of draft() is handled, not a 500. Check the sibling subscription_policy_drafts for the same gaps. No allowlist entry by you: the review adds it after the fix. Also fix HIGH and MEDIUM findings of the verifier report on origin/feature/cloud-verify-b1229-q-platform-contracts-*.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-platform-contracts-answer-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

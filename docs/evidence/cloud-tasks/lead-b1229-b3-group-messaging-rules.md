# b1229 cloud build: group-messaging-rules

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-group-messaging-rules`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

Items: P5-47. Build spec 31 FR-027, FR-029 and FR-038 on dev, switched OFF in every release profile (the owner's V1 decision stays; edit no release profile). Group messaging pieces may be on feature/q-integration-8i-20261229 (c1250aed24): reuse them. Group rules (CTO, PROVISIONAL): staff with a named grant create and manage a group; learners and guardians never do; every member belongs to the same school at send, read and effect time; a new member sees messages from joining on; a removed member loses access at once, history included; either side's block stops direct messages; a learner's direct messages with staff are visible to a named safeguarding person; no learner-to-learner direct messages. FR-038: a changed resource version keeps old references and lists future bookings to revalidate; nothing rebooks by itself. Search the pushed heads on origin first and do not build what a branch already has; name it instead. A question: deny-by-default, mark PROVISIONAL, name it, do not wait. Screens: MUI, reached from the menu, things chosen from lists (no typed id); every route has a real-guard admit and refuse test (no grant, other school, support session). Spec rows and failing tests first.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-group-messaging-rules-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

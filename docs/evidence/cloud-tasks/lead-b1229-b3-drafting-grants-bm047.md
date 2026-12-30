# b1229 cloud build: drafting-grants-bm047

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-drafting-grants`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-drafting-grants-bm047`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

Items: J087 J088 J095 J098 J099 J104 J116 (finish). ONE job on this branch: it uses the tables platform_record_drafts and platform_record_publications, which review BM-047 REFUSED (service_role keeps UPDATE, DELETE and TRUNCATE; not to be allowlisted). Replace them with typed, scoped tables per record family (non-null tenant_id, row security, typed columns, REVOKE ALL from anon, authenticated and service_role before each GRANT SELECT, INSERT), restore any lost assertions, and never add an allowlist or class entry. Exactly one version of each table: if origin/dev already has a school_record table of the same purpose use it. A record that truly has no school stays refused and goes in `questions`. Item texts are in roadmap/roadmap.json. Before building, search the pushed heads on origin (`git branch -r`, `git log --all --oneline --grep=<id>`, `git grep` of the main symbol) and do not build what a branch already has; name it instead. A question: deny-by-default, mark PROVISIONAL, name it, do not wait. Every done item is reached from the menu, things are chosen from lists (no typed id), and a real-route test covers admit and refuse.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-drafting-grants-bm047-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

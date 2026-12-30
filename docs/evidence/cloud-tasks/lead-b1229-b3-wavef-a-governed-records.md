# b1229 cloud build: wavef-a-governed-records

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-integration-8p3-20261230` (wave f on current dev, duplicate table already renamed); merge the current `origin/dev`. Deliver ONE new branch
> `feature/cloud-b1229-b3-wavef-a-governed-records`; push only that branch; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

Wave f (16 items) cannot be joined: its tables decide from JSON. Retype your share of them.

TABLES (yours only): platform record drafts and publications, school record drafts and publications, their `content` JSON.
Decided-from reads: `governed-callback-scope.helper.ts` about line 53 reads the callback TENANT from it; `governed-callback-accounts.service.ts` about 72;
`governed-callback-routes.helper.ts` about 68; `governed-operation-catalogue.service.ts` about 114. Do: typed tables per record family, with a non-null
`tenant_id` and school where the row belongs to a school; platform-wide rows in their own tables. A tenant is never read out of a JSON value.

Two other sessions retype the other wave f tables at the same time (governed records; LMS; tertiary attendance): touch only your tables, their
migrations, their prisma models and the code that reads or writes them. In shared files (prisma schema, catalogues, generated lists) change only your
own entries. NONE of these migrations has ever run anywhere: REWRITE them in place, stack no new migration. No constraint, unique rule, predicate,
RLS policy, append-only trigger or guard is lost; where a rule moves from a JSON expression to a column, list old and new as file:line. No stored
row is changed; no money rule changes.

PERSISTENCE BAR: `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs` show no finding for your tables.
Never register a table, never add a baseline or class entry; if you believe one is truly platform-wide, say so in the report and leave it for review.
Checks: those two, the type check, the migration order check, the specs of the files you change. NEVER regenerate the Dart client.

The repository is public: no secret or personal data; never read .env or settings files. No requirement register, release profile, enabled-screens,
receipt, gate, baseline, workflow or protected file edit; no `as any`. Services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-wavef-a-governed-records-report.json`: `verdict` (DONE or PARTIAL), `head`, `tables` (old to new), `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

ALWAYS (CTO 12-30): run the whole `backend/src/release-catalogue` folder and `backend/src/release-authority/production-mode-admission-census.spec.ts`,
and check that every new operation id has at least three segments. A two-part id stops the production backend from starting.


CTO 12-30, THIS GOVERNS: your part of the wave f findings (15 on FR-008, 2 on FR-014) is exactly the list below. The migrations are now numbered 20261229220700 to 20261229222200 (older numbers in this brief are stale), never run, rewritten in place. Routes admitted only by @AdmitsSchoolGrant stay refused in a release build; for the census the grant admission is the decider (as #1143 adds in G3.3.catalogue-scope-census.spec-helper); nobody re-pins NONE above 0.
YOUR FINDINGS: platform_record_drafts.content, school_record_drafts.content, and no tenant_id on platform_record_drafts and platform_record_publications.

# b1229 cloud build: j171-evidence-reader

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`; merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-j171-evidence-reader`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY what is listed here as missing. It is a snapshot: first search origin/dev AND the pushed lane and build heads on origin (feature/q-integration-*, feature/cloud-b1229-*, feature/build-*, feature/codex-*) for the item id and the main symbol; never write a second build of a thing that exists, record it instead. This is a build, not a repair of verifier findings. Deny by default: an open choice gets the safest answer, marked PROVISIONAL in the spec and named in `questions`. The branch report is the `missing` list in docs/evidence/cloud-reports on the base branch.

ITEM J171. The release evidence reader is registered in no module. In backend/src/app.module.ts provide ReleaseEvidenceReaderProvider and bind RELEASE_EVIDENCE_READER to it; a spec that boots that wiring shows a journey route admitted with stored evidence and refused without it. FIRST check the @ReleaseJourney attendance routes: wiring changes their admission. Nothing may be admitted that is refused today without stored evidence; if the wiring would newly refuse a journey that works today in a non release-restricted runtime, keep that behaviour and report it.

PERSISTENCE BAR. Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; a finding on a
table not on origin/dev is yours (typed columns or child tables with row security, non-null tenant_id, or two tables). Never register a table, never add a
baseline or class entry. ALWAYS also run the whole `backend/src/release-catalogue` folder and
`backend/src/release-authority/production-mode-admission-census.spec.ts`, and check that every new operation id has at least three segments.
Real guards on every route; admission by a stored grant; tenant and school predicates; validated DTOs; paginated lists; new catalogue rows disabled, on no
release list, with their own pending requirement id. No `as any`; no gate, baseline, workflow, register or protected file edit. NEVER regenerate the Dart
client. The repository is public: no secret or personal data; never read .env or settings files. Spec and failing test first.
Report `docs/evidence/cloud-reports/b1229-j171-evidence-reader-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.

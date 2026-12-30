# b1229 cloud feature build: lms-shell-analytics

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-lms-shell-analytics`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD the piece in the planner note below.

HOW. For each item: read origin/dev and the pushed branches first; if a branch already builds it, do not build a second one: record branch and
head and go on. Continue from a partial branch by a plain merge. Write the code, make the type check pass (backend `tsc --noEmit`; the portal or
package you touched too), commit and push after EACH item, take the next one. An item's feature-spec line may be added where none exists; decide
open product points by the specification and BLUEPRINT.md and mark them PROVISIONAL.

THE CODE STILL HAS ITS PROTECTIONS: real guards on every route; admission by a stored grant (a role name grants nothing; an unbound source
refuses); every query carries the tenant predicate and the school or resource predicate; validated DTOs; lists paginated; a NEW operation cites
its own pending requirement id (BM-242 paragraph of the rules file), catalogue entry disabled, on no release list. No requirement register,
release profile, enabled-screens or receipt edit; no gate, baseline, workflow or protected file edit; no `as any`. A change to a money rule or to
existing stored rows: do not make it, write `QUESTION:`. The repository is public: no secret or personal data; never read .env or settings files.
An item that cannot be built (signature, device, hosted service, legal answer): record it with the reason.

Report `docs/evidence/cloud-reports/b1229-b2-lms-shell-analytics-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `p1-lms-shell-analytics-calls` (use its facts and file pointers; its test, proof and run instructions do NOT apply)

# P1 55 (slice): the shared shell must not reach the analytics API (portal only)
Item: roadmap P1 55, "Portal shell and first-school screens call only catalogued, enabled operations in release mode". This is one slice; it does not finish the item.
## What exists (read 12-29 on dev and origin/feature/q-integration-7-20261229)
- apps/portal/src/hooks/useAccessibility.ts:8 `import * as analyticsApi from '@/lib/api/analytics'`; uses only fetchAccessibilityPreferences (:65), upsertAccessibilityPreferences (:115) and the type.
- The hook is mounted by the shell: components/AppWrapper.tsx:17. Both functions live in lib/api/analytics/tracking.ts (fetch at :288), beside unrelated tracking calls.
- Census docs/security/inventories/portal-release-calls.json on integration 7: 98 shared-shell rows are not OK; 50 of them are under lib/api/analytics, all reached through AppWrapper.tsx:17.
- The GET reads of the shell (own profile, capabilities and so on) are cured on integration 7: do not redo them.
## Missing
A module holding only the two accessibility calls and their types; the hook imports that module only. Behaviour unchanged.
## Spec row (write first)
features/feature-40-ux-accessibility.md: a PROVISIONAL row (next free number on current origin/dev; say it in your line): the shared shell calls no analytics operation other than the signed-in person's own accessibility preferences.
## Tests first
1. Vitest for the new module apps/portal/src/lib/api/accessibility-preferences.ts: fetch and save send the same method, path and body as today (red: module missing). Existing hook tests stay green.
2. Measure with the existing checker: `node scripts/check-portal-release-calls.mjs --write` before and after; report the shell row counts. No new source-reading test (ratchet 44).
## Code
New lib/api/accessibility-preferences.ts (outside the analytics folder); move the two functions and types out of tracking.ts and re-export from lib/api/analytics/index.ts for other callers; change the hook's import.
If the census still shows analytics rows from the shell, follow the printed import_chain and cut the next one the same way; list any you leave, with its chain.
## Guards, tenancy, screen
No route, operation, grant or screen change, so no real-route grant test applies. MUI only. The server stays the authority.
## Do not touch
Backend; capability-projection files; enabled-screens.ts; release profiles; portal-release-calls.allow.json and .scope.json; any gate or baseline; no shell call is hidden by an allow entry.
## Order
Can start on current origin/dev. portal-release-calls.{json,md} are generated and also move on integration 7: at the final join regenerate them, never hand-merge.
## Rules and runs
Public repository: no secrets; never read .env or settings files. No Docker. No migration.
Before your line: portal tests of every folder touched, portal type check, lint of changed files, `check-portal-release-calls.mjs --check-fresh` CURRENT, its node test, sections 36, 43, 44, the Detector self-tests step (on your head and a trial merge with origin/dev). Report only reds your diff adds.


## Added by the supervisor (12-29 21:50; applies to every item above)
- NO STAND-INS. If your item needs unmerged work, base your branch on that branch (plain merge) and name it in the report. If dev has no way in
  for the item (nothing lets a real person reach it), build that way in first; if you cannot, skip the item and give the reason.
- Each item must be reachable from the menu with no typed id (every id comes from a list or picker), admitted by a stored grant on the real guard
  chain and refused without it.
- The catalogue entries file is shared by all builders: only APPEND your own rows; reorder and reformat nothing in it.
- SIX POINTS. Before your report check each item against these and list under `misses` (per item) the ones it does not meet: (1) a test through
  the real route (owed, do NOT write it now: list point 1 as owed); (2) no guard overridden or stubbed; the caller admitted by a STORED holder on
  the real guard chain; (3) capability ids come from the real GET /me/capabilities answer, never typed; (4) the admitting grant can be written by
  the product's own chain (operator bootstrap, administrator invitation, acceptance, the school's own grant or nomination routes), not by a
  seed or a direct insert; (5) the way in (menu or screen entry) exists; (6) no hand-typed id anywhere on the path.

You are on an EASY piece. If you meet any choice that is not mechanical (permission, money, sign-in): stop, say so, do not decide.

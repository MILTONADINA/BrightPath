# b1229 cloud feature build: account-status

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-account-status`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD the piece in the planner note below.

## Staff records
Staff admission is pushed: `origin/feature/q-integration-7-20261229` (f9847a390d). If an item needs a staff record or a staff grant, base your branch on it, not on dev, and name it.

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

Report `docs/evidence/cloud-reports/b1229-b2-account-status-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `rest-account-status` (use its facts and file pointers; its test, proof and run instructions do NOT apply)

# Account status effects join and minor-to-adult transition
Items: P3:34. Base: origin/feature/cloud-account-status-effects-fix2-20261222.

## Exists
- Branch: account status change effects; verifier ACCEPT at 8ce9897de7 on the cross-tenant read point (docs/evidence/cloud-verify-auto-account-status-effects-fix2-report.json). Not in the ready list.
- dev: backend/src/identity/identity-account-status.rules.ts, identity-account.controller.ts.
- Roadmap audit 12-17: spec 21 US-21.5, US-21.7, FR-013, FR-016 uncredited (transition table undecided).
## Missing
- Join current dev. FR-016 (features/feature-21-identity-relationships.md:140): every allowed and forbidden edge tested.
- FR-013 (:137) age transition. Default, provisional: the table is pending, active, restricted, compromised, suspended, closed as the rules file on the branch defines; the transition takes effect on a school-recorded effective date with a notice, never a hard-coded age; what guardian access does at that time is a legal answer: change no guardian access in this piece.
- Ledger the default as blocks-main (ask main for a BM number). Retitle NOT_PROVEN cases only when the behaviour is proved over the real route.

## Standing rules
- Branch feature/cloud-b1229-rest-account-status from origin/feature/cloud-account-status-effects-fix2-20261222; plain merge of current origin/dev first; never rebase. Spec rows, then failing tests, then code.
- Order: spec rows, refusal test, route or screen, the admitting test LAST. If it blocks, push what is built, report BLOCKED with the reason.
- Naming an approver needs the person to be a member of the school (approver-grants-store.helper.ts:173; approver-grants-read.helper.ts:207).
- One real-route test: no guard overridden, grant written by the product chain (operator bootstrap, invitation, acceptance, nomination or grant route); no seedGrant. The holder is admitted; a signed-in person without it is refused with the typed code. A chain that needs a staff record no dev door creates: BLOCKED (BM-255), do not seed.
- Every query carries tenant_id and the school (organizationId) predicate. Money is a decimal string. Every id the client sends comes from a server answer.
- New operation: its own pending id in PENDING_REGISTRATION (BM-242, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list. Do not edit the register, release profiles or receipts.
- Migration numbers are asked from main, never picked. Generated files only by their generators. No gate, baseline or shrink-only list grows without a ruling.
- Runs before the line: whole jest of every folder touched, repo-contract, backend tsc, sections 36, 43, 44 (on the head and on a trial merge with dev), Detector self-tests step; portal tests and typecheck if touched.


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

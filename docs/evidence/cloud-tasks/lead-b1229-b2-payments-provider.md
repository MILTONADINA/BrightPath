# b1229 cloud feature build: payments-provider

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-payments-provider`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **P5-36** (Half-coded): Online payments + SMS/WhatsApp/push providers
  What is missing: roadmap says 80%: 2026-12-23 08:44 CST ENTRY TAKEN BACK by the independent audit: online payments and SMS, W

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

Report `docs/evidence/cloud-reports/b1229-b2-payments-provider-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `money-provider-practice-p5-36` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P5 36 (online payments half): a provider adapter that can send in a practice runtime, and a way to hold its capabilities
Base origin/dev. SMS/WhatsApp/push grant source is NOT yours (feature/cloud-b1229-join-comm-dept, held).
## On dev
- finance/provider-operation-adapter.ts: seam PROVIDER_OPERATION_ADAPTER; only NoLiveProviderAdapter (always NOT_SENT).
- finance/provider-money-messages-identity.module.ts:51 binds it; :70 binds DEFAULT_PROVIDER_OPERATION_GRANTS.
- common/capabilities/provider-money-messages-identity.capabilities.ts:33 that table is {}: every provider-operation route answers 403 to everyone; checks are by role label (provider-money-messages-identity.helper.ts:73).
- common/guards/release-admission.guard.ts:174 isReleaseRestrictedRuntime.
## Missing
1. A SimulatedProviderOperationAdapter (opens no socket, deterministic by effectId, supports dispatch and query), bound by factory ONLY when the runtime is not release restricted AND an explicit practice setting is on; every other case stays NoLiveProviderAdapter.
2. Stored named grants admit the eight finance.* capabilities: add them to the school-capability catalogue as holder-not-named (feature 30 FR-087), MFA required, finance.payout.create/approve as a forbidden pair, and read them with auth/role-grants/school-capability-holding.helper (model: alumni/alumni-stored-grant.sources.ts). Role labels admit nothing.
DEFAULT (say it in your line; it is a money separation rule, send QUESTION if main has ruled otherwise): the school administrator grants them by name, PROVISIONAL.
## Spec rows
features/feature-75-provider-money-messages-identity.md US-75.1 onward and FR-010 (real provider values stay unresolved). Write first: a row for the practice adapter and one for stored-grant admission.
## Tests first
Real route: administrator grants the capability via POST access/schools/:organizationId/capabilities; holder sends a mobile prompt, outcome SUCCEEDED from the simulator, replay makes no second effect; TIMEOUT_AFTER_SEND reconciles by query; person without the grant 403; release-restricted and setting-off both give NOT_SENT.
## Screen
None in this piece.
## Do not touch
Platform-payments branches' folders (platform-payments, platform-payment-settlement), other finance/ files (finance-route-tests is running). No real provider URL or key.
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: its own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers are asked from main, never picked. New INV clause ids come from main. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (on your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


---
## Planner note `p5-p8-report-card-send-grant` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P5 36/37: the report-card send route admits a stored communication grant
START ONLY WHEN feature/cloud-b1229-join-comm-dept is on dev (it brings StoredCommCapabilityGrants, communication/outbox/comm-stored-grants.ts).
## On dev and on that branch
- dev: notifications/report-card-email.module.ts:22-23 binds COMM_CAPABILITY_GRANTS to DenyAllCommCapabilityGrants; report-card-email.controller.ts:33-52 has RolesGuard + @Roles, then CommCapabilityRouteGuard with communication.message.send.
- The branch at 5ae121a4b0 predates that dev change: its module has no grant binding at all. So after its join, check what dev's module binds before you write.
## Missing
Bind StoredCommCapabilityGrants here; add @AdmitsSchoolGrant('communication.message.send') on the handler. Check first that ReportCardEmailService refuses a student outside the request's school scope; if it does not, fix that in the service and test it (recipient and card are both that school's).
If the branch left this binding out on purpose (read its evidence reports), stop and say why.
## Spec rows
features/feature-09-communication-moderation.md FR-024 acceptance line for send steps (SEC-135); add a row for stored-grant admission.
## Tests first
New notifications/report-card-email.stored-grant.repo-contract.test.ts (mail faked at the port): holder sends; sibling-school student, revoked, no grant refused with nothing sent. No guard overridden, SupabaseGuard included (sign in as auth/web-ceremonies/bff-ceremony-routes.p1-item-2.repo-contract.test.ts does). Grant chain: operator bootstrap, administrator invitation, acceptance, then that administrator grants the invited holder through POST access/schools/:organizationId/capabilities. No seedGrant, no inserted grant; ids from previous answers. A needed record the product cannot write: send BLOCKED.
auth/role-grants/role-grant-rebinding.spec.ts: append only, tell main.
## Screen
The portal already calls this route: ids unchanged. No screen work.
## Do not touch
The other communication modules, voice, audiences, quiet hours.
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers and INV clause ids are asked from main, never picked. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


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

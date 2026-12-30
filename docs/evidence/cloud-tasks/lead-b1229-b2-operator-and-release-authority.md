# b1229 cloud feature build: operator-and-release-authority

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-operator-and-release-authority`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **J005** (Half-coded): Authorize commercial offer drafting and independent approval
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): Activation uses approved offers but catalogue manage/approve cannot resolve from the closed lifecycle grant map (backend/src/tenancy-lifecycle/commercial-offer.controller.ts:68; backend/src/auth/role-grants/role-grant-module-adapters.ts:22).
- **J023** (Half-coded): Provide approved authority for profile.claims.read
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted profile.claims.read has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/profile-claims.controller.ts:65).
- **J024** (Half-coded): Provide approved authority for profile.claims.check
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted profile.claims.check has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/profile-claims.controller.ts:89).
- **J025** (Half-coded): Provide approved authority for profile.budget.record
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted profile.budget.record has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/profile-evidence.controller.ts:65).
- **J026** (Half-coded): Provide approved authority for profile.locale.admit
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted profile.locale.admit has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/profile-evidence.controller.ts:92).
- **J027** (Half-coded): Provide approved authority for ops.signal_inventory.approve
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted ops.signal_inventory.approve has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/ops-signals.controller.ts:76).
- **J028** (Half-coded): Provide approved authority for release.manifest.admit
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted release.manifest.admit has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/release-control.controller.ts:86).
- **J029** (Half-coded): Provide approved authority for release.manifest.transition
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted release.manifest.transition has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/release-control.controller.ts:107).
- **J030** (Half-coded): Provide approved authority for release.manifest.read
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted release.manifest.read has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/release-control.controller.ts:126).
- **J031** (Half-coded): Provide approved authority for release.cohort.read
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted release.cohort.read has no positive grant source in the reviewed closed resolver/store (backend/src/cohort-profiles/release-control.controller.ts:145).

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

Report `docs/evidence/cloud-reports/b1229-b2-operator-and-release-authority-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `auth-operator-roster-source` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# feature-auth-operator-roster-source: let a signed operator roster reach the running backend
Items: J005 (commercial offer draft/approve), J023 profile.claims.read, J024 profile.claims.check, J025 profile.budget.record, J026 profile.locale.admit, J028 release.manifest.admit, J029 .transition, J030 .read, J031 release.cohort.read, J032 saas.trial.start, J034 saas.suspend.
Security-sensitive. BEFORE STARTING: the queued cloud sessions lead-b1229-item-auth-saas-tenant and -auth-profile-release (queue.tsv) hold these ids with a generic brief. Run this INSTEAD of their part for these ids, never beside them.
Base: origin/feature/q-integration-6-20261229 (read at 43f1a08156), or dev once integration 6 is on it. Branch feature/auth-operator-roster-source-20261229. Read notes/restart-1229.md. Change nothing on integration's branch.

## Exists (paths under backend/src)
- All these capabilities are PLATFORM_OPERATOR entries in common/capabilities/authority-sources.capabilities.ts (line 52 on).
- auth/role-grants/authority-operator-roster.helper.ts:90 verifyOperatorRoster (envelope, OWNER_APPROVER quorum, deployment target); authority-source.operator.helper.ts operatorRefusal (names, roster order mark, live profile).
- authority-source.ports.ts:87-96 `OperatorRoster { record; anchors: BootPolicy }`, `OperatorRosterSource.current(tx)`; :144 NoOperatorRoster.
- features/feature-30-principal-capabilities.md FR-091 (line 233), FR-046 (line 236).

## Missing
- auth/role-grants/role-grants.module.ts:46 binds NoOperatorRoster. No implementation of the source was found (checked q-*, owner-signal, auth-authority, cloud-wave, b1229 branches and an auth/release/wiring grep of feature|fix|chore). So even a signed roster would admit nobody.

## Spec first
New FR row in feature-30 (next free number on current dev; FR-091 was the highest on the base) with acceptance criteria: where the roster bytes are installed from, and each refusal.
DEFAULT: a file named by env BRIGHTPATH_PLATFORM_OPERATOR_ROSTER_FILE (absolute path), read on every question (nothing cached), size-capped; anchors are parsed from the INSTALLED boot source only (RELEASE_AUTHORITY_BOOT, release-authority/release-authority-gate.helper.ts:17; its policy_bytes). No variable, relative path, unreadable file or uninstalled boot source = null (refused). No digest pin: the signature and the durable mark (FR-053, FR-056) protect it. Never take anchors or keys from the environment.
Read first: release-authority-boot.provider.ts, release-authority-control.providers.ts:113 (how the boot source is provided), boot-installation-inputs.helper.ts (file-input pattern), release-control/release-control-runtime.helper.ts (its loadApprovedBootPolicy returns null and its type differs: do NOT use or edit it).

## Failing tests first
- Unit: each refusal above, and a good file + installed source returns record and anchors.
- Real route, real guard chain, no guard override: a roster signed by a key generated inside the test (pattern: authority-source.spec-helper.ts:101; no key in the repo), installed through the real loader, admits a live tenantless operator on one profile/release route and one lifecycle route; a live operator the roster does not name is refused with the typed NOT_GRANTED code. FR-091 says a role grant confers none of these, so the signed roster, not an access_grants row, is the stored authority here. How the operator account is made: the product's operator bootstrap, not a seeded grant.

## Do not touch
authority-source.ports.ts types, rules/roster verification helpers, the capability map, platform-pricing (BM-244 build), release catalogue, any list or baseline. No new operation, no migration, no screen.
Runs: whole jest of auth/role-grants and release-authority, repo-contract, tsc, sections 36/43/44, Detector self-tests (an env read may be inventoried: report it, do not widen a list).
Line to main must say: live admission still needs the owner's OWNER_APPROVER signature over a roster and an installed boot policy, so this finishes no item alone.


---
## Planner note `auth-signal-inventory-draft-route` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# feature-auth-signal-inventory-draft-route: give ops.signal_inventory.approve a stored drafter
Item: J027 (provide approved authority for ops.signal_inventory.approve).
BEFORE STARTING: queued session lead-b1229-item-auth-profile-release also holds J027; drop J027 from it. Send QUESTION to main first about origin/feature/owner-signal-20261223 (accepted for owner routes, not joined): it still has this route MOUNTED, citing BP-OPS-SIGNAL-001. If main wants that version, stop.
Base: origin/feature/q-integration-6-20261229 (read at 43f1a08156), or dev once integration 6 is on it. Branch feature/auth-signal-draft-route-20261229. Read notes/restart-1229.md.

## Exists (paths under backend/src)
- cohort-profiles/operator-drafts.controller.ts:71-92: handler draftSignalInventory (operator write check `ops.signal_inventory.draft`, stored through drafts.submit) with NO route decorator; its comment says the path is ops/signal-inventory-drafts.
- common/capabilities/authority-sources.capabilities.ts: ops.signal_inventory.approve has approves + requiresDrafter, so with no draft route no approval can ever be admitted.
- cohort-profiles/operator-drafts.controller.mounting.spec.ts:62-94 pins the 404 and the absence from the compiled routes.
- Sibling rows already catalogued for the other two draft routes: release-catalogue/release-catalogue.entries.ts (profile.locale.evidence_submit, release.manifest.draft).
- Ledger BM-043 (the draft routes are deny_only) and BM-109 (the signal row cited a borrowed id; restoring BP-OPS-SIGNAL-001 is unsafe because scripts' practice allowlist() enables deny_only rows whose requirement is listed).

## Missing
The mounted route and its catalogue row.

## Spec first
Feature 30: a row and acceptance criterion for the draft route (next free FR number on current dev).
DEFAULT (BM-242): a new deny_only catalogue row for POST /api/v1/ops/signal-inventory-drafts citing a NEW pending requirement id of its own with one criterion id, added to PENDING_REGISTRATION (release-catalogue/release-list-cites-registered-rows.repo-contract.test.ts:35) with reason, "Ledger BM-242", the verifier report file and "supervisor ruling 2026-12-23, owner confirms before main". Never BP-OPS-SIGNAL-001, never any listed id. One line in DENY_ONLY_BINDINGS (common/guards/release-operation-disabled.census.G5.5.spec.ts:111) with the same words. release-root selected ids stay byte-identical to dev.

## Failing tests first
- Turn the 404 pin into: route mounted, release-restricted runtime answers the not-enabled refusal, nothing stored.
- Real route, real guard chain, no guard override: rostered drafter (roster signed by a test-generated key, supplied through the OPERATOR_ROSTER_SOURCE port as authority-source.operator-drafts.repo-contract.test.ts:102 does) stores a draft; a second rostered person approves it via POST ops/signal-inventories; the drafter's own approval and an unrostered operator are refused. Server ids only.

## Do not touch
role-grants.module.ts and the roster loader (brief feature-auth-operator-roster-source), the requirement register, release profiles, the other two draft rows. No screen, no migration.
Generated files (openapi, catalogue inventories, wire contract, SDK) by their generators only. Runs: whole jest of cohort-profiles and release-catalogue, repo-contract, tsc, sections 36/43/44, Detector self-tests.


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

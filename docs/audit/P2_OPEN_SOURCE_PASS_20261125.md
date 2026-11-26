# P2 OPEN items: source pass (2026-11-25)

| Field | Value |
| --- | --- |
| Inputs | `docs/audit/P2_RUNTIME_PLAN_20261125.md` section 4 (OPEN-1..OPEN-10) and the finance admission guard stop in `docs/audit/P2_SERVE_TEST_RESULT_20261125.md` (row "after R9"). Both input files are untracked in this checkout; they are cited, not changed. |
| Branch / base | `docs/p2-open-source-pass-20261125`, base `469b03f86c` |
| Kind | Documents only. ADR-007 and the owner-decision files are not edited. Nothing here is an owner receipt or approval. |
| ADR-007 bytes | SHA-256 `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`. That equals the TRUST-R2 binding (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:15`). |

## Sources searched

- `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`: the control-plane contract, D-CP-1..9, "Open for owner/CTO decision", sections 1, 3, 4 and 7.
- `features/feature-39-typed-offline.md`, `features/feature-18-finance-adjustments.md`. `features/feature-01-academic-publication.md` was added because it owns row 25.
- `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md`, `docs/architecture/RBAC.md`.
- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`: INV-AUTHZ-028, -043, -044, -045, -047 and INV-VERIFY-090.
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` and `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md`.
- `docs/product/owner-decisions/`: TRUST-R1 and TRUST-R2 receipts, `ADR007_RECEIPT_DRAFT.md`, `OWNER-RELEASE-001.md`, `OWNER_DECISIONS_2026-10-07.md` and the queue.
- For OPEN-1: `backend/src/release-authority/testing/release-authority.fixtures.ts`, `backend/src/release-catalogue/*.spec.ts`, `release-catalogue.entries.ts`, `finance-release-allowlist.ts` and `release-authority-gate.helper.ts`.

**The LB-09 and LB-10 owner-decision files are not in this tree.**

- `docs/product/owner-decisions/` has no `LB-09*` or `LB-10*` file.
- The queue links `LB-10-RELEASE-TRUST.md`, but that file exists only on side branches, for example commit `6162813bb9` on `origin/feature/release-authority`. It is not in the history of `HEAD`.
- No ref has an `LB-09` file.
- LB-10 is therefore read through what absorbed it:
  - `ADR007_RECEIPT_DRAFT.md` (the D10-1..D10-9 inventory);
  - TRUST-R1, which ratifies "LB-10 D10-1..D10-9 as reconciled";
  - `OWNER-RELEASE-001.md`.
- The side-branch LB-10 copy was searched for operator, session, grant, elevation and MFA terms. It has no session-grant or elevation text.

## Triage rule used

- **OWNER**: the answer adds or removes an operation, requirement row, evidence item or principal in something an owner signs or approves. That covers a boot policy, an artifact manifest, a profile manifest, a cohort receipt and PROFILE-R1. An answer that changes who can act as owner or as platform operator is also OWNER.
- **CTO**: the answer only fixes how content that is already approved gets identified, stored, routed or checked.

One more consequence applies to several items. TRUST-R2 accepted ADR-007 over exact bytes. Any CTO decision that needs new ADR-007 text therefore also needs a fresh owner acceptance of those bytes. That is a receipt act, not a new product decision. Each item below says when this applies.

## Summary

| Item | (a) Source status | (b) Triage |
| --- | --- | --- |
| OPEN-1 allowlist id namespace | STILL_OPEN (the sources conflict) | CTO |
| OPEN-2 one entry, several rows | ANSWERED_BY_SOURCE (one requirement per id) | CTO |
| OPEN-3 attendance capture | ANSWERED_BY_SOURCE (its own operation) | CTO |
| OPEN-4 audit write | ANSWERED_BY_SOURCE (part of each mutation; no id) | CTO |
| OPEN-5 allowlist source and approver | ANSWERED_BY_SOURCE (delegated mechanism); the document is not named | CTO |
| OPEN-6 runtime-config identity keys | STILL_OPEN | CTO |
| OPEN-7 control-plane routes, `/release-control/*` | STILL_OPEN (routes); legacy surface partly answered | CTO |
| OPEN-8 owner / platform_operator session | STILL_OPEN (operator grant partly answered) | **OWNER** |
| OPEN-9 platform-operator scope kind | ANSWERED_BY_SOURCE (separate closed control-plane class); the name and shape are open | CTO |
| OPEN-10 feature-39 store and guard | ANSWERED_BY_SOURCE (subordinate, deny-only) | CTO |
| Finance admission guard | ANSWERED_BY_SOURCE (staging-only set; production is ADR-007) | CTO |

---

## OPEN-1: which catalogue's ids form the release allowlist

**(a) STILL_OPEN. The normative sources point two ways.**

For the binding form:

- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:4173-4174` (INV-AUTHZ-043): "`backend:<METHOD> <path>` id is in the deployed catalogue, exactly one manifest is selected and it enables that id."
- `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:108`: the probe row's id is "`backend:GET /api/v1/health`".
- `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:1261` (LB-06-F15): "the registered route set and the OpenAPI path set equal the release allowlist exactly". The allowlist is compared with routes.

For the semantic node id:

- `ADR-007…:476`: "Those aliases share its `catalogue_operation_id`, intent/idempotency namespace". Under the binding form, two aliases of one node would have two ids.
- `ADR-007…:558`: "the complete enabled `catalogue_operation_id` set and dependency closure".

The fixtures and tests use both forms:

| Form | Where | Example |
| --- | --- | --- |
| Binding | ADR-007 gate and manifest fixtures | `backend/src/release-authority/testing/release-authority.fixtures.ts:169`: `enabled_operations: ['backend:GET /api/v1/widgets', 'backend:POST /api/v1/widgets/:id']` |
| Binding | Gate helper | `release-authority-gate.helper.ts:116` says the build catalogue uses this form |
| Semantic | Release-catalogue build tests | `backend/src/release-catalogue/adr007-release-subset.spec.ts:22`: `allowlist: [root.catalogue_operation_id]`, where the id is `candidate.health.readiness` |
| Requirement row | Staging finance admission set | `release-authority/finance-release-allowlist.ts` keys off `LIST_A_OPERATION_IDS`, a third id form (`BP-…` requirement rows), from `auth/role-grants/first-school-role.catalogue.ts:25` |

Every typed entry has exactly one binding (`backend/src/release-catalogue/release-catalogue.entries.ts:217`: `readonly binding: string;`). The two forms are therefore a bijection in today's code.

**(b) CTO.** Neither answer adds or removes an operation. With one binding per entry, the signed set names the same operations under either spelling.

**(c) Proposed decision.** The signed profile set, the build allowlist and the gate all use the binding form `backend:<METHOD> <path>`. Each one is derived as `executionOperationId(entry.binding)` from the enabled typed entries.

- Basis:
  - This is what INV-AUTHZ-043 states as normative.
  - The ADR's own probe ids use this form.
  - LB-06-F15 compares the allowlist with routes.
  - The boot-policy list, the ADR-007 fixtures and `operation-catalogue.json` already use it.
- The typed `catalogue_operation_id` stays the node's metadata key.
- To keep ADR:476 true, admission refuses any typed node that declares more than one binding, until a declared-alias rule exists.
- Writing this choice into ADR-007 would need a fresh owner acceptance of the ADR bytes.

---

## OPEN-2: may one entry bind several profile rows (login: rows 5 and 7)?

**(a) ANSWERED_BY_SOURCE: one requirement per id.**

- `features/feature-39-typed-offline.md:176`: "`release_operation_catalogue` (catalogue_operation_id PK, artifact_member, requirement_id, acceptance_ids, …)". The requirement is singular; acceptance ids are plural.
- `ADR-007…:482`: "The catalogue maps each ID to an atomic product requirement and acceptance set".

The sources do not say which of the two rows owns login. The release profile gives that assignment to the release-authority lane: `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:59-60`, "Every row's `catalogue_operation_id` set is **assigned by LB-09** (the release-authority lane keys off list A)". As noted above, no LB-09 file exists.

**(b) CTO.** Both rows are already approved in PROFILE-R1. Assigning the shared operation to one of them adds no operation and no row.

**(c) Proposed decision.**

- `auth.bff.web_session_login` takes `requirement_id: BP-IDENTITY-PASSWORD-001` (row 5, "Password sign-in through the BFF").
- Row 7 `BP-SESSION-CREATE-001` owns `auth.bff.web_session_status`. It declares `auth.bff.web_session_login` as a dependency, so the session follows "an enabled ceremony" (profile row 7).
- No multi-row `requirement_id` field is added.
- Basis: feature-39:176 and ADR:482 make the requirement single-valued. Profile row 7's own wording ("after an enabled ceremony") is a dependency on the ceremony.

---

## OPEN-3: is attendance capture (row 25) its own operation?

**(a) ANSWERED_BY_SOURCE: it is its own operation.**

- `features/feature-01-academic-publication.md:309`: "`POST` | `/attendance/sessions/{sessionId}/marks` | BP-ATTENDANCE-CAPTURE-001 | `SubmitMarksDto` (`roster_version`, entries with explicit status)".
- The profile keeps it as a separate enabled row: `FIRST_SCHOOL_PORTAL_V1.md:92`, "`BP-ATTENDANCE-CAPTURE-001` | Mark each learner deliberately from `UNMARKED`".
- The feature-01 path is marked "(proposed)". The plan measured the live code: it uses `configured-sessions` and has no capture route.

**(b) CTO.** Row 25 is already an approved enabled row. The answer only follows what the source says.

**(c) Proposed decision.**

- Catalogue capture as its own operation: a new `POST /api/v1/attendance/configured-sessions/:id/marks` with the feature-01 `SubmitMarksDto` semantics. Row 26 `BP-ATTENDANCE-COMMIT-001` takes capture as a dependency.
- Do not fold capture into the commit body. ADR:473-475 allows a shared node only when "authentication, scope, canonical input and effect semantics are identical". Capture (one learner's status, 409 `STALE_ROSTER`) and commit (one complete session, zero-or-one effect) differ in input and effect.

---

## OPEN-4: is the audit write (row 44) a catalogued child effect?

**(a) ANSWERED_BY_SOURCE: it is part of each parent mutation's effect.**

- `features/feature-18-finance-adjustments.md:116`: "Every protected mutation MUST write its audit fact atomically with the effect (BP-AUDIT-ATOMICITY-001)". The same sentence is in features 01-08.
- For the control plane, the ADR draws the same line: `ADR-007…:182-183`, "exclusion, fence and audit are internal transactional steps of `release-authority.transition` (and of admission), never separately" catalogued.
- An effect written in the same transaction is not "independently authorizable" (ADR:461), so ADR:477-479 (child nodes) does not apply.

**(b) CTO.** No audit operation is added to or removed from any signed set.

**(c) Proposed decision.**

- Row 44 gets no `catalogue_operation_id`.
- Each mutating entry lists the `BP-AUDIT-WRITE-001` acceptance ids in its acceptance set, and its effect declaration includes the atomic audit fact.
- The row-coverage test treats row 44 as covered when every enabled mutating entry carries those acceptance ids.
- If an audit write is ever found to run on its own, it needs its own id, as D-CP-1 already requires.

---

## OPEN-5: which document is the pre-manifest allowlist source, and who approves it?

**(a) ANSWERED_BY_SOURCE: the mechanism was delegated. No source names the document.**

- `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:1261` (LB-06-F15): "The mechanism (a profile-driven release build) is LB-09's and LB-12's to design".
- INV-AUTHZ-047 adds a constraint: the allowlist "MUST be supplied; a missing or empty allowlist MUST fail closed" (`PLATFORM_INVARIANTS_SPEC.md:3707-3708`).
- INV-AUTHZ-045 sets the derivation pattern for the staging finance subset: "derived from the approved FIRST_SCHOOL_PORTAL_V1 list A operation set" (`:3744-3745`).
- No source names a pre-build approval act.

**(b) CTO.** The proposal below adds no owner signature and changes nothing a signature enumerates.

- At admit-artifact, the owner signs the artifact manifest, which binds "the complete catalogue digest" (ADR:509).
- The owner then signs the profile manifest with the exact enabled set (ADR:558).
- If an owner signature were added on the allowlist itself, this item would become OWNER.

**(c) Proposed decision.**

- The allowlist is a committed, generated file under `backend/` (for example `backend/release-allowlist.FIRST_SCHOOL_PORTAL_V1.json`).
- A script computes it from the PROFILE-R1 list A rows (`LIST_A_OPERATION_IDS`) joined to the typed entries by `requirement_id`, plus their dependency closure. Ids use the OPEN-1 binding form.
- A freshness gate fails on drift. The production build reads only this file, which replaces `RELEASE_BUILD_ALLOWLIST_JSON`.
- No separate approval is needed. The approved inputs are PROFILE-R1 and reviewed code. The owner's later signatures bind the result, and admission refuses a profile whose set differs from the artifact's.

---

## OPEN-6: which runtime-configuration keys belong to artifact identity, and how is drift refused?

**(a) STILL_OPEN.**

- `ADR-007…:505-506` binds "backend functions/build/runtime configuration" but lists no keys.
- `ADR-007…:1172-1173` (OD-4) refines only build provenance: "the identity probe gains a build-provenance digest that is compared exactly".
- No key list was found in feature-39, the platform invariants spec, OWNER-RELEASE-001 or the release profile.

**(b) CTO.** The proposal keeps the ADR's full binding ("runtime configuration") rather than narrowing it. The owner signs the same thing.

**(c) Proposed decision.**

- Bind one digest over the closed, generated list of every non-secret configuration key the backend reads, with their values.
- Bind secret-class keys by name only.
- At boot, the identity probe recomputes the digest. A mismatch is a readiness refusal of the same class as R4 `DEPLOYMENT_IDENTITY_UNKNOWN`: the runtime is not ready, and no manifest-mismatch finding is recorded.
- Basis: ADR:506 and ADR:1172-1174 already treat probe identity as an exact comparison under TCB component 3 (ADR:399). OWNER-RELEASE-001 and ADR:387 keep private material out of runtime configuration, so binding values is safe for non-secret keys.

---

## OPEN-7: HTTP route of each `control-plane:release-authority.*` id, and the fate of `/release-control/*`

**(a) STILL_OPEN for the routes. The legacy surface is partly answered.**

- `ADR-007…:91-92`: "The table is a proposed closed semantic catalogue, not evidence of implemented endpoints or approval to install a boot policy."
- Feature-39 FR-015 sets only the class: "Release-control operations … MUST be operator-only catalogue operations bound to the BFF session credential channel" (`features/feature-39-typed-offline.md:73`).
- For the legacy surface, `PLATFORM_INVARIANTS_SPEC.md:3853-3855`: "A feature-level release-control path (feature 39 …) is subordinate to the ADR-007 authority and MUST NOT expand it". D-CP-6 rules out rebinding the receipts list: "There is no audit browsing endpoint" (`ADR-007…:219`).

**(b) CTO.** D-CP-1 fixes the nine control-plane ids, so the boot-policy list does not change. Who may act comes from OPEN-8, not from the route map.

**(c) Proposed decision.** Use one closed, exact-match route-to-id map:

| Control-plane id | Route |
| --- | --- |
| `admit-artifact` | `POST /api/v1/release-authority/manifests/admit-artifact` |
| `admit-profile` | `POST …/manifests/admit-profile` |
| `transition` | `POST …/manifests/transitions` |
| `recover` | `POST …/manifests/recover` |
| `lookup` | `GET …/intents/:intentId` |
| `change-cohort` | `POST …/cohorts/changes` (new) |
| `revoke-key` | `POST …/keys/revocations` (new) |

- The two new routes go in a second controller, because the existing controller is at the 150-line cap.
- The five `/api/v1/release-control/*` routes are not in the release allowlist, so LB-06-F15 makes them absent from the artifact. Their source stays only while INV-AUTHZ-028:3853-3859 keeps them unable to commit.
- `release.control.list_receipts` is not rebound.

---

## OPEN-8: what makes a principal `owner` / `platform_operator`

**(a) STILL_OPEN. The platform-operator grant is partly answered.**

- The ADR blocks defaults: "Authentication details not settled by those sources remain blocked by the decision list below, not defaulted to an operator session." (`ADR-007…:96-98`)
- Platform operator: `PLATFORM_INVARIANTS_SPEC.md:4252-4253` (INV-AUTHZ-044) says a platform purpose is honoured only for "a tenant-less session whose principal holds a LIVE platform-operator grant in the grant store (never a role label".
- The closed purpose set is "`PLATFORM_ROLE_GRANT`, `PLATFORM_TENANT_LIFECYCLE`" (`:4249-4250`). It has no release-authority purpose.
- Owner: `OWNER-RELEASE-001.md:25` says "The owner is the only signer". No source maps that human to a session principal.
- D-CP-2 and D-CP-3 require an MFA stepped-up operator session but name no grant or purpose.
- TRUST-R1, TRUST-R2, the receipt draft and the side-branch LB-10 copy add nothing on this.

**(b) OWNER.** The answer decides who can act as owner and as platform operator on the control plane.

**(c)** This is not a CTO item, so no decision is proposed. The owner needs to decide two things:

1. Which durable grant identifies the owner's operator session.
2. Whether a new platform elevation purpose (for example a release-authority purpose) joins `PLATFORM_ELEVATION_PURPOSES`, or whether an existing purpose is reused.

---

## OPEN-9: scope kind for platform-operator operations on a tenant (rows 1-3)

**(a) ANSWERED_BY_SOURCE that this is a separate closed class. Its name and shape are not answered.**

- `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md:46`: "platform/global scope is a separately closed control-plane class."
- `docs/architecture/RBAC.md:87-89`: "Cross-tenant operational work is denied unless it is an independently defined platform/control-plane operation whose target, purpose and authority are server-validated."
- ADR-007's stage two names only "the exact TENANT(tenant_id) or SCHOOL(tenant_id, leaf_school_id) scope" (`ADR-007…:705`).

**(b) CTO.** Who may act is fixed by the INV-AUTHZ-044 live operator grant. The scope kind changes only how stage two checks the request.

**(c) Proposed decision.**

- Add one closed execution scope kind, `PLATFORM_TARGET(tenant_id)`, for rows 1-3 only.
- Stage two evaluates it as all of:
  - a tenant-less session;
  - a live platform-operator grant, re-read at use;
  - the route's `PLATFORM_TENANT_LIFECYCLE` purpose elevation;
  - a target tenant resolved from the route and validated by the server, never matched as a tenant membership.
- It never satisfies `TENANT` or `SCHOOL`, and they never satisfy it (INV-AUTHZ-044:4255).
- Basis: ADR-006:46 and RBAC:87-89. ADR-007:715-716 makes an unevaluated conjunction term a code defect.
- Adding the kind to ADR-007's stage-two text needs a fresh owner acceptance of the ADR bytes, because TRUST-R2 bound them.

---

## OPEN-10: retire, re-point or keep the feature-39 admission store and guard

**(a) ANSWERED_BY_SOURCE: keep it as a subordinate check that can only deny, never as an authority.**

- `PLATFORM_INVARIANTS_SPEC.md:3858-3859`: "its request-time reads may only deny (emergency disable, catalogue admission) and never substitute for the ADR-007 `ReleaseAdmissionGuard` decision."
- `ADR-007…:497`: "Runtime denial of a compiled-but-not-enabled operation is permitted only as defence in depth".
- The 5-second positive cache is also excluded: `ADR-007…:736`, "For V1 no positive authorization decision is cached across protected boundaries". ADR:742-743 calls any bounded positive cache "a widening that needs its own owner decision".
- Two points the source leaves open: what "catalogue admission" denial reads, and whether the guard may block an operation the ADR-007 gate admitted. Today it denies everything (`PRODUCTION_ADMISSION_ACCEPTED === false`), which makes the ADR-007 decision unreachable.

**(b) CTO.** No signed content changes and no authority is added. The fix removes a second positive store.

**(c) Proposed decision.**

- `ReleaseOperationGuard` keeps only checks that can deny:
  - the emergency-disable row, read uncached;
  - "operation is a typed catalogue entry compiled into this artifact".
- It stops reading `release_profile_manifests` / `release_control_state` as an admission set.
- The positive cache is removed.
- `PRODUCTION_ADMISSION_ACCEPTED` keeps governing only the legacy activation and rollback commits (INV-AUTHZ-028:3855-3857).
- The ADR-007 decision is the only grant.
- Do not flip the constant to `true`; that is the shortcut the plan already rejects.

---

## Finance admission guard (the stop after R9)

**(a) ANSWERED_BY_SOURCE: the `RELEASE_ADMISSION_SET.finance` source is staging-only. In production, admission comes from ADR-007.**

- `PLATFORM_INVARIANTS_SPEC.md:3747-3750` (INV-AUTHZ-045): "This staging-only extension is not a weaker path through the production policy. … Every release-restricted runtime MUST refuse a staging boot policy."
- `features/feature-18-finance-adjustments.md:423`: "activation is the ADR-007 runtime envelope plus the owner's trust decisions".
- The other two conditions the guard checks have their own sources and stay:
  - FR-028 (`:140`): legacy writers "MUST, before any list A row is admitted, either delegate … or answer the standard disabled response";
  - FR-008 (`:120`): "`PENDING` blocks activation".
- Code reference: `backend/src/finance-adjustments/finance-adjustments-admission.guard.ts:91-94` takes `release.finance` from `RELEASE_ADMISSION_SET`. That set defaults to `EMPTY_RELEASE_ADMISSION`, which is why the serve test saw a denial.

**(b) CTO.** No signed set changes. Under ADR-007 the finance rows are already enumerated in the profile manifest.

**(c) Proposed decision.**

- In a release-restricted runtime, the guard's admission term is the ADR-007 decision already selected for the request: the gate's admitted operation for the enabled manifest. It is not `RELEASE_ADMISSION_SET`.
- The staging path keeps the signed staging finance subset unchanged.
- In both environments, the guard keeps two more checks that can only deny:
  - `legacyFinanceWritersDisposed()` must be true;
  - the register row must have no `PENDING` cell.
- Production has no signed cell override: a `PENDING` cell is resolved in the register, never overridden (FR-008).
- This item goes into P7 next to OPEN-10, so that the ADR-007 store is the only positive admission source.

---

## What this pass does not establish

- It does not approve or decide anything. The CTO proposals above are proposals.
- OPEN-8 needs the owner.
- The proposals for OPEN-1 and OPEN-9 would also need a fresh owner acceptance of new ADR-007 bytes if they are written into the ADR.
- No code was changed and no test was run. The line references are to this checkout at base `469b03f86c`.

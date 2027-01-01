# Feature: UX Journey Packages, State Model and Surface Authority

**Feature ID:** 41
**BrightPath feature:** BPA-UX-JOURNEYS
**Branch pattern:** `feature/41-ux-journeys`
**Status:** Draft
**Created:** 2026-10-09
**Input:** No screen, route, token or manual workaround may create product authority: a critical journey is built only from an evidence-backed package with every state designed, the UI always tells local, committed, indeterminate and denied apart, and a surface shows only the workflows the signed release profile admits.
**Graph tasks:** PRODUCT-D1-BPA-UX-JOURNEYS (spec) · PRODUCT-D2..D5-BPA-UX-JOURNEYS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-25](feature-25-native-offline-journeys.md) `PRODUCT-D3-BPA-NATIVE-OFFLINE-JOURNEYS` (before this feature's D4/D5); [feature-28](feature-28-offline-recovery.md) `PRODUCT-D3-BPA-OFFLINE-RECOVERY` (before this feature's D4/D5); [feature-30](feature-30-principal-capabilities.md) `PRODUCT-D3-BPA-PRINCIPAL-CAPABILITIES` (before this feature's D4/D5); [feature-39](feature-39-typed-offline.md) `PRODUCT-D3-BPA-TYPED-OFFLINE` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPA-UX-ACCESSIBILITY (accessibility conformance evidence), BPA-SURFACE-CONTRACTS (admitted surface and credential contracts), BPA-OFFLINE-BOUNDARIES (per-journey offline boundary), BPA-COUNTRY-PROFILES (profile criterion applicability), BPA-SESSION-CUSTODY and BPA-NATIVE-SESSION-CUSTODY (credential custody that tokens must never touch); ADR-007 release authority (Proposed) for the runtime capability projection.
**Related:** PRODUCT_SPEC requirements BP-UX-JOURNEY-PACKAGE-001, BP-UX-STATE-MODEL-001, BP-UX-STATUS-CORRECTION-001, BP-UX-SURFACE-AUTHORITY-001, BP-UX-WORKFLOW-SURFACE-001, BP-UX-NATIVE-TOKENS-001, BP-PROFILE-AC-MATRIX-001, BP-COMMUNITY-CAPABILITY-001, BP-MANUAL-SUPPORT-HANDOFF-001 (BLUEPRINT.md sections 12.9, 12.10, 13; candidates BP-CAND-0353, 0354, 0355, 0357, 0358, 0359, 0362, 0363, 0364, 0365); UX_SPEC.md (UX-JOURNEY-AC-001, UX-STATE-AC-001, UX-NAV-AC-001, UX-A11Y-AC-001); ADR-005, ADR-006, ADR-007; owner decisions OWNER-UX-001 Q1/Q2, LB-06-F16, LB-18, LB-05, LB-24, J-C20, J-C23.

---

## User Stories

### US-41.1: A journey package gates UI implementation
**As a** product owner and UX lead  
**I want to** every critical journey to carry actor context, a wireflow, all degraded/error/indeterminate states and measurable success and recovery criteria before any UI is built  
**So that** a generated wireframe or a happy-path prototype can never authorize implementation

**Priority:** P1  
**Independent test:** Submit a package with the offline state missing; the journey-package check refuses with the missing state named and the dependent UI task stays blocked.  
**Acceptance scenarios:** see ### US-41.1 under Acceptance Criteria

### US-41.2: Every release profile has an exact criterion matrix
**As a** release owner  
**I want to** each proposed profile to map every global and journey acceptance criterion to evidence or a justified, approved N/A  
**So that** no row is silent and an unsupported blanket N/A blocks acceptance

**Priority:** P1  
**Independent test:** Remove one cell from the FIRST_SCHOOL_PORTAL_V1 matrix; the matrix check fails and names the missing global/journey cell.  
**Acceptance scenarios:** see ### US-41.2 under Acceptance Criteria

### US-41.3: Data views show truthful local, authoritative and recovery states
**As a** school staff member using a data view  
**I want to** loading failure never to look like an empty list, pending local work never to look committed, and unauthorized, revoked, disabled, unsupported-version and provider-degraded outcomes to show different safe actions  
**So that** I never repeat a non-idempotent action or trust a result that is only locally held

**Priority:** P1  
**Independent test:** Force a 500 on a list load: the view shows the error state with retry, not "No records yet"; force a revoked session: protected content is locked before redirect.  
**Acceptance scenarios:** see ### US-41.3 under Acceptance Criteria

### US-41.4: Status survives process death and committed records are corrected, not undone
**As a** teacher or finance preparer  
**I want to** a promised durable intent to be restored with text status after the process dies, and a committed high-integrity record to offer an authorized, reasoned, versioned correction  
**So that** I never lose pending work silently and never rely on a five-second undo for a committed record

**Priority:** P1  
**Independent test:** Kill the app after "Waiting to sync"; on restart the same intent is listed with text status, age and recovery action; a committed attendance session offers "Correct with reason" after the undo timer expires.  
**Acceptance scenarios:** see ### US-41.4 under Acceptance Criteria

### US-41.5: Surfaces show only admitted workflows and no inventory creates authority
**As a** platform operator and school administrator  
**I want to** portal setup/report workflows and native daily operations to appear only when the signed profile admits them, and a route inventory, generated type or prototype dashboard never to make an operation discoverable or authorized  
**So that** existing health, LMS and HR prototypes stay unreachable by navigation, deep link or a generic role

**Priority:** P1  
**Independent test:** Open the deep link of a prototype HR screen in a production-mode build: the server answers with a disabled-operation response and no navigation entry exists.  
**Acceptance scenarios:** see ### US-41.5 under Acceptance Criteria

### US-41.6: Shared design tokens never share credentials or widgets
**As a** design-system maintainer  
**I want to** a shared colour or token change to preserve MUI web semantics and native Flutter semantics  
**So that** no WebView shell and no shared browser/native credential storage can be introduced through "design consistency"

**Priority:** P2  
**Independent test:** A token change that adds a WebView dependency or a shared storage key fails the token-change check and is reverted.  
**Acceptance scenarios:** see ### US-41.6 under Acceptance Criteria

### US-41.7: Community participation and manual support grant no hidden authority
**As a** school administrator  
**I want to** graduation or guardian status never to enrol anyone in a public directory or expose numbers, and a staff support handoff never to bypass tenant predicates, money approval or custody records  
**So that** fundraising, mentoring, recognition and manual workarounds each need their own consent and resource authority

**Priority:** P2  
**Independent test:** Graduate an adult learner: no directory entry, subscription or contact exposure exists; hand off a payment query to support: the handoff record cites tenant, verified actor and minimum data, and cannot post money.  
**Acceptance scenarios:** see ### US-41.7 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-UX-JOURNEY-PACKAGE-001): A journey package MUST contain: actor and profile context with evidence ids, a wireflow with content, every applicable state from UX_SPEC section 3 (normal, adverse, offline, provider, recovery), measurable task outcomes (success and recovery criteria), accessibility and localisation review, and privacy-safe production/support evidence. A package missing any of actor context, wireframes, degraded/error/indeterminate states or measurable criteria MUST be refused as authorization for UI implementation. *Verified by:* BP-UX-JOURNEY-PACKAGE-AC-001.
- **FR-002** (BP-UX-JOURNEY-PACKAGE-001): A generated wireframe or a prototype is not a package. The accountable product owner and the applicable legal, privacy, security and accessibility owners approve material decisions; UX and engineering retain traceability without self-approving product authority (BLUEPRINT.md 13.10). *Verified by:* BP-UX-JOURNEY-PACKAGE-AC-001.
- **FR-003** (BP-PROFILE-AC-MATRIX-001): For every proposed profile the repository MUST record each global criterion (BP-GLOBAL-AC-001 to 013) and each journey criterion as APPLIES, EVIDENCED or N/A with a real reason, evidence reference and approver. A missing cell, a stale cell or an unsupported blanket N/A blocks acceptance. *Verified by:* BP-PROFILE-AC-MATRIX-AC-001.
- **FR-004** (BP-PROFILE-AC-MATRIX-001): The matrix MUST name scenarios (and retain evidence for each) for scripts/RTL/names/phones/addresses/calendars/timezones/currencies, representative low-end devices and cohort-representative constrained, lossy or long-offline networks, power/process kill, storage pressure and app/PWA update, tenant/sibling-school/relationship isolation and shared-device change, enabled-provider live/sandbox separation, callbacks, timeout/late result, exact cost/currency and manual recovery, applicable accessibility/safeguarding/privacy/legal/retention workflows, and operational dashboards, alerts, runbooks, RTO/RPO and named owners. Unsupported profiles stay undiscoverable and fail closed. *Verified by:* BP-PROFILE-AC-MATRIX-AC-001.
- **FR-005** (BP-UX-STATE-MODEL-001): Every data-bearing view MUST implement one explicit state model: not_requested, loading, current, empty, stale/offline, local draft, locally retained or pending intent, committed, conflicted, rejected, indeterminate, reconciling, retained for manual recovery. A load failure MUST render as error with recovery, never as empty; local pending work MUST NOT render as committed or with a success-coloured check; conflict and indeterminate results MUST expose their own recovery and survive required reloads. *Verified by:* BP-UX-STATE-MODEL-AC-001
- **FR-006** (BP-UX-STATE-MODEL-001): Unauthorized, revoked, profile-disabled, unsupported-app-version and provider-degraded outcomes MUST map to distinct stable response codes and distinct safe actions (sign in, lock-quarantine-purge then redirect, feature unavailable, update required, wait-and-reconcile without claiming failure). Interface-online MUST NOT stand in for backend reachability, queued for saved, provider-accepted for settled or delivered, push for read. *Verified by:* BP-UX-STATE-MODEL-AC-002
- **FR-007** (BP-UX-STATUS-CORRECTION-001): A promised durable intent MUST be restored after process death with text and semantic status, its age and its recovery action; status MUST NOT depend on colour, icon or a transient snackbar alone, and announcements MUST NOT flood assistive technology. *Verified by:* BP-UX-STATUS-CORRECTION-AC-001.
- **FR-008** (BP-UX-STATUS-CORRECTION-001): A committed high-integrity record (attendance, grade, payment, correction) MUST offer an authorized, reasoned, append-only versioned correction that remains available beyond any timed undo; a timed undo MAY exist only before commit and MUST NOT rewrite a committed record. *Verified by:* BP-UX-STATUS-CORRECTION-AC-001.
- **FR-009** (BP-UX-SURFACE-AUTHORITY-001): Route classification rows, generated types, component existence and prototype dashboards MUST NOT make an operation discoverable or authorized. Navigation is the intersection of artifact-published operations and the principal's live tenant/school/relationship/profile/entitlement capabilities; a hidden control is not authorization, and direct URL, deep link, cached screen and offline replay each fail closed at the NestJS boundary. *Verified by:* BP-UX-SURFACE-AUTHORITY-AC-001.
  - *Local custody screens (ruled 2026-12-23).* The native app admits `/sync/conflicts`, `/sync/repair`, `/offline/attention`, `/offline`, `/offline/support` and the five `/offline/side-state/` pages to a signed-in person with no capability operation, because a person must always be able to see and settle their own unsent work. They are local screens: each shows only that person's rows or counts for the current tenant and school (a row with no owner is not offered; the person's rows with no school are offered apart, under feature 27 FR-005 school binding), entering one runs no business operation and makes no network call of its own (the app's authenticated reachability probe runs on every signed-in screen), and every server action from them keeps its own policy and server check. A signed-out or loading session reaches none of them. `/sync/conflicts/:conflictId` and `/offline/preload` stay refused, and the Offline section says preload is not available. Every link on these screens opens one of them, `/home` or a dialog, or is shown as unavailable. The ungated list is a closed literal. *Verified by:* `apps/flutter/test/features/sync_repair/sync_routes_admission_test.dart` and `custody_links_test.dart` beside it.
  - *Portal projection ids (FR-009.a, 2026-12-23).* The portal MUST ask the capability projection only for ids `GET /me/capabilities` can emit: the capability ids of the role-grant catalogue (`backend/src/auth/role-grants/first-school-role.catalogue.ts`) and the platform route operation ids (`backend/src/ux-journeys/platform-operator-operations.helper.ts`). The list the portal tests use is generated from those two sources, never typed by hand, and a test stand-in for the projection MUST NOT admit an id outside it. *Verified by:* `apps/portal/src/tests/capability-ids/portal-capability-id-census.test.ts` and `capability-id-list-freshness.test.ts` beside it.
- **FR-010** (BP-UX-WORKFLOW-SURFACE-001): Portal setup/report workflows and native daily operations MUST appear only when their atomic operations are admitted for the surface and profile. Existing finance-payment, health, security, boarding, LMS, HR and tertiary/TVET prototype screens MUST stay unavailable at every authoritative boundary (UI, API, jobs) and MUST NOT be enabled by navigation or by a generic role label. *Verified by:* BP-UX-WORKFLOW-SURFACE-AC-001. **Route gate (release builds).** In a release build a route that declares its opening operations MUST mount its screen exactly when a ready, fresh capability projection (FR-009) admits the release-catalogue requirement of every opening operation, whatever the caller's role label. The opening operations are those without which the screen can show nothing; each declaration names them apart from the full list of calls and they are checked against the screen's source. A screen that no read opens (a landing redirect) declares an empty opening list and still waits for a ready projection. Where the backend route of an opening operation accepts any one of several capabilities, the projection admits that operation when it admits any of them: the declaration names the alternatives beside the catalogue requirement and they are checked against the route's capability decorator, while the release screen list still judges by the catalogue requirement alone. An opening operation with no release-catalogue requirement is never admitted, whatever alternatives its route accepts, so its screen stays withheld. A refusal by the gate (a ready projection that does not admit the screen) MUST be recorded through the security audit log, once per visit, with the route address and never a record identifier; loading and unavailable states are not refusals and record nothing. Nothing MUST mount while admission is unknown (roles or projection loading, projection unavailable or stale, or no signed-in context after the sign-in safety timeout); an unavailable projection offers a retry and MUST NOT be worded as not in this release. Every route that mounts the same screen MUST carry the same gate, and a grant-only principal is admitted by the same rule. At an address whose route mounts the gate and whose screen declares at least one opening operation, the gate alone decides who sees the screen: the role-ownership check of the route guards MUST NOT redirect or refuse it, so a caller without the admission reads the not-available state. Only such addresses are exempt, matched whole (never by prefix); a screen that no read opens keeps the role check, and the release screen list, sign-in and tenant checks still apply. Navigation entries use roles and grants only to shape the menu; a teaching entry, or a shared entry in a teacher-only account's menu, is offered in a release build only when every opening operation is catalogued and enabled for the release profile. Builds that are not release builds are not restricted. The gate and the menu authorize nothing: the server authorizes every call. *Verified by:* the portal tests under `apps/portal/src/tests/wave-e/` and `apps/portal/src/tests/portal-navigation/`.
  - *Every bound screen has a way in (FR-010.a, 2026-12-23).* A portal screen that has a capability binding MUST have a way in that the person the binding admits can follow, shown exactly when that binding admits them: no role label opens or hides it. PROVISIONAL (ledger BM-160; the owner confirms before main): the bound screens are partitioned by the generated capability table (FR-009.a). A LISTED screen is bound to an id that is not pending registration: it keeps its way in in a production build. A PENDING screen is bound to a pending id (FR-009d): it has no way in in any release-restricted build, and on a runtime that is not restricted it has one for a holder of the published id. The server answers a restricted runtime no pending id (FR-009d) and a release build offers no address off the release list; the portal itself cannot tell a pending binding from a listed one. No screen on the tree is bound to a pending id yet. A screen has a menu entry; a page about one record is reached from that record. Proven for every bound screen with a menu entry, and for a tenant just set up, which leads to its lifecycle and restriction pages. The grades manager has one (feature 01 FR-021). Without their own entry: the roster batch (button on Students) and the projections index (no page at that address). Open: a tenant set up earlier has no list a grant-only operator can open; the withdrawal page has no enrolment list to be reached from; the assessment page has no list that leads to it (its review also opens in the grades manager, FR-021). *Verified by:* `apps/portal/src/tests/components/navigation/capability-projection/FR-010.boundScreenEntries.test.tsx`, `FR-010.everyBoundScreenEntry.test.tsx` and `FR-010.provisionedTenantLinks.test.tsx` beside it.
  - *No typed reference for the first administrator (FR-010.b, 2026-12-23).* A platform operator MUST be able to invite a new school's first administrator without typing an identifier. The provisioning result names each school it created and links to the invitation form with that tenant and school already set; they travel as in-memory navigation state, never in the address. The form MUST NOT offer a field for either identifier. Opened without them it says to open it from a provisioned tenant, links to provisioning and cannot send. No list route admits the operator's stored grant, so no picker is offered. *Verified by:* `apps/portal/src/components/navigation/capability-projection/FR-010.firstAdministratorInvitation.test.tsx`.
  - *A teaching menu entry and its address agree (FR-010.c, 2026-12-29; PROVISIONAL, ledger BM-207).* In a release build the projected menu MUST offer a teaching entry (`/teacher/*`, `/grades/class-entry`) only when the live projection admits every operation the route gate demands of that address (and the entry's own binding admits the holder), so no teaching entry leads to "Not available". Shared screens are outside this row (ledger BM-209). Presentation only: the server authorizes every call.
- **FR-011** (BP-UX-NATIVE-TOKENS-001): Shared design tokens MAY express semantic colour, spacing, typography and motion only. A token change MUST preserve MUI v7 semantics on web and Material 3/Cupertino semantics on Flutter, MUST keep contrast and focus variants accessible, and MUST NOT add a WebView shell, a shared browser/native credential store or a platform-inapt widget. *Verified by:* BP-UX-NATIVE-TOKENS-AC-001.
- **FR-012** (BP-COMMUNITY-CAPABILITY-001): Graduation, guardian status or membership of a community family MUST NOT enrol a person in a public alumni/PTA directory, subscription or group, MUST NOT let a caller send to "all parents" or expose phone numbers (BLUEPRINT.md 12.9); fundraising, mentoring, recognition and publication each require separate current consent, lawful basis and resource authority, with revocation that takes effect at the next boundary. *Verified by:* BP-COMMUNITY-CAPABILITY-AC-001.
- **FR-013** (BP-MANUAL-SUPPORT-HANDOFF-001): A manual support or fallback path MUST be an owned operational path with verified actor identity, minimum data, a durable handoff record and later reconciliation. It MUST NOT bypass a tenant/leaf predicate, a money approval or a custody record; offline human work records minimum identity and reconciles once when service returns. *Verified by:* BP-MANUAL-SUPPORT-HANDOFF-AC-001.
- **FR-014** (BP-UX-STATE-MODEL-001): A read behind a first-school view MUST end in a terminal state within a bounded wait: a read that has not answered is shown as a load failure with recovery, never as an endless progress indicator or as empty. A reply that arrives after that bound, after a newer attempt, or after the signed-in tenant, school or person changes MUST NOT be shown, and the previous scope's values MUST be hidden at the change. *Verified by:* the portal tests under `apps/portal/src/tests/pages/first-run/`.
- **FR-015** (BP-UX-WORKFLOW-SURFACE-001): A first-school set-up checklist MUST be optional guidance: no step, failed read or missing approver may block another authorized action. Step state MUST come from a server read for the caller and MUST be labelled as saved checklist progress, not as proof that a policy is published, an invitation accepted or a learner enrolled. Where a step needs an approval and no other person is named as approver, the step MUST show a prompt to invite and name one; the actor and the subject of an approval are never their own approver, and the checklist itself approves nothing. A server refusal for lack of authority MUST read as an access refusal, distinct from an operation that is not available and from a load failure. *Verified by:* the portal tests under `apps/portal/src/tests/pages/first-run/`.

### Named school capabilities in the projection (FR-009a, PROVISIONAL)

PROVISIONAL (CTO ruling 2026-12-23): this file was silent on named school capabilities (feature 30 FR-072); without them no screen can be shown to the holder of one.

- **FR-009a (named capabilities)**: `GET /me/capabilities` MUST also answer the catalogued school capabilities the person holds at the school the session is acting in (its leaf school), as the display reader of feature 30 FR-072b shows them, one that needs a second factor included: showing is never admission, and the act demands the step-up. It answers none for an impersonated session and never another school's.
  - On a non-restricted runtime (signed local staging manifest), every such id is published and answered on the portal surface.
  - On a release runtime (verified profiles), such an id is answered only where its catalogue row names a requirement id that the profile for that school and surface lists, on the surfaces that requirement is published for. No row names one today, so a release runtime answers none.
- **AS-UX9a-1**: The holder of a named grant sees its id for that school; with the session at a sibling school, no grant, or an administrator without a named grant, it is absent; an ended or revoked grant is absent at the next call; the empty catalogue answers none.
- **AS-UX9a-2**: A release runtime answers a named id only through its row's requirement in the school's profile; an impersonated session is answered none.

### Acts a role grant admits (FR-009d, FR-009e, PROVISIONAL)

PROVISIONAL, ledger BM-126; the owner confirms before main.

- **FR-009d (pending registration)**: A requirement id that is PENDING REGISTRATION (no register row yet) MUST be answered by `GET /me/capabilities`, on a runtime that is not release-restricted and has resolved a signed staging manifest, to each person who holds, at the school the session acts in, the live role grant its route guard asks, on the portal surface, and never to an impersonated session. A release-restricted runtime, including one whose marker is unknown or absent, answers none. One table names each id and role, read by the guards and by the projection (`pending-route-admissions.ts`):
  - `BP-EMPLOYMENT-HIRE-001`: school administrator (feature 17 D17-HIRE-001, ledger BM-070).
  - `BP-NAMED-CAPABILITY-001`: school administrator (the named permissions screen and the approvers screen, one requirement; ledger BM-139).
  The second factor, staff membership and school checks stay with each guard: the projection decides only what is shown. Hiring is admitted by that role grant, and the spec is silent on who holds the act: the supervisor's rule for a spec-silent act inside one school is a grantable capability and never a role default, so the question is with the supervisor and the guard is unchanged until it answers.
- **FR-009e (named approver duty)**: For each approver family whose approve route is catalogued under a requirement id, the person the school has named for that family at the school the session acts in MUST be answered `<requirement id>:APPROVE`, decided by the same service the approve route asks, so an ended, withdrawn or not-yet-begun nomination, or a duty the school forbids beside it, answers nothing at once. An impersonated session is answered nothing. Today there is one family, `cohort_section_link`, under `BP-ENROLMENT-SECTION-LINK-001` (feature 96 FR-013, ledger BM-147), which is PENDING REGISTRATION: it is therefore published only on a runtime that is not release-restricted and has resolved a signed staging manifest, on the portal surface, and under a signed profile only where that profile lists the row for that school, which no profile can until the row is registered. A family whose route cites a registered row is not in the table; adding one adds the rule that the row is listed first. The duty is published only by the change that brings the catalogue row citing that id, together with that row. Every id this projection publishes is cited by a catalogue row on the same tree or named, with its ledger row, in `backend/src/ux-journeys/publication-uncited-ids.json` (PROVISIONAL, ledger BM-033, BM-231; the file only shrinks).
- **FR-009f (screens of a named approver, PROVISIONAL)**: A person the acting school named for a family below MUST be answered that family's screen list operation by `GET /me/capabilities`, and nobody else: nothing for an ended or withdrawn nomination, another school, a support session or a release-restricted runtime. It is presentation only; the list route itself MUST admit that nomination (own school, own family) and publishing MUST still refuse the drafter. Families and ids (`record-screen-publication.helper.ts`): `student-achievement`, `student-certificate`, `sports-team-membership`: `learner.record.version.list`; `staff_department`: `staffing.department_membership.version.list`; `staff_subject_assignment`: `staffing.subject_assignment.version.list`; `developmental_milestone`: `institution.milestone_definition.version.list`; `analytics.participation_definition`: `analytics.participation_definition.version_list`; `security.entry_procedures`: `security.entry_procedure.draft.read`; `security.retention_policy`: `security.retention_policy.draft.read`; `security.round_assignments`: `security.round.assignment.read`; `boarding.welfare_assignments`: `boarding.welfare_assignments.history`; `boarding.placement_assignments`: `boarding.placement_assignments.history`; `employment.assignments`: `staff.hr_assignments.history` (b0101); `institution.programme`: `university.programme.draft_list` (the programme list and draft list routes admit the nomination beside `university.curriculum_rule.read`). A family is added only when its list route admits the nomination and has a catalogue operation id. Acceptance: the table-driven test over every family; the real-route programme test (admit; ended, withdrawn, other school, other tenant, other family, support session and own draft refused).
  - J090 (PROVISIONAL, b0101): a current guardian of a learner at the acting school, in their own session, is answered `boarding.diet_limit.list` (feature 06 FR-014).
  - J165: `progression.policy` maps to `progression.policy.versions.list`. The explicit school operation grant of feature 22 FR-012(c) also admits that list, never approval.
  - J115: `academic.subject_catalogue` maps to `academic.subject_catalogue.draft_list`; the stored subject read or write capability also opens the screen (STRUCT-SUBJ-005).

### The platform operator on a staging stack (FR-009b, PROVISIONAL)

PROVISIONAL (ledger BM-072): without it a bootstrap operator opens none of its own screens on a staging stack, and no school can be provisioned there.

- **FR-009b (BP-UX-SURFACE-AUTHORITY-001, INV-AUTHZ-045, staging operator)**: In a runtime that is not release-restricted and has resolved a signed staging manifest, `GET /me/capabilities` MUST answer a tenant-less principal holding a live `platform_operator` grant, on the portal surface and in the platform scope only: the operation ids that role holds in the role catalogue for which a route guard admits the grant, and the operator route operation ids the manifest admits through the requirement its route gate names. It MUST NOT answer more than those guards admit: an id whose only route takes a school grant is absent, and an id whose routes also declare a role rule is answered only when the request's authorization snapshot satisfies that rule. Nothing of the operator role enters a tenant's school scope. An impersonated session, platform or tenant, is answered no id at all: every guard behind a publishable id refuses it (the school capability guard and its subclasses, the finance collection and adjustment guards, the academic-publication admission, the role-grant commands). The locale-policy capability guard reads by the effective subject without that refusal, but is bound to a service that grants no school, so it admits nobody; binding it to a grant reader requires that refusal first.

### Approve duties in the projection (FR-009c, PROVISIONAL)

PROVISIONAL (ledger BM-072): the approval routes require `<id>:APPROVE`, and no projection ever answered it, so no approver is shown an approval action.

- **FR-009c (BP-UX-SURFACE-AUTHORITY-001, INV-AUTHZ-045, approve duties)**: `GET /me/capabilities` MUST answer `<id>:APPROVE` to a person whose live school grant's role holds that approve duty in the role catalogue, and to nobody else: on a staging stack when the signed manifest names `<id>`, and on a release runtime only when the profile selected for that school lists `<id>`, on the surfaces `<id>` is published for. Holding `<id>` gives no approve id, and with no signed input none is answered. An impersonated session is answered none (FR-009b).
### Tenant owner operations in the projection (FR-009d and FR-009e, PROVISIONAL)

PROVISIONAL (CTO ruling 2026-12-23): no line said how the portal learns that a person is the tenant owner.

- **FR-009d (owner operations)**: For a person who holds the live owner record of the session's tenant (feature 30 FR-074), `GET /me/capabilities` MUST also answer, on the portal surface, the capability ids whose holder class is the tenant owner, except `tenant.delete`, whose effect stays refused (feature 30 FR-048). Showing is never admission: each act still asserts its capability and takes its step-up. No role label enters. It answers none for an impersonated session, for an ended record and for another tenant's record.
  - On a non-restricted runtime (signed local staging manifest), these ids are published and answered.
  - On a release runtime (verified profiles), such an id is answered only through a requirement that a signed profile lists. No owner capability names one today, so a release runtime answers none.
- **FR-009e (owner screens)**: The portal MUST admit the school topology and the address and domain screens by these ids, offer each from the sidebar, and take the `TENANT_LIFECYCLE` step-up before the screen's first call, because the backend answers an owner without it as not granted. A lapsed step-up MUST be shown as a request to confirm again, never as no access. The topology screen MUST list a school with no parent group as a school, with archive and move off, as the backend refuses both for it.
- **AS-UX9d-1**: The recorded owner with no owner role label is answered the ids. An administrator who is not the owner, an owner of another tenant, an ended record and an impersonated session are answered none.
- **AS-UX9d-2**: A release runtime answers the recorded owner none of them.
- **AS-UX9e-1**: The recorded owner follows the sidebar entry, confirms the step-up and renames or archives a school. An administrator who is not the owner sees no entry and cannot open the screen.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-COMMUNITY-CAPABILITY-001`, `BP-MANUAL-SUPPORT-HANDOFF-001`, `BP-PROFILE-AC-MATRIX-001`, `BP-UX-JOURNEY-PACKAGE-001`, `BP-UX-NATIVE-TOKENS-001`, `BP-UX-STATE-MODEL-001`, `BP-UX-STATUS-CORRECTION-001`, `BP-UX-SURFACE-AUTHORITY-001`, `BP-UX-WORKFLOW-SURFACE-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- This feature is a cross-cutting control set. Its runtime enforcement lives in shared NestJS guards, error contract and capability projection (backend/src/common) and its design-time enforcement in the graph policy helper `graph-ux-journeys-policy-helper`; per-journey screens are owned by the feature that owns the journey.
- FIRST_SCHOOL_PORTAL_V1 is a DRAFT, unapproved profile: portal only, online-only, PWA off, English only, WCAG 2.2 AA; daily attendance runs in the portal as a profile-approved exception (OWNER-UX-001 Q2, LB-06-F16) and ends when the native app ships to the school.
- ADR-007 (signed release authority) is Proposed; until TRUST-R2 is signed, runtime containment is the blanket `ReleaseAdmissionGuard`, which is not per-operation admission.
- No numeric performance, data or device budget is approved; thresholds are frozen from LB-24 measurement on the named low-end Android phone and desktop (OWNER-UX-001 Q1).
- Native Flutter token and widget behaviour is specified here but the native release profile is disabled; native evidence is a later-profile obligation.
- BrightPath requires scoped accessibility conformance reports, separate availability and data-incident communication, and plain recovery statements so schools can distinguish audited coverage, incident response and evidenced recovery limits (LB-24, LB-33, OWNER-OPS-001-TARGETS).

## Edge Cases

- A list API returns 200 with an empty array because a scoped query silently failed: this is a contract violation; completeness metadata is required and absence of it renders as error, not empty.
- A response arrives after the user switched tenant or school: the view discards it and repartitions projections before rendering.
- The device reports "online" but the BFF is unreachable: the view shows reachability unknown, not connected, and does not enable repeat mutation.
- A provider accepted a request but settlement has not arrived: the state is "provider accepted, not settled"; no success tick.
- The app is killed during a pending intent and then the principal is revoked: on restart the intent is quarantined per policy, content is locked before redirect, and the user sees a revoked state, not a retry.
- A client older than the supported version calls an operation: 426-class response with an update-required action and preserved local intent.
- A route exists in ROUTE_CLASSIFICATION.md as APP or PORTAL but the operation is not admitted: the route is absent from navigation and the server denies the call.
- A token change passes visual review but alters focus-ring contrast in dark theme: the accessibility variant check fails the change.
- A support handoff is created by someone who is not a verified school staff actor: refused and audited; no data is shared.
- Two catalogue operations map to the same screen: each is gated independently; admitting one does not admit the other.

## Success Criteria

- **SC-001**: Every critical journey in FIRST_SCHOOL_PORTAL_V1 list A has a package record that passes the journey-package check (actor context, wireframes for every applicable state, measurable success/recovery criteria) before its UI task starts.
- **SC-002**: The FIRST_SCHOOL_PORTAL_V1 criterion matrix has zero empty cells: each global and journey cell is APPLIES, EVIDENCED or N/A with reason, evidence reference and approver.
- **SC-003**: State-transition tests force each applicable state of UX_SPEC section 3, including process restart and assistive technology, and assert local, provider-accepted, committed, delivered and read are never collapsed (UX-STATE-AC-001).
- **SC-004**: Runtime and deep-link tests prove disabled, revoked, wrong-tenant, wrong-school, wrong-relationship and stale-capability operations are absent or safely denied, with zero navigation entries for any non-admitted prototype (UX-NAV-AC-001).
- **SC-005**: Zero token changes land that add a WebView dependency or a shared credential storage key; the token-change gate is mutation-proved (revert, fail, restore, pass).
- **SC-006**: No community capability row exists for a graduated or guardian principal without its own consent record; zero implicit enrolments in the migration and seed audit.
- **SC-007**: Every manual-support handoff in the seeded acceptance run carries tenant, verified actor, minimum data and reconciliation status, and none changes a money, approval or custody record.
- **SC-008**: `check_specs.py` exits 0 for this feature and all 10 `ac_map` entries have a named anchor per task.

---

## Data Ownership & Isolation

The state model, side-state codes and capability projection are tenant-aware but never trust client-supplied scope. The backend uses Prisma as `service_role` (RLS bypass), so every projection and handoff query predicates tenant plus leaf school plus resource explicitly.

| Rule | Requirement |
|------|-------------|
| **Capability projection** | `GET` of the caller's operation projection derives tenant, leaf school, relationship and profile from the authenticated principal only; a role label never selects a dashboard or data scope (BLUEPRINT.md 13.3). |
| **Context switch** | A user with several assignments selects only server-authorized tenant/school context; a switch purges and repartitions projections before rendering. |
| **Prototype modules** | HR, LMS, health, finance-payment and similar prototypes answer with the disabled-operation response at the server regardless of role or entitlement. |
| **Support handoff** | A handoff is scoped to one tenant and leaf; the support actor must be a verified staff principal of that tenant (or the platform operator under the closed control-plane class); a handoff never widens scope. |
| **Community families** | Membership of a community family is a separate relationship entity with its own scope; no row is created by graduation or guardianship. |
| **Cross-scope access** | Another tenant's or leaf's handoff, package or projection is denied without disclosing existence (SEC-ERR-AC-002): a not-found-class response (404 proposed), indistinguishable from an absent object; final status and code names are fixed by BPB-API-DTO-ERRORS. |
| **Delegation** | A support actor cannot grant themselves a capability; elevated actions use the step-up ceremony (BPA-WEB-NATIVE-CREDENTIALS). |

---

## Key Entities

- **JourneyPackage** (repository/graph artifact): journey id, actor and profile context with evidence ids, wireflow reference, state matrix, success and recovery criteria, accessibility/localisation review, approvals.
- **ProfileCriterionMatrix** (repository artifact): profile id, criterion id (global or journey), applicability, evidence reference, N/A reason, approver.
- **UiOutcomeClass**: closed enum mapping response to a UI state and a safe action (current, empty, stale, pending, committed, conflicted, rejected, indeterminate, unauthorized, revoked, disabled, unsupported_version, provider_degraded).
- **CapabilityProjection**: the principal's admitted operation ids with release state and reason codes.
- **StatusRecord** (durable client intent status): intent id, catalogue operation id, age, text status, recovery action.
- **CorrectionVersion**: append-only version linking prior version, reason, actor, authority.
- **SupportHandoff** and **SupportHandoffEvent**: tenant, leaf, verified actor, minimum data reference, state, reconciliation.
- **DesignToken**: semantic token with per-surface accessible variants and no credential coupling.

---

## API Requirements

Runtime operations are NestJS with class-validator DTOs and Swagger decorators; none is ENABLED in FIRST_SCHOOL_PORTAL_V1 other than through the base platform (the capability projection is part of the discovery work LB-12). Final response-code names are fixed by BPB-API-DTO-ERRORS; the table lists the required distinct semantics.

| Method | Path | Purpose | Notes |
|--------|------|---------|-------|
| `GET` | `/me/capabilities` | Current principal's admitted operations, release state and reason codes | server-derived scope; cacheable only as a signed bounded projection; limit <= 100 per page |
| `POST` | `/support/handoffs` | Create a durable manual-support handoff | `Idempotency-Key` + `intent_id`; verified staff actor; minimum data only; rate limited |
| `GET` | `/support/handoffs` | Keyset-paged list (<= 100) of handoffs in the caller's scope | tenant + leaf predicate |
| `POST` | `/support/handoffs/{id}/reconcile` | Record that the manual work was reconciled into the authoritative record | CAS on version; cannot post money or approvals |
| `POST` | `/{aggregate}/{id}/corrections` | Pattern shared by committed high-integrity aggregates | append-only version; reason; authority; owned by each domain feature |

**Distinct outcome semantics (all with the platform error body `{statusCode, error, code, message}`):**

| Outcome | HTTP | `code` (proposed) | UI action |
|---------|------|-------------------|-----------|
| Unauthenticated | 401 | `AUTH_REQUIRED` | sign in (BFF ceremony); keep local draft |
| Authority revoked / role narrowed | 403 | `AUTHORITY_REVOKED` | lock, quarantine or purge protected content, then redirect |
| Operation disabled by profile / not admitted | 503 today from the blanket `ReleaseAdmissionGuard` (`RELEASE_AUTHORITY_UNAVAILABLE`); target 404-class `RELEASE.OPERATION.DISABLED` once per-operation admission exists (O-53-4 (decided 2026-10-09), owned by feature 53) | `RELEASE_AUTHORITY_UNAVAILABLE` / `RELEASE.OPERATION.DISABLED` | explain "not available in your plan/release", no retry |
| Unsupported client version | 426 | `CLIENT_VERSION_UNSUPPORTED` | update required; preserve local intent |
| Provider degraded | 503 | `PROVIDER_DEGRADED` | wait and reconcile; do not claim failure; no repeat of non-idempotent effect |
| Conflict | 409 | `VERSION_CONFLICT` | show both versions, domain resolver |
| Indeterminate | 202/200 with state | `OUTCOME_INDETERMINATE` | status and reconcile action |

List endpoints return completeness metadata so a failed or partial scoped read cannot be rendered as empty. Cross-scope probes get the non-disclosing not-found-class denial (SEC-ERR-AC-002). The client MUST discriminate outcomes by the registered `code`, never by HTTP status alone (503 is shared by the current release guard and provider degradation, so a status-only mapping would collapse two distinct safe actions, violating FR-006); a test maps every row above from `code` and fails when two rows share a UI action. Throttling (429 with `Retry-After`) applies to handoff creation and projection, with provisional per-actor defaults until LB-34 calibrates them: `GET /me/capabilities` 60/min, `POST /support/handoffs` 10/min and 100/day per tenant.

### Capability read in a release

PROVISIONAL (owner confirms before main). `GET /me/capabilities`, the projection of FR-009. This section adds no register row and enables nothing; the release list, the requirement register and the profile are the owner's (ledger BM-026).

- **CR-1 Catalogued** PROVISIONAL (owner confirms before main): the read is the operation `identity.self.capabilities.read`, effect-free, a principal's own read.
- **CR-2 Admission** PROVISIONAL (owner confirms before main): a release-restricted runtime refuses it until a signed manifest admits that id, and then answers only for the session's own subject and tenant; no query value selects another.
- **CR-3 Two principal classes** PROVISIONAL (owner confirms before main): a school principal is admitted in their own school scope. The tenantless platform operator stays refused in a release runtime until ADR-007 Amendment 9 is accepted and its own binding is built.
- **CR-4 Paging** PROVISIONAL (owner confirms before main): the answer states `pagination: LIVE_KEYSET`, at most 100 items in ascending operation id order, continued by the last id.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) and native (Flutter Material 3/Cupertino) share state semantics, not widgets or credentials.

- **Journey package review** is a repository/graph artifact (no runtime screen): the check fails the dependent UI task when a state, wireframe or criterion is missing.
- **Data views**: each shows loading (perceivable progress that respects reduced motion), current (scope and freshness point), empty (truthful cause and next authorized action), stale/offline (last confirmed time; nothing saved locally in the portal), error (load failure with retry, never empty), rejected (safe reason, retained intent), conflict (both versions), indeterminate (status/reconcile, no repeat button), locked/revoked (content purged before redirect), disabled (explanation without a success path), update required, provider degraded.
- **Pending work** displays text such as "Waiting to sync, on this device only" with age, loss/revocation boundary and recovery action; never a success tick. "Saved" means server committed.
- **Corrections**: committed records show "Correct with reason" (authorized actors only), producing a new version with prior state visible; no expiring undo after commit.
- **Navigation and dashboards** are projections of `GET /me/capabilities`: disabled capabilities are absent; a non-actionable explanation appears only where the approved UX needs one; cards state scope and freshness; notification previews omit sensitive grades, debt, health, safeguarding and disciplinary details.
- **Accessibility**: WCAG 2.2 AA on every enabled screen; 48 x 48 px targets; focus order and restoration after dialogs; programmatic name/role/value/state/errors and live regions; no colour-only signals; reduced motion; screen-reader and keyboard pairings recorded in the LB-24 state specs.
- **Tokens**: semantic tokens in `packages/shared/src/tokens` and `apps/flutter/lib/core/theme/brightpath_theme.dart` expose accessible light/dark/high-contrast variants; neither surface imports the other's components or storage.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Most of this feature is design-time (repository) data. Runtime persistence is limited to the support handoff and correction-version patterns.

Migration `supabase/migrations/YYYYMMDDHHMMSS_support_handoffs.sql` (reversible; RLS on; `tenant_id` and leaf `organization_id` on every row):

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `support_handoffs` | `id`, `tenant_id`, `organization_id`, `opened_by` (verified principal), `subject_ref` (opaque), `minimum_data_ref`, `state` (`OPEN`/`IN_PROGRESS`/`RECONCILED`/`CLOSED`), `intent_id`, `version`, `opened_at` | unique (`tenant_id`, `intent_id`); composite FK to same-tenant leaf; no free-text PII column |
| `support_handoff_events` | `handoff_id`, `from_state`, `to_state`, `actor_id`, `occurred_at`, `reason` | append-only |

Client-side durable intent status (native Drift/SQLite; portal holds none in V1) stores `intent_id`, `catalogue_operation_id`, status text key, age and recovery action, never credentials and never arbitrary HTTP bodies. The correction-version pattern (`<aggregate>_versions` with `prior_version_id`, `reason`, `actor_id`, `authority`) is created by each owning domain feature using this contract.

---

## Security, Privacy & Offline

**Threats.** UI/route inventories mistaken for authority; deep-link and cached-screen bypass; prototype modules reachable by role label; success rendered for unsettled work; token or design-system changes that couple credential storage or add a WebView; community auto-enrolment exposing contacts; support handoffs used to bypass tenant or money approval; error mapping that leaks existence.

**PII and data classes.** Handoffs hold opaque subject references and minimum data only; status records hold no PII; capability projections carry operation ids and reason codes only. Audit facts record denials with opaque ids.

**Audit events.** `ui.surface.denied`, `support.handoff.created`, `support.handoff.reconciled`, `correction.versioned`, `profile.matrix.cell.changed`.

**Offline.** The portal in FIRST_SCHOOL_PORTAL_V1 is online-only: no business data in IndexedDB/localStorage, no caching or intercepting service worker (only the retirement worker, LB-18 and J-C23), lost connectivity shows an explicit offline state and saves nothing. Native keeps durable intent status only for allowlisted typed operations (Drift/SQLite) with explicit conflict/indeterminate states and custody-aware quarantine or purge; arbitrary HTTP mutations are never queued. Offline human work (manual support) records minimum identity and reconciles once when service returns.

**Credentials.** Tokens never share storage; the portal uses the opaque HttpOnly BFF session (ADR-005) and Flutter uses the native Bearer flow; a seeded token canary must not appear in any design-token, screen or log artifact.

---

## Non-Functional Requirements

- **Performance.** No numeric latency, launch or data budget is approved yet (UX_SPEC section 9; OWNER-UX-001 Q1): thresholds are frozen from measurement, not from this draft. Measurement targets are the named low-end Android phone (Android Go class, at most 3 GB RAM, bought by 2026-11-06) over a profile no better than Lighthouse Slow 4G (about 1.6 Mbps, 150 ms round trip), and current Chrome/Edge on Windows 10/11 laptops. Until frozen, each acceptance run records the measured p95 of its operations as evidence; list endpoints are keyset paginated at 100 rows or fewer.
- **Scale.** Capacity-planning limits of the first profile are 1 tenant, 1 school, up to 1,500 enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); designs must not preclude group tenants with several sibling leaf schools (ADR-006) or the 54-country reach objective, and isolation is proved with two tenants and two sibling leaves.
- **Availability and RPO/RTO.** Online-only portal; the recovery point is every acknowledged server commit; unsaved device input is lost and the UI says so. This feature claims no RPO/RTO figure of its own and inherits the platform backup and restore evidence (LB-32).
- **Localisation.** English-only UI in release 1; school-local dates use the configured IANA timezone and calendar semantics (BP-GLOBAL-AC-006); money is exact minor units with an explicit currency; long, multi-part and non-Western names must not corrupt identity (UX-LOCALE-AC-001).
- **Accessibility.** WCAG 2.2 AA on every enabled screen, 48 x 48 px minimum targets, keyboard and screen-reader operability, state never conveyed by colour alone (BP-GLOBAL-AC-008).
- **Retention.** Retention periods are legal values supplied by counsel (LB-08); this specification fixes no period.
- **Feature-specific.** The capability projection is computed per request from signed profile state and live grants; a bounded signed projection MAY be cached only for the period the release profile states and is purged on logout, tenant/school switch, revocation and retention expiry. Status text must remain readable at 200% text scale without clipped actions.
- **Evidence.** Each journey records task-time, error and byte measurements on the named representative device and network; thresholds are frozen after measurement and a threshold mutation must make the gate fail (UX-BUDGET-AC-001).
- **Accessibility conformance report.** A dated, scoped WCAG 2.2 AA report naming the audited artifact digest, method, sample and per-criterion status is produced for the enabled screens; changes after the audit date are not covered (LB-24, OWNER-UX-001).

---

## Observability & Operations

- **Logs.** Structured and redacted: requestId, method, route template, status code, duration, release SHA and opaque tenantId/userId only (LB-26). No emails, IPs, tokens, free text, amounts or protected identifiers in log lines, error reports or metric labels; stable error codes replace raw exception text.
- **Audit.** Every protected mutation writes its audit fact in the same transaction (BP-AUDIT-WRITE-001); denial events are logged with opaque identifiers.
- **Telemetry limits.** Product analytics and session replay are off (LB-26); backend error diagnostics only after the seeded-canary scrub test passes; no browser telemetry provider.
- **Alerts and SLO impact.** Alert thresholds are owner values from OPS-ALERTING-001; this feature adds the named signals below to that list and no SLO of its own.
- **Signals.** `unadmitted_ui_capability_exposure`, `surface_operation_mismatch`, `hidden_pending_state`, `ambiguous_error_mapping`, `inaccessible_token_variant`, `foreign_credential_usage`, `unreconciled_handoff_age`, `scope_refusal` (each an opaque counter; no PII).
- **Dashboards and runbook.** A critical-journey synthetic run on the exact production artifact after deploy; runbook entries: (1) remove an unadmitted affordance and deny at the server; (2) revert a token or adapter change and revalidate surfaces; (3) reassign an aged handoff to the authorized support owner and reconcile once; (4) invalidate only profile claims that depend on a stale matrix cell.
- **Support tooling.** The manual-support path is a rehearsed runbook; no product operation is added for incident management in V1 (BP-INCIDENT-MANAGE-001 stays a manual runbook).

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| List load fails | error response / missing completeness metadata | error state with retry, never empty | retry; if persistent, support handoff with the request id |
| Network loss | request error | explicit offline state; nothing saved locally (portal) | retry online; unsaved input is lost and the UI says so |
| Lost response on a mutation | timeout with unknown outcome | indeterminate status with reconcile action, no repeat button | replay with the same `intent_id`; server returns original result |
| Duplicate request | idempotency key hit | original result returned | no second effect |
| Concurrent edit | 409 version conflict | both versions shown | domain resolver or correction |
| Revoked access mid-flow | next protected boundary denies | content locked or purged before redirect | re-authorize; policy-required unsynced work is preserved/quarantined, not deleted silently |
| Profile-disabled operation reached by deep link | server denial | "not available" screen, no success path | none; operator may admit via signed profile |
| Unsupported client version | 426 | update required, local intent preserved | update, then reconcile |
| Provider degraded or outage | provider health signal | "pending, awaiting provider" never "failed" | reconcile on recovery; no second charge |
| Process death with pending intent | restart restore | intent listed with text status and age | continue or discard with reason |
| Token change breaks accessibility | variant check | n/a (blocked before merge) | revert token change |
| Handoff stuck | `unreconciled_handoff_age` | support sees age badge | reassign to authorized owner; reconcile once |

---

## Rollout, Migration & Feature Flags

- **Release gating.** Every operation of this feature is classified in the operation catalogue and is absent from the ENABLED set of FIRST_SCHOOL_PORTAL_V1 unless the Release Status section says otherwise; an unadmitted operation answers through `ReleaseAdmissionGuard` and has no routable success path, navigation entry, job or deep link (BP-RELEASE-AC-001, ADR-007).
- **Migration order.** Expand (add tables/columns/constraints, RLS on) then backfill then contract, each step reversible; the contract step ships only after a revert-fail-restore-pass mutation proof of the new constraint. Generated OpenAPI, TypeScript and Dart projections are regenerated only through the pinned scripts and the whole diff reviewed.
- **Kill switch and rollback.** A per-capability flag fails closed (off means absent, not hidden); rollback disables the flag, leaves expanded schema in place and replays nothing; no data is deleted by rollback.
- **Profile row.** This feature has no operation of its own in list A; it governs how list A operations are presented. The criterion matrix and the profile approval (PROFILE-R1 by 2026-11-06, PROFILE-R2 by 2026-11-20) are the gate.
- **Order.** (1) policy helper and graph checks, (2) shared error codes and capability projection in the contract, (3) portal state components using the codes, (4) retire the legacy offline queue and stale service worker (LB-18) so the portal cannot misreport queued writes, (5) support handoff tables and endpoints (after the owner confirms the manual-support runbook), (6) native status persistence in a later profile.
- **Data import.** None.
- **Flag.** Presentation is derived from the signed profile (ADR-007 once accepted); there is no client-side feature flag that can admit an operation.

---

## Dependencies, Risks & Open Questions

- **Upstream.** BPA-UX-ACCESSIBILITY, BPA-SURFACE-CONTRACTS, BPA-OFFLINE-BOUNDARIES, BPA-COUNTRY-PROFILES, BPB-API-DTO-ERRORS (code names), ADR-007 acceptance (TRUST-R2 by 2026-11-16).
- **Downstream.** Every journey feature (attendance, grades, finance, alumni, HR) consumes the state model and the surface-authority rule.
- **Risks.** (1) The state model is applied inconsistently across screens (mitigation: shared components plus the UX-STATE-AC-001 suite); (2) the legacy portal offline queue replays Bearer-token requests and can render pending as saved (mitigation: LB-18 removal before activation); (3) the portal still persists a Supabase browser session, a documented release blocker (see BPA-WEB-NATIVE-CREDENTIALS); (4) "manual" fallbacks become shadow systems (mitigation: owned runbook, durable handoff, reconciliation); (5) matrix cells go stale after code changes (mitigation: dependent-claim invalidation only).
- **Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (a) Exact screen-reader pairings: owner of LB-24 evidence, before the 2026-11-28 staging candidate; (b) named low-end Android phone SKU: owner, bought by 2026-11-06 per OWNER-UX-001 Q1; (c) final error-code names: BPB-API-DTO-ERRORS; (d) whether a status page is needed: owner, undecided. (e) **Moved to feature 53 as O-53-4 (decided 2026-10-09) (former O-41-1; one owner for one decision):** the final HTTP status of a profile-disabled operation once per-operation admission replaces the blanket guard. Recommended default: 404-class non-disclosing `RELEASE.OPERATION.DISABLED` for unadmitted operations (knowing a URL reveals nothing, BP-RELEASE-AC-001) and 503 only for a release-authority outage; owner: BPB-API-DTO-ERRORS with the ADR-007 lane, before TRUST-R2 (2026-11-16).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **O-57-6** (DECIDED). Who anchors the client halves of STATUS-UX, STORAGE-ARCHITECTURE, FOREGROUND-RECOVERY, DOCUMENT-CUSTODY and the service-worker policy BP-BLUEPRINT-0674? **Decided value:** Assign by surface, not by widening feature 57: STATUS-UX client half to feature 41 (UX journeys); STORAGE-ARCHITECTURE, FOREGROUND-RECOVERY and DOCUMENT-CUSTODY native halves to feature 25 (native offline journeys); BP-BLUEPRINT-0674 service-worker policy to feature 27 (offline boundaries). Each owning spec adds the anchors in its next D1 edit; until then those criteria stay unverified and no native profile can cite them.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-11** (DECIDED). Error/identifier registry freeze and final typed code names (25 Q1, 41 c, 51 Q1, 54 Q2, 55 Q3, 56 Q2, 94 Q2). **Decided value:** Freeze the LB-11 registry skeleton at TRUST-R1 (2026-10-30) for list A operations: one registry in backend/src/common/errors/error-codes.ts, DOMAIN.CATEGORY.SPECIFIC names, statuses only from ERROR_STATUS_MAP, VALIDATION.FIELD_REQUIRED and VALIDATION.FIELD_INVALID reused, each entry with retryability and a reconcile instruction. Every SCREAMING_SNAKE or two-part code in a feature spec is a working label that feature 53 registers in that form when the operation is admitted; WORKFLOW.* codes (94) join the same registry, not a second one. Envelope field names follow API_DESIGN_SPEC identifiers (catalogue_operation_id, intent_id, request_id, idempotency_key, effect_id). Generated TypeScript and Dart projections are the only client source.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-UX-001-DEVICE** (OWNER-ONLY). Which named low-end Android phone (11, 40 Q1, 41 b, 69). **Decided value:** Owner purchase: a new Android phone sold in the school's country, at most 3 GB RAM, bought by 2026-11-06 (provisional by 2026-10-30), with full specification recorded with the LB-24 results; if the principal names staff phones, the lowest-spec of the top three. Stays open, owner-only.
- **O-41-1** (DECIDED). Exact screen-reader pairings for LB-24 evidence. **Decided value:** NVDA with current Chrome on Windows 10/11 and TalkBack with Chrome on the named Android phone, plus keyboard-only on desktop; recorded per enabled screen before the 2026-11-28 staging candidate.
- **O-41-2** (DECIDED). Is a status page needed? **Decided value:** No public status page in release 1; incidents are communicated directly to the single school (SEV1 told within 30 minutes) per OWNER-OPS-001-ONCALL. Revisit at the end of the first observation month.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **O-97-1** (DECIDED). Which feature owns an executable copy scan for outcome/efficacy/adoption/time-saving claims (BP-TRUTH-001)? **Decided value:** Extend the gate [21] public-claims vocabulary (INV-TRUTH-028, apps/marketing/src/lib/public-claims.ts) with outcome, efficacy, adoption and time-saving terms for marketing; feature 41 owns the same scan over portal copy. The clause edit lands with the change (gate [41] requires a citing clause).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Pyramid.** Unit (Jest for backend helpers, services and DTOs; Vitest for portal components), integration against real PostgreSQL (the canonical backend battery runs in Docker: check `docker info` first, because a dead daemon makes the run exit 0 with an empty log, a false green), contract (OpenAPI regenerated with `cd backend && npm run swagger:export`; the `openapi-freshness` CI gate fails pull requests that change controllers or DTOs without regeneration; TypeScript and Dart projections regenerate only through the pinned scripts), end-to-end (Playwright, chromium, `apps/portal/e2e`) and device (Flutter `integration_test`) only for surfaces the profile enables, load/performance against the LB-33 and LB-34 calibration rather than invented thresholds, and security (authorization, IDOR, tenant and sibling-leaf isolation negative cases).
- **Canonical gates.** `node scripts/canonical-backend-verification.mjs run`, followed immediately before reporting by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the tsc gate (ts-jest is transpile-only, so unit tests alone do not catch type errors that break the deploy build); lint 0/0; `pnpm --filter @brightpath/portal test` for portal rows; `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true` for Dart rows.
- **Mutation proof.** Every new guard, constraint or filter is proved by revert, watch the named anchor fail, restore, watch it pass; that proof is the conformance proof for the clause (SDD loop VERIFY).
- **Size caps.** Backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200 (specs exempt); over the cap, extract a `-helper.ts`.
- **Unit and contract.** `graph-ux-journeys-policy-helper.spec.ts` proves each pure check (package completeness, matrix completeness, UI outcome classification, surface admission, token-change safety, handoff validity) with positive and negative fixtures; `controller-contract-invariants.spec.ts` proves every controller operation is classified and has a validated DTO; `filters/http-exception.filter.spec.ts` proves the distinct side-state codes; `guards/release-admission.guard.spec.ts` proves non-admitted operations are denied for every role label.
- **Portal (Vitest) and component tests.** One shared state-component suite forces each UX_SPEC section 3 state, including error-vs-empty, pending-vs-committed, conflict and indeterminate after reload, with axe checks; deep-link tests for each non-admitted prototype route.
- **End-to-end (Playwright, chromium).** Critical-journey synthetic on the exact production artifact; offline and lost-connection path shows the explicit offline state and persists no business data; service-worker retirement test (fresh profile registers none, an old registration is removed within one visit).
- **Device.** Native `DEVICE-CASE` tests for process-death restoration and TalkBack/VoiceOver are a later-profile obligation; recorded as N/A candidates with receipts for the portal-only profile.
- **Mutation proof.** Each check is mutation-proved: delete a state from a package, drop a matrix cell, map a 503 to empty, add a WebView dependency to a token change.

---

## DevSecOps & Supply Chain

- **Standards mapping.** OWASP ASVS (V4 access control, V8 data protection, V13 API) and OWASP API Security Top 10 (API1 object-level authorization, API3 property-level authorization, API5 function-level authorization, API6 sensitive business flows) are mapped per operation in the STRIDE table below.
- **Static analysis.** Semgrep invariants in `.claude/semgrep/brightpath-invariants.yml` run as a ratchet (`scripts/semgrep-invariants-ratchet.sh`; `.semgrep-baseline` may never grow); new invariant checks are added there rather than as one-off scripts; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed.
- **Secrets.** Never in code, fixtures or logs; provider keys live only in the matching secret store with rotation owned by OPS-KEYS-001; supabase-js write results (`{ error }`, never thrown) are checked wherever loss would leave money, auth or entitlement state inconsistent.
- **Dependencies.** No new runtime dependency is planned unless stated below; any addition needs licence review, maintenance status, CVE policy (Dependabot monthly, at most 2), lockfile update and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`).
- **Least privilege.** Prisma connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS is enabled on every new table as independent defence; clients make no direct Supabase business calls.
| Threat (STRIDE) | Surface | Control | Test |
|-----------------|---------|---------|------|
| Spoofing a capability | navigation, deep link | server admission by signed profile and live grants | deep-link denial per prototype |
| Tampering with state display | views | one state model, distinct codes | forced-state suite |
| Repudiation | corrections, handoffs | versioned corrections with actor/reason; handoff events | audit presence |
| Information disclosure | error mapping, notifications | 404 across scope; notification previews omit sensitive data | preview redaction test |
| Denial of service | projection, handoff create | throttling, bounded pages | throttle test |
| Elevation of privilege | role labels, prototype modules | capability not label; ReleaseAdmission containment | generic admin cannot reach HR/LMS/health |

Supply chain: no new dependency; token and theme packages stay credential-free (a seeded token canary must never appear in theme artifacts); the Semgrep rule set gains one invariant forbidding WebView packages in `apps/flutter` and forbidding storage-key sharing between portal and native adapters.

---

## Code Quality & Consistency

- **Layering.** controller (<= 150 lines) -> service (<= 200 lines) -> helper (`-helper.ts`, uncapped); DTOs validated with class-validator and documented with Swagger decorators; one error envelope with registered error codes; no raw exception text returned to clients.
- **Generated code.** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Consistency.** Server-clock instants are `timestamptz`; school-local dates use the verified column type of the CORRECT model (`@db.Date` versus `@db.Timestamptz`); `@db.Decimal` serializes to a JSON string so money DTOs use the exact-money string type; every list is paginated at 100 or fewer.
- **Reuse.** `ReleaseAdmissionGuard` and `release-authority-probe.decorator.ts`, `filters/http-exception.filter.ts`, `errors/error-codes.ts`, `interceptors/idempotency.interceptor.ts`, `interceptors/response.interceptor.ts`, `complete-read.helper.ts` (a set is read completely or fails loudly, INV-TRUTH-004/006: the backend half of "load failure is not empty"), `controller-contract-invariants.spec.ts`; portal shared state components under `apps/portal/src/components` (extend, do not fork); tokens in `packages/shared/src/tokens` and `apps/flutter/lib/core/theme/brightpath_theme.dart`.
- **New files.** `backend/src/common/graph-ux-journeys-policy-helper.ts` (pure functions, no I/O), its spec, and the acceptance spec `graph-ux-journeys-acceptance.spec.ts`.
- **Consistency.** All side-state codes live in `errors/error-codes.ts`; screens never invent their own strings for the same state; no screen decides authority.

---

## UX Content, Design System & Accessibility

- **State copy.** "Could not load. Try again." (error, never "No records"); "Waiting to sync, on this device only" (pending); "Saved" only after server commit; "This was already saved. Here is the original result." (duplicate); "Someone else changed this. Review both versions." (conflict); "We are checking whether this went through. Do not send it again." (indeterminate); "You no longer have access to this. Your unsent work is kept safely." (revoked); "This is not available in your school's release." (disabled); "Update the app to continue. Your work is kept." (unsupported version); "Waiting for the provider. We will update this when it answers." (degraded).
- **Design system.** MUI v7 components and `sx`/`styled()` only on web; Material 3/Cupertino on native; semantic tokens (surface, on-surface, success, warning, error, info, focus) with light, dark and high-contrast variants.
- **Accessibility.** Status uses text plus icon plus programmatic role; live regions announce material changes once; no five-second-only controls; reduced-motion respected; WCAG 2.2 AA with the keyboard and screen-reader matrix named in LB-24 (current Chrome/Edge on Windows 10/11, named low-end Android with Chrome); touch targets >= 48 px.
- **Localisation and RTL.** English only in release 1; message formatting externalized with plural/gender support; logical CSS properties; numeric, money and mixed-direction identifiers tested in fixtures.
- **Low bandwidth.** Content-hashed long-cache static assets; no service worker; no polling by default.

---

## Compliance & Data Governance

- **Data classes.** State and status records hold no PII; handoffs hold opaque references and minimum data; capability projections hold operation ids; audit facts hold opaque ids.
- **Lawful basis and consent.** Community families require their own purpose consent and lawful basis (LB-08); manual support processes the minimum necessary under the school's controller role.
- **Retention.** Handoff and correction retention follow the counsel schedule (LB-08); local intent status is purged per the revocation/retention policy.
- **Subject access.** Handled manually through the school in V1; no operation added.
- **Cross-border and processors.** No new processor.
- **Audit trail.** Denials, handoffs, corrections and matrix changes are audited with opaque ids; the matrix itself is versioned in the repository with approver identity.

---

## Documentation & Support

- Contributor guide "Writing a journey package" (template, required states, how to cite UX-JOURNEY-AC-001) and "Adding a screen" (capability projection, state components).
- Runbook entries for the signals listed under Observability; support runbook for manual handoff (verified actor, minimum data, reconciliation).
- ROUTE_CLASSIFICATION.md annotated (via the governed edit) so inventory rows are explicitly non-authoritative; UX_SPEC cross-links to this feature; release notes per manifest revision with dates.
- Accessibility Conformance Report (dated, scoped to the audited artifact digest) shared with the school under the agreement.

---

## Blueprint Reconciliation

**Spans.** BLUEPRINT.md section 12.9 (community and manual support), 12.10 (profile acceptance matrix), 13.1 to 13.4 and 13.10 (evidence, surfaces, capability-driven IA, state model, conformance). Candidates BP-CAND-0353, 0354, 0355, 0357, 0358, 0359, 0362, 0363, 0364, 0365 (spans BP-SPAN-0553, 0554, 0556, 0560, 0562, 0567, 0571, 0573, 0574, 0575; all ACCEPTED in `BLUEPRINT_RECONCILIATION.json`). Decisions: `DECISION::<requirement id>` for each requirement (APPROVED_REQUIREMENT).

| # | Contradiction or tension | Resolution |
|---|--------------------------|------------|
| 1 | CLAUDE.md and ROUTE_CLASSIFICATION.md route daily attendance to the native app; FIRST_SCHOOL_PORTAL_V1 section 4 runs it in the portal. | RESOLVED by owner decisions OWNER-UX-001 Q2 and LB-06-F16: an explicit profile-approved exception, online-only, ends when the native app ships; ROUTE_CLASSIFICATION is annotated in the governed edit (PENDING-BOUND-EDITS). |
| 2 | BLUEPRINT.md 13.3 says prototype screens exist in checked-in source; the dated route inventory could read as availability. | RESOLVED by BP-UX-SURFACE-AUTHORITY-001 and BP-UX-WORKFLOW-SURFACE-001: inventory is not authority; server denies. |
| 3 | UX_SPEC section 3 lists 17 states; BLUEPRINT.md 13.4 lists a shorter arrow chain. | RESOLVED: the UX_SPEC list is the superset; the chain is its normative skeleton (candidate BP-CAND-0363 span note). |
| 4 | UX_SPEC section 9 approves no numeric budget; OWNER-UX-001 Q1 requires a named phone and Slow 4G profile. | RESOLVED: thresholds frozen from LB-24 measurement; nothing numeric asserted here. |
| 5 | OWNER-UX-001 Q1 says "no service worker"; LB-18 retires an installed worker. | RESOLVED by J-C23: only a self-unregistering retirement worker that caches nothing. |
| 6 | BLUEPRINT.md 13.2 describes the native "refresh-only-custody" Bearer flow; CLAUDE.md says the exact safe at-rest representation is a pending threat-model/ADR decision and the native profile is disabled. | OPEN under owner decision `OWNER-NATIVE-SECURITY-001` (secure storage, key custody and compromise recovery; not itemized in OWNER_DECISIONS_2026-10-07 because the first cohort is portal-only, D3.6): native credential custody ADR and threat model (feature BPA-NATIVE-SESSION-CUSTODY, proposed NEW-CLAUSE INV-SEC-022; see feature-42-web-native-credentials.md). The native release profile and every native token/credential claim stay disabled until the ADR is accepted. |
| 7 | BLUEPRINT.md 12.9 treats community/alumni/events as optional capabilities; the profile disables all of them. | RESOLVED: LB-04 (staff-only cohort) and LB-07-COMMS keep them off; community authority is enforced by separate consent in the alumni features. |
| 8 | BLUEPRINT.md 13.4/13.10 forbids an expiring five-second-only undo for a committed high-integrity change; UX_SPEC section 4 step 4 and 7 mention "reversible before commit" and a "timed UI undo". | RESOLVED (no real conflict once read together): UX_SPEC step 7 already says a timed undo never rewrites a committed record; timed undo exists only before commit, and after commit the only path is an authorized, reasoned, versioned correction (BP-UX-STATUS-CORRECTION-001). |

---

## Acceptance Criteria (Gherkin)

### US-41.1 — A journey package gates UI implementation

#### Scenario: An incomplete journey package cannot authorize UI implementation (AC BP-UX-JOURNEY-PACKAGE-AC-001; requirement BP-UX-JOURNEY-PACKAGE-001)
*   **Given** a journey package for an proposed-ENABLED list-A journey
*   **When** it lacks actor context, a wireframe, a degraded, error or indeterminate state, or a measurable success or recovery criterion
*   **Then** the package check refuses and names every missing element
*   **And** the dependent UI implementation task stays blocked and the design is reopened
*   **And** a generated wireframe alone is rejected as evidence
*   **And** a complete package lets a fresh-context reviewer finish the outcome and distinguish every failure state (UX-JOURNEY-AC-001)

---

### US-41.2 — Every release profile has an exact criterion matrix

#### Scenario: Missing matrix cell or blanket N/A blocks acceptance (AC BP-PROFILE-AC-MATRIX-AC-001; requirement BP-PROFILE-AC-MATRIX-001)
*   **Given** the FIRST_SCHOOL_PORTAL_V1 criterion matrix with global cells BP-GLOBAL-AC-001 to 013 and every list A journey cell
*   **When** one cell is removed, one cell is marked N/A without reason or approver, or a named script, device, provider, privacy or recovery scenario has no retained evidence
*   **Then** the matrix check fails and names the exact cell
*   **And** an applicable exclusion without a real reason and approver is rejected
*   **And** only the dependent profile claim is invalidated and the missing proof is scheduled
*   **And** a complete matrix passes

---

### US-41.3 — Data views show truthful local, authoritative and recovery states

#### Scenario: Load failure is not empty and pending is not committed (AC BP-UX-STATE-MODEL-AC-001; requirement BP-UX-STATE-MODEL-001)
*   **Given** a data view with a list endpoint and a mutation that supports local intent
*   **When** the list call fails, a mutation is saved only on the device, and a conflict or indeterminate result is returned then the page is reloaded
*   **Then** the view shows an error state with retry and never "No records"
*   **And** the pending item shows text such as "Waiting to sync, on this device only" and no success tick
*   **And** the conflict or indeterminate state shows its own recovery and survives the reload
*   **And** saved means server committed

#### Scenario: Side states render distinct safe actions (AC BP-UX-STATE-MODEL-AC-002; requirement BP-UX-STATE-MODEL-001)
*   **Given** responses for unauthorized, revoked, disabled-by-profile, unsupported-version and provider-degraded outcomes
*   **When** each is rendered, and a provider acceptance, push notification or interface-online signal is received
*   **Then** each side state shows a different safe action (sign in, lock then redirect, unavailable, update required, wait and reconcile)
*   **And** provider acceptance is not shown as settled or delivered, push is not shown as read, interface-online is not shown as reachable
*   **And** dangerous retry is stopped and the domain-specific recovery is offered
*   **And** signal `ambiguous error mapping` stays at zero

---

### US-41.4 — Status survives process death and committed records are corrected, not undone

#### Scenario: Durable intent survives process death and committed corrections are versioned (AC BP-UX-STATUS-CORRECTION-AC-001; requirement BP-UX-STATUS-CORRECTION-001)
*   **Given** a promised durable intent exists and a high-integrity record is committed
*   **When** the process dies and restarts
*   **And** five seconds pass after commit and an authorized actor opens the record
*   **Then** the intent is restored with text and semantic status, age and recovery action, without an announcement flood
*   **And** the record offers an authorized, reasoned, versioned correction beyond the timer
*   **And** the correction appends a version, retains the prior state and does not rewrite the committed record
*   **And** hidden pending state is never silent

---

### US-41.5 — Surfaces show only admitted workflows and no inventory creates authority

#### Scenario: Inventory, generated types and prototypes grant no authority (AC BP-UX-SURFACE-AUTHORITY-AC-001; requirement BP-UX-SURFACE-AUTHORITY-001)
*   **Given** a route classification row, a generated type and a prototype dashboard for an operation that is not admitted
*   **When** a principal navigates directly, opens a deep link or replays a cached screen
*   **Then** the operation is not discoverable and the server denies it at the NestJS boundary
*   **And** only the exact admitted surface and credential contract applies, including to direct navigation
*   **And** the affordance is removed and the server rejects regardless of role label
*   **And** signal `unadmitted UI capability exposure` stays at zero

#### Scenario: Only admitted workflows appear and prototypes stay disabled (AC BP-UX-WORKFLOW-SURFACE-AC-001; requirement BP-UX-WORKFLOW-SURFACE-001)
*   **Given** an admitted portal setup/report workflow, an admitted native daily operation and existing health, LMS and HR prototypes
*   **When** a user with a generic admin role browses navigation and requests each prototype route and API
*   **Then** admitted portal and native workflows appear on their own surfaces only
*   **And** the health, LMS and HR prototypes are absent from navigation and denied at every authoritative data and effect path
*   **And** no generic role enables them
*   **And** compiled admitted code remains in audit scope despite containment

---

### US-41.6 — Shared design tokens never share credentials or widgets

#### Scenario: A shared token change keeps native semantics and credentials separate (AC BP-UX-NATIVE-TOKENS-AC-001; requirement BP-UX-NATIVE-TOKENS-001)
*   **Given** a change to a shared colour or spacing token
*   **When** the change also adds a WebView dependency, a shared browser/native storage key, or an inaccessible dark-theme variant
*   **Then** the token-change gate fails each of the three cases
*   **And** a pure semantic token change preserves MUI v7 behaviour on web and Flutter Material 3/Cupertino behaviour on native
*   **And** reverting the offending change restores a passing gate
*   **And** a seeded credential canary never appears in token or theme artifacts

---

### US-41.7 — Community participation and manual support grant no hidden authority

#### Scenario: Graduation or guardianship enrols nobody in a directory (AC BP-COMMUNITY-CAPABILITY-AC-001; requirement BP-COMMUNITY-CAPABILITY-001)
*   **Given** an adult learner graduates and a parent holds a guardian link
*   **And** no alumni or PTA consent record exists for either person
*   **When** I list the alumni/PTA directory, the fundraising audience and the mentoring pool, and I request a phone number through any search or export
*   **Then** neither person appears in a public directory and no number is exposed
*   **And** fundraising, mentoring and recognition each return "no current consent" until a separate consent and resource authority exist
*   **And** no caller can address "all parents" or any implicit audience through these capabilities
*   **And** withdrawing a later consent takes effect at the next boundary
*   **And** signal `Monitor implicit enrollment/publication` stays at zero

#### Scenario: Manual support cannot bypass tenant, money or custody (AC BP-MANUAL-SUPPORT-HANDOFF-AC-001; requirement BP-MANUAL-SUPPORT-HANDOFF-001)
*   **Given** a verified school staff actor in tenant A
*   **And** a parent phones about a payment while the system is unreachable
*   **When** staff record the minimum identity on a paper form and later create the support handoff
*   **And** a handoff is attempted by an unverified actor, for tenant B data, or to post money
*   **Then** the handoff cites tenant, leaf, verified actor and minimum data and reconciles exactly once when service returns
*   **And** the unverified, cross-tenant and money-posting attempts are refused and audited without echoing identifiers
*   **And** no approval or custody record is created by the handoff
*   **And** unreconciled handoff age is observable

---

## Test Coverage Map

One row per `ac_map` entry of every graph task, in `ac_map` order; the same rows are in `features/anchors/BPA-UX-JOURNEYS.json`. D1 rows are specification-trace anchors. D2 to D5 anchors name cases to be authored in the listed spec file unless a case of that name already exists; no row claims present coverage. The declared write scope of every D2 to D5 task of this feature is `backend/src` only, so the portal state-component suite, deep-link tests and native device tests named under Testing Strategy are obligations of the journey features that own each screen and are not anchored in this file; the rows here prove the backend halves (completeness, distinct codes, admission, idempotency, policy helper). Files outside a task's declared write paths are listed in `new_paths` of the anchors file and join that task's write scope.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Graduation or guardianship enrols nobody in a directory | PRODUCT-D1-BPA-UX-JOURNEYS | BP-COMMUNITY-CAPABILITY-001 | BP-COMMUNITY-CAPABILITY-AC-001 | `SPEC-CASE requirement-trace` |
| Manual support cannot bypass tenant, money or custody | PRODUCT-D1-BPA-UX-JOURNEYS | BP-MANUAL-SUPPORT-HANDOFF-001 | BP-MANUAL-SUPPORT-HANDOFF-AC-001 | `SPEC-CASE requirement-trace` |
| Missing matrix cell or blanket N/A blocks acceptance | PRODUCT-D1-BPA-UX-JOURNEYS | BP-PROFILE-AC-MATRIX-001 | BP-PROFILE-AC-MATRIX-AC-001 | `SPEC-CASE requirement-trace` |
| An incomplete journey package cannot authorize UI implementation | PRODUCT-D1-BPA-UX-JOURNEYS | BP-UX-JOURNEY-PACKAGE-001 | BP-UX-JOURNEY-PACKAGE-AC-001 | `SPEC-CASE requirement-trace` |
| A shared token change keeps native semantics and credentials separate | PRODUCT-D1-BPA-UX-JOURNEYS | BP-UX-NATIVE-TOKENS-001 | BP-UX-NATIVE-TOKENS-AC-001 | `SPEC-CASE requirement-trace` |
| Load failure is not empty and pending is not committed | PRODUCT-D1-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-001 | `SPEC-CASE requirement-trace` |
| Side states render distinct safe actions | PRODUCT-D1-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-002 | `SPEC-CASE requirement-trace` |
| Durable intent survives process death and committed corrections are versioned | PRODUCT-D1-BPA-UX-JOURNEYS | BP-UX-STATUS-CORRECTION-001 | BP-UX-STATUS-CORRECTION-AC-001 | `SPEC-CASE requirement-trace` |
| Inventory, generated types and prototypes grant no authority | PRODUCT-D1-BPA-UX-JOURNEYS | BP-UX-SURFACE-AUTHORITY-001 | BP-UX-SURFACE-AUTHORITY-AC-001 | `SPEC-CASE requirement-trace` |
| Only admitted workflows appear and prototypes stay disabled | PRODUCT-D1-BPA-UX-JOURNEYS | BP-UX-WORKFLOW-SURFACE-001 | BP-UX-WORKFLOW-SURFACE-AC-001 | `SPEC-CASE requirement-trace` |
| Graduation or guardianship enrols nobody in a directory | PRODUCT-D2-BPA-UX-JOURNEYS | BP-COMMUNITY-CAPABILITY-001 | BP-COMMUNITY-CAPABILITY-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-COMMUNITY-CAPABILITY-AC-001 Graduation or guardianship enrols nobody in a directory` |
| Manual support cannot bypass tenant, money or custody | PRODUCT-D2-BPA-UX-JOURNEYS | BP-MANUAL-SUPPORT-HANDOFF-001 | BP-MANUAL-SUPPORT-HANDOFF-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-MANUAL-SUPPORT-HANDOFF-AC-001 Manual support cannot bypass tenant, money or custody` |
| Missing matrix cell or blanket N/A blocks acceptance | PRODUCT-D2-BPA-UX-JOURNEYS | BP-PROFILE-AC-MATRIX-001 | BP-PROFILE-AC-MATRIX-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-PROFILE-AC-MATRIX-AC-001 Missing matrix cell or blanket N/A blocks acceptance` |
| An incomplete journey package cannot authorize UI implementation | PRODUCT-D2-BPA-UX-JOURNEYS | BP-UX-JOURNEY-PACKAGE-001 | BP-UX-JOURNEY-PACKAGE-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-UX-JOURNEY-PACKAGE-AC-001 An incomplete journey package cannot authorize UI implementation` |
| A shared token change keeps native semantics and credentials separate | PRODUCT-D2-BPA-UX-JOURNEYS | BP-UX-NATIVE-TOKENS-001 | BP-UX-NATIVE-TOKENS-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-UX-NATIVE-TOKENS-AC-001 A shared token change keeps native semantics and credentials separate` |
| Load failure is not empty and pending is not committed | PRODUCT-D2-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-UX-STATE-MODEL-AC-001 Load failure is not empty and pending is not committed` |
| Side states render distinct safe actions | PRODUCT-D2-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-002 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-UX-STATE-MODEL-AC-002 Side states render distinct safe actions` |
| Durable intent survives process death and committed corrections are versioned | PRODUCT-D2-BPA-UX-JOURNEYS | BP-UX-STATUS-CORRECTION-001 | BP-UX-STATUS-CORRECTION-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-UX-STATUS-CORRECTION-AC-001 Durable intent survives process death and committed corrections are versioned` |
| Inventory, generated types and prototypes grant no authority | PRODUCT-D2-BPA-UX-JOURNEYS | BP-UX-SURFACE-AUTHORITY-001 | BP-UX-SURFACE-AUTHORITY-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-UX-SURFACE-AUTHORITY-AC-001 Inventory, generated types and prototypes grant no authority` |
| Only admitted workflows appear and prototypes stay disabled | PRODUCT-D2-BPA-UX-JOURNEYS | BP-UX-WORKFLOW-SURFACE-001 | BP-UX-WORKFLOW-SURFACE-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-policy-helper.spec.ts::graph-ux-journeys policy BP-UX-WORKFLOW-SURFACE-AC-001 Only admitted workflows appear and prototypes stay disabled` |
| Graduation or guardianship enrols nobody in a directory | PRODUCT-D3-BPA-UX-JOURNEYS | BP-COMMUNITY-CAPABILITY-001 | BP-COMMUNITY-CAPABILITY-AC-001 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::graph-ux-journeys D3 contract BP-COMMUNITY-CAPABILITY-AC-001 Graduation or guardianship enrols nobody in a directory` |
| Manual support cannot bypass tenant, money or custody | PRODUCT-D3-BPA-UX-JOURNEYS | BP-MANUAL-SUPPORT-HANDOFF-001 | BP-MANUAL-SUPPORT-HANDOFF-AC-001 | `JEST-CASE backend/src/common/organization-tenant-guard.actor-scope.spec.ts::graph-ux-journeys D3 contract BP-MANUAL-SUPPORT-HANDOFF-AC-001 Manual support cannot bypass tenant, money or custody` |
| Missing matrix cell or blanket N/A blocks acceptance | PRODUCT-D3-BPA-UX-JOURNEYS | BP-PROFILE-AC-MATRIX-001 | BP-PROFILE-AC-MATRIX-AC-001 | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::graph-ux-journeys D3 contract BP-PROFILE-AC-MATRIX-AC-001 Missing matrix cell or blanket N/A blocks acceptance` |
| An incomplete journey package cannot authorize UI implementation | PRODUCT-D3-BPA-UX-JOURNEYS | BP-UX-JOURNEY-PACKAGE-001 | BP-UX-JOURNEY-PACKAGE-AC-001 | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::graph-ux-journeys D3 contract BP-UX-JOURNEY-PACKAGE-AC-001 An incomplete journey package cannot authorize UI implementation` |
| A shared token change keeps native semantics and credentials separate | PRODUCT-D3-BPA-UX-JOURNEYS | BP-UX-NATIVE-TOKENS-001 | BP-UX-NATIVE-TOKENS-AC-001 | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::graph-ux-journeys D3 contract BP-UX-NATIVE-TOKENS-AC-001 A shared token change keeps native semantics and credentials separate` |
| Load failure is not empty and pending is not committed | PRODUCT-D3-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-001 | `JEST-CASE backend/src/common/filters/http-exception.filter.spec.ts::graph-ux-journeys D3 contract BP-UX-STATE-MODEL-AC-001 Load failure is not empty and pending is not committed` |
| Side states render distinct safe actions | PRODUCT-D3-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-002 | `JEST-CASE backend/src/common/filters/http-exception.filter.spec.ts::graph-ux-journeys D3 contract BP-UX-STATE-MODEL-AC-002 Side states render distinct safe actions` |
| Durable intent survives process death and committed corrections are versioned | PRODUCT-D3-BPA-UX-JOURNEYS | BP-UX-STATUS-CORRECTION-001 | BP-UX-STATUS-CORRECTION-AC-001 | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::graph-ux-journeys D3 contract BP-UX-STATUS-CORRECTION-AC-001 Durable intent survives process death and committed corrections are versioned` |
| Inventory, generated types and prototypes grant no authority | PRODUCT-D3-BPA-UX-JOURNEYS | BP-UX-SURFACE-AUTHORITY-001 | BP-UX-SURFACE-AUTHORITY-AC-001 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::graph-ux-journeys D3 contract BP-UX-SURFACE-AUTHORITY-AC-001 Inventory, generated types and prototypes grant no authority` |
| Only admitted workflows appear and prototypes stay disabled | PRODUCT-D3-BPA-UX-JOURNEYS | BP-UX-WORKFLOW-SURFACE-001 | BP-UX-WORKFLOW-SURFACE-AC-001 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::graph-ux-journeys D3 contract BP-UX-WORKFLOW-SURFACE-AC-001 Only admitted workflows appear and prototypes stay disabled` |
| Graduation or guardianship enrols nobody in a directory | PRODUCT-D4-BPA-UX-JOURNEYS | BP-COMMUNITY-CAPABILITY-001 | BP-COMMUNITY-CAPABILITY-AC-001 | `JEST-CASE backend/src/common/organization-tenant-guard.spec.ts::graph-ux-journeys D4 behaviour BP-COMMUNITY-CAPABILITY-AC-001 Graduation or guardianship enrols nobody in a directory` |
| Manual support cannot bypass tenant, money or custody | PRODUCT-D4-BPA-UX-JOURNEYS | BP-MANUAL-SUPPORT-HANDOFF-001 | BP-MANUAL-SUPPORT-HANDOFF-AC-001 | `JEST-CASE backend/src/common/interceptors/idempotency.interceptor.spec.ts::graph-ux-journeys D4 behaviour BP-MANUAL-SUPPORT-HANDOFF-AC-001 Manual support cannot bypass tenant, money or custody` |
| Missing matrix cell or blanket N/A blocks acceptance | PRODUCT-D4-BPA-UX-JOURNEYS | BP-PROFILE-AC-MATRIX-001 | BP-PROFILE-AC-MATRIX-AC-001 | `JEST-CASE backend/src/common/common-edge-coverage.spec.ts::graph-ux-journeys D4 behaviour BP-PROFILE-AC-MATRIX-AC-001 Missing matrix cell or blanket N/A blocks acceptance` |
| An incomplete journey package cannot authorize UI implementation | PRODUCT-D4-BPA-UX-JOURNEYS | BP-UX-JOURNEY-PACKAGE-001 | BP-UX-JOURNEY-PACKAGE-AC-001 | `JEST-CASE backend/src/common/common-edge-coverage.spec.ts::graph-ux-journeys D4 behaviour BP-UX-JOURNEY-PACKAGE-AC-001 An incomplete journey package cannot authorize UI implementation` |
| A shared token change keeps native semantics and credentials separate | PRODUCT-D4-BPA-UX-JOURNEYS | BP-UX-NATIVE-TOKENS-001 | BP-UX-NATIVE-TOKENS-AC-001 | `JEST-CASE backend/src/common/common-edge-coverage.spec.ts::graph-ux-journeys D4 behaviour BP-UX-NATIVE-TOKENS-AC-001 A shared token change keeps native semantics and credentials separate` |
| Load failure is not empty and pending is not committed | PRODUCT-D4-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-001 | `JEST-CASE backend/src/common/complete-read.helper.spec.ts::graph-ux-journeys D4 behaviour BP-UX-STATE-MODEL-AC-001 Load failure is not empty and pending is not committed` |
| Side states render distinct safe actions | PRODUCT-D4-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-002 | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::graph-ux-journeys D4 behaviour BP-UX-STATE-MODEL-AC-002 Side states render distinct safe actions` |
| Durable intent survives process death and committed corrections are versioned | PRODUCT-D4-BPA-UX-JOURNEYS | BP-UX-STATUS-CORRECTION-001 | BP-UX-STATUS-CORRECTION-AC-001 | `JEST-CASE backend/src/common/common-edge-coverage.spec.ts::graph-ux-journeys D4 behaviour BP-UX-STATUS-CORRECTION-AC-001 Durable intent survives process death and committed corrections are versioned` |
| Inventory, generated types and prototypes grant no authority | PRODUCT-D4-BPA-UX-JOURNEYS | BP-UX-SURFACE-AUTHORITY-001 | BP-UX-SURFACE-AUTHORITY-AC-001 | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::graph-ux-journeys D4 behaviour BP-UX-SURFACE-AUTHORITY-AC-001 Inventory, generated types and prototypes grant no authority` |
| Only admitted workflows appear and prototypes stay disabled | PRODUCT-D4-BPA-UX-JOURNEYS | BP-UX-WORKFLOW-SURFACE-001 | BP-UX-WORKFLOW-SURFACE-AC-001 | `JEST-CASE backend/src/common/organization-tenant-guard.spec.ts::graph-ux-journeys D4 behaviour BP-UX-WORKFLOW-SURFACE-AC-001 Only admitted workflows appear and prototypes stay disabled` |
| Graduation or guardianship enrols nobody in a directory | PRODUCT-D5-BPA-UX-JOURNEYS | BP-COMMUNITY-CAPABILITY-001 | BP-COMMUNITY-CAPABILITY-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-COMMUNITY-CAPABILITY-AC-001 Graduation or guardianship enrols nobody in a directory` |
| Manual support cannot bypass tenant, money or custody | PRODUCT-D5-BPA-UX-JOURNEYS | BP-MANUAL-SUPPORT-HANDOFF-001 | BP-MANUAL-SUPPORT-HANDOFF-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-MANUAL-SUPPORT-HANDOFF-AC-001 Manual support cannot bypass tenant, money or custody` |
| Missing matrix cell or blanket N/A blocks acceptance | PRODUCT-D5-BPA-UX-JOURNEYS | BP-PROFILE-AC-MATRIX-001 | BP-PROFILE-AC-MATRIX-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-PROFILE-AC-MATRIX-AC-001 Missing matrix cell or blanket N/A blocks acceptance` |
| An incomplete journey package cannot authorize UI implementation | PRODUCT-D5-BPA-UX-JOURNEYS | BP-UX-JOURNEY-PACKAGE-001 | BP-UX-JOURNEY-PACKAGE-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-UX-JOURNEY-PACKAGE-AC-001 An incomplete journey package cannot authorize UI implementation` |
| A shared token change keeps native semantics and credentials separate | PRODUCT-D5-BPA-UX-JOURNEYS | BP-UX-NATIVE-TOKENS-001 | BP-UX-NATIVE-TOKENS-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-UX-NATIVE-TOKENS-AC-001 A shared token change keeps native semantics and credentials separate` |
| Load failure is not empty and pending is not committed | PRODUCT-D5-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-UX-STATE-MODEL-AC-001 Load failure is not empty and pending is not committed` |
| Side states render distinct safe actions | PRODUCT-D5-BPA-UX-JOURNEYS | BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-002 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-UX-STATE-MODEL-AC-002 Side states render distinct safe actions` |
| Durable intent survives process death and committed corrections are versioned | PRODUCT-D5-BPA-UX-JOURNEYS | BP-UX-STATUS-CORRECTION-001 | BP-UX-STATUS-CORRECTION-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-UX-STATUS-CORRECTION-AC-001 Durable intent survives process death and committed corrections are versioned` |
| Inventory, generated types and prototypes grant no authority | PRODUCT-D5-BPA-UX-JOURNEYS | BP-UX-SURFACE-AUTHORITY-001 | BP-UX-SURFACE-AUTHORITY-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-UX-SURFACE-AUTHORITY-AC-001 Inventory, generated types and prototypes grant no authority` |
| Only admitted workflows appear and prototypes stay disabled | PRODUCT-D5-BPA-UX-JOURNEYS | BP-UX-WORKFLOW-SURFACE-001 | BP-UX-WORKFLOW-SURFACE-AC-001 | `JEST-CASE backend/src/common/graph-ux-journeys-acceptance.spec.ts::graph-ux-journeys acceptance BP-UX-WORKFLOW-SURFACE-AC-001 Only admitted workflows appear and prototypes stay disabled` |

---

## Agent implementation request

Copy this block when asking an agent to implement the feature (`@` this file and its anchors file):

```text
Implement feature 41 (UX Journey Packages, State Model and Surface Authority) from features/feature-41-ux-journeys.md on branch `feature/41-ux-journeys`.

Layer order: (1) specification and traceability (PRODUCT-D1) -> (2) backend policy helper and domain rules (D2) ->
(3) generated contract: DTOs, OpenAPI, TypeScript and Dart projections (D3) -> (4) portal / native surface behaviour (D4) ->
(5) acceptance suite and evidence (D5). Do not start a layer before the previous one is green.
Implement every FR in order. For each row of the Test Coverage Map author the named case in the named file and run it in its canonical check
(`node scripts/canonical-backend-verification.mjs run` then `check` for backend rows; Vitest for portal rows; `flutter test` for Dart rows).
Honour CLAUDE.md: tenant plus school/resource predicate on every query (service_role bypasses RLS), validated DTOs with Swagger decorators,
pages of at most 100, durable idempotency on every effectful mutation, MUI v7 on web, native Flutter widgets on mobile, no direct Supabase business calls.
Do not implement behaviour that is not in this spec, and do not enable any operation that FIRST_SCHOOL_PORTAL_V1 does not list as ENABLED.
Record the round in scripts/masterpiece/state.json with spec_clauses; never hand-edit generated files.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-UX-JOURNEYS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (`cd backend && npm run swagger:export`, then the pinned generators)
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong relationship, revoked grant, disabled operation)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] journey-package, profile-matrix and token-change checks mutation-proved (revert, watch fail, restore, watch pass)
- [ ] state-component suite forces every UX_SPEC section 3 state including process restart and assistive technology

---

## Out of Scope

- Per-journey wireframes and screens for attendance, grades, finance and the other list A journeys: owned by their domain features (this feature defines the gate they pass).
- WCAG conformance evidence and assistive-technology test plans: BPA-UX-ACCESSIBILITY.
- Credential custody and session ceremonies: `features/feature-42-web-native-credentials.md` and BPA-SESSION-CUSTODY / BPA-NATIVE-SESSION-CUSTODY.
- Offline boundary per journey and native typed-operation queue: BPA-OFFLINE-BOUNDARIES, BPA-TYPED-OFFLINE, BPA-NATIVE-OFFLINE-JOURNEYS.
- Alumni directory, mentorship and events consent: `features/feature-45-alumni-directory-mentorship.md`, `features/feature-46-alumni-event-model.md`, `features/feature-47-alumni-jobs-community.md`, `features/feature-48-alumni-onboarding-events-contribution.md`.
- HR and leave screens: `features/feature-43-work-and-leave.md`.
- Incident-management product operation (BP-INCIDENT-MANAGE-001) and any public status page: manual runbook only.
- Localisation beyond English, RTL layouts and additional scripts: a later profile.

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|------|-----------------------------------|-------|
| State model, side-state codes, correction pattern | **Applies to every row proposed ENABLED in the DRAFT, unapproved profile** (list A rows 1 to 46 plus any list B row the owner enables); not itself an operation; nothing is enabled until PROFILE-R1 approval and the ADR-007 envelope | PROFILE-R1 approves the matrix; LB-24 holds the state specs. |
| Capability projection and profile-driven discovery | Waiting on **LB-12** and ADR-007 acceptance (TRUST-R2 by 2026-11-16) | Until then the blanket `ReleaseAdmissionGuard` contains product routes. |
| Journey packages for list A journeys | Required before UI work; owner approval via PROFILE-R1 | |
| Criterion matrix | In the subset review (72 cells narrow, 288 wide reading) | OWNER-DOC-001 Q4 decides the reading. |
| Manual support handoff | Runbook only in V1 (no product operation) | Table and endpoints are post-launch. |
| Native token and widget evidence | **Disabled / N/A candidate** (portal-only profile) | Each N/A needs its decision receipt. |
| Community capability | Disabled (no alumni/PTA rows in list A) | Enforced as absence. |
| Prototype modules (HR, LMS, health) | Disabled and absent | Cannot be enabled by navigation or role. |

**Activation blockers from the register (generated).** 9 of the 9 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answers below are falsifiable; where evidence is missing the item is open, not assumed.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Reconciled sources: PRODUCT_SPEC rows BP-UX-JOURNEY-PACKAGE-001, BP-UX-STATE-MODEL-001, BP-UX-STATUS-CORRECTION-001, BP-UX-SURFACE-AUTHORITY-001, BP-UX-WORKFLOW-SURFACE-001, BP-UX-NATIVE-TOKENS-001, BP-PROFILE-AC-MATRIX-001, BP-COMMUNITY-CAPABILITY-001, BP-MANUAL-SUPPORT-HANDOFF-001 (CONTROL_PREREQUISITE, APPROVED_REQUIREMENT); BLUEPRINT.md 12.9, 12.10, 13.1 to 13.4, 13.10 (spans BP-SPAN-0553 to 0575); UX_SPEC.md (UX-JOURNEY-AC-001, UX-STATE-AC-001, UX-NAV-AC-001, UX-A11Y-AC-001); ADR-005 and ADR-007; owner decisions OWNER-UX-001 Q1/Q2, LB-06-F16, LB-18, J-C23.
- Current-state evidence read from the repository on 2026-10-09: `ReleaseAdmissionGuard` is a blanket production deny with no per-operation admission; the portal still creates a persisted Supabase browser session (`apps/portal/src/integrations/supabase/client.ts`, `persistSession: true`); token files exist in `packages/shared/src/tokens` and `apps/flutter/lib/core/theme/brightpath_theme.dart`; prototype modules (HR, LMS, health) exist in checked-in source.
- Limits of the evidence: the profile is a DRAFT and the owner decisions are agent-made under delegation (PROFILE-R1/R2, TRUST-R1/R2 unsigned); no task testing on the named low-end phone or with school staff has been done, so UX hypotheses (state wording, flows) are unobserved.

Evidence that would prove this specification wrong (falsifiers) and what happens if one is observed:

- Task testing with school staff on the named low-end Android phone shows users read "Waiting to sync, on this device only" as saved: the status wording and the pending-state design must change.
- The LB-24 measurements show a state component exceeds the frozen budget on the representative device: the component, not the budget, is wrong.
- ADR-007 review changes the capability-projection shape or the signed-profile semantics: the `GET /me/capabilities` contract is re-specified.
- A prototype module can be reached through any path after containment (deep link, job, API, cached screen): the surface-authority rule is not implemented.
- A matrix cell is found that no scenario can evidence for the portal-only profile: the cell needs a justified N/A with approver, not silence.

A falsifier returns the work to the earliest affected phase and repairs the clause before any test or code is made green against it.

### 2. Implementation conformance

Chain per requirement: requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control.

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----|----------|-------------------------|----------------------|-------------------|------------------|
| BP-COMMUNITY-CAPABILITY-001 | BP-COMMUNITY-CAPABILITY-AC-001 | `DECISION::BP-COMMUNITY-CAPABILITY-001` (BP-CAND-0353) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/guards/release-admission.guard.spec.ts`; `backend/src/common/organization-tenant-guard.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-COMMUNITY-CAPABILITY-AC-001; `features/anchors/BPA-UX-JOURNEYS.json` | Monitor implicit enrollment/publication. | Retract unauthorized visibility and preserve consent-safe correction history. |
| BP-MANUAL-SUPPORT-HANDOFF-001 | BP-MANUAL-SUPPORT-HANDOFF-AC-001 | `DECISION::BP-MANUAL-SUPPORT-HANDOFF-001` (BP-CAND-0354) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/organization-tenant-guard.actor-scope.spec.ts`; `backend/src/common/interceptors/idempotency.interceptor.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-MANUAL-SUPPORT-HANDOFF-AC-001; `features/anchors/BPA-UX-JOURNEYS.json` | Track unreconciled handoff age and scope refusal. | Reassign to the authorized support owner and reconcile once. |
| BP-PROFILE-AC-MATRIX-001 | BP-PROFILE-AC-MATRIX-AC-001 | `DECISION::BP-PROFILE-AC-MATRIX-001` (BP-CAND-0355) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/controller-contract-invariants.spec.ts`; `backend/src/common/common-edge-coverage.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-PROFILE-AC-MATRIX-AC-001; `features/anchors/BPA-UX-JOURNEYS.json` | Expose omitted/stale evidence cells. | Invalidate only dependent profile claims and schedule exact missing proofs. |
| BP-UX-JOURNEY-PACKAGE-001 | BP-UX-JOURNEY-PACKAGE-AC-001 | `DECISION::BP-UX-JOURNEY-PACKAGE-001` (BP-CAND-0358) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/controller-contract-invariants.spec.ts`; `backend/src/common/common-edge-coverage.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-UX-JOURNEY-PACKAGE-AC-001; `features/anchors/BPA-UX-JOURNEYS.json` | Track missing design states or contradicted hypotheses. | Reopen the design before dependent implementation proceeds. |
| BP-UX-NATIVE-TOKENS-001 | BP-UX-NATIVE-TOKENS-AC-001 | `DECISION::BP-UX-NATIVE-TOKENS-001` (BP-CAND-0359) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/controller-contract-invariants.spec.ts`; `backend/src/common/common-edge-coverage.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-UX-NATIVE-TOKENS-AC-001; `features/anchors/BPA-UX-JOURNEYS.json` | Detect inaccessible token variants or foreign credential usage. | Revert the token/adapter change and revalidate the affected surfaces. |
| BP-UX-STATE-MODEL-001 | BP-UX-STATE-MODEL-AC-001, BP-UX-STATE-MODEL-AC-002 | `DECISION::BP-UX-STATE-MODEL-001` (BP-CAND-0363, BP-CAND-0364) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/filters/http-exception.filter.spec.ts`; `backend/src/common/complete-read.helper.spec.ts`; `backend/src/common/guards/release-admission.guard.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-UX-STATE-MODEL-AC-001, BP-UX-STATE-MODEL-AC-002; `features/anchors/BPA-UX-JOURNEYS.json` | Detect unresolved work rendered as success. | Restore attention state and route to typed reconciliation. |
| BP-UX-STATUS-CORRECTION-001 | BP-UX-STATUS-CORRECTION-AC-001 | `DECISION::BP-UX-STATUS-CORRECTION-001` (BP-CAND-0365) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/interceptors/idempotency.interceptor.spec.ts`; `backend/src/common/common-edge-coverage.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-UX-STATUS-CORRECTION-AC-001; `features/anchors/BPA-UX-JOURNEYS.json` | Detect hidden pending state and inaccessible correction. | Restore persistent status and an authorized correction action. |
| BP-UX-SURFACE-AUTHORITY-001 | BP-UX-SURFACE-AUTHORITY-AC-001 | `DECISION::BP-UX-SURFACE-AUTHORITY-001` (BP-CAND-0357) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/guards/release-admission.guard.spec.ts`; `backend/src/common/controller-contract-invariants.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-UX-SURFACE-AUTHORITY-AC-001; `features/anchors/BPA-UX-JOURNEYS.json` | Observe unadmitted UI capability exposure. | Remove the executable affordance and reject at the server boundary. |
| BP-UX-WORKFLOW-SURFACE-001 | BP-UX-WORKFLOW-SURFACE-AC-001 | `DECISION::BP-UX-WORKFLOW-SURFACE-001` (BP-CAND-0362) | `backend/src/common/graph-ux-journeys-policy-helper.ts`; `backend/src/common/guards/release-admission.guard.spec.ts`; `backend/src/common/organization-tenant-guard.spec.ts` | `graph-ux-journeys-acceptance.spec.ts` cases for BP-UX-WORKFLOW-SURFACE-AC-001; `features/anchors/BPA-UX-JOURNEYS.json` | Detect surface/operation mismatch. | Hide unsupported controls and deny every authoritative data/effect path. |

**Detect, contain, reverse.** Detection: `unadmitted_ui_capability_exposure`, `surface_operation_mismatch`, `hidden_pending_state`, `ambiguous_error_mapping`, `inaccessible_token_variant`, `foreign_credential_usage`, `unreconciled_handoff_age`. Containment: absence by construction (operation not in the signed ENABLED set; navigation derived from the projection), the blanket `ReleaseAdmissionGuard` until ADR-007 is accepted (containment, not conformance evidence; dormant admitted prototype code stays in audit scope), and a per-capability fail-closed flag. Reversal: revert the token or adapter change and revalidate; remove the executable affordance and reject at the server; invalidate only the dependent profile claim when a matrix cell is stale.

### 3. Completion path

| State | What makes this feature reach it |
|-------|----------------------------------|
| IMPLEMENTED | Policy helper, shared state components, error-code mapping and projection contract written; anchors authored for all 10 `ac_map` entries. The support-handoff tables and endpoints are a post-launch row (Release Status: runbook only in V1), so for FIRST_SCHOOL_PORTAL_V1 the `BP-MANUAL-SUPPORT-HANDOFF-001` anchors are proved by the D2 policy helper and the rehearsed runbook record, and the migration is not shipped until the owner confirms the runbook and a later profile lists the operation. |
| VERIFIED | All anchors green on the exact tree with mutation proof of each check (delete a state from a package, drop a matrix cell, map a failure to empty, add a WebView dependency); state-component suite forces every UX_SPEC section 3 state; accessibility audit report dated and scoped to the artifact digest. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | Exact artifact, matrix with zero empty cells, journey packages for every list A journey, LB-24 measured thresholds frozen, LB-18 queue and service-worker retirement proven, and ADR-007 accepted with TRUST-R2 signed. |
| PRODUCTION-COMPLETE | Deployed to the first school; post-deploy synthetic runs of the critical journeys pass on the exact artifact, signals healthy through the observation window (S3 to S3+28 days), support/handoff runbook rehearsed; follow-ups owned. |

Owned follow-ups and FIXED-NOT-LIVE rules:

- FIXED-NOT-LIVE rule: until PROFILE-R1 (latest 2026-11-06) and PROFILE-R2 (by 2026-11-20) and TRUST-R2 (by 2026-11-16) are signed, repository work on this feature is never described as live or admitted.
- Owner actions: buy the named low-end Android phone by 2026-11-06; name the screen-reader pairings in LB-24; decide whether a status page is needed; confirm the manual-support runbook owner (platform operator).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

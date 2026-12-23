# b86 cloud: draft catalogue rows, platform (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Deliver ONE new branch `docs/catalogue-rows-platform-20261223` holding ONLY
> `docs/evidence/catalogue-rows-platform-20261223.tsv`; that file is the report, commit no other. Push only that branch; open no pull request;
> merge nothing. Run no test. Edit no code, spec, catalogue, profile or register:
> `backend/src/auth/role-grants/school-capability.catalogue.ts` has ONE owner and no session edits it. Call no MCP tool.

## Why

The closed catalogue of school capabilities (ids, holders, MFA, pairs) and the issue route that writes grants for them are being
finished on the Mac. You draft the catalogue ADDENDUM rows for the bindings below, by reading.

## Read first

- The accepted reader: `origin/feature/shared-capability-grant-reader-20261223` at `1f8c47a031`
  (`backend/src/auth/role-grants/school-capability.catalogue.ts`, `school-capability-holding.helper.ts`).
- The first-school role catalogue: `backend/src/auth/role-grants/first-school-role.catalogue.ts`.
- The PROVISIONAL grant table:
  `git show origin/docs/owner-grant-001-provisional-20261223:docs/product/owner-decisions/OWNER-GRANT-001-PROVISIONAL-20261223.md`.
- The feature specs under `features/`.

## Your bindings (as the builders reported them; each builder's full report is on `origin/feature/<piece>-20261222` under `docs/evidence/`)

- (screens-platform) `{"n": 1, "item": "J056", "module": "cohort-profiles", "token": "COHORT_PROFILE_CAPABILITY_GRANTS (RoleGrantCohortProfilesGrants), capability ops.signal_inventory.approve", "where": "backend/src/auth/role-grants/role-grant-module-adapters.ts:30-34 maps only ops.signal.read; backend/src/cohort-profiles/ops-signals.controller.ts:76 asks for the approve capability", "effect": "As bound today nobody can approve a signal inventory, so GET /ops/signals/{journey} has no approved journey to answer.", "provisional_table": "OWNER-GRANT-001-PROVISIONAL line 743: 'no school grant: platform operator authority only' (line 744 says the same for ops.signal.read). The code binds only the read. Binding the approve write to the operator grant is a capability change, not made here."}`
- (screens-platform) `{"n": 2, "item": "J056", "module": "cohort-profiles", "token": "OpsSignalEmitterService", "where": "backend/src/cohort-profiles/cohort-profiles.module.ts:52 and 84", "effect": "No non-test code consumes it, and the web ceremony signals go to a logger (backend/src/auth/web-ceremonies/web-ceremonies.runtime.ts:139). No non-test code writes operational_signal_events except this emitter."}`
- (screens-platform) `{"n": 3, "item": "J056", "module": "audit (feature 55)", "token": "API_PROVIDER_OBSERVABILITY_GRANTS['ops.signals.read']", "where": "backend/src/common/capabilities/api-provider-observability.capabilities.ts:36", "effect": "Empty holder list: GET /ops/signals refuses everyone, so the screen cannot be bound to it.", "provisional_table": "No row for ops.signals.read."}`
- (screens-platform) `{"n": 4, "item": "J067, J068", "module": "role-grants", "token": "ROLE_CAPABILITIES.platform_operator", "where": "backend/src/auth/role-grants/first-school-role.catalogue.ts:186-195", "effect": "None of the operator's eight ids covers defining or running a report. BP-REPORT-VIEW-001 is held by school_administrator only (line 222). The screen has no BP-* id it could ask GET /me/capabilities for.", "provisional_table": "No row for a platform report capability."}`
- (routes-wave-l) `{"items": ["J091", "J135", "J138", "J193", "J194", "J197"], "module": "PlatformModule", "token": "PUBLICATION_REVIEW_PORT (isPlatformReviewer)", "file": "backend/src/platform/catalogue-named-review.helper.ts:32", "fact": "Answers false for every person. Stage, decide and publish of a platform family refuse CATALOGUE_REVIEWER_REQUIRED. The platform_operator catalogue (backend/src/auth/role-grants/first-school-role.catalogue.ts:186) holds no catalogue publication operation, and OWNER-GRANT-001 provisional lists no capability for these families."}`
- (routes-wave-l) `{"items": ["J091", "J135"], "module": "PlatformModule", "token": "PlatformPriceListProjectionPort (no token declared); PUBLICATION_SOURCE_PORT", "file": "backend/src/platform/catalogue-price-list-source.helper.ts:14", "fact": "No implementation. PriceListPublicationSource (same file, line 27) is not wired: backend/src/platform/platform.module.ts:120 binds DatabasePublicationSource, which returns null for both commercial families. The separate price list on origin/feature/cloud-price-list-r3-fix3-20261222 holds regional per-learner prices and trial terms, with no plan entitlement rows and no operation map, so it cannot serve this port."}`
- (routes-wave-l) `{"items": ["J091", "J135"], "module": "TenancyLifecycleModule", "token": "TENANCY_LIFECYCLE_GRANTS (saas.catalog.manage, saas.catalog.approve)", "file": "backend/src/auth/role-grants/role-grant-module-adapters.ts:22", "fact": "TENANCY_LIFECYCLE_LIST_A maps neither capability, so the existing commercial offer catalogue (commercial_offers) refuses every author and approver on this base."}`
- (routes-wave-l) `{"items": ["J192"], "module": "PlatformModule", "token": "PUBLICATION_REVIEW_PORT (isNamedApprover); SCHOOL_APPROVER_FAMILY", "file": "backend/src/platform/catalogue-named-review.helper.ts:16", "fact": "No entry for lms_video_provider_profiles, so line 43 answers false for every person. OWNER-GRANT-001 provisional has only lms-video-provider.profile.read for the profile, no publish capability."}`
- (routes-wave-l) `{"items": ["J195"], "module": "PlatformModule", "token": "exchange_connections governed publication", "file": "backend/src/platform/catalogue-publication-write.helper.ts:101", "fact": "A mapping publishes only after a governed publication of its connection (CATALOGUE_CONNECTION_PUBLICATION_REQUIRED). Only J193 writes one, and J193 has no reviewer."}`
- (routes-wave-l) `{"items": ["J195"], "module": "ApproverGrantsModule", "token": "school.named_approver.exchange.external_identifiers", "file": "backend/src/approver-grants/approver-grants.module.ts:6", "fact": "No controller on this base, so no product route writes the nomination. origin/dev has ApproverNominationsController (access/schools/:organizationId/approvers), so this gap should close when this line takes dev."}`
- (item13-journey-plan) `{"module": "UxJourneysModule", "token": "UX_OPERATION_GRANTS", "file": "backend/src/ux-journeys/ux-journeys.module.ts", "line": 51, "effect": "deny-all without an installed signed profile or staging manifest (verified-release-catalogue.adapter.ts:206-227)"}`
- (item13-journey-plan) `{"module": "TenancyLifecycleModule", "token": "TENANCY_LIFECYCLE_GRANTS", "file": "backend/src/tenancy-lifecycle/tenancy-lifecycle.module.ts", "line": 90, "effect": "no holder for saas.catalog.manage or saas.catalog.approve (role-grant-module-adapters.ts:22-28)"}`
- (item13-journey-plan) `{"module": "CohortProfilesModule", "token": "COHORT_PROFILE_CAPABILITY_GRANTS", "file": "backend/src/cohort-profiles/cohort-profiles.module.ts", "line": 68, "effect": "no holder for ops.signal_inventory.approve (role-grant-module-adapters.ts:30-34)"}`
- (item13-journey-plan) `{"module": "TenancyLifecycleModule", "token": "COLLECTION_EVIDENCE", "file": "backend/src/tenancy-lifecycle/tenancy-lifecycle.module.ts", "line": 98, "effect": "unconfigured collection evidence; charged offers only"}`
- (item13-journey-plan) `{"module": "locale-policy", "token": "LocalePolicyAdmissionGuard", "file": "backend/src/locale-policy/locale-policy-admission.guard.ts", "line": 49, "effect": "BP-ACADEMIC-SUBJECT-001 has PENDING cells, so every runtime refuses"}`
- (item13-journey-plan) `{"module": "UxJourneysModule", "token": "UX_JOURNEYS_CAPABILITY_GRANTS", "file": "backend/src/ux-journeys/ux-journeys.module.ts", "line": 42, "effect": "deny-all; support handoffs, not a step of these journeys"}`

## Already requested (CTO; check it so nobody drafts the same thing twice)

A binding whose request below already NAMES the capability ids (items 2 to 6) is not drafted again: give one line for it, class `-`, note
`already requested, item N`. Items 1 and 7 to 9 name a gap with no ids: draft those. Item 8 (the institution acts) is classed by
another agent: leave it out.

> Rule (supervisor 08:19 CST): the spec names a holder: bind that; spec silent and the act is inside one school: a PROVISIONAL named
> capability (spec row first); tenant-wide, cross-school or platform: stays refused.
> 
> 1. The 18 "kind 2" rows of notes/class-c-ruling-1223.tsv, and its listed disagreements with the grant table.
> 2. TIMETABLE: timetable.view, draft, publish, withdraw, exception.record, utilization.read, policy.configure (J086; the student
>    projection may be an own right of the learner or guardian: check the spec).
> 3. Two drafting acts (platform operations piece): draft an evidence hold on a file or message; draft a national exam result record
>    (each paired against its approver family: evidence_hold, national_exam_result).
> 4. TVET requests (J161, J085), ruled: tvet.assessor_qualification.request (FR-022), tvet.placement_record.request (FR-018); MFA NONE; no pair.
> 5. finance.governance.* (J175, J196): no id in PRINCIPAL_OPERATION_METADATA (principal-capabilities.capabilities.ts:114).
> 6. PRIVACY (feature 24), found by the locale binder; all refused today, no role holder:
>    - open a rights case (no capability id): the subject, an authorized guardian or the school privacy contact (24:38, :172): mostly an own right.
>    - privacy.case.read: school privacy contact or platform operator (24:143, :174).
>    - privacy.erasure.approve: school privacy contact AND platform operator, distinct from the executor (24:48, :173).
>    - privacy.erasure.execute: same (24:49, :173).
>    The spec names a holder (the school privacy contact): how is a privacy contact named? If by a named appointment, it is an approver
>    family, not a capability.
> 7. LMS: the quiz DRAFT capability (the LMS binder is checking whether the table names one); forum moderation (LMS_FORUM_GRANTS is a
>    role map with empty lists: who moderates a forum?).
> 8. Institution acts (roadmap item 44): 77 routes with no stored grant naming their acts; a classification is being written to
>    notes/item44-institution-acts-1223.tsv.
> 9. Accommodation and security lifecycle (cloud binders stopped: their capability ids are not in the table).
> The cloud is drafting rows per module group on branches docs/catalogue-rows-<group>-20261223 (TSV under docs/evidence/): merge from those.

## The file

Tab separated, a header line, then one row per binding (split a row that asks several capabilities). Columns:
`binding` (module and port token), `port_at` (file:line), `asks` (one school / which school / no school), `capability_asked_today`,
`spec_sentence` (the feature-spec sentence that says who may do the act, or `spec silent`), `spec_at` (file:line), `class`, `bind_to_bp_id`,
`bind_to_role`, `proposed_id`, `mfa` (REQUIRED or NONE), `prepare_approve_pair`, `port_change_first`, `items`, `note`.

Classes, by the supervisor's rule:
1. The spec or the first-school role catalogue ALREADY NAMES A HOLDER: bind to that existing role capability (no new id); give the BP id
   and the role, with the catalogue line in `note`.
2. The spec is silent and the act is INSIDE ONE SCHOOL: a PROVISIONAL named capability: proposed id, MFA (REQUIRED where the act moves
   money, changes access or publishes), and its prepare and approve pair if any.
3. Tenant-wide, cross-school or platform: it stays refused; say why in `note`.

Where the port takes no school, say in `port_change_first` what it must take before anything may be bound. A row that is not a
capability question (a missing route, an unsigned release profile, an unmounted module) gets class `-` and one line in `note`.
Never guess a holder: if you cannot find the sentence, write `spec silent`. Your final message: one line with the counts per class.

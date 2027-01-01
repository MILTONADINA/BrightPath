# Feature: Alumni Onboarding, Event Operations and Contribution Workflows

**Feature ID:** 48
**BrightPath feature:** BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION
**Branch pattern:** `feature/48-alumni-onboarding-events-contribution`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A graduate becomes at most a private eligibility record, joins only through a verified invitation and explicit field-by-field choices, and the three alumni workflows built on that identity stay separate: restricted-fund allocation of settled money, accepted non-financial contributions, and event operations where publication, check-in, attendance, media, feedback and thank-you each need their own authority.
**Graph tasks:** PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION (spec) · PRODUCT-D2..D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-18](feature-18-finance-adjustments.md) `PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); [feature-62](feature-62-institution-model.md) `PRODUCT-D3-BPB-INSTITUTION-MODEL` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): BPB-ALUMNI-PROFILE-CONSENT (profile, purpose grants and field publication choices); BPB-ALUMNI-CONTRIBUTION-MODEL (contribution families, finance links, in-kind and engagement lifecycles); BPB-ALUMNI-EVENT-MODEL (event versions, reservations, check-in evidence model); BPA-ACADEMIC-PUBLICATION (immutable award/graduation outcomes); BPA-FINANCE-ADJUSTMENTS and BPA-FINANCE-COLLECTION (settlement, allocation headroom, refund, correction); BPA-IDENTITY-RELATIONSHIPS and BPA-AUTH-CEREMONIES (identity binding); BPB-API-FILE-ISSUANCE (media object grants; files disabled in release 1).
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0708-001, 0709-001, 0710-FUND-ALLOCATE-001, 0711-001, 0712-001, 0713-001, 0713-ATTENDANCE-001, 0713-CHECKIN-001, 0713-MEDIA-001, 0713-SURVEY-001, 0713-THANKS-001 (BLUEPRINT.md sections 24.3 Alumni Onboarding, Contribution and Event Workflows, 24.2 tables; candidates BP-CAND-0708 to BP-CAND-0713 and BP-CAND-0719 (through BP-BLUEPRINT-0713-MEDIA-001), with the BP-CAND-0710/0713 refinements); ADR-005, ADR-006, ADR-007; owner decisions LB-04, LB-05, LB-06-F19, LB-07-FINANCE, LB-07-COMMS, OWNER-FILE-001, OWNER-PROVIDER-001, LB-08; release profile FIRST_SCHOOL_PORTAL_V1 (no alumni row in list A).

---

## User Stories

### US-48.1: Graduation creates only a private eligibility record
**As a** school administrator publishing a graduation outcome  
**I want to** an approved alumni purpose and legal basis to create at most a minimum, private eligibility record and an invitation through a verified destination  
**So that** declining, ignoring, bouncing, expiring or later withdrawing creates no searchable profile and never changes the academic record

**Priority:** P1  
**Independent test:** Graduate a learner whose invitation is ignored: no alumni profile is searchable and the academic record is byte-identical.  
**Acceptance scenarios:** see ### US-48.1 under Acceptance Criteria

### US-48.2: Bind the alumnus explicitly and publish field by field
**As a** graduate accepting an alumni invitation  
**I want to** my identity to be bound only to my exact eligibility after replay, expiry, swapped-principal and duplicate checks, and each field and purpose to be my own explicit, revocable, reviewable choice  
**So that** no second or wrongly bound alumnus exists and nothing from my student record is copied or published without my choice

**Priority:** P1  
**Independent test:** Open an expired or swapped invitation as another principal: eligibility is re-verified, binding is refused and no profile data is created.  
**Acceptance scenarios:** see ### US-48.2 under Acceptance Criteria

### US-48.3: Allocate settled money to a restricted fund within exact headroom
**As a** finance approver  
**I want to** a separately authorized allocation to bind an exact settled contribution amount and currency to its approved restricted purpose or fund, with concurrent allocation and refund conserving headroom  
**So that** the restricted purpose stays attributable and totals can never exceed what was settled and is still refundable

**Priority:** P1  
**Independent test:** Race an allocation and a refund on one settlement: the sum of allocations never exceeds settled-minus-refunded headroom; a wrong fund or currency is refused.  
**Acceptance scenarios:** see ### US-48.3 under Acceptance Criteria

### US-48.4: Approve, schedule and verify non-financial contributions as service outcomes
**As a** alumni-programme owner  
**I want to** a mentorship or guest-service offer to be accepted by a conflict-checked actor, scheduled separately and counted complete only with independent evidence  
**So that** a missed session never counts as a completed contribution

**Priority:** P2  
**Independent test:** Accept an offer but miss the session: the record is offered/accepted/scheduled and incomplete; a conflicted actor cannot accept.  
**Acceptance scenarios:** see ### US-48.4 under Acceptance Criteria

### US-48.5: Publish events and invitations to a server-derived audience
**As a** current event creator  
**I want to** publish one exact event version to the server-derived audience, window, capacity and fee policy, with invitations denied to recipients who withdrew communication consent  
**So that** no all-alumni filter, unadmitted provider or stale authority can create publication, invitations or settlement

**Priority:** P1  
**Independent test:** Publish an event, then withdraw a recipient's consent: queued invitations skip that recipient; publication and fee settlement are unchanged.  
**Acceptance scenarios:** see ### US-48.5 under Acceptance Criteria

### US-48.6: Check-in, attendance and participation are separate decisions
**As a** event operator  
**I want to** record attributable check-in evidence, then a reasoned versioned attendance decision, and to see that participation does not grant survey, media or messaging permission  
**So that** registration, presence, feedback and publicity are never conflated

**Priority:** P1  
**Independent test:** Check a participant in, correct disputed evidence, reassess attendance: history retained; the participant who declined surveys and photos stays excluded from both.  
**Acceptance scenarios:** see ### US-48.6 under Acceptance Criteria

### US-48.7: Publish event media only with publisher authority and subject consent
**As a** authorized event publisher  
**I want to** publish one exact media version only for the approved object/field audience and each identifiable participant's current consent  
**So that** attendance or a consent never creates publisher capability and a withdrawn consent stops disclosure

**Priority:** P2  
**Independent test:** Withdraw a subject's grant before publication: that disclosure is denied; a retry yields one attributable version.  
**Acceptance scenarios:** see ### US-48.7 under Acceptance Criteria

### US-48.8: Collect feedback only from participants with the exact grant
**As a** participant  
**I want to** event feedback to be requested and submitted once under the exact approved submit-feedback grant, never because I attended  
**So that** if I declined or withdrew, I am excluded even from queued or offline retries

**Priority:** P2  
**Independent test:** Submit feedback after withdrawing the purpose: rejected; other event outcomes unchanged.  
**Acceptance scenarios:** see ### US-48.8 under Acceptance Criteria

### US-48.9: Send a thank-you under separate author and dispatcher authority
**As a** event communications team  
**I want to** a permitted author to compose minimum approved content and a separately authorized dispatcher to send it to the server-derived eligible recipient  
**So that** recipient permission never creates author or dispatcher authority and a stale change denies the dispatch

**Priority:** P3  
**Independent test:** Change the recipient's consent before dispatch: dispatch is denied; retry reconciles the original delivery identity.  
**Acceptance scenarios:** see ### US-48.9 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0708-001): On publication of a learner award or graduation the system MAY create only a minimum, private alumni eligibility record, and only when an approved alumni purpose and legal basis exist. An invitation MAY be offered only through a consented channel to a verified destination, without disclosing the person's status to an unverified destination; without purpose or legal basis, or with an unverified destination, no invitation is created. The immutable academic outcome stays in its academic authority and is referenced, never copied into mutable alumni truth. *Verified by:* BP-BLUEPRINT-0708-AC-001.
- **FR-002** (BP-BLUEPRINT-0708-001): Decline, ignore, expiry, bounce and later withdrawal MUST create no searchable profile and MUST NOT change the academic record. The existing `POST /alumni/convert/:studentId` (which creates an active alumni row with a typed graduation year) MUST be replaced by the eligibility/invitation flow. *Verified by:* BP-BLUEPRINT-0708-AC-001.
- **FR-003** (BP-BLUEPRINT-0709-001): Alumni identity binding MUST go through a profile-approved identity ceremony; NestJS MUST bind the current principal to the exact eligible graduate after replay, expiry, swapped-principal and duplicate-identity checks (an emailed link is not proof of continuing identity). A replayed invitation, swapped principal or duplicate identity MUST NOT create a second or wrongly bound alumnus. *Verified by:* BP-BLUEPRINT-0709-AC-001.
- **FR-004** (BP-BLUEPRINT-0709-001): The graduate MUST explicitly supply or confirm profile fields without copying student data, and MUST make independent, revocable choices for communications, directory, mentorship, research and fundraising; only an authorized, reviewable field publication transition exposes a field to the selected audience (default private). *Verified by:* BP-BLUEPRINT-0709-AC-001.
- **FR-005** (BP-BLUEPRINT-0710-FUND-ALLOCATE-001): A separately authorized fund allocation MUST bind an exact settled contribution amount and currency to its approved restricted purpose or fund. It is distinct from allocation to a fee obligation and MUST NOT treat a donation as an invoice by default. *Verified by:* BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001, BP-BLUEPRINT-0710-FRESH023-AC-001.
- **FR-006** (BP-BLUEPRINT-0710-FUND-ALLOCATE-001): Concurrent allocation and refund MUST conserve headroom: total allocations cannot exceed settled-minus-refundable headroom; a wrong fund, purpose, currency or stale authority denies; corrections append linked facts, the original restricted purpose remains attributable, and receipts and reports derive the same ledger state (reconcile to one exact authentic settlement). *Verified by:* BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001, BP-BLUEPRINT-0710-FRESH023-AC-001.
- **FR-007** (BP-BLUEPRINT-0711-001): Non-financial contributions MUST be approved, scheduled and verified as separate service outcomes: a conflicted or unauthorized actor cannot accept an offer; a valid versioned offer and acceptance may proceed to separately authorized scheduling; missed or unproved performance remains incomplete rather than a completed contribution. *Verified by:* BP-BLUEPRINT-0711-AC-001.
- **FR-008** (BP-BLUEPRINT-0712-001): A current event creator MUST publish one exact event version to the server-derived approved audience, window and capacity; registration respects the reservation policy and any separate fee or waiver; the operator sees only the permitted minimum projection. An all-alumni filter, unadmitted provider or stale authority MUST NOT create publication, invitation or settlement, and withdrawing a recipient's communication consent MUST deny queued invitations to that recipient without changing publication or inventing fee settlement. *Verified by:* BP-BLUEPRINT-0712-AC-001.
- **FR-009** (BP-BLUEPRINT-0713-001): Event participation MUST be recorded separately from survey, media and thank-you disclosure authority: attending while declining surveys and photos MUST NOT authorize media publication, feedback collection or unrelated messages. *Verified by:* BP-BLUEPRINT-0713-AC-001.
- **FR-010** (BP-BLUEPRINT-0713-CHECKIN-001): An authorized operator MUST be able to record attributable check-in evidence (time, version, event, participant) without deciding attendance or granting marketing/media consent. A repeated intent, another event/participant or a revoked operator MUST retain one valid item and deny the others; correcting evidence appends attribution and marks dependent attendance decisions for reassessment. *Verified by:* BP-BLUEPRINT-0713-CHECKIN-AC-001.
- **FR-011** (BP-BLUEPRINT-0713-ATTENDANCE-001): A separately authorized event operator MUST record a reasoned, versioned attendance decision from the relevant check-in evidence under the approved event policy. Registration alone MUST NOT mark present or no-show; a wrong operator, event or version denies; disputed evidence can be corrected and reassessed with retained history; attendance creates no survey, media or communication permission. *Verified by:* BP-BLUEPRINT-0713-ATTENDANCE-AC-001, BP-BLUEPRINT-0713-FRESH024-AC-001.
- **FR-012** (BP-BLUEPRINT-0713-MEDIA-001): A currently authorized publisher MUST publish only the approved media fields, version and audience for subjects whose required consent is current; participant consent never grants publisher capability, attendance grants no publication authority, withdrawing a required grant or substituting the actor or audience before publication denies that disclosure, and a retry preserves one attributable version. *Verified by:* BP-BLUEPRINT-0713-MEDIA-AC-001.
- **FR-013** (BP-BLUEPRINT-0713-SURVEY-001): Submitting event feedback MUST be independently authorized for the exact event, participant, purpose, audience and effective grant; a participant with the exact approved grant completes it once with a retained version and receipt, and one who declined or withdrew (including via queued or offline retry) MUST be excluded without changing other event outcomes. *Verified by:* BP-BLUEPRINT-0713-SURVEY-AC-001.
- **FR-014** (BP-BLUEPRINT-0713-THANKS-001): A current authorized author MUST compose minimum approved content and a separately authorized dispatcher MUST send one purpose-approved thank-you to a server-derived eligible recipient under the independent content, consent and channel contracts. Changing author, dispatcher, recipient, purpose or consent before effect denies the stale dispatch; no attendance or registration fact grants messaging authority; retry reconciles the original delivery identity. *Verified by:* BP-BLUEPRINT-0713-THANKS-AC-001.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0708-001`, `BP-BLUEPRINT-0709-001`, `BP-BLUEPRINT-0710-FUND-ALLOCATE-001`, `BP-BLUEPRINT-0711-001`, `BP-BLUEPRINT-0712-001`, `BP-BLUEPRINT-0713-ATTENDANCE-001`, `BP-BLUEPRINT-0713-CHECKIN-001`, `BP-BLUEPRINT-0713-MEDIA-001`, `BP-BLUEPRINT-0713-SURVEY-001`, `BP-BLUEPRINT-0713-THANKS-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0713-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- No alumni row is in list A of FIRST_SCHOOL_PORTAL_V1 (staff-only standalone cohort, LB-04); invitations, thank-yous and any messaging are disabled (OWNER-COMMS-001, OWNER-PROVIDER-001: Resend for invitation and recovery mail of staff only); this feature is specification plus gated implementation.
- Alumni identity uses a profile-approved ceremony through the NestJS BFF (OWNER-IDENTITY-001: OAuth, magic links and self-service sign-up are off in release 1); an alumni ceremony row would be added by a later profile.
- The restricted-fund catalogue and its accounting treatment are school finance policy values; the platform has no fund model today and selects no accounting purpose from sample labels ("Library Books", "Scholarship Fund").
- Media publication and survey free-text depend on file capabilities and moderation, both disabled in release 1 (OWNER-FILE-001).
- Event versions, reservations and check-in evidence tables are delivered by BPB-ALUMNI-EVENT-MODEL; this feature adds the operator capabilities and the separation of participation, attendance, media, survey and thanks.
- Money authority is the finance ledger (BP-FIN-MANUAL-SETTLEMENT-001 in release 1); provider settlement is a disabled candidate.

## Edge Cases

- A graduate has two awards (two programmes): two eligibility associations, one alumnus, each referencing its own immutable award.
- An invitation is forwarded to another person: binding fails the principal/eligibility check; the original recipient can still bind until expiry.
- The graduation outcome is later corrected or withdrawn: the eligibility record is re-verified; published fields remain the alumnus's choice but the award projection follows the academic authority.
- An alumnus is also a current staff member or parent: identities are separate relationships; no cross-grant.
- Allocation and refund race on a settlement at exactly zero headroom: one succeeds, one is refused with a stable error; neither is silently clamped.
- Currency mismatch between settlement and fund: refused; no implicit conversion.
- A restricted fund is closed or its purpose retired: new allocations denied; existing ones keep the original purpose attribution.
- An operator is revoked between check-in intents: the first valid item remains, later ones are denied and audited.
- Check-in evidence is corrected after attendance was decided: the decision is flagged for reassessment, not rewritten.
- A participant appears in media with a minor guest: the guest's consent is required separately and absent consent blocks the media version.
- A feedback request is queued offline then consent is withdrawn: the server rejects it on arrival; the local copy is discarded per policy.
- The thank-you recipient bounces: delivery state is "failed delivery", never "sent"; no automatic retry through another channel.

## Success Criteria

- **SC-001**: Zero searchable alumni profiles exist for graduates who have not completed an explicit invitation, binding and publication choice in the acceptance data.
- **SC-002**: Replay, swap and duplicate-identity probes against invitations produce zero second or wrongly bound alumni.
- **SC-003**: A concurrency test with at least 50 parallel allocation and refund requests per settlement leaves the sum of allocations never above settled-minus-refunded headroom and every request with a stable outcome.
- **SC-004**: Every restricted allocation resolves to exactly one authentic settlement of the same currency and an approved fund; reports and receipts derive identical ledger state.
- **SC-005**: No contribution is marked complete without independent evidence, and no conflicted actor accepts an offer.
- **SC-006**: No event publication, invitation, media version, survey response or thank-you exists without its own capability, consent and server-derived audience, verified by negative tests for each of the six separations.
- **SC-007**: Attendance is never decided without check-in evidence and never grants survey, media or messaging permission.
- **SC-008**: Signals alumni_invitation_denied, contribution_indeterminate_age and event_media_denied are emitted by seeded negative cases.
- **SC-009**: All 13 `ac_map` entries have named anchors per task and `check_specs.py` exits 0 for this feature.

---

## Data Ownership & Isolation

All eligibility, invitation, binding, allocation, event-operation, media, survey and thank-you records carry `tenant_id` and the leaf `organization_id` (ADR-006); every query predicates both plus capability, audience and purpose. Prisma as `service_role` bypasses RLS; RLS is independent defence.

| Rule | Requirement |
|------|-------------|
| **Eligibility** | Created only by the graduation publication flow in the same tenant and leaf; never created by a client or by an admin typing a year. |
| **Identity binding** | Binds one principal to one eligible graduate; unique per tenant and leaf; verified against replay, expiry, swap and duplicates. |
| **Allocation** | `finance.fund.allocate` is separate from fee allocation and from alumni contribution acceptance; headroom is computed from the finance ledger under a lock. |
| **Event operations** | Publisher, operator (check-in), attendance decider, media publisher, survey collector, author and dispatcher are distinct capabilities; none is implied by another or by role labels. |
| **Sensitive/consent data** | Subject consents are read only for the exact event, participant and purpose. |
| **Cross-scope** | Another tenant's or leaf's record returns 404; counts never include out-of-scope people. |
| **Delegation ceiling** | No principal can grant itself an operation capability; publisher and dispatcher cannot be the same grant without an explicit separation-of-duties policy. |

---

## Key Entities

- **AlumniEligibility** (private, minimum): tenant, leaf, student reference, immutable award/programme reference, purpose and legal-basis reference, state (ELIGIBLE, INVITED, DECLINED, EXPIRED, BOUNCED, WITHDRAWN, BOUND).
- **AlumniInvitation**: single-use secret hash, verified destination reference, expiry, state, bound principal.
- **AlumniIdentityBinding**: principal to alumnus, unique per scope, verification evidence, version.
- **FieldPublicationChoice** (from BPB-ALUMNI-PROFILE-CONSENT): field, audience, purpose, receipt, review transition.
- **RestrictedFund** and **FundAllocation**: fund catalogue entry (purpose, currency, status) and allocation of a settled contribution amount with correction links.
- **ServiceSchedule** and **ServiceCompletionEvidence**: scheduling and independently evidenced completion for engagement contributions.
- **EventPublication** and **EventInvitation**: exact event version published to a server-derived audience; per-recipient invitation with consent/channel check.
- **CheckInEvidence** and **AttendanceDecision** (model in BPB-ALUMNI-EVENT-MODEL; operations here).
- **EventMediaVersion**: exact media object/fields/audience and required subject consents.
- **FeedbackGrant** and **FeedbackResponse**: exact grant and one-time versioned response with receipt.
- **ThanksMessage**: author, dispatcher, server-derived recipient, approved content, channel, delivery state.

---

## API Requirements

NestJS operations with class-validator DTOs (`forbidNonWhitelisted`), Swagger decorators, generated TypeScript and Dart projections. None is ENABLED in FIRST_SCHOOL_PORTAL_V1.

| Method | Path | Purpose | Idempotency / limits | Authorization predicate |
|--------|------|---------|----------------------|-------------------------|
| `POST` | `/alumni/eligibility/from-award` | Server job entry: create private eligibility from a published award | `intent_id` per award; no client call | internal service role with scope |
| `POST` | `/alumni/invitations` | Issue an invitation to a verified destination | `Idempotency-Key`; rate limited | `alumni.invite` + eligibility |
| `POST` | `/alumni/invitations/accept` | Accept through the ceremony and bind identity | single-use token; replay returns 409/410 | authenticated principal + ceremony |
| `PUT` | `/alumni/me/field-publications/{field}` | Supply a field and its audience/purpose choice | `intent_id`; version | alumnus relationship |
| `POST` | `/finance/fund-allocations` | Allocate a settled contribution to a restricted fund | `Idempotency-Key`; lock on settlement; exact-money | `finance.fund.allocate` |
| `POST` | `/finance/fund-allocations/{id}/corrections` | Append a linked correction | `intent_id` | `finance.fund.correct` |
| `POST` | `/alumni/contributions/{id}/accept` and `/schedule` and `/complete` | Non-financial lifecycle (family model from feature 44) | `intent_id`; CAS | conflict-checked actor; scheduler; evidence |
| `POST` | `/alumni/events/{id}/versions/{v}/publish` and `/invitations/dispatch` | Publish exact version; per-recipient invitations | `intent_id`; consent check at dispatch | `alumni.event.publish` |
| `POST` | `/alumni/events/{id}/check-ins` and `/check-ins/{id}/corrections` | Check-in evidence and corrections | `intent_id`; one valid item retained | `alumni.event.operate` |
| `POST` | `/alumni/events/{id}/attendance-decisions` | Reasoned versioned decision | `intent_id`; CAS | `alumni.event.attendance` |
| `POST` | `/alumni/events/{id}/media` and `/media/{id}/publish` | Draft and publish a media version | `intent_id`; subject consent check | `alumni.event.media.publish` |
| `POST` | `/alumni/events/{id}/feedback` | Submit feedback under the exact grant | `intent_id`; one response per grant | participant + feedback grant |
| `POST` | `/alumni/events/{id}/thanks` and `/thanks/{id}/dispatch` | Compose and dispatch a thank-you | `intent_id`; consent re-check at dispatch | `alumni.event.thanks.author` / `.dispatch` |

Error contract: 400 (unknown field such as `tax_deductible`, `audience`), 401, 404 (cross-scope), 409 (stale version, headroom exceeded, replayed invitation), 410 (expired invitation), 422 (wrong fund/purpose/currency, missing consent or grant, unverified destination), 429. `POST /alumni/convert/:studentId` and `POST /alumni/donations/:id/thank-you` are guarded off and replaced. The other live alumni writers (verified in `backend/openapi.json` on 2026-10-09) are disposed of as follows, and none may remain a second path once the replacing row is admitted: `POST /alumni/registrations/:id/attend` marks attendance from a registration without check-in evidence and contradicts FR-010/FR-011, so it answers the disabled response and is replaced by `check-ins` plus `attendance-decisions`; `POST /alumni/events/:eventId/register` and `POST /alumni/registrations/:id/cancel` delegate to the BPB-ALUMNI-EVENT-MODEL reservation contract or answer disabled; `POST /alumni/events`, `PATCH /alumni/events/:id` and `DELETE /alumni/events/:id` are replaced by versioned publication (a published version is superseded, never deleted); `POST /alumni/:alumniId/contributions` delegates to the feature 44 contribution lifecycle or answers disabled; `POST /alumni`, `PATCH /alumni/:id` and `DELETE /alumni/:id` belong to BPB-ALUMNI-PROFILE-CONSENT and may not create a searchable profile outside the invitation and binding flow (FR-002).

**Rate limits and expiry (approved ceremony values reused; others provisional per SECURITY_SPEC 1.2).** Counters live in the shared `PostgresThrottlerStorage` and fail closed. Invitation issue reuses the OWNER-IDENTITY-001 ceremony bound: at most 3 issuances per destination and purpose per 3,600 s (`BFF_CEREMONY_ISSUE_LIMIT=3`, `BFF_CEREMONY_ISSUE_WINDOW_SECONDS=3600`) and at most 3 claim attempts per invitation (`BFF_CEREMONY_CLAIM_ATTEMPTS=3`); invitation expiry defaults to the approved 72-hour invitation expiry (259,200 s) unless a later alumni profile sets a shorter value (OPEN item e). Other mutations `@Throttle({ long: { limit: 20, ttl: 60_000 } })` per principal; dispatch jobs send in bounded batches of at most 100 recipients with a per-recipient consent re-check. Over-limit answers `429` with `Retry-After` and no hint whether the destination exists.

### Who holds an alumni staff capability

PROVISIONAL (owner confirms before main, OWNER-GRANT-001). This section adds no register row, admits no operation and enables nothing: the routes stay refused by their release admission and flags.

- **AO-1 Stored named grant** PROVISIONAL: a staff member holds one of this feature's capabilities in a school only while the one shared reader (feature 30 FR-072) answers yes for that school. A role label gives nothing.
- **AO-2 Grantable only** PROVISIONAL: `alumni.field.publication.review` is not in the closed school-capability catalogue, so nobody holds it.
- **AO-3 Actor** PROVISIONAL: the actor is the real signed-in person; an impersonated request is refused before any grant is read.
- **AO-4 Second factor** PROVISIONAL: The session's proven second factor is passed (INV-AUTHZ-610): a capability that needs one is held only with it (fund allocation and correction, contribution acceptance and verification, media publication).
- **AO-7 Restricted fund routes** PROVISIONAL (b1231 finish): the settlement list, allocation, correction and fund catalogue routes admit a holder of the stored grant alone (feature 30 FR-072c door: allocate for the list, allocation, draft, edit and fund reads; correct for correction, approve and close) and pass the session's proven second factor to the grant source. A holder without the factor is asked to step up (`SECURITY.STEP_UP.REQUIRED`) by a guard, before any handler and before the idempotency record, so the retry with the same intent after the step-up runs once. No new role, grant or capability is added. Either named grant admits fund reads.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for staff roles; alumnus-facing invitation/profile screens are a later profile.

- **Graduation outcome panel**: shows "Eligible (private)" counts and invitation states; no profile list until alumni choose to publish.
- **Invitation/acceptance (alumnus)**: step flow Verify (ceremony), Confirm identity, Choose fields (each with audience, purpose, preview "Who can see this"), Choose purposes (communications, directory, mentorship, research, fundraising: each off by default), Review and publish.
- **Fund allocation dialog**: shows settlement amount and currency, remaining headroom, fund and purpose picker; conflict shows who changed headroom; correction action with reason.
- **Event operations**: operator list (reuses `EventAttendeesPage`) with separate columns: Registered, Checked in (evidence), Attendance decision; actions are separate buttons gated by capability; media, survey and thanks live in separate tabs with their own consent indicators.
- **States**: loading, empty (truthful cause), error (distinct from empty), denied (absent), offline (connected-only; nothing saved locally), conflict (409 shows both versions), indeterminate (status/reconcile, no repeat), expired invitation (recovery: ask the school to re-issue).
- **Accessibility**: WCAG 2.2 AA, 48 px targets, status text plus icon, focus restoration, no hover-only actions, plain-language privacy copy. No native screen in release 1.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migration `supabase/migrations/YYYYMMDDHHMMSS_alumni_onboarding_events_contribution.sql` (reversible; RLS on; `tenant_id` + leaf `organization_id` on every row; composite same-tenant FKs; server-clock `timestamptz`).

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `alumni_eligibility` | `student_id`, `award_ref_id` (immutable), `purpose_ref`, `legal_basis_ref`, `state`, `version` | unique (`tenant_id`, `award_ref_id`); no name, contact or award text copy |
| `alumni_invitations` | `eligibility_id`, `secret_hash`, `destination_ref` (verified), `expires_at`, `state`, `bound_principal_id` | single-use; expiry mandatory; hash only |
| `alumni_identity_bindings` | `principal_id`, `alumni_profile_id`, `evidence_ref` | unique per (`tenant_id`, `organization_id`, `principal_id`) and per alumnus |
| `restricted_funds` | `purpose_ref`, `currency`, `status`, `version` | school-supplied catalogue; currency fixed |
| `alumni_fund_allocations` | `settlement_id`, `fund_id`, `currency`, `amount_minor`, `catalogue_operation_id`, `intent_id`, `corrects_id`, `version` | CHECK currency = fund currency = settlement currency; headroom enforced under settlement row lock; append-only with correction links; unique (`tenant_id`, `settlement_id`, `intent_id`). Vocabulary per API_DESIGN_SPEC: no bare `operation_id` column in a new contract; `catalogue_operation_id` names the operation type and `intent_id` the logical mutation |
| `alumni_service_schedules`, `_completion_evidence` | `contribution_id`, `scheduled_at`, `evidence_ref` | completion requires evidence |
| `alumni_event_publications`, `alumni_event_invitations` | `event_version_id`, `audience_rule_version_id`, `recipient_profile_id`, `consent_receipt_id`, `state` | recipient derived server-side; consent receipt required at dispatch |
| `alumni_event_media_versions` | `object_ref`, `fields`, `audience`, `state` | publish requires subject consent rows for every identifiable participant |
| `alumni_event_feedback_grants`, `_responses` | `participant_id`, `purpose`, `granted_at`, `withdrawn_at`; response `version`, `receipt_id` | one response per grant; none after withdrawal |
| `alumni_event_thanks`, `_dispatches` | `author_id`, `dispatcher_id`, `recipient_profile_id`, `purpose_approval_id`, `channel`, `delivery_state` | author <> dispatcher by policy; delivery state includes `FAILED`, never inferred sent |

Existing `alumni` rows migrate to `alumni_profiles` owned by BPB-ALUMNI-PROFILE-CONSENT with default private visibility; `is_contactable` and `students` cascade coupling are retired in favour of references to immutable awards.

---

## Security, Privacy & Offline

**Threats.** Implicit enrolment from graduation, invitation replay/forwarding/swap, duplicate identities, account takeover through an emailed link, over-allocation of restricted funds by race, wrong-fund or wrong-currency allocation, tax or receipt claims from alumni records, conflicted acceptance of offers, all-alumni publication, invitations after consent withdrawal, attendance inferred from registration, media publication without subject consent, survey inclusion of non-consenting participants, thank-you sent by someone without dispatcher authority, cross-school enumeration.

**PII and data classes.** Eligibility (minimum, private); invitation destinations (contact, verified); alumni identity and published fields (personal); subject consents; media (personal/biometric-adjacent, restricted); feedback (personal); fund allocations (financial).

**Audit events.** `alumni.eligibility.created`, `alumni.invitation.issued/accepted/denied`, `alumni.binding.created`, `fund.allocation.created/corrected`, `alumni.event.published`, `alumni.checkin.recorded/corrected`, `alumni.attendance.decided`, `alumni.media.published/denied`, `alumni.feedback.submitted/denied`, `alumni.thanks.composed/dispatched/denied`. Signals: `alumni_invitation_denied`, `contribution_indeterminate_age`, `event_media_denied` (plus `alumni_identity_conflict`, `purpose_grant_missing`, `field_disclosure_denied`). Recovery: reverify identity, reconcile original provider/manual settlement, and revoke new media/contact access while preserving authorized contribution and award history.

**Offline.** Online-only. Contribution, payment, event-capacity and communication effects require current server authorization; the portal queue is disabled (LB-18); feedback queued from a device is re-checked against the grant on arrival; lost responses recover by replaying the `intent_id`. Native event-day check-in is a later-profile typed operation with its own offline custody design (none approved).

**Abuse controls.** Throttle invitations and accepts per destination and per principal; single-use short-lived secrets (hashed); bounded text; no raw error text; denials logged with opaque ids.

---

## Non-Functional Requirements

- **Performance.** No numeric latency, launch or data budget is approved yet (UX_SPEC section 9; OWNER-UX-001 Q1): thresholds are frozen from measurement, not from this draft. Measurement targets are the named low-end Android phone (Android Go class, at most 3 GB RAM, bought by 2026-11-06) over a profile no better than Lighthouse Slow 4G (about 1.6 Mbps, 150 ms round trip), and current Chrome/Edge on Windows 10/11 laptops. Until frozen, each acceptance run records the measured p95 of its operations as evidence; list endpoints are keyset paginated at 100 rows or fewer.
- **Scale.** Capacity-planning limits of the first profile are 1 tenant, 1 school, up to 1,500 enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); designs must not preclude group tenants with several sibling leaf schools (ADR-006) or the 54-country reach objective, and isolation is proved with two tenants and two sibling leaves.
- **Availability and RPO/RTO.** Online-only portal; the recovery point is every acknowledged server commit; unsaved device input is lost and the UI says so. This feature claims no RPO/RTO figure of its own and inherits the platform backup and restore evidence (LB-32).
- **Localisation.** English-only UI in release 1; school-local dates use the configured IANA timezone and calendar semantics (BP-GLOBAL-AC-006); money is exact minor units with an explicit currency; long, multi-part and non-Western names must not corrupt identity (UX-LOCALE-AC-001).
- **Accessibility.** WCAG 2.2 AA on every enabled screen, 48 x 48 px minimum targets, keyboard and screen-reader operability, state never conveyed by colour alone (BP-GLOBAL-AC-008).
- **Retention.** Retention periods are legal values supplied by counsel (LB-08); this specification fixes no period.
- **Feature-specific.** Allocation takes a row lock on the settlement (or serializable transaction with bounded retry) so headroom is exact under at least 50 parallel requests; invitation acceptance is a single transaction; dispatch is a durable job with per-recipient consent re-check and bounded batches.
- **Money.** Exact minor units plus currency; no conversion; fund currency fixed; rounding owned by finance.
- **Time.** Invitation expiry and event windows use server UTC with school-local display; DST handled in the event model.
- **Retention.** Eligibility, invitation, consent receipts, check-in/attendance, media consent and allocation evidence follow the counsel schedule (LB-08); declined or expired eligibility is purged on the minimum schedule.

---

## Observability & Operations

- **Logs.** Structured and redacted: requestId, method, route template, status code, duration, release SHA and opaque tenantId/userId only (LB-26). No emails, IPs, tokens, free text, amounts or protected identifiers in log lines, error reports or metric labels; stable error codes replace raw exception text.
- **Audit.** Every protected mutation writes its audit fact in the same transaction (BP-AUDIT-WRITE-001); denial events are logged with opaque identifiers.
- **Telemetry limits.** Product analytics and session replay are off (LB-26); backend error diagnostics only after the seeded-canary scrub test passes; no browser telemetry provider.
- **Alerts and SLO impact.** Alert thresholds are owner values from OPS-ALERTING-001; this feature adds the named signals below to that list and no SLO of its own.
- **Signals.** `alumni_invitation_denied`, `contribution_indeterminate_age`, `event_media_denied`, `alumni_identity_conflict`, `purpose_grant_missing`, `field_disclosure_denied` (opaque counters/gauges).
- **Metrics.** Eligibility-to-bound conversion (aggregate only, minimum cohort); allocation headroom conflicts; oldest indeterminate contribution; invitation denials by reason; dispatch drops by reason; media denials.
- **Runbook entries.** (1) Reverify and re-issue a bound-to-wrong-person invitation; (2) reconcile an allocation vs refund conflict from the ledger; (3) withdraw media and stop new disclosure; (4) stop queued invitations after a consent change; (5) correct check-in evidence and trigger attendance reassessment.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss on any write | request error | explicit offline state; nothing saved locally | retry online with the same `intent_id` |
| Lost response on invitation accept | timeout | "checking" status | replay returns the committed binding or the stable replay error |
| Invitation expired or replayed | 410/409 | "This invitation can no longer be used. Ask the school to send a new one." | re-issue after re-verification |
| Allocation vs refund race | headroom check under lock | 409 headroom exceeded, nothing partial | retry with new headroom or correct |
| Provider/settlement indeterminate | ledger state | allocation blocked until settlement is authentic | reconcile settlement first; `contribution_indeterminate_age` tracks age |
| Conflicted acceptance attempt | conflict check | refused with a neutral reason | another reviewer accepts |
| Concurrent attendance decisions | CAS | 409 with both decisions | second decider reviews first |
| Consent withdrawn before dispatch/publish/submit | send-time check | action denied | audit entry; no side effect |
| Media subject withdraws after publication | withdrawal event | media hidden for new viewers | cache expiry per policy; provenance retained |
| Access revoked mid-flow | next boundary denies | locked state | re-authorize |
| Duplicate request | idempotency key | original result returned | no second effect |
| Thank-you delivery failed | provider callback or bounce | state "failed delivery" | manual follow-up through a permitted channel; no automatic channel switch |

---

## Rollout, Migration & Feature Flags

- **Release gating.** Every operation of this feature is classified in the operation catalogue and is absent from the ENABLED set of FIRST_SCHOOL_PORTAL_V1 unless the Release Status section says otherwise; an unadmitted operation answers through `ReleaseAdmissionGuard` and has no routable success path, navigation entry, job or deep link (BP-RELEASE-AC-001, ADR-007).
- **Migration order.** Expand (add tables/columns/constraints, RLS on) then backfill then contract, each step reversible; the contract step ships only after a revert-fail-restore-pass mutation proof of the new constraint. Generated OpenAPI, TypeScript and Dart projections are regenerated only through the pinned scripts and the whole diff reviewed.
- **Kill switch and rollback.** A per-capability flag fails closed (off means absent, not hidden); rollback disables the flag, leaves expanded schema in place and replays nothing; no data is deleted by rollback.
- **Profile row.** None of these operations is in list A; each family (onboarding, fund allocation, non-financial acceptance, event operations, media/survey/thanks) is a separate later-profile row, with media, survey free-text and thank-you channels also waiting on file and provider decisions.
- **Order.** (1) eligibility, invitation and binding tables and the removal of `convert`, (2) restricted funds and allocations in finance, (3) non-financial lifecycle (after feature 44), (4) event publication and operator capabilities (after feature 46), (5) media, survey, thanks last.
- **Import.** Existing `alumni` rows are re-staged as private eligibility with no publication; no bulk invitation is sent by migration.
- **Flag.** `alumni.onboarding.enabled`, `alumni.fundalloc.enabled`, `alumni.eventops.enabled`, server-evaluated from the signed profile; off means absent.

---

## Dependencies, Risks & Open Questions

- **Upstream.** BPB-ALUMNI-PROFILE-CONSENT, BPB-ALUMNI-CONTRIBUTION-MODEL, BPB-ALUMNI-EVENT-MODEL, finance settlement/allocation, academic publication, identity ceremonies, ADR-007, file issuance.
- **Downstream.** BPB-ALUMNI-DIRECTORY-MENTORSHIP (consumes bound alumni and choices), BPB-ALUMNI-JOBS-COMMUNITY (consents), BPB-ALUMNI-OUTCOMES-INTERNATIONAL (aggregates).
- **Risks.** (1) Invitation takeover through email compromise (mitigation: ceremony plus eligibility re-verification, short expiry, single use); (2) restricted-fund misuse (mitigation: separate capability, headroom lock, correction links); (3) legacy `convert` data treated as consent (mitigation: re-stage as private eligibility); (4) minors in event media (mitigation: per-subject consent, blocked until rules exist); (5) provider costs (mitigation: cost owner and caps from feature 47).
- **Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (a) Fund catalogue and accounting treatment: school finance policy (LB-07-FINANCE) and counsel (LB-08); (b) alumni identity ceremony row and provider: OWNER-IDENTITY-001 follow-up; (c) separation-of-duties policy for publisher and dispatcher at small schools: owner; (d) media consent rules for minors: LB-08. (e) OPEN: alumni invitation expiry and issue bound. Owner: product owner with OWNER-IDENTITY-001 follow-up, before an alumni profile row is admitted; recommended default: reuse the approved 72-hour invitation expiry and 3-per-hour-per-purpose issue limit. (f) OPEN: disposition of the legacy alumni event, registration and contribution routes listed in API Requirements (delegate versus disable). Owner: engineering lead with features 44 and 46, before D3; recommended default: disable until the delegate exists.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS** (DECIDED). Credential models for principals outside release-1 staff: alumni (48 b and e), applicants (32 Q5), external TVET supervisors (92 Q3). **Decided value:** None exists in release 1 (OWNER-INVITE-001 is staff-only, one mailbox per person). Later-profile designs, each gated by a threat-model review and its own profile cells: alumni bind through an invitation ceremony reusing the approved 72-hour expiry and 3-per-hour-per-purpose issue limit, with eligibility re-verified at acceptance; applicants get no account or session, only a one-purpose hashed applicant capability token scoped to their own application; external supervisors get an invitation-created account (feature 96) whose grant is limited to placement.attest and read of exactly the assigned placements, on the ADR-005 BFF session, expiring with the assignment or site approval, TOTP if the TVET risk review requires it.
- **O-16-2** (DECIDED). External or cross-school reviewer when a small school lacks an unconflicted reviewer (16; also 43 d, 48 c separation at small schools). **Decided value:** No self-review or self-approval exception. A conflicted step requires a second principal from the group root or the platform-assisted manual procedure; an exception, if ever allowed, is a recorded, audited policy version, never a silent merge. Protected employment decisions do not activate until a named unconflicted reviewer exists.
- **O-48-6** (DECIDED). Disposition of legacy alumni event, registration and contribution routes (48 f) and legacy asset/stock writers (58 Q5). **Decided value:** Disable (absent from the release build) until the governed delegate exists; never left reachable beside the new path.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Pyramid.** Unit (Jest for backend helpers, services and DTOs; Vitest for portal components), integration against real PostgreSQL (the canonical backend battery runs in Docker: check `docker info` first, because a dead daemon makes the run exit 0 with an empty log, a false green), contract (OpenAPI regenerated with `cd backend && npm run swagger:export`; the `openapi-freshness` CI gate fails pull requests that change controllers or DTOs without regeneration; TypeScript and Dart projections regenerate only through the pinned scripts), end-to-end (Playwright, chromium, `apps/portal/e2e`) and device (Flutter `integration_test`) only for surfaces the profile enables, load/performance against the LB-33 and LB-34 calibration rather than invented thresholds, and security (authorization, IDOR, tenant and sibling-leaf isolation negative cases).
- **Canonical gates.** `node scripts/canonical-backend-verification.mjs run`, followed immediately before reporting by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the tsc gate (ts-jest is transpile-only, so unit tests alone do not catch type errors that break the deploy build); lint 0/0; `pnpm --filter @brightpath/portal test` for portal rows; `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true` for Dart rows.
- **Mutation proof.** Every new guard, constraint or filter is proved by revert, watch the named anchor fail, restore, watch it pass; that proof is the conformance proof for the clause (SDD loop VERIFY).
- **Size caps.** Backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200 (specs exempt); over the cap, extract a `-helper.ts`.
- **Unit/contract.** `alumni.controller.spec.ts`, `dto/alumni-dto-bounds.spec.ts` (unknown-field and bounds), `alumni-contributions.controller.spec.ts`, `alumni-events.controller.spec.ts` and `alumni-events-tenant-guard.coverage-r124.spec.ts` prove capability separation and the error contract; finance specs (`refund-allocation-reversal.helper.spec.ts`, `delayed-provider-settlement-headroom.spec.ts`, `refund-exact-money.spec.ts`, `payment-provenance-guard.spec.ts`) prove headroom, currency and provenance rules.
- **Integration (real PostgreSQL).** (1) 50 parallel allocation and refund requests per settlement; (2) currency CHECK bypass attempt by direct SQL; (3) invitation replay, swap, duplicate-identity and expiry matrix; (4) eligibility creation without purpose/legal basis refused; (5) dispatch/publish/submit consent re-check between enqueue and effect; (6) check-in replay and revoked operator; (7) media publish with one withdrawn subject consent; (8) author equals dispatcher policy.
- **Isolation negatives.** Two tenants and two sibling leaves for every route.
- **Portal (Vitest).** Invitation steps with default-off choices and previews; allocation dialog headroom/conflict states; operator tabs show separate evidence/decision columns; error distinct from empty; axe checks (`AlumniDialogs`, `AlumniManager`, `EventAttendeesPage` tests extended).
- **Not applicable.** Native/device and live-provider tests are N/A for the portal-only, provider-less profile (receipts).

---

## DevSecOps & Supply Chain

- **Standards mapping.** OWASP ASVS (V4 access control, V8 data protection, V13 API) and OWASP API Security Top 10 (API1 object-level authorization, API3 property-level authorization, API5 function-level authorization, API6 sensitive business flows) are mapped per operation in the STRIDE table below.
- **Static analysis.** Semgrep invariants in `.claude/semgrep/brightpath-invariants.yml` run as a ratchet (`scripts/semgrep-invariants-ratchet.sh`; `.semgrep-baseline` may never grow); new invariant checks are added there rather than as one-off scripts; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed.
- **Secrets.** Never in code, fixtures or logs; provider keys live only in the matching secret store with rotation owned by OPS-KEYS-001; supabase-js write results (`{ error }`, never thrown) are checked wherever loss would leave money, auth or entitlement state inconsistent.
- **Dependencies.** No new runtime dependency is planned unless stated below; any addition needs licence review, maintenance status, CVE policy (Dependabot monthly, at most 2), lockfile update and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`).
- **Least privilege.** Prisma connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS is enabled on every new table as independent defence; clients make no direct Supabase business calls.
| Threat (STRIDE) | Operation | Control | Test |
|-----------------|-----------|---------|------|
| Spoofing identity | invitation accept | ceremony, single-use hashed secret, eligibility re-verify | swap/replay matrix |
| Tampering with allocations | fund allocation | exact-money, lock, currency CHECK, append-only corrections | race and CHECK tests |
| Repudiation | all transitions | audit facts with operation id, actor, authority | audit presence |
| Information disclosure | media, feedback, directory | consent per subject/purpose; 404 across scope | withdrawn-consent tests |
| Denial of service | invitations, dispatch | throttles, bounded batches, cost caps | throttle tests |
| Elevation of privilege | publish, attend, media, dispatch | distinct capabilities; author != dispatcher; ceiling service | capability separation tests |

OWASP API: API1 (object scope), API2 (broken authentication in the invitation ceremony), API3 (property whitelist), API4 (resource limits), API6 (sensitive flows: allocation, dispatch, media). Secrets: invitation secrets hashed; provider keys only in secret stores. No new dependency.

---

## Code Quality & Consistency

- **Layering.** controller (<= 150 lines) -> service (<= 200 lines) -> helper (`-helper.ts`, uncapped); DTOs validated with class-validator and documented with Swagger decorators; one error envelope with registered error codes; no raw exception text returned to clients.
- **Generated code.** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Consistency.** Server-clock instants are `timestamptz`; school-local dates use the verified column type of the CORRECT model (`@db.Date` versus `@db.Timestamptz`); `@db.Decimal` serializes to a JSON string so money DTOs use the exact-money string type; every list is paginated at 100 or fewer.
- **Reuse.** `alumni.controller.ts`/`alumni-records.service.ts` (replace `convertToAlumni`), `alumni-contribution-acknowledgment.helper.ts`, `alumni-events.controller.ts`/`service.ts`, `alumni-events-tenant-guard.ts`, finance refund/allocation helpers (`refund-allocation-reversal.helper`, headroom guards), `common/organization-scope.helper.ts`, portal `AlumniDialogs.tsx`, `AlumniDashboard.tsx`, `EventAttendeesPage.tsx`.
- **New helpers (names fixed).** `alumni-eligibility.helper.ts`, `alumni-invitation.helper.ts`, `alumni-identity-binding.helper.ts`, `fund-allocation.helper.ts` (in finance), `alumni-event-operations-capability.helper.ts`, `alumni-media-consent.helper.ts`, `alumni-thanks-dispatch.helper.ts`.
- **Consistency.** Same `intent_id`, 404-across-scope and error registry as sibling alumni and finance features; file-size caps respected (controllers <= 150, services <= 200).

---

## UX Content, Design System & Accessibility

- **Components.** MUI v7 `Stepper`, `Switch` groups, `Dialog`, `Table`, `Tabs`, `Chip` states.
- **Microcopy.** "You can say no to all of this. Nothing is shared until you choose."; "Who can see this? Only classmates of 2018."; "This invitation can no longer be used. Ask the school to send a new one."; "Headroom left: 4,000.00 KES. Another allocation is in progress."; "Checked in" (evidence) vs "Present" (decision); "You are not on the photo list because you declined. You can change this any time."
- **Navigation.** Alumni > Onboarding, Funds, Events > (Operations, Media, Feedback, Thanks); routes exist only when admitted.
- **Localisation/RTL.** English only; multi-part names preserved; currency codes always shown; logical CSS properties.
- **Low bandwidth.** 25 rows per page; no images in release 1; invitation page under a few kilobytes of data.
- **WCAG 2.2 AA.** Stepper keyboard flow, announced validation, 48 px targets, visible focus, contrast in both themes; axe plus manual screen-reader pass recorded in LB-24.

---

## Compliance & Data Governance

- **Data classes.** Eligibility (minimal, private); invitation destinations (contact); alumni identity and fields (personal); subject consents and media (personal, restricted); feedback (personal); fund allocations (financial).
- **Lawful basis and consent.** An approved alumni purpose and legal basis must exist before eligibility; invitation destinations must be verified; choices are explicit, independent and revocable; media consent per identifiable subject; guardians for minors per LB-08 rules.
- **Retention and deletion.** Declined/expired eligibility purged on the minimum schedule; consent receipts kept as proof; allocation evidence kept with the ledger; media and feedback per counsel.
- **Subject access/export.** Manual through the school in V1; no export operation.
- **Cross-border/processors.** Email, SMS or media storage providers would be new processors needing the LB-08 subprocessor list; none approved.
- **Audit trail.** Audit events listed in Security; denials logged with opaque ids.

---

## Documentation & Support

- Swagger for all new operations with deprecation notices for `POST /alumni/convert/:studentId` and `POST /alumni/donations/:donationId/thank-you`.
- Guides: "How graduates become alumni (and how they can say no)", "Allocating a gift to a fund", "Running an alumni event: publish, check-in, attendance", "Publishing event photos with consent", "Sending thank-yous".
- Runbooks for the signals and the five runbook entries above; release notes per manifest revision with dates; living data-model and finance references updated; support route: school administrator -> finance approver or event lead -> platform operator.

---

## Blueprint Reconciliation

**Spans.** BLUEPRINT.md section 24.3 (Alumni Onboarding Workflow, Alumni Portal Registration, Contribution Workflow monetary and non-monetary, Alumni Event Workflow creation and event day), 24.2 tables, 24.9. Candidates BP-CAND-0708 to BP-CAND-0713 and BP-CAND-0719 (the last through BP-BLUEPRINT-0713-MEDIA-001), with the finer-grained requirements BP-BLUEPRINT-0710-FUND-ALLOCATE-001 and the 0713 CHECKIN/ATTENDANCE/MEDIA/SURVEY/THANKS requirements (all ACCEPTED in `BLUEPRINT_RECONCILIATION.json`; spans BP-SPAN-1211, 1213, 1215, 1217, 1219, 1221 and 1230, in sections 24.3 and 24.5); decisions `DECISION::<requirement id>` (APPROVED_REQUIREMENT).

| # | Contradiction or tension | Resolution |
|---|--------------------------|------------|
| 1 | 24.3 onboarding creates a private eligibility record only; live `POST /alumni/convert/:studentId` creates an active alumni row with typed `graduation_year`, `is_contactable` default true. | RESOLVED: requirement 0708 governs; endpoint replaced; live rows re-staged as private. |
| 2 | 24.3 "Alumni Portal Registration" via a profile-approved ceremony; OWNER-IDENTITY-001 turns self-service sign-up, OAuth and magic links off in release 1 and the alumni principal is not in the profile. | RESOLVED: alumni ceremony is a later profile row. OPEN under owner decision `OWNER-IDENTITY-001` (follow-up): the ceremony and provider for alumni identity are not decided. |
| 3 | The blueprint's restricted-purpose allocation uses sample labels ("Library Books", "Scholarship Fund"); the finance schema has no fund model and LB-07-FINANCE computes no tax and has no donation policy. | OPEN: fund catalogue and accounting treatment are school finance policy and counsel values, owner decisions `OWNER-FINANCE-001` (LB-07-FINANCE) and `OWNER-LEGAL-001` (LB-08); until supplied, fund allocation stays disabled. |
| 4 | 24.3 Event Day lists check-in, attendance, feedback, media and thank-you as one flow; requirements 0713-* make each separately authorized. | RESOLVED: separated capabilities and consents. |
| 5 | 24.3 invitations by email/SMS providers; OWNER-PROVIDER-001/OWNER-COMMS-001 disable SMS, WhatsApp, push and non-staff mail. | RESOLVED: disabled in V1; the consent regime for alumni mail is an OPEN item under `OWNER-COMMS-001` (LB-07-COMMS) and `OWNER-LEGAL-001` (LB-08). |
| 6 | Overlap with feature BPB-ALUMNI-EVENT-MODEL: 0704 (check-in evidence model) vs 0713-CHECKIN (operator operation). | RESOLVED by boundary: feature 46 owns tables and evidence rules; this feature owns operator operations and capability separation; both carry anchors. |
| 7 | 24.3 "Collect feedback (post-event survey)" implies all attendees; 0713-SURVEY requires the exact grant. | RESOLVED by requirement. |
| 8 | Live `acknowledgment_sent` flag (thank-you) suggests delivery; 0713-THANKS needs author/dispatcher authority and delivery identity. | RESOLVED: flag retired; delivery state is its own record. |

---

## Acceptance Criteria (Gherkin)

### US-48.1 — Graduation creates only a private eligibility record

#### Scenario: Graduation with an ignored invitation creates no searchable profile (AC BP-BLUEPRINT-0708-AC-001; requirement BP-BLUEPRINT-0708-001)
*   **Given** a learner's award is published and an approved alumni purpose and legal basis exist
*   **And** the invitation destination is verified and the channel is consented
*   **When** the invitation is ignored, declined, expires, bounces or is later withdrawn
*   **And** a second graduation occurs without an approved purpose or legal basis, and a third with an unverified destination
*   **Then** only the first graduate has a minimum private eligibility record, holding references and no copied student data
*   **And** none of the outcomes creates a searchable alumni profile or changes the academic record
*   **And** for the second and third graduation no invitation is created and the person's status is not disclosed to the unverified destination

---

### US-48.2 — Bind the alumnus explicitly and publish field by field

#### Scenario: Swapped or expired invitation cannot bind a wrong or second alumnus (AC BP-BLUEPRINT-0709-AC-001; requirement BP-BLUEPRINT-0709-001)
*   **Given** an alumni invitation for graduate G
*   **And** another authenticated principal P who is not G
*   **When** P opens the swapped or expired invitation
*   **And** the invitation is replayed or a duplicate identity is submitted
*   **And** the verified graduate supplies fields and independent revocable choices
*   **Then** eligibility is re-verified and binding is refused for P with no profile data created
*   **And** no second or wrongly bound alumnus results from replay or duplicates
*   **And** no student data is copied; choices are explicit and independent
*   **And** only an authorized, reviewable field publication exposes a field to the selected audience

---

### US-48.3 — Allocate settled money to a restricted fund within exact headroom

#### Scenario: Fund allocation conserves headroom under race with refund (AC BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001; requirement BP-BLUEPRINT-0710-FUND-ALLOCATE-001)
*   **Given** an authentic settled contribution of 10,000.00 KES and an approved restricted fund in KES
*   **When** allocations and a refund race on the same settlement
*   **And** an allocation names the wrong fund, wrong purpose, wrong currency or uses stale authority
*   **Then** the allocation total never exceeds settled-and-refundable headroom
*   **And** the wrong fund, purpose, currency or stale authority is denied
*   **And** a correction appends a linked fact and the original restricted purpose remains attributable
*   **And** no partial allocation is stored on a conflict

#### Scenario: Contribution reconciles to one exact settlement and one ledger state (AC BP-BLUEPRINT-0710-FRESH023-AC-001; requirement BP-BLUEPRINT-0710-FUND-ALLOCATE-001)
*   **Given** a contribution reconciled to one exact authentic settlement
*   **When** it is allocated to its approved restricted purpose and currency, concurrently with a refund, then corrected
*   **Then** settled and refundable headroom is conserved
*   **And** the correction appends evidence
*   **And** receipts and reports derive exactly the same ledger state
*   **And** a reference to a non-authentic or different-currency settlement is refused

---

### US-48.4 — Approve, schedule and verify non-financial contributions as service outcomes

#### Scenario: A missed mentorship session is not a completed contribution (AC BP-BLUEPRINT-0711-AC-001; requirement BP-BLUEPRINT-0711-001)
*   **Given** a mentorship or guest-service offer by an alumnus
*   **And** a conflicted actor and a conflict-checked actor with the exact contribution capability
*   **When** the conflicted actor tries to accept
*   **And** the conflict-checked actor accepts and a scheduler schedules the session
*   **And** the session is missed
*   **Then** the conflicted or unauthorized acceptance is denied
*   **And** the retained state distinguishes offered, accepted and scheduled from independently evidenced completion
*   **And** the missed or unproved performance remains incomplete rather than a completed contribution
*   **And** signal `contribution_indeterminate_age` tracks the age

---

### US-48.5 — Publish events and invitations to a server-derived audience

#### Scenario: Publish an event and deny invitations after consent withdrawal (AC BP-BLUEPRINT-0712-AC-001; requirement BP-BLUEPRINT-0712-001)
*   **Given** a current event creator with the publish capability
*   **And** a server-derived approved audience, window, capacity and fee policy
*   **When** I publish the exact event version
*   **And** a recipient withdraws communication consent while invitations are queued
*   **And** a client sends an all-alumni filter or an unadmitted provider is configured
*   **Then** queued invitations deny the revoked recipient without changing event publication or inventing fee settlement
*   **And** registration respects the reservation policy and any separate fee or waiver, and the operator sees only the permitted minimum projection
*   **And** the all-alumni filter, unadmitted provider and stale authority create no publication, invitation or settlement
*   **And** signal `alumni_invitation_denied` is emitted

---

### US-48.6 — Check-in, attendance and participation are separate decisions

#### Scenario: Attendance does not authorize media, feedback or messages (AC BP-BLUEPRINT-0713-AC-001; requirement BP-BLUEPRINT-0713-001)
*   **Given** a participant who attended an event but declined surveys and photos
*   **When** an operator attempts to publish media including them, to collect feedback from them or to send unrelated messages
*   **Then** media publication, feedback collection and unrelated messaging are each denied
*   **And** attendance and registration facts silently grant none of those permissions
*   **And** the denials are audited without exposing the participant
*   **And** other event outcomes are unchanged

#### Scenario: Check-in evidence is idempotent, scoped and correctable (AC BP-BLUEPRINT-0713-CHECKIN-AC-001; requirement BP-BLUEPRINT-0713-CHECKIN-001)
*   **Given** an authorized operator and a permitted participant for an exact event
*   **When** I record the evidence and repeat the same intent
*   **And** I submit it for another event or participant, or as a revoked operator
*   **And** I later correct the evidence
*   **Then** exactly one valid item is retained
*   **And** the other-event, other-participant and revoked-operator submissions are denied
*   **And** the correction appends attribution
*   **And** dependent attendance decisions are marked for reassessment and no media or marketing consent is granted

#### Scenario: Attendance is decided from check-in evidence with retained history (AC BP-BLUEPRINT-0713-ATTENDANCE-AC-001; requirement BP-BLUEPRINT-0713-ATTENDANCE-001)
*   **Given** valid check-in evidence for a registered participant
*   **And** an authorized attendance decider for the exact event and version
*   **When** I record present, then correct disputed evidence and reassess
*   **And** a wrong operator, event or version tries the same, or only registration exists
*   **Then** present is recorded with reason and version, and the correction and reassessment retain history
*   **And** registration alone cannot mark present or no-show
*   **And** the wrong operator, event or version is denied
*   **And** attendance creates no survey, media or communication permission

#### Scenario: Check-in and corrected attendance opt nobody into feedback, media or messages (AC BP-BLUEPRINT-0713-FRESH024-AC-001; requirement BP-BLUEPRINT-0713-ATTENDANCE-001)
*   **Given** an authorized operator, an exact event and a participant
*   **When** the operator records check-in evidence and a separate corrected attendance decision
*   **Then** registration alone creates neither attended nor no-show state
*   **And** the corrected attendance is a separate versioned decision
*   **And** the participant is not opted into feedback, media or messages
*   **And** the original evidence remains available

---

### US-48.7 — Publish event media only with publisher authority and subject consent

#### Scenario: Media publishes only with publisher authority and current subject consent (AC BP-BLUEPRINT-0713-MEDIA-AC-001; requirement BP-BLUEPRINT-0713-MEDIA-001)
*   **Given** an authorized publisher and an event media version with identifiable participants
*   **And** one participant withdraws a required grant before publication
*   **When** the publisher publishes the version
*   **And** the actor or audience is substituted before publication
*   **And** the publish call is retried
*   **Then** only the approved media fields, version and audience are published for subjects with current consent
*   **And** the withdrawn-consent and substituted actor or audience disclosures are denied and `event_media_denied` is emitted
*   **And** attendance grants no publication authority and participant consent never creates publisher capability
*   **And** retry preserves one attributable version

---

### US-48.8 — Collect feedback only from participants with the exact grant

#### Scenario: Feedback requires the exact grant and excludes withdrawn participants (AC BP-BLUEPRINT-0713-SURVEY-AC-001; requirement BP-BLUEPRINT-0713-SURVEY-001)
*   **Given** a participant with the exact approved submit-feedback grant
*   **And** a participant who declined or withdrew that purpose
*   **When** the first participant submits feedback once and retries
*   **And** the second participant is included in a queued or offline retry
*   **Then** the intended operation completes once with a retained version, receipt and current audience
*   **And** the declined or withdrawn participant is excluded, including queued and offline retries
*   **And** other event outcomes remain unchanged
*   **And** event attendance alone never authorizes the submission

---

### US-48.9 — Send a thank-you under separate author and dispatcher authority

#### Scenario: Thank-you needs separate author and dispatcher authority and fresh consent (AC BP-BLUEPRINT-0713-THANKS-AC-001; requirement BP-BLUEPRINT-0713-THANKS-001)
*   **Given** a permitted author who composed minimum approved content
*   **And** a separately authorized dispatcher and the current eligible recipient
*   **When** the dispatcher sends
*   **And** the author, dispatcher, recipient, purpose or consent changes before effect
*   **And** the dispatch is retried
*   **Then** the thank-you is sent to the server-derived eligible recipient only
*   **And** the stale dispatch is denied
*   **And** no attendance or registration fact silently grants messaging authority
*   **And** retry reconciles the original delivery identity

---

## Test Coverage Map

One row per `ac_map` entry of every graph task, in `ac_map` order; the same rows are in `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json`. D1 rows are specification-trace anchors. D2 to D5 anchors name cases to be authored in the listed spec file unless a case of that name already exists; no row claims present coverage. Files outside a task's declared write paths are listed in `new_paths` of the anchors file and join that task's write scope.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Graduation with an ignored invitation creates no searchable profile | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0708-001 | BP-BLUEPRINT-0708-AC-001 | `SPEC-CASE requirement-trace` |
| Swapped or expired invitation cannot bind a wrong or second alumnus | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0709-001 | BP-BLUEPRINT-0709-AC-001 | `SPEC-CASE requirement-trace` |
| Fund allocation conserves headroom under race with refund | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 | `SPEC-CASE requirement-trace` |
| Contribution reconciles to one exact settlement and one ledger state | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FRESH023-AC-001 | `SPEC-CASE requirement-trace` |
| A missed mentorship session is not a completed contribution | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0711-001 | BP-BLUEPRINT-0711-AC-001 | `SPEC-CASE requirement-trace` |
| Publish an event and deny invitations after consent withdrawal | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0712-001 | BP-BLUEPRINT-0712-AC-001 | `SPEC-CASE requirement-trace` |
| Attendance does not authorize media, feedback or messages | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-001 | BP-BLUEPRINT-0713-AC-001 | `SPEC-CASE requirement-trace` |
| Attendance is decided from check-in evidence with retained history | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-ATTENDANCE-AC-001 | `SPEC-CASE requirement-trace` |
| Check-in and corrected attendance opt nobody into feedback, media or messages | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-FRESH024-AC-001 | `SPEC-CASE requirement-trace` |
| Check-in evidence is idempotent, scoped and correctable | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-CHECKIN-001 | BP-BLUEPRINT-0713-CHECKIN-AC-001 | `SPEC-CASE requirement-trace` |
| Media publishes only with publisher authority and current subject consent | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-MEDIA-001 | BP-BLUEPRINT-0713-MEDIA-AC-001 | `SPEC-CASE requirement-trace` |
| Feedback requires the exact grant and excludes withdrawn participants | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-SURVEY-001 | BP-BLUEPRINT-0713-SURVEY-AC-001 | `SPEC-CASE requirement-trace` |
| Thank-you needs separate author and dispatcher authority and fresh consent | PRODUCT-D1-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-THANKS-001 | BP-BLUEPRINT-0713-THANKS-AC-001 | `SPEC-CASE requirement-trace` |
| Graduation with an ignored invitation creates no searchable profile | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0708-001 | BP-BLUEPRINT-0708-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0708-AC-001 Graduation with an ignored invitation creates no searchable profile` |
| Swapped or expired invitation cannot bind a wrong or second alumnus | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0709-001 | BP-BLUEPRINT-0709-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0709-AC-001 Swapped or expired invitation cannot bind a wrong or second alumnus` |
| Fund allocation conserves headroom under race with refund | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 Fund allocation conserves headroom under race with refund` |
| Contribution reconciles to one exact settlement and one ledger state | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FRESH023-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0710-FRESH023-AC-001 Contribution reconciles to one exact settlement and one ledger state` |
| A missed mentorship session is not a completed contribution | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0711-001 | BP-BLUEPRINT-0711-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0711-AC-001 A missed mentorship session is not a completed contribution` |
| Publish an event and deny invitations after consent withdrawal | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0712-001 | BP-BLUEPRINT-0712-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0712-AC-001 Publish an event and deny invitations after consent withdrawal` |
| Attendance does not authorize media, feedback or messages | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-001 | BP-BLUEPRINT-0713-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0713-AC-001 Attendance does not authorize media, feedback or messages` |
| Attendance is decided from check-in evidence with retained history | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-ATTENDANCE-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0713-ATTENDANCE-AC-001 Attendance is decided from check-in evidence with retained history` |
| Check-in and corrected attendance opt nobody into feedback, media or messages | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-FRESH024-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0713-FRESH024-AC-001 Check-in and corrected attendance opt nobody into feedback, media or messages` |
| Check-in evidence is idempotent, scoped and correctable | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-CHECKIN-001 | BP-BLUEPRINT-0713-CHECKIN-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0713-CHECKIN-AC-001 Check-in evidence is idempotent, scoped and correctable` |
| Media publishes only with publisher authority and current subject consent | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-MEDIA-001 | BP-BLUEPRINT-0713-MEDIA-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0713-MEDIA-AC-001 Media publishes only with publisher authority and current subject consent` |
| Feedback requires the exact grant and excludes withdrawn participants | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-SURVEY-001 | BP-BLUEPRINT-0713-SURVEY-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0713-SURVEY-AC-001 Feedback requires the exact grant and excludes withdrawn participants` |
| Thank-you needs separate author and dispatcher authority and fresh consent | PRODUCT-D2-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-THANKS-001 | BP-BLUEPRINT-0713-THANKS-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.spec.ts::graph-alumni-onboarding-events-contribution policy BP-BLUEPRINT-0713-THANKS-AC-001 Thank-you needs separate author and dispatcher authority and fresh consent` |
| Graduation with an ignored invitation creates no searchable profile | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0708-001 | BP-BLUEPRINT-0708-AC-001 | `JEST-CASE backend/src/alumni/alumni.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0708-AC-001 Graduation with an ignored invitation creates no searchable profile` |
| Swapped or expired invitation cannot bind a wrong or second alumnus | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0709-001 | BP-BLUEPRINT-0709-AC-001 | `JEST-CASE backend/src/alumni/alumni.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0709-AC-001 Swapped or expired invitation cannot bind a wrong or second alumnus` |
| Fund allocation conserves headroom under race with refund | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 | `JEST-CASE backend/src/finance/refund-allocation-reversal.helper.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 Fund allocation conserves headroom under race with refund` |
| Contribution reconciles to one exact settlement and one ledger state | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FRESH023-AC-001 | `JEST-CASE backend/src/finance/refund-exact-money.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0710-FRESH023-AC-001 Contribution reconciles to one exact settlement and one ledger state` |
| A missed mentorship session is not a completed contribution | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0711-001 | BP-BLUEPRINT-0711-AC-001 | `JEST-CASE backend/src/alumni/alumni-contributions.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0711-AC-001 A missed mentorship session is not a completed contribution` |
| Publish an event and deny invitations after consent withdrawal | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0712-001 | BP-BLUEPRINT-0712-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0712-AC-001 Publish an event and deny invitations after consent withdrawal` |
| Attendance does not authorize media, feedback or messages | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-001 | BP-BLUEPRINT-0713-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0713-AC-001 Attendance does not authorize media, feedback or messages` |
| Attendance is decided from check-in evidence with retained history | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-ATTENDANCE-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0713-ATTENDANCE-AC-001 Attendance is decided from check-in evidence with retained history` |
| Check-in and corrected attendance opt nobody into feedback, media or messages | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-FRESH024-AC-001 | `JEST-CASE backend/src/alumni/alumni-events-tenant-guard.coverage-r124.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0713-FRESH024-AC-001 Check-in and corrected attendance opt nobody into feedback, media or messages` |
| Check-in evidence is idempotent, scoped and correctable | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-CHECKIN-001 | BP-BLUEPRINT-0713-CHECKIN-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0713-CHECKIN-AC-001 Check-in evidence is idempotent, scoped and correctable` |
| Media publishes only with publisher authority and current subject consent | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-MEDIA-001 | BP-BLUEPRINT-0713-MEDIA-AC-001 | `JEST-CASE backend/src/events/events.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0713-MEDIA-AC-001 Media publishes only with publisher authority and current subject consent` |
| Feedback requires the exact grant and excludes withdrawn participants | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-SURVEY-001 | BP-BLUEPRINT-0713-SURVEY-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0713-SURVEY-AC-001 Feedback requires the exact grant and excludes withdrawn participants` |
| Thank-you needs separate author and dispatcher authority and fresh consent | PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-THANKS-001 | BP-BLUEPRINT-0713-THANKS-AC-001 | `JEST-CASE backend/src/alumni/alumni-contributions.controller.spec.ts::graph-alumni-onboarding-events-contribution D3 contract BP-BLUEPRINT-0713-THANKS-AC-001 Thank-you needs separate author and dispatcher authority and fresh consent` |
| Graduation with an ignored invitation creates no searchable profile | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0708-001 | BP-BLUEPRINT-0708-AC-001 | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0708-AC-001 Graduation with an ignored invitation creates no searchable profile` |
| Swapped or expired invitation cannot bind a wrong or second alumnus | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0709-001 | BP-BLUEPRINT-0709-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0709-AC-001 Swapped or expired invitation cannot bind a wrong or second alumnus` |
| Fund allocation conserves headroom under race with refund | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 | `JEST-CASE backend/src/finance/delayed-provider-settlement-headroom.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 Fund allocation conserves headroom under race with refund` |
| Contribution reconciles to one exact settlement and one ledger state | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FRESH023-AC-001 | `JEST-CASE backend/src/finance/payment-provenance-guard.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0710-FRESH023-AC-001 Contribution reconciles to one exact settlement and one ledger state` |
| A missed mentorship session is not a completed contribution | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0711-001 | BP-BLUEPRINT-0711-AC-001 | `JEST-CASE backend/src/alumni/alumni.service.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0711-AC-001 A missed mentorship session is not a completed contribution` |
| Publish an event and deny invitations after consent withdrawal | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0712-001 | BP-BLUEPRINT-0712-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0712-AC-001 Publish an event and deny invitations after consent withdrawal` |
| Attendance does not authorize media, feedback or messages | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-001 | BP-BLUEPRINT-0713-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0713-AC-001 Attendance does not authorize media, feedback or messages` |
| Attendance is decided from check-in evidence with retained history | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-ATTENDANCE-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0713-ATTENDANCE-AC-001 Attendance is decided from check-in evidence with retained history` |
| Check-in and corrected attendance opt nobody into feedback, media or messages | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-FRESH024-AC-001 | `VITEST-CASE apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0713-FRESH024-AC-001 Check-in and corrected attendance opt nobody into feedback, media or messages` |
| Check-in evidence is idempotent, scoped and correctable | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-CHECKIN-001 | BP-BLUEPRINT-0713-CHECKIN-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0713-CHECKIN-AC-001 Check-in evidence is idempotent, scoped and correctable` |
| Media publishes only with publisher authority and current subject consent | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-MEDIA-001 | BP-BLUEPRINT-0713-MEDIA-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0713-MEDIA-AC-001 Media publishes only with publisher authority and current subject consent` |
| Feedback requires the exact grant and excludes withdrawn participants | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-SURVEY-001 | BP-BLUEPRINT-0713-SURVEY-AC-001 | `JEST-CASE backend/src/alumni/alumni-events.service.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0713-SURVEY-AC-001 Feedback requires the exact grant and excludes withdrawn participants` |
| Thank-you needs separate author and dispatcher authority and fresh consent | PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-THANKS-001 | BP-BLUEPRINT-0713-THANKS-AC-001 | `JEST-CASE backend/src/events/events.service.spec.ts::graph-alumni-onboarding-events-contribution D4 behaviour BP-BLUEPRINT-0713-THANKS-AC-001 Thank-you needs separate author and dispatcher authority and fresh consent` |
| Graduation with an ignored invitation creates no searchable profile | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0708-001 | BP-BLUEPRINT-0708-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0708-AC-001 Graduation with an ignored invitation creates no searchable profile` |
| Swapped or expired invitation cannot bind a wrong or second alumnus | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0709-001 | BP-BLUEPRINT-0709-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0709-AC-001 Swapped or expired invitation cannot bind a wrong or second alumnus` |
| Fund allocation conserves headroom under race with refund | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001 Fund allocation conserves headroom under race with refund` |
| Contribution reconciles to one exact settlement and one ledger state | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FRESH023-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0710-FRESH023-AC-001 Contribution reconciles to one exact settlement and one ledger state` |
| A missed mentorship session is not a completed contribution | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0711-001 | BP-BLUEPRINT-0711-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0711-AC-001 A missed mentorship session is not a completed contribution` |
| Publish an event and deny invitations after consent withdrawal | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0712-001 | BP-BLUEPRINT-0712-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0712-AC-001 Publish an event and deny invitations after consent withdrawal` |
| Attendance does not authorize media, feedback or messages | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-001 | BP-BLUEPRINT-0713-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0713-AC-001 Attendance does not authorize media, feedback or messages` |
| Attendance is decided from check-in evidence with retained history | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-ATTENDANCE-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0713-ATTENDANCE-AC-001 Attendance is decided from check-in evidence with retained history` |
| Check-in and corrected attendance opt nobody into feedback, media or messages | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-FRESH024-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0713-FRESH024-AC-001 Check-in and corrected attendance opt nobody into feedback, media or messages` |
| Check-in evidence is idempotent, scoped and correctable | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-CHECKIN-001 | BP-BLUEPRINT-0713-CHECKIN-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0713-CHECKIN-AC-001 Check-in evidence is idempotent, scoped and correctable` |
| Media publishes only with publisher authority and current subject consent | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-MEDIA-001 | BP-BLUEPRINT-0713-MEDIA-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0713-MEDIA-AC-001 Media publishes only with publisher authority and current subject consent` |
| Feedback requires the exact grant and excludes withdrawn participants | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-SURVEY-001 | BP-BLUEPRINT-0713-SURVEY-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0713-SURVEY-AC-001 Feedback requires the exact grant and excludes withdrawn participants` |
| Thank-you needs separate author and dispatcher authority and fresh consent | PRODUCT-D5-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION | BP-BLUEPRINT-0713-THANKS-001 | BP-BLUEPRINT-0713-THANKS-AC-001 | `JEST-CASE backend/src/common/graph-alumni-onboarding-events-contribution-acceptance.spec.ts::graph-alumni-onboarding-events-contribution acceptance BP-BLUEPRINT-0713-THANKS-AC-001 Thank-you needs separate author and dispatcher authority and fresh consent` |

**Anchor files added to task write scope (`new_paths`):**

- PRODUCT-D4-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION: `apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx`, `apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx`

---

## Agent implementation request

Copy this block when asking an agent to implement the feature (`@` this file and its anchors file):

```text
Implement feature 48 (Alumni Onboarding, Event Operations and Contribution Workflows) from features/feature-48-alumni-onboarding-events-contribution.md on branch `feature/48-alumni-onboarding-events-contribution`.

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

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION`: `backend/src/alumni/alumni-onboarding-events-contribution.controller.ts`, `backend/src/alumni/alumni-onboarding-events-contribution.helper.ts`, `backend/src/alumni/dto/alumni-onboarding-events-contribution.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (`cd backend && npm run swagger:export`, then the pinned generators)
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong relationship, revoked grant, disabled operation)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] legacy `POST /alumni/convert/:studentId` and acknowledgment-flag path removed and proved absent
- [ ] allocation headroom race suite (50 parallel requests) and currency CHECK proof pass and are mutation-proved
- [ ] six separations (publish, check-in, attendance, media, survey, thanks) each proved by a negative capability test
- [ ] every live alumni writer listed in API Requirements delegates to its replacement contract or answers disabled, proved by a route-inventory test; `POST /alumni/registrations/:id/attend` cannot mark attendance without check-in evidence
- [ ] invitation issue and claim bounds (3 per hour per purpose; 3 claim attempts; 72-hour default expiry) enforced through shared fail-closed counters

---

## Out of Scope

- Contribution families, finance links and in-kind valuation: `features/feature-44-alumni-contribution-model.md`.
- Event, reservation, guest and check-in data model and DST rules: `features/feature-46-alumni-event-model.md`.
- Directory, mentorship and success stories: `features/feature-45-alumni-directory-mentorship.md`.
- Jobs, newsletters, reminders, fundraising messages, forums and community links: `features/feature-47-alumni-jobs-community.md`.
- Alumni profile storage, purpose grants and contact partitions: BPB-ALUMNI-PROFILE-CONSENT.
- Employment outcomes, international chapters and analytics: BPB-ALUMNI-OUTCOMES-INTERNATIONAL.
- Provider payments, recurring mandates, receipts generation and tax rulings.
- File upload, media storage and native event-day check-in (OWNER-FILE-001; later profile).
- Alumni ceremony provider selection beyond the BFF (OWNER-IDENTITY-001 follow-up).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|------|-----------------------------------|-------|
| Eligibility, invitation, identity binding | **Disabled / absent** (outside list A; staff-only cohort) | `ReleaseAdmissionGuard` 503 until a profile admits. |
| Restricted fund allocation | **Disabled**; manual settlement (list A row 38) and correction (row 40) are only *proposed* ENABLED in the draft, unapproved profile and are not consumed here | Waiting on fund catalogue and accounting policy (LB-07-FINANCE, LB-08). |
| Non-financial contribution lifecycle | Disabled | Depends on feature 44 and a conflict policy. |
| Event publication, invitations, thank-you | Disabled (OWNER-COMMS-001, OWNER-PROVIDER-001) | |
| Check-in, attendance decision | Disabled; native check-in is a later profile | |
| Media and survey free text | Disabled (OWNER-FILE-001) | |
| Legacy `convert` and acknowledgment flag | Guarded off now; removed with the migration | |
| Native app / PWA | Out of profile | |

**Activation blockers from the register (generated).** 11 of the 11 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answers below are falsifiable; where evidence is missing the item is open, not assumed.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Reconciled sources: PRODUCT_SPEC rows BP-BLUEPRINT-0708-001 to 0713-* (APPROVED_REQUIREMENT, full-scope unapproved set); BLUEPRINT.md 24.3 workflows and 24.2 tables; candidates BP-CAND-0708 to 0713; FIRST_SCHOOL_PORTAL_V1 (alumni, messaging, files off); owner decisions LB-04, LB-07-FINANCE, LB-06-F19, LB-07-COMMS, OWNER-IDENTITY-001, OWNER-FILE-001, OWNER-PROVIDER-001, LB-08.
- Current-state evidence read on 2026-10-09: `convertToAlumni` creates an active alumni row from an admin-typed year; `alumni.is_contactable` defaults true; `alumni_event_registrations.attendance_status` is overloaded and `markAttendance` decides from a registration id; `acknowledgment_sent` is a flag with no delivery; the finance schema (`payments`, `refunds`) has no fund or restricted-purpose allocation model.
- Limits: no school has run alumni onboarding, fundraising allocation or event operations on the platform; fund and consent policy values are unknown; owner decisions are unsigned.

Evidence that would prove this specification wrong (falsifiers) and what happens if one is observed:

- A race run shows allocations above settled-minus-refunded headroom: the headroom model is wrong.
- A real school wants to import an existing alumni list with consent evidence from paper: the eligibility-first flow needs an import path with evidence, which this spec does not define.
- Counsel rules that an invitation to a graduate needs a different lawful basis or notice: the eligibility and invitation steps change.
- Finance policy shows restricted funds are tracked outside the platform ledger: the fund-allocation model should reference external records instead.
- Separation of publisher, operator, attendance decider, author and dispatcher is impractical for a one-person alumni office: a documented separation-of-duties exception policy is needed, not silent merging.

A falsifier returns the work to the earliest affected phase and repairs the clause before any test or code is made green against it.

### 2. Implementation conformance

Chain per requirement: requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control.

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----|----------|-------------------------|----------------------|-------------------|------------------|
| BP-BLUEPRINT-0708-001 | BP-BLUEPRINT-0708-AC-001 | `DECISION::BP-BLUEPRINT-0708-001` (BP-CAND-0708) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni.controller.spec.ts`; `backend/src/alumni/alumni.service.spec.ts` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0708-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0709-001 | BP-BLUEPRINT-0709-AC-001 | `DECISION::BP-BLUEPRINT-0709-001` (BP-CAND-0709) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni.controller.spec.ts`; `apps/portal/src/tests/pages/alumni/AlumniDialogs.test.tsx` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0709-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0710-FUND-ALLOCATE-001 | BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001, BP-BLUEPRINT-0710-FRESH023-AC-001 | `DECISION::BP-BLUEPRINT-0710-FUND-ALLOCATE-001` (BP-CAND-0710) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/finance/refund-allocation-reversal.helper.spec.ts`; `backend/src/finance/delayed-provider-settlement-headroom.spec.ts`; `backend/src/finance/refund-exact-money.spec.ts`; `backend/src/finance/payment-provenance-guard.spec.ts` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001, BP-BLUEPRINT-0710-FRESH023-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0711-001 | BP-BLUEPRINT-0711-AC-001 | `DECISION::BP-BLUEPRINT-0711-001` (BP-CAND-0711) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni-contributions.controller.spec.ts`; `backend/src/alumni/alumni.service.spec.ts` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0711-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0712-001 | BP-BLUEPRINT-0712-AC-001 | `DECISION::BP-BLUEPRINT-0712-001` (BP-CAND-0712) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0712-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0713-001 | BP-BLUEPRINT-0713-AC-001 | `DECISION::BP-BLUEPRINT-0713-001` (BP-CAND-0713) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0713-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0713-ATTENDANCE-001 | BP-BLUEPRINT-0713-ATTENDANCE-AC-001, BP-BLUEPRINT-0713-FRESH024-AC-001 | `DECISION::BP-BLUEPRINT-0713-ATTENDANCE-001` (BP-CAND-0713) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts`; `backend/src/alumni/alumni-events-tenant-guard.coverage-r124.spec.ts`; `apps/portal/src/tests/pages/events/EventAttendeesPage.test.tsx` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0713-ATTENDANCE-AC-001, BP-BLUEPRINT-0713-FRESH024-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0713-CHECKIN-001 | BP-BLUEPRINT-0713-CHECKIN-AC-001 | `DECISION::BP-BLUEPRINT-0713-CHECKIN-001` (BP-CAND-0713) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0713-CHECKIN-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0713-MEDIA-001 | BP-BLUEPRINT-0713-MEDIA-AC-001 | `DECISION::BP-BLUEPRINT-0713-MEDIA-001` (BP-CAND-0713, BP-CAND-0719) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/events/events.controller.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0713-MEDIA-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0713-SURVEY-001 | BP-BLUEPRINT-0713-SURVEY-AC-001 | `DECISION::BP-BLUEPRINT-0713-SURVEY-001` (BP-CAND-0713) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni-events.controller.spec.ts`; `backend/src/alumni/alumni-events.service.spec.ts` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0713-SURVEY-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |
| BP-BLUEPRINT-0713-THANKS-001 | BP-BLUEPRINT-0713-THANKS-AC-001 | `DECISION::BP-BLUEPRINT-0713-THANKS-001` (BP-CAND-0713) | `backend/src/common/graph-alumni-onboarding-events-contribution-policy-helper.ts`; `backend/src/alumni/alumni-contributions.controller.spec.ts`; `backend/src/events/events.service.spec.ts` | `graph-alumni-onboarding-events-contribution-acceptance.spec.ts` cases for BP-BLUEPRINT-0713-THANKS-AC-001; `features/anchors/BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION.json` | alumni_invitation_denied, contribution_indeterminate_age and event_media_denied | Reverify identity, reconcile original provider/manual settlement and revoke new media/contact access while preserving authorized contribution and award history. |

**Detect, contain, reverse.** Detection: `alumni_invitation_denied`, `contribution_indeterminate_age`, `event_media_denied`, `alumni_identity_conflict`, `purpose_grant_missing`, `field_disclosure_denied`, headroom conflicts. Containment: flags `alumni.onboarding.enabled`, `alumni.fundalloc.enabled`, `alumni.eventops.enabled` off; operations absent from the ENABLED set; legacy `convert` and acknowledgment routes guarded; `ReleaseAdmissionGuard` as outer containment (not conformance evidence). Reversal: withdraw affected discovery grants, preserve academic evidence, reverify alumni linkage, reconcile settlement and revoke new media/contact access while preserving authorized contribution and award history; expand/contract migration; rollback disables flags and keeps expanded schema.

### 3. Completion path

| State | What makes this feature reach it |
|-------|----------------------------------|
| IMPLEMENTED | Eligibility/invitation/binding, fund allocation, event-operation, media, survey and thanks services, migration and portal pages written; anchors authored for all 13 `ac_map` entries; legacy `convert` replaced. |
| VERIFIED | All anchors green on the exact tree with mutation proof of headroom, currency, invitation, consent re-check and capability separations; isolation negatives with two tenants and two sibling leaves; 50-parallel allocation suite. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | Exact artifact and reversible migration ready; fund catalogue and accounting policy, alumni lawful basis and notices, separation-of-duties policy and provider scope decided; profile row admitted through the signed manifest. |
| PRODUCTION-COMPLETE | Deployed for a school that enabled alumni; a real graduate cohort onboarded with explicit choices, one allocation and one event run through check-in, attendance and thanks with healthy signals through the observation window; follow-ups owned. Not reachable in FIRST_SCHOOL_PORTAL_V1. |

Owned follow-ups and FIXED-NOT-LIVE rules:

- FIXED-NOT-LIVE rule: repository work is never called live while fund policy, alumni lawful basis, ceremony/provider scope or the profile row is undecided.
- Owner actions: supply the fund catalogue and accounting treatment; decide alumni identity ceremony and provider; approve separation-of-duties policy; confirm media consent rules with counsel (LB-08).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## Route doors (P5 41, PROVISIONAL)

Supervisor ruling 2026-12-23; the owner confirms before main.

- **AO-5 Door** A named stored grant admits at its school only: a feature 48 staff route refused by the role gate admits a holder of the exact capability its service checks, scoped to the schools that hold it. A sibling school, a revoked grant and no grant are refused; the release flags still apply.
- **AO-6 No door** A route whose capability needs a second factor (contribution acceptance and verification, media draft and publication), or has no catalogued capability, gets no door. PROVISIONAL: `alumni.event.publish` and `alumni.invite` took a second factor later (feature 30); their doors stay and refuse a holder without the session's second factor with the step-up code (INV-AUTHZ-610).

### Restricted fund catalogue lifecycle (J175)

PROVISIONAL round 2: AC1 serialize on the scoped source payment, including linked collection returns and net allocations in both directions. AC2 use the contribution finance link, then offer original allocations and linked corrections by school and fund in keyset pages to correctors only. AC3 purposes have a 200-character limit throughout; validate before reserving an intent. Only a pre-dispatch refusal is offline. A lost reply or indeterminate conflict keeps the original decision pending.

PROVISIONAL (owner confirms before main). A `finance.fund.allocate` holder drafts a fund (name, purpose restriction, currency) and may edit only their own draft. A different person holding `finance.fund.correct` approves it; only an approved (`ACTIVE`) fund takes allocations. A `finance.fund.correct` holder closes it. An approved fund's purpose and currency never change. Either holder lists and reads. Approval compares the displayed draft version and requires a current session factor.

**Money (FR-005, FR-006).** The finance ledger's currency exponent table (feature 18 FR-009) decides the minor digits of a fund allocation, of the settlement, refunds and reversals it is measured against, and of what the screen shows, never `Intl` or a fixed two. A fund is drafted or edited only in a currency the table lists. A settlement whose currency the table does not list, or whose amount does not fit that minor unit, is refused as not authentic.

### Picking the settlement to allocate (b1231)

PROVISIONAL (owner confirms before main). The lifecycle establishes the approved purpose, SL-1 selects the settlement, and the allocation and its correction conserve headroom. These bindings trace to FR-005 / FR-006 (`BP-BLUEPRINT-0710-FUND-ALLOCATE-001`), on no release list. The staff entry offers settled donations to pick from; no id is typed or pasted. `GET /finance/fund-allocations/settlements` answers them, behind the same guard chain, flag and stored `finance.fund.allocate` grant as `POST /finance/fund-allocations`; it adds no holder and no role. `finance.fund.correct` alone is refused.

- **SL-1 What is listed.** A `finance` contribution in state `RECEIVED_SETTLED` of the asked school, whose payment is of that tenant and school, completed or paid, not deleted, with a positive unallocated remainder. The remainder is the headroom of FR-006 (settled minus refunds, applied reversals and net allocations), by the same facts the write uses.
- **SL-2 Scope and pages.** Tenant and school are predicated on the server. Another school is not found; a support (impersonated) session is refused. Keyset pages of at most 100. A page may hold no row and still carry a next cursor.
- **SL-3 Write time.** The allocation reads the remainder under the settlement row lock and the fund under a row share lock. An amount above the remainder is refused whole (`FINANCE.FUND.HEADROOM_EXCEEDED`), also when two requests race.
- **SL-4 Three decimals.** Stored settlements hold two decimals, so an allocation or correction in TND or LYD is refused (`FINANCE.AMOUNT.NOT_REPRESENTABLE`) until the schema holds three. The list marks such a settlement and states no amount for it. Nothing is rounded.
- **SL-6 Correction and fund state.** A correction that adds money (`delta_minor` above zero) is refused (`FINANCE.FUND.MISMATCH`) unless the original fund is `ACTIVE`, read under a row share lock in the correction transaction. A closed fund takes no positive correction at all; reopening it (two people) is not built. Reductions stay allowed.
- **SL-7 Who sees the action.** Only the live capability projection offers Funds to either holder and Donations to allocators. Both stay absent in release builds.
- **SL-8 Unknown outcome on screen.** While an allocation or correction is being sent or its outcome is unknown, the settlement picker is locked and closing and reopening the dialog keeps the same intent, so only "Check status" can send it again.
- **SL-5 Screen.** The entry offers the listed settlements and the approved (`ACTIVE`) funds. A failed read says "Could not load. Try again." with a retry and is never shown as "none"; a disabled release says "This is not available in your school's release."

J175 AC1: From the menu draft, approve independently, allocate by receipt and fund name, then refresh the server remainder. AC2: refuse absent/label-only grants, support, cross-school/tenant, self approval, inactive funds and over-allocation through HTTP. AC3: retry after step-up with the same intent; serialize competing allocations. AC4: prove both surfaces compile and catalogue and persistence checks hold.

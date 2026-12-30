# Feature: Admissions: Evidence, Review, Decision, Capacity, Offer, Appeal and Public Lead Capture

**Feature ID:** 04
**BrightPath feature:** BPA-ADMISSIONS
**Branch pattern:** `feature/04-admissions`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Run admission as a chain of distinct, versioned, human-decided transitions (evidence request, review, decision, capacity reservation, offer, response, correction, withdrawal, expiry, appeal) and keep public lead capture and optional analytics separate from it, so that no score, notification, payment prompt, lead or device clock ever admits, rejects, enrols or identifies anyone.
**Graph tasks:** PRODUCT-D1-BPA-ADMISSIONS (spec) · PRODUCT-D2..D5-BPA-ADMISSIONS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [feature-05-auth-ceremonies.md](feature-05-auth-ceremonies.md) (graph: PRODUCT-D3-BPA-AUTH-CEREMONIES supplies the application-submit and identity ceremonies this chain starts from); graph tasks PRODUCT-D3-BPA-COMMUNICATION-MODERATION (delivery), PRODUCT-D3-BPA-DURABLE-PROCESS (audit/outbox, files), PRODUCT-D3-BPA-FINANCE-COLLECTION (application-fee obligations) and PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY; GRAPH-SETUP and BLUEPRINT-SEMANTICS.
**Related:** PRODUCT_SPEC: BP-BLUEPRINT-0190-001, BP-APPLICATION-EVIDENCE-REQUEST-001, BP-APPLICATION-REVIEW-001, BP-ADMISSION-DECIDE-001, BP-ADMISSION-CAPACITY-RESERVE-001, BP-ADMISSION-OFFER-ISSUE-001, BP-OFFER-RESPOND-001, BP-APPLICATION-CORRECT-001, BP-APPLICATION-WITHDRAW-001, BP-APPLICATION-EXPIRE-001, BP-APPLICATION-APPEAL-001, BP-LEAD-001, BP-LEAD-CAPTURE-001, BP-LEAD-CONVERSION-IDENTITY-001, BP-LEAD-FOLLOWUP-001, BP-PRODUCT-ANALYTICS-001. ADR-006, ADR-007. OWNER_DECISIONS_2026-10-07 LB-04, LB-05, LB-06-F01 (learner onboarding path), LB-08-INTERIM (lead form paused), LB-07-COMMS, OWNER-FILE-001.

---

## User Stories

### US-04.1: Keep application, offer, payment and enrolment as separate outcomes
**As a** registrar and product owner  
**I want** application, offer, settlement and enrolment to keep distinct ids and outcomes  
**So that** receiving one never silently creates an account, guardian link, invoice or academic decision

**Priority:** P1  
**Independent test:** Move one application through each state and inspect the ids: application, offer, payment and enrolment records are separate, and no transition creates an account, guardian link, invoice or grade.  
**Acceptance scenarios:** see US-04.1 under Acceptance Criteria

### US-04.2: Request evidence and record a conflict-checked review
**As an** admissions reviewer  
**I want to** request necessary evidence with a purpose and deadline and to record a review state without deciding  
**So that** a request never widens collection or implies rejection, submitted evidence is never auto-verified and prohibited proxies never decide eligibility

**Priority:** P2  
**Independent test:** Request evidence beyond the approved criteria (refused), submit evidence (not verified), and review as a conflicted and as a valid reviewer: only the valid, conflict-checked review is recorded with source versions.  
**Acceptance scenarios:** see US-04.2 under Acceptance Criteria

### US-04.3: Record one authorized, reasoned admission decision
**As an** authorized admissions decision-maker  
**I want to** record one human decision with source-linked reasons under current evidence, capacity and policy  
**So that** scores only assist, stale evidence and conflicts are refused, notification failure never changes the decision and no decision auto-enrols

**Priority:** P1  
**Independent test:** Decide with stale evidence, a conflicted reviewer, an opaque score as the only basis, and a failing notification channel: only a fresh, reasoned, human decision is recorded; the failure leaves it unchanged.  
**Acceptance scenarios:** see US-04.3 under Acceptance Criteria

### US-04.4: Reserve and release exact capacity
**As a** registrar  
**I want** capacity to be reserved and released atomically with the state, idempotency and audit result  
**So that** two candidates cannot take the last place and an ambiguous multi-step state never appears as accepted admission

**Priority:** P1  
**Independent test:** Reserve the last place from two sessions at once, lose the response, and let a reservation expire: exactly one reservation exists, release happens once and no half-finished state reads as admitted.  
**Acceptance scenarios:** see US-04.4 under Acceptance Criteria

### US-04.5: Issue an offer and record the applicant's response
**As a** registrar and applicant (or authorized representative)  
**I want to** issue a versioned offer with exact terms and deadline and to accept, decline or withdraw the current offer  
**So that** a decision or notice alone creates no accepted enrolment and races between acceptance, withdrawal and expiry converge to one response

**Priority:** P1  
**Independent test:** Issue an offer, supersede it, then race acceptance, withdrawal and expiry with a lost acknowledgement: one current response and one capacity outcome persist, with no automatic membership, payment or guardian authority.  
**Acceptance scenarios:** see US-04.5 under Acceptance Criteria

### US-04.6: Correct, withdraw, expire or appeal without rewriting history
**As an** applicant, registrar or appeals reviewer  
**I want to** correct a record, withdraw, apply a policy expiry or appeal a decision through authorized versioned paths  
**So that** corrections revalidate dependents, only the applicant authority can withdraw, a device clock cannot expire an application and an appeal is not automatic admission or rejection

**Priority:** P2  
**Independent test:** Correct evidence after an accepted offer, withdraw as an unrelated guardian, expire by device clock, and appeal with a conflicted reviewer: each is refused or revalidated explicitly and the original decision is never rewritten.  
**Acceptance scenarios:** see US-04.6 under Acceptance Criteria

### US-04.7: Accept a purpose-specific public lead and convert it without implied identity
**As a** public visitor and school sales owner  
**I want to** submit only the minimum fields for one approved contact purpose and later convert the lead to one application lineage  
**So that** abuse, duplicates, minors and outages produce one privacy-scoped lead or a generic refusal, with no account, enumeration, guardian link or marketing consent inferred

**Priority:** P3  
**Independent test:** Submit malformed, oversized, duplicate, bot and minor leads and replay a conversion: one lead or a generic refusal, one application lineage, and no account or consent created.  
**Acceptance scenarios:** see US-04.7 under Acceptance Criteria

### US-04.8: Record an authorized lead follow-up without hiding failure
**As an** assigned lead owner  
**I want to** record one authorized contact attempt and disposition for an accepted lead  
**So that** opt-outs, wrong recipients, provider timeouts, corrections and retention expiry never create unauthorized marketing or hide a failed follow-up

**Priority:** P3  
**Independent test:** Follow up a lead after opt-out, with a wrong recipient and with a provider timeout: the attempt is blocked or recorded truthfully as failed, and no marketing consent is inferred.  
**Acceptance scenarios:** see US-04.8 under Acceptance Criteria

### US-04.9: Keep optional product analytics disabled and non-blocking
**As a** privacy owner  
**I want** product analytics to stay disabled until an event inventory, basis and kill switch are approved  
**So that** disabled, withdrawn, minor, sensitive, offline, retry and outage cases emit no disallowed event or identifier and never affect the user outcome

**Priority:** P3  
**Independent test:** Run lead and admission journeys with analytics disabled, withdrawn and the provider down: no analytics event or identifier is emitted and every journey outcome is unchanged.  
**Acceptance scenarios:** see US-04.9 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0190-001): The platform MUST keep application, offer, settlement and enrolment as separate aggregates with distinct ids and outcomes; receiving one MUST NOT silently create an account, guardian link, invoice or academic decision. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-BLUEPRINT-0190-AC-001`: Application, offer, payment and enrolment each retain distinct IDs/outcomes; receiving one cannot silently create account, guardian, invoice or academic decision.
- **FR-002** (BP-APPLICATION-EVIDENCE-REQUEST-001): The platform MUST issue a versioned request for necessary application evidence with purpose, accessible notice and policy deadline. A request MUST NOT expand collection beyond approved admissions criteria or imply rejection; responses MUST use private file custody; receipt and delivery MUST be separate from evidence verification.
  - Acceptance `BP-APPLICATION-EVIDENCE-REQUEST-AC-001`: A request cannot expand collection beyond approved admissions criteria or imply rejection; responses use private file custody and receipt/delivery are separate from evidence verification.
- **FR-003** (BP-APPLICATION-REVIEW-001): The platform MUST record an authorized, conflict-checked application review state without deciding admission or issuing an offer. Submitting evidence MUST NOT mark it verified or accepted; reviewers MUST see only the minimum permitted fields, source versions MUST be preserved, and eligibility MUST NOT be inferred from prohibited proxies.
  - Acceptance `BP-APPLICATION-REVIEW-AC-001`: Submitting evidence cannot mark it verified or accepted; reviewers see minimum permitted fields, preserve source versions and cannot infer eligibility from prohibited proxies.
- **FR-004** (BP-ADMISSION-DECIDE-001): The platform MUST record one authorized human admission decision and reason as an immutable versioned record. Stale evidence or capacity, a conflicted or unauthorized reviewer, a duplicate decision and a notification failure MUST retain one appealable decision without auto-enrolment; a transparent score MAY assist but MUST NOT admit, reject, waitlist, place or notify; a client redirect or ambiguous payment MUST NOT settle a fee or auto-reject.
  - Acceptance `BP-ADMISSION-DECIDE-AC-001`: stale evidence/capacity, conflict of interest, unauthorized reviewer, duplicate decision and notification failure retain one appealable decision without auto-enrolment
  - Acceptance `BP-BLUEPRINT-0193-R02-AC-001`: Submit, request evidence, decide and respond under a defined state graph; an expired/withdrawn offer cannot be treated as an accepted application or enrolment.
  - Acceptance `BP-BLUEPRINT-0195-R02-AC-001`: Change capacity or policy after submission and present duplicate/shared-contact candidates: do not silently merge or decide from stale evidence; require current scoped review.
  - Acceptance `BP-BLUEPRINT-0196-R01-AC-001`: A transparent score may be shown as evidence but cannot auto-admit/reject/waitlist/place or notify; conflicted reviewer is denied and valid reviewer records source-linked reasons.
  - Acceptance `BP-BLUEPRINT-0197-R01-AC-001`: Supersede a decision/offer and test school-local deadline across device offsets; old terms stay in history and accessible correction/appeal notice identifies current version.
  - Acceptance `BP-BLUEPRINT-0199-R01-AC-001`: Record a decision then fail one channel/recipient: retain decision and truthful delivery failure, retrying notification without issuing another decision.
  - Acceptance `BP-BLUEPRINT-0200-R02-AC-001`: Inject audit/outbox failure at submission/decision/response/reservation boundaries: reversible state rolls back; external partial work remains explicit pending/indeterminate, never admitted.
  - Acceptance `BP-BLUEPRINT-0202-R03-AC-001`: A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application; any nonpayment effect must preserve approved waiver/hardship/notice/appeal paths.
  - Acceptance `BP-BLUEPRINT-0470-R02-AC-001`: Move an application directly from submitted to enrolled using an opaque score; require the separate human decision, offer and capacity/acceptance transitions.
  - Acceptance `BP-BLUEPRINT-0545-R02-AC-001`: Reuse school admission endpoints for tertiary applications; inquiry, equivalency and waitlist requirements remain open until their own exact criteria are supplied.
- **FR-005** (BP-ADMISSION-CAPACITY-RESERVE-001): The platform MUST reserve and release exact admission capacity atomically with the associated state, idempotency and audit result from authoritative reservations, not a mutable counter. Concurrent candidates MUST NOT reserve the last place twice, a lost response and expiry MUST release capacity once, and an ambiguous multi-step state MUST NOT appear as an accepted admission.
  - Acceptance `BP-ADMISSION-CAPACITY-RESERVE-AC-001`: Concurrent candidates cannot reserve the last place twice; lost response and expiry release capacity once, and an ambiguous multi-step state never appears as accepted admission.
- **FR-006** (BP-ADMISSION-OFFER-ISSUE-001): The platform MUST issue a versioned admission offer from the authorized decision and the current capacity and terms policy. An admission decision or notification alone MUST NOT create accepted enrolment; exact terms, expiry, school-local deadline and response identity MUST be retained through replay and supersession.
  - Acceptance `BP-ADMISSION-OFFER-ISSUE-AC-001`: An admission decision or notification alone cannot create accepted enrollment; exact terms, expiry, school-local deadline and response identity are retained through replay and supersession.
- **FR-007** (BP-OFFER-RESPOND-001): The platform MUST record the acceptance, decline or withdrawal of one current offer under the configured authority as an idempotent response. Expiry, replay, identity mismatch, concurrent withdrawal and a lost response MUST produce one response state and one capacity outcome, and MUST NOT create membership, payment or guardian authority.
  - Acceptance `BP-OFFER-RESPOND-AC-001`: expiry, replay, identity mismatch, concurrent withdrawal and lost response produce one response state and do not create membership/payment/guardian authority
  - Acceptance `BP-BLUEPRINT-0193-R03-AC-001`: Submit, request evidence, decide and respond under a defined state graph; an expired/withdrawn offer cannot be treated as an accepted application or enrolment.
  - Acceptance `BP-BLUEPRINT-0198-R01-AC-001`: Race acceptance, withdrawal and expiry with lost acknowledgement: one current response and corresponding capacity outcome persists without automatic membership or payment.
  - Acceptance `BP-BLUEPRINT-0200-R03-AC-001`: Inject audit/outbox failure at submission/decision/response/reservation boundaries: reversible state rolls back; external partial work remains explicit pending/indeterminate, never admitted.
  - Acceptance `BP-BLUEPRINT-0470-R03-AC-001`: Move an application directly from submitted to enrolled using an opaque score; require the separate human decision, offer and capacity/acceptance transitions.
  - Acceptance `BP-BLUEPRINT-0545-R03-AC-001`: Reuse school admission endpoints for tertiary applications; inquiry, equivalency and waitlist requirements remain open until their own exact criteria are supplied.
- **FR-008** (BP-APPLICATION-CORRECT-001): The platform MUST correct an application or decision record through authorized versioned provenance rather than overwriting history. Changed evidence, mistaken identity and stale-base corrections MUST NOT silently change an accepted offer or capacity reservation, and dependent transitions MUST be explicitly revalidated.
  - Acceptance `BP-APPLICATION-CORRECT-AC-001`: Changed evidence, mistaken identity and stale-base corrections cannot silently change an accepted offer or capacity reservation; dependent transitions are explicitly revalidated.
- **FR-009** (BP-APPLICATION-WITHDRAW-001): The platform MUST withdraw an application only through current applicant or representative authority while preserving required decision history. An unrelated guardian or payer MUST NOT withdraw; a repeated withdrawal MUST be idempotent, MUST NOT erase lawful records and MUST NOT silently revoke a separate accepted enrolment.
  - Acceptance `BP-APPLICATION-WITHDRAW-AC-001`: An unrelated guardian or payer cannot withdraw; repeated withdrawal is idempotent and does not erase lawful records or silently revoke a separate accepted enrollment.
- **FR-010** (BP-APPLICATION-EXPIRE-001): The platform MUST apply an explicit application or offer expiry only under the approved versioned deadline and recovery policy. A device clock or message delivery failure MUST NOT expire an application; the exact school-local policy, accommodation and pending appeal state MUST be evaluated and retained for correction.
  - Acceptance `BP-APPLICATION-EXPIRE-AC-001`: A device clock or message delivery failure cannot expire an application; exact school-local policy, accommodation and pending appeal state are evaluated and retained for correction.
- **FR-011** (BP-APPLICATION-APPEAL-001): The platform MUST receive and resolve an admission appeal through an independent authorized decision path. An appeal MUST NOT be automatic admission or rejection; reviewer conflicts, accessible notice, minimum evidence and versioned reasons MUST be preserved without rewriting the original decision.
  - Acceptance `BP-APPLICATION-APPEAL-AC-001`: An appeal is not automatic admission or rejection; reviewer conflicts, accessible notice, minimum evidence and versioned reasons are preserved without rewriting the original decision.
- **FR-012** (BP-LEAD-001): A public visitor MUST be able to submit only the minimum fields for one approved contact/demo purpose and channel; lead capture MUST NOT be tenant registration, an account, marketing consent, product availability, a guaranteed response time or proof that the institution exists. Provider failure MUST NOT silently discard an accepted lead; retained state and follow-up outcome MUST be distinct. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-LEAD-CAPTURE-AC-001`: malformed/malicious/oversized, duplicate, bot/NAT abuse, minor, consent/basis, provider outage and lost response produce one privacy-scoped lead or generic refusal without account creation/enumeration
  - Acceptance `BP-LEAD-FOLLOWUP-AC-001`: assigned owner, purpose/channel, opt-out/withdrawal, wrong recipient, provider timeout, correction/deletion and retention expiry cannot create unauthorized marketing or hide follow-up failure
- **FR-013** (BP-LEAD-CAPTURE-001): The platform MUST accept one purpose-specific public lead submission into a durable pending/follow-up state. Malformed, malicious, oversized, duplicate, bot/NAT-abusive, minor, consent/basis, provider-outage and lost-response cases MUST produce one privacy-scoped lead or a generic refusal without account creation or enumeration; lead creation MUST emit no optional analytics, crash or replay event unless separately admitted; with lead operations unapproved, public pages MUST still render while capture, follow-up and direct calls stay denied separately.
  - Acceptance `BP-LEAD-CAPTURE-AC-001`: malformed/malicious/oversized, duplicate, bot/NAT abuse, minor, consent/basis, provider outage and lost response produce one privacy-scoped lead or generic refusal without account creation/enumeration
  - Acceptance `BP-BLUEPRINT-0191-R01-AC-001`: Accept a lead only under approved minimum purpose/data/basis; provider failure retains it, and lead creation emits no optional analytics/crash/replay event unless separately admitted.
  - Acceptance `BP-BLUEPRINT-0192-R01-AC-001`: Convert the same approved lead twice with lost response: one application lineage carries only authorized fields; no account/guardian/payer link, follow-up call or marketing consent is inferred.
  - Acceptance `BP-BLUEPRINT-0382-R01-AC-001`: Enable public marketing pages with lead operations unapproved; page rendering works while capture and follow-up controls and direct calls remain denied separately.
- **FR-014** (BP-LEAD-CONVERSION-IDENTITY-001): The platform MUST convert an approved lead to an application through an explicit, idempotent, audited transition carrying only the approved minimum data. Converting the same lead twice with a lost response MUST yield one application lineage; no account, guardian or payer link, follow-up call or marketing consent MAY be inferred, and identities MUST NOT be linked by email or phone. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-LEAD-CONVERSION-IDENTITY-AC-001`: Convert the same approved lead twice with lost response: one application lineage carries only authorized fields; no account/guardian/payer link, follow-up call or marketing consent is inferred.
- **FR-015** (BP-LEAD-FOLLOWUP-001): The platform MUST record one authorized contact attempt and disposition for an accepted lead. Assigned owner, purpose/channel, opt-out/withdrawal, wrong recipient, provider timeout, correction/deletion and retention expiry MUST NOT create unauthorized marketing or hide follow-up failure.
  - Acceptance `BP-LEAD-FOLLOWUP-AC-001`: assigned owner, purpose/channel, opt-out/withdrawal, wrong recipient, provider timeout, correction/deletion and retention expiry cannot create unauthorized marketing or hide follow-up failure
  - Acceptance `BP-BLUEPRINT-0191-R02-AC-001`: Accept a lead only under approved minimum purpose/data/basis; provider failure retains it, and lead creation emits no optional analytics/crash/replay event unless separately admitted.
  - Acceptance `BP-BLUEPRINT-0192-R02-AC-001`: Convert the same approved lead twice with lost response: one application lineage carries only authorized fields; no account/guardian/payer link, follow-up call or marketing consent is inferred.
  - Acceptance `BP-BLUEPRINT-0382-R02-AC-001`: Enable public marketing pages with lead operations unapproved; page rendering works while capture and follow-up controls and direct calls remain denied separately.
- **FR-016** (BP-PRODUCT-ANALYTICS-001): Optional product/behaviour analytics MUST stay disabled until a purpose-specific event inventory, lawful basis and withdrawal, minor/sensitive assessment, sampling, pseudonymization and re-identification analysis, provider/transfer, retention and kill switch are approved. It MUST NOT be required for any core transaction, authorization, audit, support or safety path, and absence or opt-out MUST NOT be treated as user failure. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-ANALYTICS-EVENT-AC-001`: disabled/withdrawn/minor/sensitive/offline/retry/provider-outage/deletion cases emit no disallowed event or identifier and do not affect the user outcome
  - Acceptance `BP-BLUEPRINT-0191-R03-AC-001`: Accept a lead only under approved minimum purpose/data/basis; provider failure retains it, and lead creation emits no optional analytics/crash/replay event unless separately admitted.
- **FR-017** (BP-RELEASE-AC-001, INV-AUTHZ-028): While FIRST_SCHOOL_PORTAL_V1 keeps these rows disabled, each operation MUST have no reachable success path: routes, navigation and jobs are absent or answer a typed denial at the server; the existing marketing `/contact` form is paused and its backend route answers 503 once the release guard deploys (LB-08-INTERIM).
- **FR-018** (INV-TENANCY-001, ADR-006): Every admission query and write MUST carry explicit `tenant_id` and the school leaf `organization_id` and predicate the application, offer, reservation and programme/cohort; Prisma `service_role` bypasses RLS, so RLS is never the isolation boundary. Pre-authentication lead operations are a closed control-plane class with server-derived scope.
- **FR-019** (INV-CONC-002, INV-CONC-008, INV-CONC-030, API-OP-AC-001): Every mutating operation MUST declare `ZERO_OR_ONE` effect cardinality, bind `idempotency_key` to the operation, actor/scope, `intent_id` and effect digest, and arbitrate creation and capacity eligibility with the authoritative write itself.
- **FR-020** (INV-SEC-005, INV-SEC-020, INV-SEC-014): Pre-authentication lead and application ceremonies MUST be opaque (no existence leak), isolated and abuse-bounded; logs, audit facts and telemetry MUST NOT carry applicant identity, contact data or evidence content.
- **FR-021** (Blueprint 7.2 / BP-CAND-0200): Every authoritative submission, review, decision, offer response and reservation MUST commit its state version, idempotency result and required audit/outbox fact atomically; multi-step or external work MUST use explicit pending/indeterminate/recovery states, never an admission outcome.
- **FR-022** (BP-APPLICATION-EVIDENCE-REQUEST-001, BP-ADMISSION-OFFER-ISSUE-001, BP-APPLICATION-EXPIRE-001, BP-ADMISSION-CAPACITY-RESERVE-001): A version of admission evidence criteria, offer terms, expiry policy or programme capacity MUST be published only by a person whom that exact school currently names for the matching family (`admissions.evidence_criteria`, `admissions.offer_terms`, `admissions.expiry`, `admissions.capacity`; feature-30 FR-020..FR-028), through that naming grant. The tenant and publisher MUST come from the authenticated request. An administrator or operator label, any other capability grant, an impersonated session, a sibling school and another tenant MUST NOT publish. Publication MUST also require a recent re-authentication of that same session, read by the server and never taken from a caller flag (`AUTH.MFA.REQUIRED`). A caller who is not a member of that school MUST receive the same opaque not-found answer whether or not anyone is named there. Where nobody usable is named, only the recording and publication of that family's values MUST be refused, with `APPROVER_NOT_NAMED_YET`; no other admissions operation is affected by the missing name. A published version MUST hold its evidence provenance in typed columns and no JSON document (feature 14 FR-008): one list each for the reference, the source reference, the recorder and the record time, position by position, in the signed order. The database MUST refuse a version with no evidence, more than 100 items, lists of unequal length, a missing or blank value or a time that is not finite; a replay with any changed, moved, added or removed item MUST be refused.
- **FR-023** (BP-APPLICATION-EVIDENCE-REQUEST-001, BP-ADMISSION-OFFER-ISSUE-001, BP-APPLICATION-EXPIRE-001, BP-ADMISSION-CAPACITY-RESERVE-001): Before publication the server MUST record the author of the policy values from that author's own authenticated request; an author MUST be a person whom that exact school currently names for the matching family (the same school-named grant as FR-022), active, a member of that school and not impersonated; no role label makes or qualifies an author. Nobody MUST publish values they authored (`APPROVER_OWN_WORK`), including where another person also recorded them; the evidence purposes are a set, so their order MUST NOT make different values, and values with no recorded author MUST be refused (`APPROVER_WORK_AUTHOR_UNKNOWN`), by the service and by the database. The authorship record MUST be append-only, school-scoped and idempotent per intent; it MUST grant nothing and MUST NOT be read by any dependent operation.
- **FR-024** (BP-APPLICATION-EVIDENCE-REQUEST-001, BP-ADMISSION-OFFER-ISSUE-001, BP-APPLICATION-EXPIRE-001, BP-ADMISSION-CAPACITY-RESERVE-001): With no published version, the dependent operation (evidence request, offer issue, expiry evaluation, capacity reservation) MUST refuse with a stable not-configured code and change nothing. Publication and authorship recording MUST carry no release admission (their routes are FR-026); lead policies and public lead capture MUST stay closed.
- **FR-025** (BP-APPLICATION-EVIDENCE-REQUEST-001, BP-ADMISSION-OFFER-ISSUE-001, BP-APPLICATION-EXPIRE-001, BP-ADMISSION-CAPACITY-RESERVE-001): A published version MUST drive a dependent operation only inside its effective window, from `effective_from` up to but not including `effective_to`, on the server clock. Only the highest version of a policy (for capacity, of a programme and period) is ever considered; outside its window the dependent operation MUST refuse with the not-configured code (a decision basis naming it is stale) and no earlier version MUST revive. A version recorded without a start counts as started and one without an end as open. A publication that starts after the server clock or has already ended MUST be refused, because it would replace the version in force with nothing.
- **FR-026** (PROVISIONAL, cloud default 2026-12-23; BP-APPLICATION-EVIDENCE-REQUEST-001, BP-ADMISSION-OFFER-ISSUE-001, BP-APPLICATION-EXPIRE-001, BP-ADMISSION-CAPACITY-RESERVE-001): For each of the four policy families the server MUST offer authenticated routes under `/admissions/schools/{organizationId}/{evidence-criteria, offer-terms, expiry-policy, capacity}`: `POST records` (record the caller's authored values, FR-023), `GET records` (the recorded value sets of that family) and `POST publications` (publish one, FR-022). The school MUST come from the path and the tenant and person only from the session; a body naming a tenant, school, author or signer MUST be refused. The school's naming grant MUST be the only authority on all three routes; no role label or `@Roles` list admits or widens. `GET records` MUST answer only a person currently named for that family, MUST return that person's own nomination id and, per value set, the latest published version number to publish on, and MUST be bounded (default 25, at most 100, keyset cursor). Both `POST` routes MUST require an `Idempotency-Key` header. These routes are school policy set-up and admit none of the applicant operations: the rows of FR-017 stay denied by their own release guard. They MUST carry no catalogue entry and no profile admission, so a release-restricted runtime MUST refuse all of them before any domain read. A named author or approver who holds a live staff role grant and no role label row MUST be admitted on all three routes (feature 30 FR-072). PROVISIONAL: no portal screen or way in is built until these operations are published in the API contract and a capability id that gates the entry for a named person is decided.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ADMISSION-CAPACITY-RESERVE-001`, `BP-ADMISSION-OFFER-ISSUE-001`, `BP-APPLICATION-APPEAL-001`, `BP-APPLICATION-CORRECT-001`, `BP-APPLICATION-EVIDENCE-REQUEST-001`, `BP-APPLICATION-EXPIRE-001`, `BP-APPLICATION-REVIEW-001`, `BP-APPLICATION-WITHDRAW-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-ADMISSION-DECIDE-001`, `BP-LEAD-CAPTURE-001`, `BP-LEAD-FOLLOWUP-001`, `BP-OFFER-RESPOND-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-BLUEPRINT-0190-001`, `BP-LEAD-CONVERSION-IDENTITY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-LEAD-001`, `BP-PRODUCT-ANALYTICS-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 (draft) keeps `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001`, `BP-LEAD-CAPTURE-001` and `BP-LEAD-FOLLOWUP-001` in list B (disabled unless the packet enables them); `BP-LEAD-001` and `BP-PRODUCT-ANALYTICS-001` are referenced control prerequisites never enabled; the other ten requirements are full-scope proposal rows. LB-05 and LB-06-F01 keep admissions disabled and give existing learners a different path (two onboarding rows plus `BP-ENROLMENT-CREATE-001` with an "existing learner record" prerequisite). This family is specified in full for later profiles.
- There is no school-admissions application, decision or offer entity in the live repository (the only admission-application Prisma model is the tertiary `university_applications`; `credit_note_applications` is finance). The declared write footprint is `backend/src/enrollments/**` and `backend/src/onboarding/**` (staff/school invitation and onboarding code) plus five onboarding portal pages; the admission state machine is therefore new code placed beside enrolment, and the admission anchors target the declared enrolment specs. The declared footprint does not cover the lead criteria either: the lead route is `POST /contact` in `backend/src/app.controller.ts`, which is paused under OWNER-LEGAL-001 Option A (410, nothing persisted; `contact-submission.service.ts` was removed), and the public form is in `apps/marketing`, none of which is declared; `onboarding-validation.service.ts` only computes school-onboarding step completion and `onboarding-otp.service.ts` serves authenticated users, so neither is a lead module. The lead, analytics-gate, reviewer-screen and marketing criteria are therefore anchored in new test files (backend `leads/*` and `analytics/product-analytics-gate.spec.ts`, marketing Playwright, portal Vitest for the new admissions screens; all listed under `new_paths`). The footprint mismatch is recorded as an open question.
- No leads are written today: the public contact form is paused under OWNER-LEGAL-001 Option A (LB-08-INTERIM), `POST /contact` answers 410 and persists nothing, and `contact-submission.service.ts` (the former raw-SQL `support_tickets` writer) has been removed; there is no lead entity, conversion or follow-up. The form stays paused before the release guard deploys; lead operations stay denied until the owner approves actor, outcome, data, claims, lawful basis, child boundary, abuse controls, channel, retention and owner (Blueprint 7.1).
- Application submission and the applicant/guardian identity ceremonies belong to the auth-ceremonies feature (`BP-APPLICATION-SUBMIT-001`, feature 05); application-fee obligations and settlements belong to finance collection; evidence files use the file-custody family (OWNER-FILE-001 keeps uploads off in V1); notification delivery belongs to communication moderation. This feature consumes their verified facts and never borrows their authority.
- All state names (draft, submitted, additional-evidence-requested, under review, decided, offered, accepted, declined, withdrawn, expired, appealed) are examples of an owner-profile policy (Blueprint 7.2), not independently approved transitions; the school's admission policy, reasons, fairness rules, deadlines and appeal procedure are inputs (LB-07, LB-08), never platform defaults.
- Capability names are working labels; `catalogue_operation_id` values come from the ADR-007 catalogue (LB-09).

---

## Edge Cases

- Two candidates reserve the last place at once: one succeeds, the other receives a typed `CAPACITY_EXHAUSTED`; capacity never goes negative and never uses a mutable counter.
- Response lost after the reservation commits: replay with the same `intent_id` returns the original reservation; a half-complete multi-step state is shown as pending/indeterminate, never as accepted.
- Acceptance, withdrawal and offer expiry race: exactly one current response and one capacity outcome persist; the losers are recorded as superseded.
- Evidence changes after review but before decision: the decision is refused as stale; a current scoped review is required.
- Duplicate or shared-contact candidates (siblings sharing a phone): never silently merged; both applications stay distinct until a reviewer decides.
- A transparent score is the only basis of a decision: refused; the decision needs source-linked human reasons; a conflicted reviewer is denied.
- Notification of a decision fails on one channel: the decision stays recorded, delivery is shown as failed, and a retry never issues another decision.
- Deadline evaluated on a device with the wrong clock or offset: the server evaluates the versioned school-local deadline; the device cannot expire or revive an application.
- Unrelated guardian or payer attempts to withdraw or respond: denied; a repeated valid withdrawal is idempotent and does not revoke a separate accepted enrolment.
- Correction after an offer was accepted: dependent offer and reservation are revalidated explicitly; they do not change silently.
- Appeal reviewer was part of the original decision: denied as conflicted; an independent reviewer is required.
- Lead form: oversized, malformed, bot or shared-NAT burst, minor submitter, duplicate lead, provider outage: one privacy-scoped lead or a generic refusal that does not reveal whether the contact already exists.
- Lead converted twice after a lost response: one application lineage; no account, guardian or payer link, call or marketing consent is created.
- Analytics consent withdrawn while events are queued, or the analytics provider is down: queued events obey the approved inventory and kill switch; the journey outcome is unchanged.
- Application fee prompt or redirect treated as payment: ignored; only an exact-money settlement from finance can mark a fee settled; nonpayment never auto-rejects without an approved waiver/hardship/appeal policy.

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor for each of PRODUCT-D1..D5-BPA-ADMISSIONS (38 rows x 5 tasks = 190 rows).
- **SC-002**: Under a stress test of N concurrent reservations for one remaining place, exactly one reservation exists and capacity never goes below zero (mutation proof: replace the authoritative reservation by a counter and watch the D3 and D5 anchors fail).
- **SC-003**: No code path moves an application to `enrolled`, creates an account, guardian link or invoice from a score, decision, offer, notification or payment prompt.
- **SC-004**: Replaying any admission mutation intent N times yields exactly one effect and one audit fact.
- **SC-005**: A lead submission always yields either one privacy-scoped lead or a generic refusal whose response body and timing do not distinguish an existing contact.
- **SC-006**: With analytics disabled or withdrawn and the provider down, no analytics event is emitted and every journey outcome is unchanged.
- **SC-007**: With the release profile lacking these operations, the inventory test finds no reachable success path and the portal exposes none of the controls.
- **SC-008**: Second tenant and sibling-leaf actors cannot read or write any application, decision, offer, reservation or lead of the first (two tenants, two sibling leaves in test).

---

## Data Ownership & Isolation

Scope discriminant: admissions data is **SCHOOL** scope (exact `tenant_id` plus the programme/cohort's leaf `organization_id`) plus the resource relationship (application, programme, reviewer assignment). Applicant-facing operations are authorized by applicant identity (BP-APPLICATION-SUBMIT-001 ceremonies) and never by contact data alone. Pre-authentication lead capture is a closed control-plane class with server-derived scope.

| Rule | Requirement |
|------|-------------|
| Read scope | Reviewers see the minimum decision packet for applications assigned to them in their leaf; the registrar sees state and capacity for the leaf; an applicant sees only their own application and offer; a public visitor sees nothing and receives generic refusals. |
| Write scope | Evidence request, review, decision, capacity, offer, response, correction, withdrawal, expiry, appeal, lead capture, conversion and follow-up are separate capabilities; no role label or rank grants any (INV-AUTHZ-001, gate [37]). |
| Delegation ceiling | A reviewer cannot decide an application where they have a declared conflict; an appeals reviewer cannot be a party to the original decision; a delegator cannot grant a decision capability they do not hold. |
| Separation of duties | Reviewer, decision-maker, appeals reviewer and offer-issuer are distinct capabilities and, where the school policy says so, distinct actors; the person who records a response is the applicant authority, never staff acting for convenience. |
| Contact data | Email, phone or name never selects an identity, account or guardian; conversion carries the approved minimum fields only. |
| Cross-scope access | Wrong tenant, wrong leaf, unknown id and unauthorized resource answer an identical not-found/denied body (INV-AUTHZ-025). |
| Implementation | One admissions scope helper for every equivalent route (INV-AUTHZ-007), placed beside the enrolment scope helpers; capacity checks use authoritative reservations in the same transaction as the write. |

---

## Key Entities

- **Application / ApplicationVersion**: minimum lawful data, state, evidence references (state machine is an owner-profile policy).
- **EvidenceRequest / EvidenceItem**: versioned request with purpose and deadline; items in private file custody; verification is a separate fact.
- **Review**: conflict-checked reviewer record, source versions, minimum packet.
- **AdmissionDecision / DecisionVersion**: immutable, reasoned, source-linked, appealable.
- **CapacityReservation**: authoritative reservation with expiry and release, never a counter.
- **Offer / OfferVersion / OfferResponse**: exact terms, expiry, school-local deadline, response identity.
- **Correction, Withdrawal, Expiry, Appeal**: append-only transitions with provenance.
- **Lead / LeadFollowUp / LeadConversion**: purpose-specific pending state, assigned owner, attempt and disposition, idempotent conversion lineage.
- **AnalyticsInventory**: separately approved event inventory (disabled by default).
- **Enrolment, Account, Guardian link, Invoice** (separate aggregates owned elsewhere, never created implicitly); **Audit fact**.

---

## API Requirements

Proposed operations (`catalogue_operation_id` assigned by LB-09; none exists today). All mutations require `Idempotency-Key` plus a stable `intent_id`, declare `ZERO_OR_ONE` cardinality and write a required audit/outbox fact atomically. Application submission is owned by feature 05. Existing `/enrollments` and `/onboarding` routes stay as they are behind their own gates.

| Method | Path (proposed) | Requirement | DTO / response | Notable errors |
|--------|-----------------|-------------|----------------|----------------|
| `POST` | `/admissions/applications/{id}/evidence-requests` | BP-APPLICATION-EVIDENCE-REQUEST-001 | `RequestEvidenceDto` (`purpose`, `deadline_policy_ref`) | 422 `OUTSIDE_APPROVED_CRITERIA` |
| `POST` | `/admissions/applications/{id}/reviews` | BP-APPLICATION-REVIEW-001 | `RecordReviewDto` (`state`, `source_versions`, `conflict_declaration`) | 403 `CONFLICT_DECLARED`, 422 `PROHIBITED_PROXY` |
| `POST` | `/admissions/applications/{id}/decision` | BP-ADMISSION-DECIDE-001 | `RecordDecisionDto` (`outcome`, `reasons[]`, `base_versions`) -> `DecisionDto` v1 | 409 `STALE_EVIDENCE`/`STALE_CAPACITY`, 409 duplicate decision, 403 conflicted |
| `POST` | `/admissions/offers/{id}/capacity-reservations` | BP-ADMISSION-CAPACITY-RESERVE-001 | `ReserveCapacityDto` | 409 `CAPACITY_EXHAUSTED`; replay returns original |
| `POST` | `/admissions/decisions/{id}/offers` | BP-ADMISSION-OFFER-ISSUE-001 | `IssueOfferDto` (`terms_version`, `expires_at`, `local_deadline`) -> `OfferDto` | 409 superseded base |
| `POST` | `/admissions/offers/{id}/response` | BP-OFFER-RESPOND-001 | `RespondOfferDto` (`response` in accept, decline, withdraw) | 409 `OFFER_EXPIRED`, 403 identity mismatch; one response state |
| `POST` | `/admissions/applications/{id}/corrections` | BP-APPLICATION-CORRECT-001 | `CorrectApplicationDto` (`base_version`, `reason`) | 409 stale base; dependents revalidated |
| `POST` | `/admissions/applications/{id}/withdraw` | BP-APPLICATION-WITHDRAW-001 | `WithdrawApplicationDto` | 403 not applicant authority; idempotent |
| system job | expiry evaluation | BP-APPLICATION-EXPIRE-001 | server-side only; no client clock input | n/a |
| `POST` | `/admissions/decisions/{id}/appeals` and `/admissions/appeals/{id}/resolution` | BP-APPLICATION-APPEAL-001 | `FileAppealDto`, `ResolveAppealDto` | 403 reviewer conflicted |
| `POST` | `/public/leads` (pre-auth) | BP-LEAD-CAPTURE-001 / BP-LEAD-001 | `SubmitLeadDto` (minimum fields) -> generic acknowledgement | 202 generic for duplicates; 429 abuse budget |
| `POST` | `/leads/{id}/conversion` | BP-LEAD-CONVERSION-IDENTITY-001 | `ConvertLeadDto` | replay returns the same lineage |
| `POST` | `/leads/{id}/follow-ups` | BP-LEAD-FOLLOWUP-001 | `RecordFollowUpDto` (`channel`, `disposition`) | 422 `OPTED_OUT`, `WRONG_RECIPIENT`; failures recorded truthfully |
| `GET` | `/admissions/applications`, `/leads` | all | cursor pagination `limit` <= 100, `LIVE_KEYSET` | 400 bad cursor |

Authorization predicate for every authenticated row: authenticated principal (staff capability or applicant authority), exact capability, `tenant_id` + leaf `organization_id`, resource relationship, then fresh evidence/capacity/policy/custody facts at commit. The pre-auth lead route is rate-limited by an abuse budget calibrated for shared NAT (LB-34) and returns generic bodies. Until the LB-34 measurement is recorded, the budget is the existing `POST /contact` limit (`@Throttle({ long: { ttl: 3600000, limit: 3 } })`, 3 per hour per normalised trusted-proxy address) plus 5 per day per normalised contact hash and a global ceiling of 200 per hour, held in the shared Postgres-native `rate-limit.service.ts` budgets and failing closed when the store is unavailable; an over-budget submission returns the same generic acknowledgement shape with HTTP 429 and `Retry-After`, never a body that reveals whether the contact exists. Authenticated admission mutations use a per-principal named throttle of 30 per minute and the capacity-reservation route 10 per minute per principal (provisional, SECURITY_SPEC 1.2). DTOs use class-validator and Swagger decorators; OpenAPI and generated clients are regenerated through the pinned scripts.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) is the only surface of the draft profile; the five declared onboarding pages (`Welcome`, `StandaloneSchool`, `GroupOrganization`, `GroupSchools`, `GroupSchoolFormCard`) are school-setup neighbours, not admissions screens, so admissions screens are new routes behind their own capabilities. Applicant-facing screens belong to a later guardian/applicant profile.

| Screen | States that MUST exist |
|--------|------------------------|
| Applications queue (reviewer / registrar) | loading; empty ("No applications"); error with retry; denied; filters; shows state, freshness and "evidence changed since review" banner |
| Review and decision | minimum decision packet only; conflict declaration; reasons required; score shown labelled "evidence only"; stale-base blocking error; duplicate/shared-contact warning with no auto-merge |
| Capacity and offers | reservation state (reserved, released, expired), supersession history, school-local deadline with timezone shown, response status; "pending, not admitted" for indeterminate states |
| Correction / withdrawal / appeal | stale-base conflict view; reason required; appeal notice shows current version; conflicted reviewer error |
| Lead inbox (sales owner) | assigned owner, purpose, channel, opt-out flag, follow-up history with truthful failure state |
| Public marketing contact (later) | generic acknowledgement and generic refusal; no field reveals whether a contact exists; paused page with mailto while leads are unapproved |

Accessibility: WCAG 2.2 AA, accessible notice for decisions/appeals, no colour-only status, keyboard-complete dialogs, long and multi-part names. Offline: online-only notice; nothing saved locally (profile section 6).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on every new table, `tenant_id` and leaf `organization_id` on each school-scoped table; lead tables are a closed catalogue class with server-derived scope.

| Table (proposed) | Key columns and constraints |
|------------------|-----------------------------|
| `admission_applications` / `_versions` | state, minimum data, `programme_id`, `period_id`, `version`; unique `(tenant_id, intent_id)` |
| `admission_evidence_requests`, `admission_evidence_items` | purpose, deadline policy ref, file custody ref, verification state separate from receipt |
| `admission_reviews` | reviewer, conflict declaration, source versions |
| `admission_decisions` / `_versions` | outcome, reasons[], base versions, immutable; unique one current decision per application |
| `admission_capacity_reservations` | `programme_id`, `period_id`, `offer_id`, `state`, `expires_at`; capacity is enforced through the authoritative write, not a counter column: each active reservation holds one `slot_no` in `1..capacity_version.capacity`, with a CHECK on the range and a partial unique index on (`tenant_id`, `organization_id`, `programme_id`, `period_id`, `slot_no`) WHERE `state = 'RESERVED'`, so the database itself refuses a second holder of the last slot (a plain partial unique index cannot express a count limit); `capacity_version_id` is stored so a later capacity change never silently invalidates or over-admits existing reservations |
| `admission_offers` / `_versions` / `admission_offer_responses` | terms version, `expires_at`, `local_deadline`, response identity; unique one current response |
| `admission_corrections`, `admission_withdrawals`, `admission_appeals` | append-only, provenance, reviewer independence check |
| `leads`, `lead_follow_ups`, `lead_conversions` | purpose, channel, minimum fields, assigned owner, disposition; unique conversion per lead lineage |

The `support_tickets` table formerly written by `contact-submission.service.ts` (removed; the form is paused under OWNER-LEGAL-001 Option A) is not a lead store and is not migrated into these tables; paused leads are not loaded into the activated database (LB-08-INTERIM). Existing `enrollments` tables are untouched; admission creates no enrolment. Never hand-edit generated Prisma/Supabase types.

---

## Security, Privacy & Offline

**Threats:** automated or opaque decisions, conflicted reviewers, stale-evidence decisions, double-booking the last place, offer/response races, device-clock manipulation, applicant enumeration through lead or application endpoints, unrelated guardian/payer takeover of an application, identity linking by email or phone, bot/NAT abuse of the public lead route, evidence-file malware, fee prompt treated as payment, analytics leaking minors' data.

**PII classes:** applicant (often a minor) identity and contact, qualification evidence, guardian relationship, decision reasons; lead contact data. Evidence content and decision reasons never appear in logs.

**Audit events (atomic, redacted):** evidence requested, review recorded, decision made, capacity reserved/released, offer issued/superseded, response recorded, correction, withdrawal, expiry, appeal filed/resolved, lead accepted/converted/followed-up. A missing audit/outbox write blocks the mutation (BP-AUDIT-WRITE-001).

**Offline:** none. Admission transitions revalidate evidence, capacity, policy and identity at commit; an applicant or reviewer device never queues a decision, response or reservation. The portal is online-only in the draft profile (LB-18).

---

## Non-Functional Requirements

Budgets are planning values; thresholds are versioned profile evidence measured on a current, obtainable low-end Android phone and a constrained mobile network (CLAUDE.md rule 7).

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | Reservation/decision/offer mutations <= 500 ms; response <= 400 ms; lead acknowledgement <= 300 ms; queue list <= 300 ms at `limit=100`. |
| Portal / phone | Lazy-loaded admissions routes; queue pages fetch <= 100 rows, no evidence file bytes on list pages; usable on 2-3 GB RAM Android over 3G-class latency for the later applicant surface. |
| Scale | Planning ceiling per school: 3,000 applications/year, 1,500 offers, 5,000 leads/year; reservation arbitration in one transaction per programme-period. |
| Concurrency | Capacity by database constraint/serializable write; offer response unique per offer; decision unique per application; lead conversion unique per lead (INV-CONC-001/030). |
| Availability / RPO / RTO | Online-only; acknowledged commits are durable in the primary database (a durability statement, not a platform RPO); an outage never silently queues a decision or response. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English-only UI in the draft profile; deadlines shown in the school-local timezone resolved once (INV-TIME-003); names and addresses use no country-specific formats as defaults. |
| Accessibility | WCAG 2.2 AA; accessible notice for decisions and appeals. |
| Retention | Application, decision, offer and lead retention periods are counsel-set (LB-08); history is retained; leads have a purpose-bound retention; nothing is invented here. |

---

## Observability & Operations

- **Logs:** structured, redacted; operation id, intent id, outcome code, tenant/leaf hashes; no applicant identity, contact data or evidence content.
- **Metrics:** transition counts and latency; refusal counters by reason (`CAPACITY_EXHAUSTED`, `STALE_EVIDENCE`, `CONFLICT_DECLARED`, `OFFER_EXPIRED`, `OUTSIDE_APPROVED_CRITERIA`, `OPTED_OUT`); pending/indeterminate state age; notification-failure count; lead abuse-budget rejections.
- **Traces:** spans for capacity arbitration, evidence/policy version reads and identity checks.
- **Alerts / SLO impact:** page on any `enrolled` state reached without a decision/offer/acceptance chain (invariant breach), on capacity above limit, on indeterminate admission states older than the policy threshold and on audit-write failure; thresholds and runbook owner from OWNER-OPS-001. Until OWNER-OPS-001 sets them, the provisional defaults are: invariant breaches (enrolled without chain, capacity above limit, audit-write failure) page at the first occurrence; an indeterminate admission state older than 15 minutes raises a ticket and older than 24 hours pages; more than 10 lead abuse-budget rejections per hour from one address bucket raises a ticket (recorded as OPEN below).
- **Audit events:** as listed under Security; searchable by authorized audit search.
- **Runbook entries:** "last place double-booked" (stop offers, reconcile reservations, restore prior capacity), "wrong decision notified" (correction through versioned path), "indeterminate admission", "lead abuse burst", "analytics event emitted while disabled".
- **Support tooling:** read-only application/offer timeline for authorized purpose; support staff see state metadata, never evidence content or reasons.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss during a mutation | client timeout | "not confirmed", nothing queued | retry with same `intent_id`/key (INV-CONC-006) |
| Lost response after commit | retry with same key | original outcome shown | idempotency record returns the committed `effect_id` |
| Concurrent reservation for the last place | database arbitration | one succeeds, one `CAPACITY_EXHAUSTED` | capacity conserved; loser recorded |
| Race of acceptance, withdrawal and expiry | unique response + reservation arbitration | one current response | superseded responses retained |
| Stale evidence/capacity/policy at decision | version check | `STALE_*` blocking error | reviewer re-opens current packet |
| Notification channel fails | delivery state | decision stays; delivery failed | retry notification only; never a new decision |
| Audit/outbox write fails | atomic transaction | transition fails closed | reversible state rolls back; external work pending/indeterminate |
| Provider outage during payment confirmation | settlement state | fee shown as unconfirmed | finance reconciles; no auto-reject |
| Capability revoked mid-flow | authorization snapshot (INV-AUTHZ-022) | denied on next call | no partial write |
| Lead provider outage | send state | lead acknowledged, follow-up pending | accepted lead retained; follow-up retried; failure visible |
| Bot burst on the lead route | abuse budget | generic refusal | rate limit; no existence leak |
| Wrong decision communicated | report/alert | decision flagged | versioned correction and appeal notice; no rewrite |

---

## Rollout, Migration & Feature Flags

- **Gating:** none of these rows is enabled in FIRST_SCHOOL_PORTAL_V1; each operation is gated by an ADR-007 profile entry. The marketing `/contact` form is paused before the release guard reaches main (LB-08-INTERIM) and the backend route answers 503 afterwards. Profile entry is the kill switch.
- **Migration order (expand / contract):** (1) add admission tables with RLS and the reservation constraint; (2) add lead tables as a closed control-plane class; (3) implement the state machine beside enrolment with a dual-read of `enrollments` for "existing learner" prerequisites; (4) wire evidence files only when file custody is enabled; (5) contract nothing yet - no legacy admission data exists. Every step additive first and reversible; history never cascade-deleted.
- **Import from existing systems:** none for applications; the existing roster path is the LB-06-F01 onboarding rows (feature outside this file); any historical admissions import is a separate restartable batch with its own spec.
- **Flags:** profile membership only; analytics has its own kill switch and stays off.
- **Rollback:** disable the operation in the profile; keep tables and history; reconcile by `intent_id`/`effect_id`, never re-create.

---

## Dependencies, Risks & Open Questions

| Item | Type | Mitigation / owner |
|------|------|--------------------|
| No admissions entity exists; declared footprint is enrolment/onboarding code and five school-setup pages, not the lead route (`app.controller.ts`, paused under OWNER-LEGAL-001 Option A), the marketing site or admissions screens | scope risk | graph maintainers decide whether to declare the paths; until then admission anchors stay in declared enrolment specs and the lead, analytics, marketing and reviewer-screen anchors are new files (`new_paths`) |
| Application submission (feature 05) and identity ceremonies not yet proved | upstream dependency | typed interface with contract-test fakes |
| Evidence needs file custody, scanning and signed URLs; uploads off in V1 | upstream dependency | OWNER-FILE-001; evidence request stays disabled with the file family |
| School admission policy (reasons, fairness, accommodations, deadlines, appeal) unknown | open question | principal via LB-07; due before any profile enabling the family |
| Lawful basis, minors' data and lead retention | open question | counsel via LB-08 (LB-08-INTERIM, rights and incident handling) |
| `/contact` is paused (410, nothing persisted) under OWNER-LEGAL-001 Option A; reopening it needs LB-08 purpose and retention | risk | keep the form paused (LB-08-INTERIM) through the release guard; mailto replacement |
| Existing-learner onboarding (LB-06-F01 rows) vs admissions chain | dependency | enrolment prerequisite "accepted offer or existing learner record"; independent reviewer rules once (J-C25) |
| Tertiary admissions (inquiry, equivalency, waitlist, `university_applications`) | out-of-family | BPB-TERTIARY-ADMISSION-PROGRESSION; BP-CAND-0545 keeps gaps open |
| Does the school want public lead capture at all in the first window? | open question | owner: LB-08 lead purpose and retention; default: paused |
| Which admission states does the school's policy use? | open question | owner: school via LB-07; default: only the transitions the school's written policy names |
| OPEN: provisional throttle and alert values (API Requirements, Observability) | open question | owner: technical owner with the operations owner (OWNER-OPS-001, LB-34), due before any profile enables an admission or lead row; recommended default: keep the stated values, lower never raise after measurement |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-04-1** (DECIDED). Does the school want public lead capture at all in the first window (04)? **Decided value:** No: the public lead form is paused and POST /contact removed from the release build; calls to action open the listed mailbox (to be replaced by a role mailbox on the LB-29 domain before the DPA is signed). BP-LEAD-CAPTURE-001 stays disabled.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Anchor counts come from the Test Coverage Map: D1 38 `SPEC-CASE requirement-trace`; D2 38; D3 38; D4 38; D5 38 (one anchor per `ac_map` entry per task; no AC is closed by another task's evidence).

| Layer | Scope for this feature | Runner / gate |
|---|---|---|
| Unit | Admission state-transition guard (distinct outcomes never collapse), conflict-of-interest check, stale-base compare-and-set, exact deadline evaluation in the school timezone, lead minimum-field validator and abuse budget, DTO bounds (Jest in `backend/src/enrollments/**`, `backend/src/onboarding/**` and the D2 policy-helper spec). | Jest (backend), Vitest (portal), `flutter test` (only where a Dart anchor exists) |
| Integration (real PostgreSQL) | Real PostgreSQL: reservation constraint (`active reservations <= capacity`) under concurrent writers, unique decision per application and response per offer, unique `(tenant_id, intent_id)`, append-only version tables, outbox row in the same transaction, two-tenant and sibling-leaf isolation, generic lead refusal bodies identical for new and existing contacts. | canonical backend verification in Docker (`node scripts/canonical-backend-verification.mjs run` then `check`) |
| Contract (OpenAPI / generated clients) | OpenAPI documents the admission and lead routes with typed errors (`CAPACITY_EXHAUSTED`, `STALE_EVIDENCE`, `CONFLICT_DECLARED`, `OFFER_EXPIRED`, `OUTSIDE_APPROVED_CRITERIA`, `OPTED_OUT`); the public lead route schema returns only a generic acknowledgement; generated clients refreshed. | `pnpm --filter backend swagger:export`; gates [25]-[27] (OpenAPI freshness, deterministic export, Dart SDK match); TypeScript projection typecheck gate [23] |
| End-to-end (Playwright) | None required in the draft profile (operations disabled); a Playwright journey "apply -> review -> decide -> offer -> respond" is added with the applicant surface when a profile enables it; the marketing check asserting that the paused contact page has no form and no request to `/contact` is `apps/marketing/e2e/lead-capture.spec.ts`, and `apps/marketing/e2e/product-analytics-disabled.spec.ts` asserts that no analytics request or identifier is emitted while analytics is disabled. | Playwright chromium against a fresh production build, gate [32] |
| Device (Flutter integration) | None: no native applicant surface in the draft profile. | `flutter test` / integration_test; gate [40] and [58] when a Dart anchor exists |
| Load / performance | 50 concurrent reservations for one remaining place yield exactly one winner; 100 concurrent lead submissions from one NAT hit the abuse budget without existence leaks; reservation p95 <= 500 ms. | measured against the profile budgets (CLAUDE.md rule 7), thresholds are profile evidence |
| Security (authz / IDOR / isolation negative) | IDOR across tenants/leaves; conflicted reviewer; unrelated guardian/payer withdrawing; contact-data identity linking; lead enumeration timing and body comparison; device-clock manipulation; replay with changed body; analytics events while disabled. | Jest negative suites with two tenants and two sibling leaves; semgrep ratchet gate [8]; gate [37] (role rank is never authorization) |

Anchor files (all new test names; an existing test is never reused as an anchor):

| File | Runner | Anchors by task | Status |
|---|---|---|---|
| `backend/src/common/graph-admissions-policy-helper.spec.ts` | jest | D2: 38 | declared write path |
| `backend/src/enrollments/enrollment-create-concurrency.spec.ts` | jest | D3: 3 | declared write path |
| `backend/src/enrollments/enrollments.service.spec.ts` | jest | D3: 20 | declared write path |
| `backend/src/enrollments/enrollment-serializable-transaction.spec.ts` | jest | D3: 2 | declared write path |
| `backend/src/leads/lead-capture.service.spec.ts` | jest | D3: 3 | new file (declared in `new_paths`) |
| `backend/src/leads/lead-follow-up.service.spec.ts` | jest | D3: 3 | new file (declared in `new_paths`) |
| `backend/src/leads/lead-conversion.service.spec.ts` | jest | D3: 3 | new file (declared in `new_paths`) |
| `backend/src/leads/lead-release-gate.spec.ts` | jest | D3: 2 | new file (declared in `new_paths`) |
| `backend/src/analytics/product-analytics-gate.spec.ts` | jest | D3: 2 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/admissions/ApplicationReview.test.tsx` | vitest | D4: 12 | new file (declared in `new_paths`) |
| `backend/src/enrollments/enrollments.controller.spec.ts` | jest | D4: 13 | declared write path |
| `apps/marketing/e2e/lead-capture.spec.ts` | playwright | D4: 5 | new file (declared in `new_paths`) |
| `apps/portal/src/pages/admissions/LeadInbox.test.tsx` | vitest | D4: 6 | new file (declared in `new_paths`) |
| `apps/marketing/e2e/product-analytics-disabled.spec.ts` | playwright | D4: 2 | new file (declared in `new_paths`) |
| `backend/src/common/graph-admissions-acceptance.spec.ts` | jest | D5: 38 | declared write path |

**Coverage and mutation expectation.** Mutation proof: replace the authoritative reservation by a counter, let a score decide, treat a decision as enrolment, expire by device clock, merge duplicate contacts, link identity by email/phone and emit analytics while disabled; each must make its D3 and D5 anchor fail, then restore and watch them pass. Backend coverage gate stays 99/99/99/81 (lines/statements/functions/branches); a test that cannot fail does not count (gates [11], [34], [34b] reject assertion-free and vacuous specs; gate [44] requires a behavioural proof for an invokable subject).

**Static and structural gates that must pass:** backend lint and the `tsc` build (ts-jest is transpile-only, so type errors are not caught by unit tests; gate [6]); god-file caps (gates [1]-[4]: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200 - extract to `-helper.ts`/`-guard.ts`); no unbounded `findMany` (gate [5]); DTO runtime validation and column bounds (gates [42], [46], [54]); only applied-schema dependencies (gates [43], [52]); schema changes only via migrations (gate [55]); money and calendar semgrep rules (gates [8], [38]); spec-clause gate [41]. Run the whole mirror with `bash scripts/ci-local-gates.sh` before any claim of done.

**Canonical backend battery.** Check `docker info` first (a dead daemon gives an empty-log false green), then run the canonical backend verification and, immediately before reporting, its `check`; the receipt binds PASS to the exact HEAD and tracked/untracked backend inputs. Run the relevant section of `docs/audit/VERIFICATION.md` before marking any register entry closed.

---

## DevSecOps & Supply Chain

**STRIDE per operation group.** Rows below are the threats this feature adds beyond the platform baseline (SECURITY_SPEC, ADR-005 session boundary, ADR-006 scope).

| Operation group | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Review / decision | Staff posing as an assigned reviewer | Altered evidence after review; changed reasons | Reviewer denies a decision | Decision packet exposes more than the minimum | Large queue exports | Score or role rank auto-decides |
| Capacity / offer / response | Applicant impersonated by contact data | Double reservation; altered expiry | Response denied by the responder | Offer terms of another applicant | Reservation floods | Offer response creating enrolment or payment authority |
| Correction / withdrawal / expiry / appeal | Unrelated guardian or payer claiming authority | Rewriting the original decision | Appeal reviewer denies conflict | Appeal evidence leaks | Appeal spam | Conflicted reviewer resolving own decision |
| Public lead capture / follow-up / analytics | Bot or shared-NAT burst; forged minor submitter | Lead payload tampering; duplicate lead merging | Owner denies a follow-up | Existence leak via error body or timing; PII in analytics | Lead-form flooding; provider outage amplifying retries | Lead conversion creating an account or consent |

**OWASP mapping (API Security Top 10 2023 and ASVS 4.0).**

| Item | How this feature addresses it |
|---|---|
| API1 Broken object level authorization | Application, offer, reservation and lead ids resolved inside `tenant_id` + leaf with a reviewer/applicant relationship; foreign ids answer the same not-found body. |
| API2 Broken authentication | Applicant authority comes from the ceremonies of feature 05, never from contact data; the lead route is anonymous but isolated and abuse-bounded (INV-SEC-014). |
| API3 Broken object property level authorization | Reviewer packets and applicant projections are allow-lists; evidence verification state is a property only reviewers can set. |
| API4 Unrestricted resource consumption | Lists capped at 100; per-actor buckets on mutating routes; shared-NAT-aware abuse budget on the public route. |
| API5 Broken function level authorization | One capability per transition; no role-rank authority (gate [37]). |
| API6 Unrestricted access to sensitive business flows | Reservation, decision and response are idempotent, arbitrated and audited; lead conversion is explicit and idempotent. |
| ASVS V2 / V4 / V8 / V13 | Anonymous endpoint hardening, access control, data protection for minors, schema validation with runtime DTOs. |

**SAST / DAST / semgrep.** Rules touched or relied on in `.claude/semgrep/brightpath-invariants.yml`: `brightpath-tenant-scope-on-service-id-lookups`, `brightpath-tenant-scope-on-skiproles-lookups`, `brightpath-no-success-false-200-in-controllers`, `brightpath-no-unguarded-console-log`, `brightpath-no-unlocked-count-then-cascade-delete`, `brightpath-no-device-calendar-day-addition` and `brightpath-no-server-end-of-calendar-today` (deadlines and expiry). The finding count may never exceed `.semgrep-baseline` (gate [8]); new invariants are added as rules there, not as one-off scripts. DAST: authorized active scans only against an allowlisted non-production origin (INV-SEC-019).

**Secrets and keys.** No secret, token or provider credential in code, tests, fixtures, logs or migrations (INV-SEC-001, gate [16]); test data is synthetic; any new configuration is read from the environment through the validated config module, and rotation follows OWNER-OPS-001 / OPS-KEYS-001. Notification and storage credentials belong to the communication and file-custody features; none is introduced here.

**Dependencies and supply chain.** No new runtime dependency is introduced; any addition needs a licence check (INV-SEC-016), a pinned lockfile entry, CVE policy review, and appears in the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) / signed-release impact assessment of the release-trust work (ADR-007). Generated clients (`backend/openapi.json`, `packages/shared`, `packages/dart-sdk`) are regenerated only through the pinned scripts and never hand-edited.

**Least privilege.** The backend uses `service_role` and bypasses RLS, so least privilege is enforced in code: capability + tenant + school-leaf + resource predicates on every query, no caller-selected scope, no role-rank authority. Admission tables get an INSERT/UPDATE grant only for the backend service role; lead tables have no tenant client grant; no direct client grant on any table.

---

## Code Quality & Consistency

**Layering.** controller (thin: DTO binding, guards, capability decorator, Swagger) -> service (use case, transaction, idempotency, audit) -> helper/guard files (`-helper.ts`, `-guard.ts`, uncapped) -> Prisma with explicit `tenant_id` and school-leaf predicates. DTOs use class-validator with bounds that fit the columns they write (gate [42]) and every input binding is a runtime-validated class (gates [46], [54]). Errors use the shared error envelope and registered error codes (INV-TRUTH-009: a failed mutation has a visible outcome; no `success:false` with HTTP 200).

**Existing modules to reuse (extend, do not duplicate):**

- `backend/src/enrollments/enrollment-capacity-guard.ts`, `enrollment-bulk-capacity-guard.ts` and `enrollment-serializable-transaction.ts` (capacity and serializable-write patterns for reservations)
- `backend/src/enrollments/enrollment-status-guard.ts` and `enrollment-tenant-guard.ts` (state and tenant guards)
- `backend/src/cache/rate-limit.service.ts` (Postgres-native fixed-window budgets shared across instances; `onboarding-otp.service.ts` uses it per authenticated account, the anonymous lead route needs a per-address and shared-NAT-calibrated budget, LB-34) and the `@Throttle` on `POST /contact` in `backend/src/app.controller.ts`
- `backend/src/onboarding/invitation-role-ceiling.ts` (delegation-ceiling pattern)
- `backend/src/contact-submission.service.ts` (removed; the legacy lead path is paused under OWNER-LEGAL-001 Option A and not extended)
- `backend/src/common/dto/pagination.dto.ts` (cursor lists capped at 100)

**Declared write-path footprint of the D3 task** (from `PRODUCT_DEVELOPMENT_TASKS.json`; nothing outside these paths may change): `backend/src/enrollments/dto/` (6 files); `backend/src/enrollments/` (30 files); `backend/src/onboarding/` (24 files); `backend/src/onboarding/dto/` (7 files).

**New code to add:**

- `backend/src/common/graph-admissions-policy-helper.ts` (D2): pure decision functions for transition distinctness, conflict, staleness and deadline evaluation, no I/O
- Admission services (decision, offer, reservation, appeal, lead) split into `*-helper.ts` files to respect the 200-line service cap
- Typed error classes and registered error codes for each refusal reason
- Generic-acknowledgement response DTO for the public lead route
- `backend/src/leads/` (lead capture, conversion and follow-up services with `-helper.ts` files, release-gate spec) and `backend/src/analytics/product-analytics-gate.ts` with their spec files
- Portal admissions screens `apps/portal/src/pages/admissions/ApplicationReview.tsx` and `LeadInbox.tsx` (MUI, each component under the 300-line cap) with co-located Vitest tests; marketing Playwright files `apps/marketing/e2e/lead-capture.spec.ts` and `product-analytics-disabled.spec.ts`

**Naming and consistency.** Files are kebab-case with role suffixes (`*.controller.ts`, `*.service.ts`, `*-helper.ts`, `*.dto.ts`, `*.spec.ts`); DTO class names end in `Dto`; operation vocabulary is `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id` (never a bare `operation_id`); dates are school-calendar days resolved once from the tenant timezone; money (where present) is exact minor units. Web code uses MUI `sx`/`styled()` only (gate [49]); the portal uses `@brightpath/shared/api` and never calls Supabase for business data. Generated code (`backend/openapi.json`, `packages/*` generated files, `apps/portal/src/integrations/supabase/*`, `supabase/config.toml`) is never hand-edited.

- Tertiary `university_applications` code is left untouched.

---

## UX Content, Design System & Accessibility

**Design system.** Web: MUI v7 components with `sx`/`styled()` and the portal theme tokens (spacing, palette, typography); no Tailwind in new web code. Native (later profile only): Flutter Material 3 / Cupertino, no WebView. Information architecture follows `docs/architecture/ROUTE_CLASSIFICATION.md`. Admissions screens form their own portal area (Applications, Offers, Leads) behind their own capabilities and are absent from default navigation while disabled; the public contact page stays in the marketing site.

**Copy and microcopy.** Plain language, one idea per message, every error says what happened and what to do next, no blame, no internal codes in the visible text (codes appear only as a support reference). Registered messages for this feature:

| Situation | User-facing copy (English, draft profile) |
|---|---|
| Last place taken | This place was just taken. The application stays in review. Choose another programme or cohort if allowed. |
| Stale evidence | The evidence changed after your review. Open the current packet and review again. |
| Conflict declared | You declared a conflict, so you can't decide this application. Another reviewer will be assigned. |
| Offer status | Offered. Not enrolled. Enrolment is a separate step. |
| Offer expired | This offer has expired under the school's deadline. Contact the school office to ask about correction or appeal. |
| Notification failed | The decision is saved. We couldn't deliver the message to this contact. You can retry the message without changing the decision. |
| Lead acknowledged | Thanks. If we can help, we'll reply using the contact you gave. |
| Online only | You're offline. Nothing was saved. Reconnect and try again. |

**Localisation and RTL readiness.** The draft profile is English-only (OWNER-UX-001); all strings live in message catalogues keyed by id so later locales add translations without code changes; layouts use logical properties (`margin-inline`, `padding-inline`) so right-to-left scripts do not need a redesign; names, dates and numbers use locale-aware formatters with the school timezone; no string concatenation of sentence fragments. No language availability is claimed by this file.

**Responsive and low-bandwidth behaviour.** Queues are cursor-paged at <= 100 rows, text-first, with lazy chunks and no evidence bytes on list pages; every submit is single-flight and a lost response shows "not confirmed" with a same-intent retry; the public page is static, mailto-only while paused.

**WCAG 2.2 AA checks and how they are tested.**

- Decision and appeal notices are accessible documents with plain-language summaries and the current version identifier.
- "Pending, not admitted" and "evidence changed" states are announced and never conveyed by colour alone.
- Keyboard-only walkthrough, visible focus, no focus traps in dialogs, logical tab order, target size >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), contrast >= 4.5:1 text and 3:1 UI, status never by colour alone, labels and error text programmatically associated, live regions for async outcomes; verified by Vitest + Testing Library role/label queries, an axe pass in the existing Playwright accessibility spec pattern (`apps/portal/e2e/accessibility.spec.ts`), and a manual screen-reader pass recorded as profile evidence (BP-GLOBAL-AC-008).

---

## Compliance & Data Governance

**Data classes and minimisation.** Collect only what the operation needs; a field absent from the approved data inventory is not collected (FIRST_SCHOOL_PORTAL_V1 section 5 lists what V1 does not collect).

| Data class | Fields | Lawful basis / consent | Retention and deletion | Subject access / export |
|---|---|---|---|---|
| Applicant identity and contact (often a minor) | name, minimum contact, programme, period | School admission purpose; counsel matrix (LB-08) | Counsel-set; history retained for decided applications | Through the school as controller |
| Qualification evidence | file references, verification state | Necessity for the published criteria | Counsel-set; evidence removed on policy expiry, decision history kept | Through the school |
| Decision and reasons | outcome, source-linked reasons, reviewer | School admission purpose; fairness and appeal duties | Retained as history | Through the school; accessible notice |
| Lead contact | name, contact, purpose, channel | Approved contact purpose and basis (LB-08); consent where applicable | Purpose-bound retention; deletion on request | Through the school/operator |
| Audit facts | actor, capability, scope, outcome, reference ids | Legal duty / legitimate interest | Counsel-set audit retention | Authorized audit search |

**Lawful basis and consent.** Set by the legal and data-class matrix of the school's jurisdiction (LB-08, SECURITY_SPEC section 3); no basis, period or deadline is invented here and no real learner or staff data enters any environment, staging included, until the matrix exists. The school is the controller and BrightPath acts on its written instruction.

**Retention and deletion.** Periods are counsel-set planning values; history is retained by design (no cascading deletes of academic, financial, safeguarding or audit history); deletion periods must exceed the longest backup age-out or the procedure must purge backups on request (LB-08-RIGHTS-INCIDENT).

**Subject access, correction, restriction, erasure.** Handled manually through the school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled), performed through an enabled product operation where one exists and otherwise by holding the record restricted; this is a planning assumption until counsel accepts it, not a legal conclusion.

**Cross-border transfer and processors.** Hosting regions and the subprocessor list are chosen once under LB-08-SUBPROCESSORS after counsel's transfer analysis; this feature adds no new processor.

**Audit trail.** Every protected mutation writes a required, redacted audit fact atomically with the effect (BP-AUDIT-WRITE-001); audit search is authorized and scope-limited (BP-AUDIT-SEARCH-001); audit retention is a counsel-set value.

- Admission decisions about children are high-impact; fairness, accommodation, reason and appeal obligations come from the school's jurisdiction and policy (LB-08) and must not be inferred from this file. No automated decision-making is permitted by this spec.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every controller and DTO (`@ApiOperation`, `@ApiResponse` for each typed error); `backend/openapi.json` regenerated with `pnpm --filter backend swagger:export`; generated clients refreshed through the pinned scripts; operation entries carry the `catalogue_operation_id` once LB-09 assigns it.
- Registrar guide: requesting evidence, reviewing, deciding, reserving capacity, issuing and superseding offers.
- Reviewer guide: conflict declaration, minimum packet, why a score only assists.
- Runbooks: last place double-booked, wrong decision notified, indeterminate admission, lead abuse burst.
- Admin note: admissions and lead operations are disabled under FIRST_SCHOOL_PORTAL_V1; what enabling them requires (policy, basis, retention, actors, profile).
- **Release notes and living references:** release note entry stating the enabled/disabled state under the active release profile (never an availability claim beyond the profile); `docs/architecture/RBAC.md` and the route/operation inventory updated when capabilities or routes change; register cells changed only through the governed rebind.
- **Support routes:** the school administrator contacts the BrightPath operator through the controlled-release support channel defined with OWNER-OPS-001; operator runbooks above are the escalation path; support staff see operation metadata, never protected content.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature are section 7 (L1624-1633, learner lifecycle aggregates), 7.1 (L1635-1655, public inquiry and lead candidate), 7.2 (L1657-1698, admission state machine), 14.1 (L3035-3040, one backend boundary), 16.6 (analytics providers), 17.3 (L3804-3809), 20.1 (L4762-4792, tertiary admission references) and the surface boundary spans in sections 1.1 and 13.2, reconciled as candidates BP-CAND-0003, 0190-0200, 0202, 0382, 0470, 0545 and 0546 and the analytics/crash candidates. All spans are NORMATIVE and ACCEPTED; canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically approved.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirements in this feature |
|---|---|---|---|---|
| BP-CAND-0200 | Admission transitions commit required audit and intent atomically. | BP-SPAN-0325 (BLUEPRINT.md L1678-1684, 7.2 Admission state machine) | ACCEPTED | `BP-ADMISSION-CAPACITY-RESERVE-001`, `BP-ADMISSION-DECIDE-001`, `BP-APPLICATION-REVIEW-001`, `BP-OFFER-RESPOND-001` |
| BP-CAND-0193 | Applications retain distinct versioned review and offer states. | BP-SPAN-0318 (BLUEPRINT.md L1657-1663, 7.2 Admission state machine) | ACCEPTED | `BP-ADMISSION-DECIDE-001`, `BP-ADMISSION-OFFER-ISSUE-001`, `BP-APPLICATION-APPEAL-001`, `BP-APPLICATION-CORRECT-001`, `BP-APPLICATION-EVIDENCE-REQUEST-001`, `BP-APPLICATION-EXPIRE-001`, `BP-APPLICATION-REVIEW-001`, `BP-APPLICATION-WITHDRAW-001`, `BP-OFFER-RESPOND-001` |
| BP-CAND-0195 | Application validation uses current identity, capacity and evidence versions. | BP-SPAN-0320 (BLUEPRINT.md L1665-1667, 7.2 Admission state machine) | ACCEPTED | `BP-ADMISSION-DECIDE-001` |
| BP-CAND-0196 | Admission decisions remain human-authorized, reasoned and appealable. | BP-SPAN-0321 (BLUEPRINT.md L1667-1671, 7.2 Admission state machine) | ACCEPTED | `BP-ADMISSION-DECIDE-001` |
| BP-CAND-0197 | Admission notice preserves version, local deadline and appeal rights. | BP-SPAN-0322 (BLUEPRINT.md L1671-1673, 7.2 Admission state machine) | ACCEPTED | `BP-ADMISSION-DECIDE-001`, `BP-ADMISSION-OFFER-ISSUE-001`, `BP-APPLICATION-APPEAL-001`, `BP-APPLICATION-CORRECT-001` |
| BP-CAND-0199 | Notification failure cannot change an admission decision. | BP-SPAN-0324 (BLUEPRINT.md L1675-1678, 7.2 Admission state machine) | ACCEPTED | `BP-ADMISSION-DECIDE-001` |
| BP-CAND-0202 | Application fees cannot silently decide admission or prove payment. | BP-SPAN-0327 (BLUEPRINT.md L1693-1698, 7.2 Admission state machine) | ACCEPTED | `BP-ADMISSION-DECIDE-001` |
| BP-CAND-0470 | Separate application, assessment, offer and enrollment with human decisions and appeal. | BP-SPAN-0740 (BLUEPRINT.md L3804-3809, 17.3 Admission, enrollment, transfer and progression) | ACCEPTED | `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001` |
| BP-CAND-0545 | Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps. | BP-SPAN-0901 (BLUEPRINT.md L4762-4771, 20.1 Admission & Program Enrollment) | ACCEPTED | `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001` |
| BP-CAND-0546 | Provide auditable admission review and human decisions over exact qualification and programme evidence. | BP-SPAN-0903 (BLUEPRINT.md L4775-4792, Application Process) | ACCEPTED | `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001` |
| BP-CAND-0190 | Learner lifecycle transitions cannot inherit authority from adjacent states. | BP-SPAN-0313 (BLUEPRINT.md L1624-1633, 7. Learner Admission, Enrolment & Lifecycle) | ACCEPTED | `BP-BLUEPRINT-0190-001` |
| BP-CAND-0191 | Lead capture has existing separate candidates without implied analytics. | BP-SPAN-0315 (BLUEPRINT.md L1635-1649, 7.1 Public inquiry and lead candidate) | ACCEPTED | `BP-LEAD-001`, `BP-LEAD-CAPTURE-001`, `BP-LEAD-FOLLOWUP-001`, `BP-PRODUCT-ANALYTICS-001` |
| BP-CAND-0003 | Users receive public web, desktop administration and native phone journeys on their assigned surfaces. | BP-SPAN-0004 (BLUEPRINT.md L35-49, BrightPath Technical Blueprint); BP-SPAN-0012 (BLUEPRINT.md L128-138, 1.1 Repository and surfaces); BP-SPAN-0565 (BLUEPRINT.md L2813-2819, 13.2 Surface boundaries) | ACCEPTED | `BP-LEAD-CAPTURE-001` |
| BP-CAND-0192 | Lead conversion cannot silently create identity or consent. | BP-SPAN-0316 (BLUEPRINT.md L1649-1655, 7.1 Public inquiry and lead candidate) | ACCEPTED | `BP-LEAD-CAPTURE-001`, `BP-LEAD-CONVERSION-IDENTITY-001`, `BP-LEAD-FOLLOWUP-001` |
| BP-CAND-0382 | Gate public marketing lead capture and follow-up as separate approved operations. | BP-SPAN-0602 (BLUEPRINT.md L3035-3040, 14.1 One backend boundary, surface-specific credentials) | ACCEPTED | `BP-LEAD-CAPTURE-001`, `BP-LEAD-FOLLOWUP-001` |
| BP-CAND-0198 | Offer responses and capacity release reconcile to one outcome. | BP-SPAN-0323 (BLUEPRINT.md L1673-1675, 7.2 Admission state machine) | ACCEPTED | `BP-OFFER-RESPOND-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Blueprint 7.2: state names (draft, submitted, ..., appealed) are examples of an owner-profile policy, not approved transitions. | PRODUCT_SPEC atomic rows fix the distinct outcomes (evidence request, review, decision, capacity, offer, response, correction, withdrawal, expiry, appeal) with one criterion each. | The state graph is policy configuration; the platform enforces that the listed outcomes stay distinct and never collapse; no state vocabulary is hard-coded as policy. | RESOLVED (design) / OPEN: school admission policy (LB-07) |
| 2 | Blueprint 7 and FIRST_SCHOOL_PORTAL_V1 section 9: learners can only enter through the admissions chain; "spec gap: onboarding existing learners". | LB-06-F01 adds two onboarding rows and defines the enrolment prerequisite as "an accepted offer, or an existing learner record"; LB-05 keeps admissions disabled. | Admissions stays disabled; existing learners enter via the onboarding rows; admissions remains the invariant for later profiles. | RESOLVED (decision); independent reviewer rules once on row structure (J-C25) |
| 3 | Blueprint 7.1 and 14.1: lead capture/follow-up are candidates; the marketing site may call a lead operation only after owner approval, reconciliation, evidence and release admission. | `POST /contact` is paused under OWNER-LEGAL-001 Option A (410, nothing persisted); the profile had said it would answer 503 once `ReleaseAdmissionGuard` deploys (LB-08-INTERIM, rows `BP-LEAD-CAPTURE-001`/`BP-LEAD-FOLLOWUP-001` list B). | The form is paused with a mailto replacement before the guard deploys; lead operations stay denied until LB-08 sets purpose and retention. | RESOLVED (decision); implementation pending / OPEN: LB-08 lead purpose and retention |
| 4 | Blueprint 7.2: Application and registration fees are separately approved exact-money obligations; a client redirect or provider prompt never proves payment. | FIRST_SCHOOL_PORTAL_V1 has no payment provider (manual cash/bank only) and no application fees. | No application fee exists in the first profile; the decision AC about fee prompts is satisfied by a denial test and the finance feature owns settlement. | RESOLVED (scope) |
| 5 | Blueprint 20.1 and BP-CAND-0545: tertiary inquiry, equivalency, waitlist and programme variants need their own reconciliation; mapping to a family cannot activate them. | Live `university_applications` model serves a tertiary variant. | Tertiary admission stays out of this feature; reuse of school endpoints for tertiary applications is a negative scenario. | RESOLVED (scope) / OPEN: BPB-TERTIARY-ADMISSION-PROGRESSION |
| 6 | CLAUDE.md surface table routes admin workflows to the portal and daily operations to native. | FIRST_SCHOOL_PORTAL_V1 is portal-only; applicants are not actors (staff-only cohort). | Staff admissions screens are portal routes; applicant surfaces are a later guardian/applicant profile; no native surface is specified. | OPEN: OWNER-UX-001 and a later actor profile |
| 7 | Several candidates (BP-CAND-0193, 0197, 0200, 0191, 0192, 0382) are shared across multiple requirements. | PRODUCT_DEVELOPMENT_PLAN: each phase requires its own evidence and cannot close another phase. | One scenario per AC with its own anchor in every task even where the AC text repeats. | RESOLVED |

---

## Acceptance Criteria (Gherkin)

### US-04.1 — Keep application, offer, payment and enrolment as separate outcomes

#### Scenario: Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes (`BP-BLUEPRINT-0190-AC-001`, `BP-BLUEPRINT-0190-001`)
*   **Given** an applicant moving through application, offer, payment and enrolment states
*   **When** any one of those transitions is recorded
*   **Then** application, offer, payment and enrolment each retain distinct IDs/outcomes
*   **And** receiving one cannot silently create account, guardian, invoice or academic decision

---

### US-04.2 — Request evidence and record a conflict-checked review

#### Scenario: Evidence request: a request cannot expand collection or imply rejection (`BP-APPLICATION-EVIDENCE-REQUEST-AC-001`, `BP-APPLICATION-EVIDENCE-REQUEST-001`)
*   **Given** an application under review and an authorized reviewer holding the evidence-request capability
*   **When** the reviewer issues a versioned request for necessary evidence
*   **Then** a request cannot expand collection beyond approved admissions criteria or imply rejection
*   **And** responses use private file custody and receipt/delivery are separate from evidence verification

#### Scenario: Application review: submitted evidence is not verified evidence (`BP-APPLICATION-REVIEW-AC-001`, `BP-APPLICATION-REVIEW-001`)
*   **Given** an application with submitted evidence and a conflict-checked reviewer
*   **When** the reviewer records a review state
*   **Then** submitting evidence cannot mark it verified or accepted
*   **And** reviewers see minimum permitted fields, preserve source versions and cannot infer eligibility from prohibited proxies

---

### US-04.3 — Record one authorized, reasoned admission decision

#### Scenario: Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision (`BP-ADMISSION-DECIDE-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** the decision-maker records an admission decision, or an opaque score, a redirect or a stale input is offered as the basis
*   **Then** stale evidence/capacity, conflict of interest, unauthorized reviewer, duplicate decision and notification failure retain one appealable decision without auto-enrolment

#### Scenario: Admission decision: Applications retain distinct versioned review and offer states (`BP-BLUEPRINT-0193-R02-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** a case is submitted, evidence is requested, a decision is made and a response is recorded under the defined state graph, with an offer expired or withdrawn
*   **Then** the state graph is respected
*   **And** an expired or withdrawn offer cannot be treated as an accepted application or enrolment

#### Scenario: Admission decision: Application validation uses current identity, capacity and evidence versions (`BP-BLUEPRINT-0195-R02-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** capacity or policy changes after submission and duplicate or shared-contact candidates are presented
*   **Then** candidates are not silently merged
*   **And** no decision is made from stale evidence
*   **And** a current scoped review is required

#### Scenario: Admission decision: Admission decisions remain human-authorized, reasoned and appealable (`BP-BLUEPRINT-0196-R01-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** a transparent score is shown as evidence and a conflicted reviewer and a valid reviewer each try to decide
*   **Then** the score is shown as evidence only and cannot auto-admit, reject, waitlist, place or notify
*   **And** the conflicted reviewer is denied
*   **And** a valid reviewer records source-linked reasons

#### Scenario: Admission decision: Admission notice preserves version, local deadline and appeal rights (`BP-BLUEPRINT-0197-R01-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** a decision and an offer are superseded and the school-local deadline is tested across device offsets
*   **Then** old terms stay in history
*   **And** the accessible correction and appeal notice identifies the current version

#### Scenario: Admission decision: Notification failure cannot change an admission decision (`BP-BLUEPRINT-0199-R01-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** a decision is recorded and then one channel or recipient fails
*   **Then** the decision is retained with a truthful delivery failure
*   **And** notification is retried without issuing another decision

#### Scenario: Admission decision: Admission transitions commit required audit and intent atomically (`BP-BLUEPRINT-0200-R02-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** audit or outbox failure is injected at the submission, decision, response and reservation boundaries
*   **Then** reversible state rolls back
*   **And** external partial work remains explicit pending or indeterminate and is never shown as admitted

#### Scenario: Admission decision: Application fees cannot silently decide admission or prove payment (`BP-BLUEPRINT-0202-R03-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** a client redirect or prompt, or an ambiguous payment, is offered as proof of fee settlement
*   **Then** the fee is not marked settled and the application is not auto-rejected
*   **And** any nonpayment effect preserves the approved waiver, hardship, notice and appeal paths

#### Scenario: Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal (`BP-BLUEPRINT-0470-R02-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** an application is moved directly from submitted to enrolled using an opaque score
*   **Then** the move is refused
*   **And** the separate human decision, offer and capacity/acceptance transitions are required

#### Scenario: Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps (`BP-BLUEPRINT-0545-R02-AC-001`, `BP-ADMISSION-DECIDE-001`)
*   **Given** a reviewed application, current evidence, capacity and policy versions and an authorized, conflict-checked decision-maker
*   **When** school admission endpoints are reused for tertiary applications
*   **Then** inquiry, equivalency and waitlist requirements remain open until their own exact criteria are supplied

---

### US-04.4 — Reserve and release exact capacity

#### Scenario: Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission (`BP-ADMISSION-CAPACITY-RESERVE-AC-001`, `BP-ADMISSION-CAPACITY-RESERVE-001`)
*   **Given** a programme or cohort with limited places and two candidates with decisions
*   **When** capacity is reserved or released
*   **Then** concurrent candidates cannot reserve the last place twice
*   **And** lost response and expiry release capacity once, and an ambiguous multi-step state never appears as accepted admission

---

### US-04.5 — Issue an offer and record the applicant's response

#### Scenario: Offer issue: a decision or notice alone creates no accepted enrolment (`BP-ADMISSION-OFFER-ISSUE-AC-001`, `BP-ADMISSION-OFFER-ISSUE-001`)
*   **Given** an authorized decision to offer and current capacity and terms policy
*   **When** a versioned offer is issued or superseded
*   **Then** an admission decision or notification alone cannot create accepted enrollment
*   **And** exact terms, expiry, school-local deadline and response identity are retained through replay and supersession

#### Scenario: Offer response: expiry, replay, mismatch and races yield one response state (`BP-OFFER-RESPOND-AC-001`, `BP-OFFER-RESPOND-001`)
*   **Given** a current offer and an applicant or authorized representative
*   **When** the respondent accepts, declines or withdraws, concurrently with expiry or another response
*   **Then** expiry, replay, identity mismatch, concurrent withdrawal and lost response produce one response state and do not create membership/payment/guardian authority

#### Scenario: Offer response: Applications retain distinct versioned review and offer states (`BP-BLUEPRINT-0193-R03-AC-001`, `BP-OFFER-RESPOND-001`)
*   **Given** a current offer and an applicant or authorized representative
*   **When** a case is submitted, evidence is requested, a decision is made and a response is recorded under the defined state graph, with an offer expired or withdrawn
*   **Then** the state graph is respected
*   **And** an expired or withdrawn offer cannot be treated as an accepted application or enrolment

#### Scenario: Offer response: Offer responses and capacity release reconcile to one outcome (`BP-BLUEPRINT-0198-R01-AC-001`, `BP-OFFER-RESPOND-001`)
*   **Given** a current offer and an applicant or authorized representative
*   **When** acceptance, withdrawal and expiry race with a lost acknowledgement
*   **Then** one current response and the corresponding capacity outcome persist
*   **And** no membership or payment is created automatically

#### Scenario: Offer response: Admission transitions commit required audit and intent atomically (`BP-BLUEPRINT-0200-R03-AC-001`, `BP-OFFER-RESPOND-001`)
*   **Given** a current offer and an applicant or authorized representative
*   **When** audit or outbox failure is injected at the submission, decision, response and reservation boundaries
*   **Then** reversible state rolls back
*   **And** external partial work remains explicit pending or indeterminate and is never shown as admitted

#### Scenario: Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal (`BP-BLUEPRINT-0470-R03-AC-001`, `BP-OFFER-RESPOND-001`)
*   **Given** a current offer and an applicant or authorized representative
*   **When** an application is moved directly from submitted to enrolled using an opaque score
*   **Then** the move is refused
*   **And** the separate human decision, offer and capacity/acceptance transitions are required

#### Scenario: Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps (`BP-BLUEPRINT-0545-R03-AC-001`, `BP-OFFER-RESPOND-001`)
*   **Given** a current offer and an applicant or authorized representative
*   **When** school admission endpoints are reused for tertiary applications
*   **Then** inquiry, equivalency and waitlist requirements remain open until their own exact criteria are supplied

---

### US-04.6 — Correct, withdraw, expire or appeal without rewriting history

#### Scenario: Application correction: corrections cannot silently change an accepted offer or reservation (`BP-APPLICATION-CORRECT-AC-001`, `BP-APPLICATION-CORRECT-001`)
*   **Given** an application with an accepted offer or a capacity reservation and an authorized corrector
*   **When** evidence, identity or a decision record is corrected from a stale base or with changed evidence
*   **Then** changed evidence, mistaken identity and stale-base corrections cannot silently change an accepted offer or capacity reservation
*   **And** dependent transitions are explicitly revalidated

#### Scenario: Application withdrawal: only applicant authority withdraws and repeats are idempotent (`BP-APPLICATION-WITHDRAW-AC-001`, `BP-APPLICATION-WITHDRAW-001`)
*   **Given** an application and either the applicant authority or an unrelated guardian or payer
*   **When** a withdrawal is attempted or repeated
*   **Then** an unrelated guardian or payer cannot withdraw
*   **And** repeated withdrawal is idempotent and does not erase lawful records or silently revoke a separate accepted enrollment

#### Scenario: Application expiry: a device clock or delivery failure cannot expire an application (`BP-APPLICATION-EXPIRE-AC-001`, `BP-APPLICATION-EXPIRE-001`)
*   **Given** an application or offer with a versioned school-local deadline and possible accommodation or pending appeal
*   **When** expiry is evaluated, including with a wrong device clock or a failed message
*   **Then** a device clock or message delivery failure cannot expire an application
*   **And** exact school-local policy, accommodation and pending appeal state are evaluated and retained for correction

#### Scenario: Admission appeal: an appeal is not automatic admission or rejection (`BP-APPLICATION-APPEAL-AC-001`, `BP-APPLICATION-APPEAL-001`)
*   **Given** an admission decision, an appealing party and an independent authorized reviewer
*   **When** an appeal is received and resolved
*   **Then** an appeal is not automatic admission or rejection
*   **And** reviewer conflicts, accessible notice, minimum evidence and versioned reasons are preserved without rewriting the original decision

---

### US-04.7 — Accept a purpose-specific public lead and convert it without implied identity

#### Scenario: Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal (`BP-LEAD-CAPTURE-AC-001`, `BP-LEAD-001`)
*   **Given** a public marketing visitor and an approved single contact or demo purpose and channel
*   **When** a visitor submits a lead, including malformed, malicious, oversized, duplicate, bot or shared-NAT abusive, minor, consent-basis, provider-outage and lost-response cases
*   **Then** malformed/malicious/oversized, duplicate, bot/NAT abuse, minor, consent/basis, provider outage and lost response produce one privacy-scoped lead or generic refusal without account creation/enumeration

#### Scenario: Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure (`BP-LEAD-FOLLOWUP-AC-001`, `BP-LEAD-001`)
*   **Given** an accepted lead with an assigned owner, an approved contact or demo purpose and a channel
*   **When** an assigned owner records a contact attempt on an accepted lead, including opt-out, withdrawal, wrong recipient, provider timeout, correction, deletion and retention expiry
*   **Then** assigned owner, purpose/channel, opt-out/withdrawal, wrong recipient, provider timeout, correction/deletion and retention expiry cannot create unauthorized marketing or hide follow-up failure

#### Scenario: Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal (`BP-LEAD-CAPTURE-AC-001`, `BP-LEAD-CAPTURE-001`)
*   **Given** the public marketing page with lead capture approved for one purpose and channel
*   **When** a visitor submits a lead, including malformed, duplicate, abusive, minor or outage cases
*   **Then** malformed/malicious/oversized, duplicate, bot/NAT abuse, minor, consent/basis, provider outage and lost response produce one privacy-scoped lead or generic refusal without account creation/enumeration

#### Scenario: Lead capture: Lead capture has existing separate candidates without implied analytics (`BP-BLUEPRINT-0191-R01-AC-001`, `BP-LEAD-CAPTURE-001`)
*   **Given** the public marketing page with lead capture approved for one purpose and channel
*   **When** a lead is accepted, with the provider failing
*   **Then** the lead is accepted only under the approved minimum purpose, data and basis
*   **And** provider failure retains the lead
*   **And** no optional analytics, crash or replay event is emitted unless separately admitted

#### Scenario: Lead capture: Lead conversion cannot silently create identity or consent (`BP-BLUEPRINT-0192-R01-AC-001`, `BP-LEAD-CAPTURE-001`)
*   **Given** an approved lead captured on the public marketing page for one purpose and channel
*   **When** the same approved lead is converted twice with a lost response
*   **Then** one application lineage carries only authorized fields
*   **And** no account, guardian or payer link, follow-up call or marketing consent is inferred

#### Scenario: Lead capture: Gate public marketing lead capture and follow-up as separate approved operations (`BP-BLUEPRINT-0382-R01-AC-001`, `BP-LEAD-CAPTURE-001`)
*   **Given** public marketing pages and a lead operation that the release profile has not approved
*   **When** public marketing pages are enabled while lead operations are unapproved
*   **Then** page rendering works
*   **And** capture and follow-up controls and direct calls remain denied separately

#### Scenario: Lead conversion: converting the same lead twice yields one lineage with no inferred identity (`BP-LEAD-CONVERSION-IDENTITY-AC-001`, `BP-LEAD-CONVERSION-IDENTITY-001`)
*   **Given** an approved accepted lead
*   **When** the following case is exercised: Convert the same approved lead twice with lost response
*   **Then** one application lineage carries only authorized fields
*   **And** no account/guardian/payer link, follow-up call or marketing consent is inferred

---

### US-04.8 — Record an authorized lead follow-up without hiding failure

#### Scenario: Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure (`BP-LEAD-FOLLOWUP-AC-001`, `BP-LEAD-FOLLOWUP-001`)
*   **Given** an accepted lead with an assigned owner, a purpose and a channel
*   **When** the owner records a contact attempt and disposition
*   **Then** assigned owner, purpose/channel, opt-out/withdrawal, wrong recipient, provider timeout, correction/deletion and retention expiry cannot create unauthorized marketing or hide follow-up failure

#### Scenario: Lead follow-up: Lead capture has existing separate candidates without implied analytics (`BP-BLUEPRINT-0191-R02-AC-001`, `BP-LEAD-FOLLOWUP-001`)
*   **Given** a public marketing page with lead capture approved for one purpose and channel, an assigned owner and a failing provider
*   **When** a lead is accepted, with the provider failing
*   **Then** the lead is accepted only under the approved minimum purpose, data and basis
*   **And** provider failure retains the lead
*   **And** no optional analytics, crash or replay event is emitted unless separately admitted

#### Scenario: Lead follow-up: Lead conversion cannot silently create identity or consent (`BP-BLUEPRINT-0192-R02-AC-001`, `BP-LEAD-FOLLOWUP-001`)
*   **Given** an accepted lead with an assigned owner, a purpose and a channel
*   **When** the same approved lead is converted twice with a lost response
*   **Then** one application lineage carries only authorized fields
*   **And** no account, guardian or payer link, follow-up call or marketing consent is inferred

#### Scenario: Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations (`BP-BLUEPRINT-0382-R02-AC-001`, `BP-LEAD-FOLLOWUP-001`)
*   **Given** public marketing pages and a follow-up operation that the release profile has not approved
*   **When** public marketing pages are enabled while lead operations are unapproved
*   **Then** page rendering works
*   **And** capture and follow-up controls and direct calls remain denied separately

---

### US-04.9 — Keep optional product analytics disabled and non-blocking

#### Scenario: Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome (`BP-ANALYTICS-EVENT-AC-001`, `BP-PRODUCT-ANALYTICS-001`)
*   **Given** product analytics that is disabled or whose consent was withdrawn, with minors, sensitive data, offline retries and a provider outage
*   **When** a user journey runs
*   **Then** disabled/withdrawn/minor/sensitive/offline/retry/provider-outage/deletion cases emit no disallowed event or identifier and do not affect the user outcome

#### Scenario: Product analytics control: Lead capture has existing separate candidates without implied analytics (`BP-BLUEPRINT-0191-R03-AC-001`, `BP-PRODUCT-ANALYTICS-001`)
*   **Given** product analytics that is disabled or whose consent was withdrawn, with minors, sensitive data, offline retries and a provider outage
*   **When** a lead is accepted, with the provider failing
*   **Then** the lead is accepted only under the approved minimum purpose, data and basis
*   **And** provider failure retains the lead
*   **And** no optional analytics, crash or replay event is emitted unless separately admitted

---

### US-04.10 — Publish a school's admission policy through its named approver

#### Scenario: A named approver publishes values another person authored (FR-022, FR-023)
*   **Given** a school has named a person for one admissions family and another member has recorded the policy values
*   **When** the named person publishes exactly those values
*   **Then** one immutable version is stored with its audit and outbox fact, and the dependent operation reads it

#### Scenario: Everyone else is refused (FR-022, FR-023)
*   **Given** the same recorded values
*   **When** their author, a person not named for that family, a sibling school or another tenant attempts publication
*   **Then** the attempt is refused with a stable code and no version, audit or outbox row is written

#### Scenario: Nothing published means nothing proceeds (FR-024)
*   **Given** a school has no published version
*   **When** the dependent operation runs
*   **Then** it refuses with a stable not-configured code and changes nothing

#### Scenario: A version outside its window drives nothing (FR-025)
*   **Given** the highest published version of a policy has not started or has ended
*   **When** the dependent operation runs
*   **Then** it refuses and no earlier version is used in its place

---

## Test Coverage Map

One row per `ac_map` entry of every graph task (anchors are mirrored in `features/anchors/BPA-ADMISSIONS.json`). `SPEC-CASE requirement-trace` is the only anchor kind allowed for the D1 specification task. Every D2-D5 anchor names a new test case that proves the whole criterion; the existing specs in the declared files cover legacy behaviour and, at most, fragments of a criterion, so none is reused as an anchor. Test name convention: `describe("<FID> <Dn>")` + `it("<AC id>: <scenario title>")`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission | D1 | `BP-ADMISSION-CAPACITY-RESERVE-001` | `BP-ADMISSION-CAPACITY-RESERVE-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision | D1 | `BP-ADMISSION-DECIDE-001` | `BP-ADMISSION-DECIDE-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Applications retain distinct versioned review and offer states | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0193-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Application validation uses current identity, capacity and evidence versions | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0195-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Admission decisions remain human-authorized, reasoned and appealable | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0196-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Admission notice preserves version, local deadline and appeal rights | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0197-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Notification failure cannot change an admission decision | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0199-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Admission transitions commit required audit and intent atomically | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0200-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Application fees cannot silently decide admission or prove payment | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0202-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0470-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D1 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0545-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Offer issue: a decision or notice alone creates no accepted enrolment | D1 | `BP-ADMISSION-OFFER-ISSUE-001` | `BP-ADMISSION-OFFER-ISSUE-AC-001` | `SPEC-CASE requirement-trace` |
| Admission appeal: an appeal is not automatic admission or rejection | D1 | `BP-APPLICATION-APPEAL-001` | `BP-APPLICATION-APPEAL-AC-001` | `SPEC-CASE requirement-trace` |
| Application correction: corrections cannot silently change an accepted offer or reservation | D1 | `BP-APPLICATION-CORRECT-001` | `BP-APPLICATION-CORRECT-AC-001` | `SPEC-CASE requirement-trace` |
| Evidence request: a request cannot expand collection or imply rejection | D1 | `BP-APPLICATION-EVIDENCE-REQUEST-001` | `BP-APPLICATION-EVIDENCE-REQUEST-AC-001` | `SPEC-CASE requirement-trace` |
| Application expiry: a device clock or delivery failure cannot expire an application | D1 | `BP-APPLICATION-EXPIRE-001` | `BP-APPLICATION-EXPIRE-AC-001` | `SPEC-CASE requirement-trace` |
| Application review: submitted evidence is not verified evidence | D1 | `BP-APPLICATION-REVIEW-001` | `BP-APPLICATION-REVIEW-AC-001` | `SPEC-CASE requirement-trace` |
| Application withdrawal: only applicant authority withdraws and repeats are idempotent | D1 | `BP-APPLICATION-WITHDRAW-001` | `BP-APPLICATION-WITHDRAW-AC-001` | `SPEC-CASE requirement-trace` |
| Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes | D1 | `BP-BLUEPRINT-0190-001` | `BP-BLUEPRINT-0190-AC-001` | `SPEC-CASE requirement-trace` |
| Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D1 | `BP-LEAD-001` | `BP-LEAD-CAPTURE-AC-001` | `SPEC-CASE requirement-trace` |
| Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D1 | `BP-LEAD-001` | `BP-LEAD-FOLLOWUP-AC-001` | `SPEC-CASE requirement-trace` |
| Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D1 | `BP-LEAD-CAPTURE-001` | `BP-LEAD-CAPTURE-AC-001` | `SPEC-CASE requirement-trace` |
| Lead capture: Lead capture has existing separate candidates without implied analytics | D1 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0191-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Lead capture: Lead conversion cannot silently create identity or consent | D1 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0192-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Lead capture: Gate public marketing lead capture and follow-up as separate approved operations | D1 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0382-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Lead conversion: converting the same lead twice yields one lineage with no inferred identity | D1 | `BP-LEAD-CONVERSION-IDENTITY-001` | `BP-LEAD-CONVERSION-IDENTITY-AC-001` | `SPEC-CASE requirement-trace` |
| Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D1 | `BP-LEAD-FOLLOWUP-001` | `BP-LEAD-FOLLOWUP-AC-001` | `SPEC-CASE requirement-trace` |
| Lead follow-up: Lead capture has existing separate candidates without implied analytics | D1 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0191-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Lead follow-up: Lead conversion cannot silently create identity or consent | D1 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0192-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations | D1 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0382-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Offer response: expiry, replay, mismatch and races yield one response state | D1 | `BP-OFFER-RESPOND-001` | `BP-OFFER-RESPOND-AC-001` | `SPEC-CASE requirement-trace` |
| Offer response: Applications retain distinct versioned review and offer states | D1 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0193-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Offer response: Offer responses and capacity release reconcile to one outcome | D1 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0198-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Offer response: Admission transitions commit required audit and intent atomically | D1 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0200-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal | D1 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0470-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D1 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0545-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome | D1 | `BP-PRODUCT-ANALYTICS-001` | `BP-ANALYTICS-EVENT-AC-001` | `SPEC-CASE requirement-trace` |
| Product analytics control: Lead capture has existing separate candidates without implied analytics | D1 | `BP-PRODUCT-ANALYTICS-001` | `BP-BLUEPRINT-0191-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission | D2 | `BP-ADMISSION-CAPACITY-RESERVE-001` | `BP-ADMISSION-CAPACITY-RESERVE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-ADMISSION-CAPACITY-RESERVE-AC-001: Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission` |
| Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision | D2 | `BP-ADMISSION-DECIDE-001` | `BP-ADMISSION-DECIDE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-ADMISSION-DECIDE-AC-001: Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision` |
| Admission decision: Applications retain distinct versioned review and offer states | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0193-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0193-R02-AC-001: Admission decision: Applications retain distinct versioned review and offer states` |
| Admission decision: Application validation uses current identity, capacity and evidence versions | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0195-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0195-R02-AC-001: Admission decision: Application validation uses current identity, capacity and evidence versions` |
| Admission decision: Admission decisions remain human-authorized, reasoned and appealable | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0196-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0196-R01-AC-001: Admission decision: Admission decisions remain human-authorized, reasoned and appealable` |
| Admission decision: Admission notice preserves version, local deadline and appeal rights | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0197-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0197-R01-AC-001: Admission decision: Admission notice preserves version, local deadline and appeal rights` |
| Admission decision: Notification failure cannot change an admission decision | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0199-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0199-R01-AC-001: Admission decision: Notification failure cannot change an admission decision` |
| Admission decision: Admission transitions commit required audit and intent atomically | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0200-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0200-R02-AC-001: Admission decision: Admission transitions commit required audit and intent atomically` |
| Admission decision: Application fees cannot silently decide admission or prove payment | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0202-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0202-R03-AC-001: Admission decision: Application fees cannot silently decide admission or prove payment` |
| Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0470-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0470-R02-AC-001: Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D2 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0545-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0545-R02-AC-001: Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Offer issue: a decision or notice alone creates no accepted enrolment | D2 | `BP-ADMISSION-OFFER-ISSUE-001` | `BP-ADMISSION-OFFER-ISSUE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-ADMISSION-OFFER-ISSUE-AC-001: Offer issue: a decision or notice alone creates no accepted enrolment` |
| Admission appeal: an appeal is not automatic admission or rejection | D2 | `BP-APPLICATION-APPEAL-001` | `BP-APPLICATION-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-APPLICATION-APPEAL-AC-001: Admission appeal: an appeal is not automatic admission or rejection` |
| Application correction: corrections cannot silently change an accepted offer or reservation | D2 | `BP-APPLICATION-CORRECT-001` | `BP-APPLICATION-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-APPLICATION-CORRECT-AC-001: Application correction: corrections cannot silently change an accepted offer or reservation` |
| Evidence request: a request cannot expand collection or imply rejection | D2 | `BP-APPLICATION-EVIDENCE-REQUEST-001` | `BP-APPLICATION-EVIDENCE-REQUEST-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-APPLICATION-EVIDENCE-REQUEST-AC-001: Evidence request: a request cannot expand collection or imply rejection` |
| Application expiry: a device clock or delivery failure cannot expire an application | D2 | `BP-APPLICATION-EXPIRE-001` | `BP-APPLICATION-EXPIRE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-APPLICATION-EXPIRE-AC-001: Application expiry: a device clock or delivery failure cannot expire an application` |
| Application review: submitted evidence is not verified evidence | D2 | `BP-APPLICATION-REVIEW-001` | `BP-APPLICATION-REVIEW-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-APPLICATION-REVIEW-AC-001: Application review: submitted evidence is not verified evidence` |
| Application withdrawal: only applicant authority withdraws and repeats are idempotent | D2 | `BP-APPLICATION-WITHDRAW-001` | `BP-APPLICATION-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-APPLICATION-WITHDRAW-AC-001: Application withdrawal: only applicant authority withdraws and repeats are idempotent` |
| Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes | D2 | `BP-BLUEPRINT-0190-001` | `BP-BLUEPRINT-0190-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0190-AC-001: Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes` |
| Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D2 | `BP-LEAD-001` | `BP-LEAD-CAPTURE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-LEAD-CAPTURE-AC-001: Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal` |
| Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D2 | `BP-LEAD-001` | `BP-LEAD-FOLLOWUP-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-LEAD-FOLLOWUP-AC-001: Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure` |
| Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D2 | `BP-LEAD-CAPTURE-001` | `BP-LEAD-CAPTURE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-LEAD-CAPTURE-AC-001: Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal` |
| Lead capture: Lead capture has existing separate candidates without implied analytics | D2 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0191-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0191-R01-AC-001: Lead capture: Lead capture has existing separate candidates without implied analytics` |
| Lead capture: Lead conversion cannot silently create identity or consent | D2 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0192-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0192-R01-AC-001: Lead capture: Lead conversion cannot silently create identity or consent` |
| Lead capture: Gate public marketing lead capture and follow-up as separate approved operations | D2 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0382-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0382-R01-AC-001: Lead capture: Gate public marketing lead capture and follow-up as separate approved operations` |
| Lead conversion: converting the same lead twice yields one lineage with no inferred identity | D2 | `BP-LEAD-CONVERSION-IDENTITY-001` | `BP-LEAD-CONVERSION-IDENTITY-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-LEAD-CONVERSION-IDENTITY-AC-001: Lead conversion: converting the same lead twice yields one lineage with no inferred identity` |
| Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D2 | `BP-LEAD-FOLLOWUP-001` | `BP-LEAD-FOLLOWUP-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-LEAD-FOLLOWUP-AC-001: Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure` |
| Lead follow-up: Lead capture has existing separate candidates without implied analytics | D2 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0191-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0191-R02-AC-001: Lead follow-up: Lead capture has existing separate candidates without implied analytics` |
| Lead follow-up: Lead conversion cannot silently create identity or consent | D2 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0192-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0192-R02-AC-001: Lead follow-up: Lead conversion cannot silently create identity or consent` |
| Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations | D2 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0382-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0382-R02-AC-001: Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations` |
| Offer response: expiry, replay, mismatch and races yield one response state | D2 | `BP-OFFER-RESPOND-001` | `BP-OFFER-RESPOND-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-OFFER-RESPOND-AC-001: Offer response: expiry, replay, mismatch and races yield one response state` |
| Offer response: Applications retain distinct versioned review and offer states | D2 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0193-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0193-R03-AC-001: Offer response: Applications retain distinct versioned review and offer states` |
| Offer response: Offer responses and capacity release reconcile to one outcome | D2 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0198-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0198-R01-AC-001: Offer response: Offer responses and capacity release reconcile to one outcome` |
| Offer response: Admission transitions commit required audit and intent atomically | D2 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0200-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0200-R03-AC-001: Offer response: Admission transitions commit required audit and intent atomically` |
| Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal | D2 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0470-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0470-R03-AC-001: Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D2 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0545-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0545-R03-AC-001: Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome | D2 | `BP-PRODUCT-ANALYTICS-001` | `BP-ANALYTICS-EVENT-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-ANALYTICS-EVENT-AC-001: Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome` |
| Product analytics control: Lead capture has existing separate candidates without implied analytics | D2 | `BP-PRODUCT-ANALYTICS-001` | `BP-BLUEPRINT-0191-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-policy-helper.spec.ts::BPA-ADMISSIONS D2 BP-BLUEPRINT-0191-R03-AC-001: Product analytics control: Lead capture has existing separate candidates without implied analytics` |
| Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission | D3 | `BP-ADMISSION-CAPACITY-RESERVE-001` | `BP-ADMISSION-CAPACITY-RESERVE-AC-001` | `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::BPA-ADMISSIONS D3 BP-ADMISSION-CAPACITY-RESERVE-AC-001: Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission` |
| Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision | D3 | `BP-ADMISSION-DECIDE-001` | `BP-ADMISSION-DECIDE-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-ADMISSION-DECIDE-AC-001: Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision` |
| Admission decision: Applications retain distinct versioned review and offer states | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0193-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0193-R02-AC-001: Admission decision: Applications retain distinct versioned review and offer states` |
| Admission decision: Application validation uses current identity, capacity and evidence versions | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0195-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0195-R02-AC-001: Admission decision: Application validation uses current identity, capacity and evidence versions` |
| Admission decision: Admission decisions remain human-authorized, reasoned and appealable | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0196-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0196-R01-AC-001: Admission decision: Admission decisions remain human-authorized, reasoned and appealable` |
| Admission decision: Admission notice preserves version, local deadline and appeal rights | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0197-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0197-R01-AC-001: Admission decision: Admission notice preserves version, local deadline and appeal rights` |
| Admission decision: Notification failure cannot change an admission decision | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0199-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0199-R01-AC-001: Admission decision: Notification failure cannot change an admission decision` |
| Admission decision: Admission transitions commit required audit and intent atomically | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0200-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrollment-serializable-transaction.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0200-R02-AC-001: Admission decision: Admission transitions commit required audit and intent atomically` |
| Admission decision: Application fees cannot silently decide admission or prove payment | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0202-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0202-R03-AC-001: Admission decision: Application fees cannot silently decide admission or prove payment` |
| Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0470-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0470-R02-AC-001: Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D3 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0545-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0545-R02-AC-001: Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Offer issue: a decision or notice alone creates no accepted enrolment | D3 | `BP-ADMISSION-OFFER-ISSUE-001` | `BP-ADMISSION-OFFER-ISSUE-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-ADMISSION-OFFER-ISSUE-AC-001: Offer issue: a decision or notice alone creates no accepted enrolment` |
| Admission appeal: an appeal is not automatic admission or rejection | D3 | `BP-APPLICATION-APPEAL-001` | `BP-APPLICATION-APPEAL-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-APPLICATION-APPEAL-AC-001: Admission appeal: an appeal is not automatic admission or rejection` |
| Application correction: corrections cannot silently change an accepted offer or reservation | D3 | `BP-APPLICATION-CORRECT-001` | `BP-APPLICATION-CORRECT-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-APPLICATION-CORRECT-AC-001: Application correction: corrections cannot silently change an accepted offer or reservation` |
| Evidence request: a request cannot expand collection or imply rejection | D3 | `BP-APPLICATION-EVIDENCE-REQUEST-001` | `BP-APPLICATION-EVIDENCE-REQUEST-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-APPLICATION-EVIDENCE-REQUEST-AC-001: Evidence request: a request cannot expand collection or imply rejection` |
| Application expiry: a device clock or delivery failure cannot expire an application | D3 | `BP-APPLICATION-EXPIRE-001` | `BP-APPLICATION-EXPIRE-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-APPLICATION-EXPIRE-AC-001: Application expiry: a device clock or delivery failure cannot expire an application` |
| Application review: submitted evidence is not verified evidence | D3 | `BP-APPLICATION-REVIEW-001` | `BP-APPLICATION-REVIEW-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-APPLICATION-REVIEW-AC-001: Application review: submitted evidence is not verified evidence` |
| Application withdrawal: only applicant authority withdraws and repeats are idempotent | D3 | `BP-APPLICATION-WITHDRAW-001` | `BP-APPLICATION-WITHDRAW-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-APPLICATION-WITHDRAW-AC-001: Application withdrawal: only applicant authority withdraws and repeats are idempotent` |
| Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes | D3 | `BP-BLUEPRINT-0190-001` | `BP-BLUEPRINT-0190-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0190-AC-001: Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes` |
| Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D3 | `BP-LEAD-001` | `BP-LEAD-CAPTURE-AC-001` | `JEST-CASE backend/src/leads/lead-capture.service.spec.ts::BPA-ADMISSIONS D3 BP-LEAD-CAPTURE-AC-001: Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal` |
| Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D3 | `BP-LEAD-001` | `BP-LEAD-FOLLOWUP-AC-001` | `JEST-CASE backend/src/leads/lead-follow-up.service.spec.ts::BPA-ADMISSIONS D3 BP-LEAD-FOLLOWUP-AC-001: Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure` |
| Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D3 | `BP-LEAD-CAPTURE-001` | `BP-LEAD-CAPTURE-AC-001` | `JEST-CASE backend/src/leads/lead-capture.service.spec.ts::BPA-ADMISSIONS D3 BP-LEAD-CAPTURE-AC-001: Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal` |
| Lead capture: Lead capture has existing separate candidates without implied analytics | D3 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0191-R01-AC-001` | `JEST-CASE backend/src/leads/lead-capture.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0191-R01-AC-001: Lead capture: Lead capture has existing separate candidates without implied analytics` |
| Lead capture: Lead conversion cannot silently create identity or consent | D3 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0192-R01-AC-001` | `JEST-CASE backend/src/leads/lead-conversion.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0192-R01-AC-001: Lead capture: Lead conversion cannot silently create identity or consent` |
| Lead capture: Gate public marketing lead capture and follow-up as separate approved operations | D3 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0382-R01-AC-001` | `JEST-CASE backend/src/leads/lead-release-gate.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0382-R01-AC-001: Lead capture: Gate public marketing lead capture and follow-up as separate approved operations` |
| Lead conversion: converting the same lead twice yields one lineage with no inferred identity | D3 | `BP-LEAD-CONVERSION-IDENTITY-001` | `BP-LEAD-CONVERSION-IDENTITY-AC-001` | `JEST-CASE backend/src/leads/lead-conversion.service.spec.ts::BPA-ADMISSIONS D3 BP-LEAD-CONVERSION-IDENTITY-AC-001: Lead conversion: converting the same lead twice yields one lineage with no inferred identity` |
| Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D3 | `BP-LEAD-FOLLOWUP-001` | `BP-LEAD-FOLLOWUP-AC-001` | `JEST-CASE backend/src/leads/lead-follow-up.service.spec.ts::BPA-ADMISSIONS D3 BP-LEAD-FOLLOWUP-AC-001: Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure` |
| Lead follow-up: Lead capture has existing separate candidates without implied analytics | D3 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0191-R02-AC-001` | `JEST-CASE backend/src/leads/lead-follow-up.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0191-R02-AC-001: Lead follow-up: Lead capture has existing separate candidates without implied analytics` |
| Lead follow-up: Lead conversion cannot silently create identity or consent | D3 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0192-R02-AC-001` | `JEST-CASE backend/src/leads/lead-conversion.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0192-R02-AC-001: Lead follow-up: Lead conversion cannot silently create identity or consent` |
| Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations | D3 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0382-R02-AC-001` | `JEST-CASE backend/src/leads/lead-release-gate.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0382-R02-AC-001: Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations` |
| Offer response: expiry, replay, mismatch and races yield one response state | D3 | `BP-OFFER-RESPOND-001` | `BP-OFFER-RESPOND-AC-001` | `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::BPA-ADMISSIONS D3 BP-OFFER-RESPOND-AC-001: Offer response: expiry, replay, mismatch and races yield one response state` |
| Offer response: Applications retain distinct versioned review and offer states | D3 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0193-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0193-R03-AC-001: Offer response: Applications retain distinct versioned review and offer states` |
| Offer response: Offer responses and capacity release reconcile to one outcome | D3 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0198-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0198-R01-AC-001: Offer response: Offer responses and capacity release reconcile to one outcome` |
| Offer response: Admission transitions commit required audit and intent atomically | D3 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0200-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollment-serializable-transaction.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0200-R03-AC-001: Offer response: Admission transitions commit required audit and intent atomically` |
| Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal | D3 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0470-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0470-R03-AC-001: Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D3 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0545-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0545-R03-AC-001: Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome | D3 | `BP-PRODUCT-ANALYTICS-001` | `BP-ANALYTICS-EVENT-AC-001` | `JEST-CASE backend/src/analytics/product-analytics-gate.spec.ts::BPA-ADMISSIONS D3 BP-ANALYTICS-EVENT-AC-001: Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome` |
| Product analytics control: Lead capture has existing separate candidates without implied analytics | D3 | `BP-PRODUCT-ANALYTICS-001` | `BP-BLUEPRINT-0191-R03-AC-001` | `JEST-CASE backend/src/analytics/product-analytics-gate.spec.ts::BPA-ADMISSIONS D3 BP-BLUEPRINT-0191-R03-AC-001: Product analytics control: Lead capture has existing separate candidates without implied analytics` |
| Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission | D4 | `BP-ADMISSION-CAPACITY-RESERVE-001` | `BP-ADMISSION-CAPACITY-RESERVE-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-ADMISSION-CAPACITY-RESERVE-AC-001: Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission` |
| Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision | D4 | `BP-ADMISSION-DECIDE-001` | `BP-ADMISSION-DECIDE-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-ADMISSION-DECIDE-AC-001: Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision` |
| Admission decision: Applications retain distinct versioned review and offer states | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0193-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0193-R02-AC-001: Admission decision: Applications retain distinct versioned review and offer states` |
| Admission decision: Application validation uses current identity, capacity and evidence versions | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0195-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-BLUEPRINT-0195-R02-AC-001: Admission decision: Application validation uses current identity, capacity and evidence versions` |
| Admission decision: Admission decisions remain human-authorized, reasoned and appealable | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0196-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-BLUEPRINT-0196-R01-AC-001: Admission decision: Admission decisions remain human-authorized, reasoned and appealable` |
| Admission decision: Admission notice preserves version, local deadline and appeal rights | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0197-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-BLUEPRINT-0197-R01-AC-001: Admission decision: Admission notice preserves version, local deadline and appeal rights` |
| Admission decision: Notification failure cannot change an admission decision | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0199-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-BLUEPRINT-0199-R01-AC-001: Admission decision: Notification failure cannot change an admission decision` |
| Admission decision: Admission transitions commit required audit and intent atomically | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0200-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-BLUEPRINT-0200-R02-AC-001: Admission decision: Admission transitions commit required audit and intent atomically` |
| Admission decision: Application fees cannot silently decide admission or prove payment | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0202-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0202-R03-AC-001: Admission decision: Application fees cannot silently decide admission or prove payment` |
| Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0470-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0470-R02-AC-001: Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D4 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0545-R02-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0545-R02-AC-001: Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Offer issue: a decision or notice alone creates no accepted enrolment | D4 | `BP-ADMISSION-OFFER-ISSUE-001` | `BP-ADMISSION-OFFER-ISSUE-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-ADMISSION-OFFER-ISSUE-AC-001: Offer issue: a decision or notice alone creates no accepted enrolment` |
| Admission appeal: an appeal is not automatic admission or rejection | D4 | `BP-APPLICATION-APPEAL-001` | `BP-APPLICATION-APPEAL-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-APPLICATION-APPEAL-AC-001: Admission appeal: an appeal is not automatic admission or rejection` |
| Application correction: corrections cannot silently change an accepted offer or reservation | D4 | `BP-APPLICATION-CORRECT-001` | `BP-APPLICATION-CORRECT-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-APPLICATION-CORRECT-AC-001: Application correction: corrections cannot silently change an accepted offer or reservation` |
| Evidence request: a request cannot expand collection or imply rejection | D4 | `BP-APPLICATION-EVIDENCE-REQUEST-001` | `BP-APPLICATION-EVIDENCE-REQUEST-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-APPLICATION-EVIDENCE-REQUEST-AC-001: Evidence request: a request cannot expand collection or imply rejection` |
| Application expiry: a device clock or delivery failure cannot expire an application | D4 | `BP-APPLICATION-EXPIRE-001` | `BP-APPLICATION-EXPIRE-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-APPLICATION-EXPIRE-AC-001: Application expiry: a device clock or delivery failure cannot expire an application` |
| Application review: submitted evidence is not verified evidence | D4 | `BP-APPLICATION-REVIEW-001` | `BP-APPLICATION-REVIEW-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/ApplicationReview.test.tsx::BPA-ADMISSIONS D4 BP-APPLICATION-REVIEW-AC-001: Application review: submitted evidence is not verified evidence` |
| Application withdrawal: only applicant authority withdraws and repeats are idempotent | D4 | `BP-APPLICATION-WITHDRAW-001` | `BP-APPLICATION-WITHDRAW-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-APPLICATION-WITHDRAW-AC-001: Application withdrawal: only applicant authority withdraws and repeats are idempotent` |
| Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes | D4 | `BP-BLUEPRINT-0190-001` | `BP-BLUEPRINT-0190-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0190-AC-001: Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes` |
| Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D4 | `BP-LEAD-001` | `BP-LEAD-CAPTURE-AC-001` | `PLAYWRIGHT-CASE apps/marketing/e2e/lead-capture.spec.ts::chromium::BPA-ADMISSIONS D4 BP-LEAD-CAPTURE-AC-001: Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal` |
| Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D4 | `BP-LEAD-001` | `BP-LEAD-FOLLOWUP-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/LeadInbox.test.tsx::BPA-ADMISSIONS D4 BP-LEAD-FOLLOWUP-AC-001: Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure` |
| Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D4 | `BP-LEAD-CAPTURE-001` | `BP-LEAD-CAPTURE-AC-001` | `PLAYWRIGHT-CASE apps/marketing/e2e/lead-capture.spec.ts::chromium::BPA-ADMISSIONS D4 BP-LEAD-CAPTURE-AC-001: Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal` |
| Lead capture: Lead capture has existing separate candidates without implied analytics | D4 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0191-R01-AC-001` | `PLAYWRIGHT-CASE apps/marketing/e2e/lead-capture.spec.ts::chromium::BPA-ADMISSIONS D4 BP-BLUEPRINT-0191-R01-AC-001: Lead capture: Lead capture has existing separate candidates without implied analytics` |
| Lead capture: Lead conversion cannot silently create identity or consent | D4 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0192-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/LeadInbox.test.tsx::BPA-ADMISSIONS D4 BP-BLUEPRINT-0192-R01-AC-001: Lead capture: Lead conversion cannot silently create identity or consent` |
| Lead capture: Gate public marketing lead capture and follow-up as separate approved operations | D4 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0382-R01-AC-001` | `PLAYWRIGHT-CASE apps/marketing/e2e/lead-capture.spec.ts::chromium::BPA-ADMISSIONS D4 BP-BLUEPRINT-0382-R01-AC-001: Lead capture: Gate public marketing lead capture and follow-up as separate approved operations` |
| Lead conversion: converting the same lead twice yields one lineage with no inferred identity | D4 | `BP-LEAD-CONVERSION-IDENTITY-001` | `BP-LEAD-CONVERSION-IDENTITY-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/LeadInbox.test.tsx::BPA-ADMISSIONS D4 BP-LEAD-CONVERSION-IDENTITY-AC-001: Lead conversion: converting the same lead twice yields one lineage with no inferred identity` |
| Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D4 | `BP-LEAD-FOLLOWUP-001` | `BP-LEAD-FOLLOWUP-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/LeadInbox.test.tsx::BPA-ADMISSIONS D4 BP-LEAD-FOLLOWUP-AC-001: Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure` |
| Lead follow-up: Lead capture has existing separate candidates without implied analytics | D4 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0191-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/LeadInbox.test.tsx::BPA-ADMISSIONS D4 BP-BLUEPRINT-0191-R02-AC-001: Lead follow-up: Lead capture has existing separate candidates without implied analytics` |
| Lead follow-up: Lead conversion cannot silently create identity or consent | D4 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0192-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/admissions/LeadInbox.test.tsx::BPA-ADMISSIONS D4 BP-BLUEPRINT-0192-R02-AC-001: Lead follow-up: Lead conversion cannot silently create identity or consent` |
| Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations | D4 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0382-R02-AC-001` | `PLAYWRIGHT-CASE apps/marketing/e2e/lead-capture.spec.ts::chromium::BPA-ADMISSIONS D4 BP-BLUEPRINT-0382-R02-AC-001: Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations` |
| Offer response: expiry, replay, mismatch and races yield one response state | D4 | `BP-OFFER-RESPOND-001` | `BP-OFFER-RESPOND-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-OFFER-RESPOND-AC-001: Offer response: expiry, replay, mismatch and races yield one response state` |
| Offer response: Applications retain distinct versioned review and offer states | D4 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0193-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0193-R03-AC-001: Offer response: Applications retain distinct versioned review and offer states` |
| Offer response: Offer responses and capacity release reconcile to one outcome | D4 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0198-R01-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0198-R01-AC-001: Offer response: Offer responses and capacity release reconcile to one outcome` |
| Offer response: Admission transitions commit required audit and intent atomically | D4 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0200-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0200-R03-AC-001: Offer response: Admission transitions commit required audit and intent atomically` |
| Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal | D4 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0470-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0470-R03-AC-001: Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D4 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0545-R03-AC-001` | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::BPA-ADMISSIONS D4 BP-BLUEPRINT-0545-R03-AC-001: Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome | D4 | `BP-PRODUCT-ANALYTICS-001` | `BP-ANALYTICS-EVENT-AC-001` | `PLAYWRIGHT-CASE apps/marketing/e2e/product-analytics-disabled.spec.ts::chromium::BPA-ADMISSIONS D4 BP-ANALYTICS-EVENT-AC-001: Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome` |
| Product analytics control: Lead capture has existing separate candidates without implied analytics | D4 | `BP-PRODUCT-ANALYTICS-001` | `BP-BLUEPRINT-0191-R03-AC-001` | `PLAYWRIGHT-CASE apps/marketing/e2e/product-analytics-disabled.spec.ts::chromium::BPA-ADMISSIONS D4 BP-BLUEPRINT-0191-R03-AC-001: Product analytics control: Lead capture has existing separate candidates without implied analytics` |
| Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission | D5 | `BP-ADMISSION-CAPACITY-RESERVE-001` | `BP-ADMISSION-CAPACITY-RESERVE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-ADMISSION-CAPACITY-RESERVE-AC-001: Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission` |
| Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision | D5 | `BP-ADMISSION-DECIDE-001` | `BP-ADMISSION-DECIDE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-ADMISSION-DECIDE-AC-001: Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision` |
| Admission decision: Applications retain distinct versioned review and offer states | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0193-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0193-R02-AC-001: Admission decision: Applications retain distinct versioned review and offer states` |
| Admission decision: Application validation uses current identity, capacity and evidence versions | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0195-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0195-R02-AC-001: Admission decision: Application validation uses current identity, capacity and evidence versions` |
| Admission decision: Admission decisions remain human-authorized, reasoned and appealable | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0196-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0196-R01-AC-001: Admission decision: Admission decisions remain human-authorized, reasoned and appealable` |
| Admission decision: Admission notice preserves version, local deadline and appeal rights | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0197-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0197-R01-AC-001: Admission decision: Admission notice preserves version, local deadline and appeal rights` |
| Admission decision: Notification failure cannot change an admission decision | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0199-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0199-R01-AC-001: Admission decision: Notification failure cannot change an admission decision` |
| Admission decision: Admission transitions commit required audit and intent atomically | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0200-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0200-R02-AC-001: Admission decision: Admission transitions commit required audit and intent atomically` |
| Admission decision: Application fees cannot silently decide admission or prove payment | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0202-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0202-R03-AC-001: Admission decision: Application fees cannot silently decide admission or prove payment` |
| Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0470-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0470-R02-AC-001: Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D5 | `BP-ADMISSION-DECIDE-001` | `BP-BLUEPRINT-0545-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0545-R02-AC-001: Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Offer issue: a decision or notice alone creates no accepted enrolment | D5 | `BP-ADMISSION-OFFER-ISSUE-001` | `BP-ADMISSION-OFFER-ISSUE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-ADMISSION-OFFER-ISSUE-AC-001: Offer issue: a decision or notice alone creates no accepted enrolment` |
| Admission appeal: an appeal is not automatic admission or rejection | D5 | `BP-APPLICATION-APPEAL-001` | `BP-APPLICATION-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-APPLICATION-APPEAL-AC-001: Admission appeal: an appeal is not automatic admission or rejection` |
| Application correction: corrections cannot silently change an accepted offer or reservation | D5 | `BP-APPLICATION-CORRECT-001` | `BP-APPLICATION-CORRECT-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-APPLICATION-CORRECT-AC-001: Application correction: corrections cannot silently change an accepted offer or reservation` |
| Evidence request: a request cannot expand collection or imply rejection | D5 | `BP-APPLICATION-EVIDENCE-REQUEST-001` | `BP-APPLICATION-EVIDENCE-REQUEST-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-APPLICATION-EVIDENCE-REQUEST-AC-001: Evidence request: a request cannot expand collection or imply rejection` |
| Application expiry: a device clock or delivery failure cannot expire an application | D5 | `BP-APPLICATION-EXPIRE-001` | `BP-APPLICATION-EXPIRE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-APPLICATION-EXPIRE-AC-001: Application expiry: a device clock or delivery failure cannot expire an application` |
| Application review: submitted evidence is not verified evidence | D5 | `BP-APPLICATION-REVIEW-001` | `BP-APPLICATION-REVIEW-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-APPLICATION-REVIEW-AC-001: Application review: submitted evidence is not verified evidence` |
| Application withdrawal: only applicant authority withdraws and repeats are idempotent | D5 | `BP-APPLICATION-WITHDRAW-001` | `BP-APPLICATION-WITHDRAW-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-APPLICATION-WITHDRAW-AC-001: Application withdrawal: only applicant authority withdraws and repeats are idempotent` |
| Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes | D5 | `BP-BLUEPRINT-0190-001` | `BP-BLUEPRINT-0190-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0190-AC-001: Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes` |
| Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D5 | `BP-LEAD-001` | `BP-LEAD-CAPTURE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-LEAD-CAPTURE-AC-001: Lead control: abusive, duplicate, minor and outage cases yield one lead or a generic refusal` |
| Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D5 | `BP-LEAD-001` | `BP-LEAD-FOLLOWUP-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-LEAD-FOLLOWUP-AC-001: Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure` |
| Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal | D5 | `BP-LEAD-CAPTURE-001` | `BP-LEAD-CAPTURE-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-LEAD-CAPTURE-AC-001: Lead capture: abusive, duplicate, minor and outage cases yield one lead or a generic refusal` |
| Lead capture: Lead capture has existing separate candidates without implied analytics | D5 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0191-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0191-R01-AC-001: Lead capture: Lead capture has existing separate candidates without implied analytics` |
| Lead capture: Lead conversion cannot silently create identity or consent | D5 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0192-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0192-R01-AC-001: Lead capture: Lead conversion cannot silently create identity or consent` |
| Lead capture: Gate public marketing lead capture and follow-up as separate approved operations | D5 | `BP-LEAD-CAPTURE-001` | `BP-BLUEPRINT-0382-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0382-R01-AC-001: Lead capture: Gate public marketing lead capture and follow-up as separate approved operations` |
| Lead conversion: converting the same lead twice yields one lineage with no inferred identity | D5 | `BP-LEAD-CONVERSION-IDENTITY-001` | `BP-LEAD-CONVERSION-IDENTITY-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-LEAD-CONVERSION-IDENTITY-AC-001: Lead conversion: converting the same lead twice yields one lineage with no inferred identity` |
| Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure | D5 | `BP-LEAD-FOLLOWUP-001` | `BP-LEAD-FOLLOWUP-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-LEAD-FOLLOWUP-AC-001: Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure` |
| Lead follow-up: Lead capture has existing separate candidates without implied analytics | D5 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0191-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0191-R02-AC-001: Lead follow-up: Lead capture has existing separate candidates without implied analytics` |
| Lead follow-up: Lead conversion cannot silently create identity or consent | D5 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0192-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0192-R02-AC-001: Lead follow-up: Lead conversion cannot silently create identity or consent` |
| Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations | D5 | `BP-LEAD-FOLLOWUP-001` | `BP-BLUEPRINT-0382-R02-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0382-R02-AC-001: Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations` |
| Offer response: expiry, replay, mismatch and races yield one response state | D5 | `BP-OFFER-RESPOND-001` | `BP-OFFER-RESPOND-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-OFFER-RESPOND-AC-001: Offer response: expiry, replay, mismatch and races yield one response state` |
| Offer response: Applications retain distinct versioned review and offer states | D5 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0193-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0193-R03-AC-001: Offer response: Applications retain distinct versioned review and offer states` |
| Offer response: Offer responses and capacity release reconcile to one outcome | D5 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0198-R01-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0198-R01-AC-001: Offer response: Offer responses and capacity release reconcile to one outcome` |
| Offer response: Admission transitions commit required audit and intent atomically | D5 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0200-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0200-R03-AC-001: Offer response: Admission transitions commit required audit and intent atomically` |
| Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal | D5 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0470-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0470-R03-AC-001: Offer response: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D5 | `BP-OFFER-RESPOND-001` | `BP-BLUEPRINT-0545-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0545-R03-AC-001: Offer response: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome | D5 | `BP-PRODUCT-ANALYTICS-001` | `BP-ANALYTICS-EVENT-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-ANALYTICS-EVENT-AC-001: Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome` |
| Product analytics control: Lead capture has existing separate candidates without implied analytics | D5 | `BP-PRODUCT-ANALYTICS-001` | `BP-BLUEPRINT-0191-R03-AC-001` | `JEST-CASE backend/src/common/graph-admissions-acceptance.spec.ts::BPA-ADMISSIONS D5 BP-BLUEPRINT-0191-R03-AC-001: Product analytics control: Lead capture has existing separate candidates without implied analytics` |

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 04 from @features/feature-04-admissions.md on branch `feature/04-admissions` for graph feature BPA-ADMISSIONS.

Follow the graph task order: D2 (non-activating policy-input and target-contract boundary in backend/src/common/graph-admissions-policy-helper.ts) -> D3 (backend primitives under backend/src/enrollments, the new backend/src/leads module and the analytics gate, migrations, DTOs, regenerate backend/openapi.json and the client projections through the pinned scripts) -> D4 (joined journey: the new portal admissions screens and marketing lead page proved by the Vitest and Playwright files listed under new_paths, plus the declared enrollments controller spec) -> D5 (acceptance in backend/src/common/graph-admissions-acceptance.spec.ts).
Create every test named in the Test Coverage Map with the exact fullName `<FID> <Dn> <AC id>: <scenario title>` (describe `<FID> <Dn>`, it `<AC id>: <scenario title>`). Run the canonical backend verification (docker-verify), the portal Vitest suite and the marketing Playwright checks before finishing.
Every query predicates tenant_id and the school leaf organization_id; no role label grants an admissions operation; capacity is arbitrated by the database with authoritative reservations; a human decides, a score only assists; application, offer, payment and enrolment stay separate; lead and analytics paths stay disabled unless the profile enables them.
Do not enable any operation in a release profile and do not invent admission policy, deadlines, fees, retention or legal values (LB-07, LB-08).
Do not implement behaviour not in this spec. Update living references and the graph completion record in the same change.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (admissions capabilities), `docs/architecture/ROUTE_CLASSIFICATION.md` (only if surface classification changes through OWNER-UX-001).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-ADMISSIONS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-ADMISSIONS`: `backend/src/leads/lead-capture.service.ts`, `backend/src/leads/lead-follow-up.service.ts`, `backend/src/leads/lead-conversion.service.ts`, `backend/src/leads/lead-release-gate.helper.ts`, `backend/src/analytics/product-analytics-gate.ts`, `backend/src/leads/leads.module.ts`, `backend/src/leads/leads.controller.ts`, `backend/src/leads/leads.service.ts`, `backend/src/leads/dto/leads.dto.ts`, `backend/src/app.module.ts`
- `PRODUCT-D4-BPA-ADMISSIONS`: `apps/portal/src/pages/admissions/ApplicationReview.tsx`, `apps/portal/src/pages/admissions/LeadInbox.tsx`, `apps/portal/src/routes/admin.routes.tsx`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (D1 trace; D2-D5 Jest, Vitest and Playwright)
- [ ] migrations applied and reversible; `backend/openapi.json` and generated projections regenerated and freshness checks green
- [ ] isolation / authorization negative tests pass: second tenant, sibling leaf, role-label-only actor, conflicted reviewer, unrelated guardian, anonymous lead enumeration attempts
- [ ] mutation proof: replace authoritative reservation by a counter, let a score decide, treat a decision as enrolment, expire by device clock, merge duplicates silently, infer identity from contact data; each makes its anchor fail and is restored
- [ ] UX states (loading, empty, error, denied, conflict, pending-not-admitted, online-only) and WCAG 2.2 AA verified on the admissions screens; paused lead page renders with mailto only
- [ ] audit/outbox facts atomic with every mutation; logs and telemetry carry no applicant identity, contact data or evidence content
- [ ] docs and living reference updated; graph product completion recorded; release-profile status updated (still disabled for FIRST_SCHOOL_PORTAL_V1)

---

## Out of Scope

- Application submission and applicant identity ceremonies (feature-05-auth-ceremonies, `BP-APPLICATION-SUBMIT-001`).
- Enrolment creation, learner onboarding rows and rosters (graph features BPA-RECORD-BOUNDARIES and BPA-LEARNER-MEMBERSHIP; LB-06-F01 onboarding rows).
- Application-fee obligations, invoices and settlements (graph feature BPA-FINANCE-COLLECTION); this feature only guarantees a payment prompt never decides admission.
- Evidence file reservation, upload, scanning and signed-URL issuance (BPB-API-FILE-ISSUANCE; OWNER-FILE-001 keeps uploads off in V1).
- Guardian notification, email/SMS delivery and templates (graph feature BPA-COMMUNICATION-MODERATION).
- Tertiary admission, inquiry, equivalency, waitlist and `university_applications` (graph feature BPB-TERTIARY-ADMISSION-PROGRESSION).
- Product analytics, crash diagnostics and session replay as enabled capabilities (kept off; see feature-08-cohort-profiles).
- Native applicant/guardian surfaces and offline queues; any country, institution-type or language availability claim.

---

## Release Status

| Requirement | Register profile | FIRST_SCHOOL_PORTAL_V1 status |
|---|---|---|
| `BP-ADMISSION-CAPACITY-RESERVE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-ADMISSION-DECIDE-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it. LB-05: admissions stay disabled; existing learners enter through the LB-06-F01 onboarding rows |
| `BP-ADMISSION-OFFER-ISSUE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-APPLICATION-APPEAL-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-APPLICATION-CORRECT-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-APPLICATION-EVIDENCE-REQUEST-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-APPLICATION-EXPIRE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-APPLICATION-REVIEW-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-APPLICATION-WITHDRAW-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-BLUEPRINT-0190-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-LEAD-001` | PILOT_TEMPLATE_UNAPPROVED | Control prerequisite referenced by the profile, never enabled |
| `BP-LEAD-CAPTURE-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it. LB-08-INTERIM: public lead form paused; capture denied until purpose and retention are set |
| `BP-LEAD-CONVERSION-IDENTITY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-LEAD-FOLLOWUP-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it. LB-08-INTERIM: denied until purpose and retention are set |
| `BP-OFFER-RESPOND-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it. LB-05: admissions stay disabled |
| `BP-PRODUCT-ANALYTICS-001` | PILOT_TEMPLATE_UNAPPROVED | Control prerequisite referenced by the profile, never enabled |

FIRST_SCHOOL_PORTAL_V1 (draft, unapproved) keeps `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001`, `BP-LEAD-CAPTURE-001` and `BP-LEAD-FOLLOWUP-001` in list B (OWNER-DECISION candidates, disabled; LB-05 confirms admissions stay disabled); `BP-LEAD-001` and `BP-PRODUCT-ANALYTICS-001` are control prerequisites never enabled; the other ten requirements are full-scope proposal rows with no reachable success path. Rows waiting on owner decisions: the school's admission policy (LB-07), the lead purpose, data, basis and retention (LB-08 / LB-08-INTERIM), the file decision for evidence (OWNER-FILE-001) and the applicant-actor profile (LB-04 revision). Post-launch: all sixteen rows in a later profile that adds applicant and guardian actors, with finance, communication and file prerequisites. Until then the routes, navigation and jobs are absent or denied at the server, and the marketing contact form stays paused.

**Activation blockers from the register (generated).** 16 of the 16 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The three parts below answer it; where the honest answer is "not in this release profile", that is stated rather than implied.

### 1. Specification integrity

What objective evidence shows this file is the correct, current, complete-enough expression of the approved outcome:

| Claim | Objective evidence |
|---|---|
| Requirement and AC text | 16 requirements and 38 acceptance-criterion rows copied from `PRODUCT_SPEC.md` by id (FR list, Gherkin and Test Coverage Map cite every id); their `APPROVED_REQUIREMENT` label is a preparer's label, not approval (independent review of the Blueprint reconciliation is still null, `INV-VERIFY-056`). |
| Blueprint basis | 18 NORMATIVE spans in 16 ACCEPTED candidates of `BLUEPRINT_RECONCILIATION.json`, listed with line ranges in Blueprint Reconciliation; contradictions are resolved or OPEN with a decision id. |
| Owner position | LB-05 (admissions stay disabled), LB-06-F01 (existing learners enter through two onboarding rows and an "existing learner record" enrolment prerequisite), LB-08-INTERIM (public lead form paused), FIRST_SCHOOL_PORTAL_V1 list B and section 9 spec gap; PRODUCT_SPEC scenarios BP-CAND-0190 to 0200, 0202, 0470, 0545, 0546, 0191, 0192, 0382 are the criterion sources. |
| Observed code reality | `backend/src/enrollments`, `backend/src/onboarding`, the former `contact-submission.service.ts` (raw `support_tickets` insert; removed with the paused `POST /contact`) and the Prisma models (the only admission-application model is the tertiary `university_applications`) were read in the live repo; no school application, decision, offer, reservation or lead entity exists. |
| Constraints | ADR-006, ADR-007, Blueprint 7/7.1/7.2/14.1/17.3, INV-TENANCY-001, INV-AUTHZ-001/025, INV-CONC-001/002/008/030, INV-SEC-005/014/020, INV-TRUTH-028. |

What would prove this specification wrong (falsifiers - any one returns the work to the earliest affected phase before code or tests are made green against it):

- The school's written admission policy cannot be expressed as distinct versioned outcomes (for example a single-step "admitted" decision with no offer).
- Counsel in the school's jurisdiction requires a regulator-prescribed admission procedure, appeal period or record format that conflicts with the listed transitions.
- The independent Blueprint review re-classifies candidates 0190-0202 or 0470 or finds capacity reservation must be a mutable counter by design.
- The owner decides the first cohort needs applicant or guardian actors or a lead form (changes surface, actor and lead scope).
- Observed practice shows reviewers cannot work without offline evidence review (would require an allowlisted native offline operation record; decisions remain online-only).
- Graph maintainers move the admission state machine out of the enrolment/onboarding footprint, changing anchor files, not requirements.

### 2. Implementation conformance

Requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control, per reconciled candidate (the per-AC chain with executable anchors is the Test Coverage Map):

| Candidate | Requirements (acceptance criteria) | Decision | Implementation boundary and independent evidence | Production signal (detect) | Recovery control (reverse) |
|---|---|---|---|---|---|
| `BP-CAND-0200` | `BP-ADMISSION-CAPACITY-RESERVE-001` (1 AC); `BP-ADMISSION-DECIDE-001` (10 AC); `BP-APPLICATION-REVIEW-001` (1 AC); `BP-OFFER-RESPOND-001` (6 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-c54fa8d327b27c7b4cea` | `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | audit/state mismatch. | Stop transition and reconcile original attempt. |
| `BP-CAND-0193` | `BP-ADMISSION-DECIDE-001` (10 AC); `BP-ADMISSION-OFFER-ISSUE-001` (1 AC); `BP-APPLICATION-APPEAL-001` (1 AC); `BP-APPLICATION-CORRECT-001` (1 AC); `BP-APPLICATION-EVIDENCE-REQUEST-001` (1 AC); `BP-APPLICATION-EXPIRE-001` (1 AC); `BP-APPLICATION-REVIEW-001` (1 AC); `BP-APPLICATION-WITHDRAW-001` (1 AC); `BP-OFFER-RESPOND-001` (6 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | invalid application edge. | Retain prior version and correct through authorized transition. |
| `BP-CAND-0195` | `BP-ADMISSION-DECIDE-001` (10 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | duplicate/capacity/version conflict. | Retain application and resolve evidence explicitly. |
| `BP-CAND-0196` | `BP-ADMISSION-DECIDE-001` (10 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | automated/conflicted decision attempt. | Freeze decision and route independent authorized review. |
| `BP-CAND-0197` | `BP-ADMISSION-DECIDE-001` (10 AC); `BP-ADMISSION-OFFER-ISSUE-001` (1 AC); `BP-APPLICATION-APPEAL-001` (1 AC); `BP-APPLICATION-CORRECT-001` (1 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ADMISSIONS`, `PRODUCT-D3-BPA-COMMUNICATION-MODERATION`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | deadline/notice version mismatch. | Correct notice and preserve affected response opportunity under policy. |
| `BP-CAND-0199` | `BP-ADMISSION-DECIDE-001` (10 AC) | `DECISION-c1d2221248fcf099412c` | `PRODUCT-D3-BPA-ADMISSIONS`, `PRODUCT-D3-BPA-COMMUNICATION-MODERATION`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | undelivered decision age. | Approved channel/manual notice recovery. |
| `BP-CAND-0202` | `BP-ADMISSION-DECIDE-001` (10 AC) | `DECISION-eeb6f02dcfae7db4bb01`, `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ADMISSIONS`, `PRODUCT-D3-BPA-FINANCE-COLLECTION`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | settlement/admission mismatch. | Hold new financial effect and reconcile while preserving rights. |
| `BP-CAND-0470` | `BP-ADMISSION-DECIDE-001` (10 AC); `BP-OFFER-RESPOND-001` (6 AC) | `DECISION-e96ab5d3140b62fa7424`, `DECISION-49a1faa1712a8ded7b32`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | provisioning_reconciliation_age, invitation_replay and enrollment_conflict | Resume the original intent, expire abandoned invitations/reservations and issue reasoned per-learner review outcomes without bulk history deletion. |
| `BP-CAND-0545` | `BP-ADMISSION-DECIDE-001` (10 AC); `BP-OFFER-RESPOND-001` (6 AC) | `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-783cbd9bc68025ecb690`, `DECISION-ee8f5ad7e668abb05488`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | qualification_unresolved, offer_expired, progression_review_age and award_source_changed | Retain historical offer/enrollment/award facts, reopen the applicable review and issue a linked correction with accessible notice and re-entry path. |
| `BP-CAND-0546` | `BP-ADMISSION-DECIDE-001` (10 AC); `BP-OFFER-RESPOND-001` (6 AC) | `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-783cbd9bc68025ecb690`, `DECISION-ee8f5ad7e668abb05488`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`, `PRODUCT-D3-BPB-TERTIARY-ADMISSION-PROGRESSION`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | qualification_unresolved, offer_expired, progression_review_age and award_source_changed | Retain historical offer/enrollment/award facts, reopen the applicable review and issue a linked correction with accessible notice and re-entry path. |
| `BP-CAND-0190` | `BP-BLUEPRINT-0190-001` (1 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | unexpected cross-aggregate effect. | Contain transition and reconcile lineage. |
| `BP-CAND-0191` | `BP-LEAD-001` (2 AC); `BP-LEAD-CAPTURE-001` (4 AC); `BP-LEAD-FOLLOWUP-001` (4 AC); `BP-PRODUCT-ANALYTICS-001` (2 AC) | `DECISION-8c91aba2f2220abe30cb`, `DECISION-a7b9c03931989bb688fa` | `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | lost lead/unauthorized tracking. | Recover retained lead and stop optional capture. |
| `BP-CAND-0003` | `BP-LEAD-CAPTURE-001` (4 AC) | `DECISION-29abc4e2ce8c044bf698` | `PRODUCT-D3-BPA-SURFACE-CONTRACTS`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | surface/profile mismatch. | Withdraw affected distribution or public claim. |
| `BP-CAND-0192` | `BP-LEAD-CAPTURE-001` (4 AC); `BP-LEAD-CONVERSION-IDENTITY-001` (1 AC); `BP-LEAD-FOLLOWUP-001` (4 AC) | `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | duplicate conversion/cross-purpose reuse. | Stop conversion and reconcile original lead/application link. |
| `BP-CAND-0382` | `BP-LEAD-CAPTURE-001` (4 AC); `BP-LEAD-FOLLOWUP-001` (4 AC) | `DECISION-e96ab5d3140b62fa7424`, `DECISION-af7100e269ef9d6e6233`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | operation_admission_denied and credential_mode_rejected counts with operation ID and safe reason only | Disable the affected operation; retain attempted artifact/profile identity; repair trust/configuration and replay current admission before restoring traffic. |
| `BP-CAND-0198` | `BP-OFFER-RESPOND-001` (6 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-admissions-acceptance.spec.ts` | conflicting offer/reservation state. | Reconcile original response intent. |

**Detect, contain, reverse.** Detect: the production signals above plus the feature's observability alerts. Contain: the release profile (admission and lead operations absent or denied at the server; the contact form paused), the per-operation profile entry as kill switch, capacity reservation expiry/release, and withdrawal/correction through versioned paths. Reverse: the recovery controls above; every mutation is reversible by a reasoned forward version or by the profile gate, never by deleting history.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | D2-D5 code merged on `feature/04-admissions` with every anchor of the Test Coverage Map present (verification may still be open). |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: canonical backend verification receipt current (`check`), portal/Dart suites where an anchor exists, OpenAPI and generated-client freshness, isolation and authorization negative tests, mutation proofs recorded. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid for the whole contract (graph-level state; this file cannot declare it). |
| RELEASE-READY | The exact artifact, migrations (admission and lead tables, reservation constraint), configuration, recovery runbooks (last place double-booked, wrong decision notified, lead abuse burst), security review of the public lead route and operational alerts are ready; for FIRST_SCHOOL_PORTAL_V1 this means the operations are proved absent/denied and the contact page is the paused mailto page. |
| PRODUCTION-COMPLETE | Not claimed for FIRST_SCHOOL_PORTAL_V1: the family is disabled there, so its production-complete obligation is "disabled and contained" (no reachable admission or lead success path, no enrolment created outside the onboarding rows, through the observation window). Full PRODUCTION-COMPLETE needs a later profile with applicant actors, a deployed artifact, healthy critical journeys and SLO signals through its observation window, and owned follow-ups. |
| FIXED-NOT-LIVE | Repository work verified but a declared owner action remains: school admission policy (LB-07), lead purpose/retention and legal matrix (LB-08), file custody decision (OWNER-FILE-001), applicant-actor profile and the profile entry. Never reported as deployed or closed. |

**Critical journeys and SLO signals.** Critical journeys when enabled: request evidence; review; decide; reserve capacity; issue and supersede an offer; respond; correct; withdraw; appeal; capture and convert a lead; record a follow-up. Signals: enrolled-without-chain count (must be zero), capacity above limit (must be zero), indeterminate admission state age, refusal counters by reason, notification failure rate, lead abuse rejections, audit/outbox write failure rate, p95 latency of reservation and decision.

**Owned follow-ups (nothing here may stay FIXED-NOT-LIVE without a named owner action):**

- Principal: written admission policy - states, reasons, fairness, accommodations, deadlines, appeal procedure (LB-07) - due before any profile enabling the family.
- Counsel: lawful basis and retention for applicant (minor) data and for leads; lead purpose (LB-08, LB-08-INTERIM).
- Owner: merge the marketing PR that pauses the contact form before the release guard reaches main (by 2026-10-30); decide the applicant/guardian actor profile (LB-04).
- Engineering: place the admission state machine beside enrolment, gate the legacy `/contact` route and migrate nothing from `support_tickets`.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

## Lead policy lifecycle (audit J121) PROVISIONAL

- **LP-1.** Under `admissions/lead-policies`: draft, publish a draft, end the latest version, list drafts and versions (keyset, at most 100). Only a person the school named for `admissions.lead_policy` may act; the publisher differs from the drafter; writes need a second factor. A change is a new version. An ended latest version makes public lead intake refuse as with no policy. Requirement `BP-ADMISSION-LEAD-POLICY-001` (criterion `BP-ADMISSION-LEAD-POLICY-AC-001`), pending registration (ledger BM-242), on no release list.

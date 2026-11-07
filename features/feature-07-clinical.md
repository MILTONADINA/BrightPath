# Feature: Clinical Care: Encounter, Medication, Screening, Referral, Emergency Action and Billing

**Feature ID:** 07
**BrightPath feature:** BPA-CLINICAL
**Branch pattern:** `feature/07-clinical`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Keep a school's clinical work (visits, medication orders and administration, screening, referral, emergency action, clinic billing) as separate, professionally authorized, versioned records so that no general learner view, finance view or software default can reveal a diagnosis or medication reason, invent a dose, or claim that care happened.
**Graph tasks:** PRODUCT-D1-BPA-CLINICAL (spec) · PRODUCT-D2..D5-BPA-CLINICAL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Graph-declared: GRAPH-SETUP and BLUEPRINT-SEMANTICS only (PRODUCT-D1..D5-BPA-CLINICAL form a chain). Functional prerequisites from other series files: learner membership (BPA-LEARNER-MEMBERSHIP), guardian custody/consent facts (BPA-IDENTITY-RELATIONSHIPS), record boundaries (BPA-RECORD-BOUNDARIES), finance collection for obligations (BPA-FINANCE-COLLECTION), file custody for any attachment (BPB-API-FILE-ISSUANCE). Clinical authority itself is never borrowed from them.
**Related:** PRODUCT_SPEC: BP-CLINICAL-CARE-BOUNDARY-001, BP-HEALTH-ENCOUNTER-001, BP-HEALTH-MEDICATION-ORDER-001, BP-HEALTH-MEDICATION-ADMINISTER-001, BP-HEALTH-EMERGENCY-ACTION-001, BP-HEALTH-SCREENING-001, BP-HEALTH-REFERRAL-001, BP-HEALTH-BILLING-001 (scenario BP-CAND-0163). ADR-006, ADR-007. OWNER_DECISIONS_2026-10-07 LB-04 (planning default: no clinic), LB-08 (legal matrix). Blueprint department row `BP-DEPT-HEALTH-001`.

---

## User Stories

### US-07.1: Separate encounter, medication and emergency authority
**As a** school safeguarding lead and clinical lead  
**I want** every clinical operation to be its own authorized, versioned record that general profiles and billing cannot read through  
**So that** a learner profile or a clinic invoice never discloses a diagnosis or medication reason, and an order is never mistaken for an administration

**Priority:** P1  
**Independent test:** Open the general learner profile and a clinic billing request as a non-clinical staff member: no diagnosis, medication reason or clinical free text appears; then attempt an administration without a distinct order record and a repeated dose: both are refused.  
**Acceptance scenarios:** see US-07.1 under Acceptance Criteria

### US-07.2: Record or correct a clinical encounter
**As a** nurse (clinician with encounter authority)  
**I want to** record a visit once and correct it later with attributable history  
**So that** one encounter keeps one identity and the general learner profile can never read its diagnosis or free text

**Priority:** P1  
**Independent test:** Create the same visit twice with one intent and correct it: one encounter identity, two attributable versions; a non-clinical reader gets no diagnosis or free text.  
**Acceptance scenarios:** see US-07.2 under Acceptance Criteria

### US-07.3: Record a medication order
**As an** authorized prescriber  
**I want to** record an order for the exact learner with reviewed safety inputs  
**So that** a nurse visit, a parent message or an earlier administration can never become an order and the software never invents a dosage

**Priority:** P1  
**Independent test:** Submit orders from a nurse visit, from a parent message and from a prior administration: all are refused; an order by an authorized prescriber for the exact learner with reviewed safety inputs is versioned.  
**Acceptance scenarios:** see US-07.3 under Acceptance Criteria

### US-07.4: Record a medication administration
**As a** nurse administering medication  
**I want to** record one administration against the current order and required checks  
**So that** wrong-learner, wrong-order, duplicate and unchecked records are refused and a missing record is never read as proof that no treatment occurred

**Priority:** P1  
**Independent test:** Record an administration with wrong learner, wrong order version, replay and missing required checks: each is refused or collapses to one event; a valid one is distinct from the order.  
**Acceptance scenarios:** see US-07.4 under Acceptance Criteria

### US-07.5: Record an emergency care or support action
**As an** authorized emergency responder or break-glass actor  
**I want to** record who acted, why, and with what minimum disclosure  
**So that** an app alert never claims safety or authorizes treatment, and manual care stays possible during an outage

**Priority:** P1  
**Independent test:** Trigger an alert and record an action under break-glass: the alert verifies nothing, the action records actor, reason and minimum disclosure; with the service down the manual procedure still proceeds.  
**Acceptance scenarios:** see US-07.5 under Acceptance Criteria

### US-07.6: Record a consented screening observation
**As a** screening clinician  
**I want to** record a screening result under a named approved protocol with consent  
**So that** a result is never a diagnosis or an automatic exclusion and is visible only to private professional audiences

**Priority:** P2  
**Independent test:** Record screening with invalid units, an unknown protocol version and missing consent: each is held for review; a valid record stays private and a correction keeps the earlier version.  
**Acceptance scenarios:** see US-07.6 under Acceptance Criteria

### US-07.7: Issue or update a minimum-data referral
**As a** clinician issuing a referral  
**I want to** send only the minimum data to a recipient with current authority  
**So that** a referral never publishes the whole health record, never claims receipt and never grants unrelated care access

**Priority:** P2  
**Independent test:** Issue a referral, lose the dispatch response, and update it: only minimum fields leave, dispatch outcome and clinician follow-up are separate states, and the recipient has no other access.  
**Acceptance scenarios:** see US-07.7 under Acceptance Criteria

### US-07.8: Create a clinical-service obligation without exposing the reason
**As a** finance preparer with a clinic-billing capability  
**I want to** create an obligation for an approved clinical service item  
**So that** finance sees an item, currency and payer authority but never a diagnosis or treatment reason, and billing state never proves clinical outcome

**Priority:** P3  
**Independent test:** Complete an encounter with no approved item and payer: nothing is charged; with an approved item/currency/payer an obligation appears with minimum fields only.  
**Acceptance scenarios:** see US-07.8 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-CLINICAL-CARE-BOUNDARY-001): The platform MUST keep encounter, medication order, medication administration and emergency action as distinct authorized versioned records. A general learner profile and a clinic billing request MUST NOT reveal diagnosis or medication reason, and order and administration MUST be separate records with wrong-patient and duplicate-dose refusal. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-CLINICAL-CARE-BOUNDARY-AC-001`: A general learner profile and clinic billing request cannot reveal diagnosis/medication reason; medication order and administration require distinct authorized versioned records with wrong-patient and duplicate-dose refusal.
- **FR-002** (BP-HEALTH-ENCOUNTER-001): The platform MUST record or correct a scoped clinical encounter under professional authority and the lawful consent/assent policy, keep one encounter identity across duplicate visit creation and correction with attributable history, and MUST NOT let a general learner profile read diagnoses or clinical free text.
  - Acceptance `BP-HEALTH-ENCOUNTER-AC-001`: A general learner profile cannot read diagnoses or clinical free text; duplicate visit creation and correction preserve one encounter identity and attributable history.
- **FR-003** (BP-HEALTH-MEDICATION-ORDER-001): The platform MUST record a medication order only under the configured clinical ordering authority and safety policy. A nurse visit, a parent message or a prior administration MUST NOT create an order; the exact learner, authorized prescriber, version and reviewed safety inputs MUST be required, and the software MUST NOT invent a dosage.
  - Acceptance `BP-HEALTH-MEDICATION-ORDER-AC-001`: A nurse visit, parent message or prior administration cannot create an order; the exact learner, authorized prescriber, version and reviewed safety inputs are required without software inventing dosage.
- **FR-004** (BP-HEALTH-MEDICATION-ADMINISTER-001): The platform MUST record a medication administration as a distinct authorized event against the current applicable order and professional safety checks. An order MUST NOT count as administration; wrong learner/order/version, duplicate replay and missing required checks MUST refuse the recorded event; an omitted capture MUST NOT be treated as proof that treatment did not occur.
  - Acceptance `BP-HEALTH-MEDICATION-ADMINISTER-AC-001`: An order is not administration; wrong learner/order/version, duplicate replay and missing required checks refuse the recorded event, while omitted capture is not proof treatment did not occur.
- **FR-005** (BP-HEALTH-EMERGENCY-ACTION-001): The platform MUST record a human-authorized emergency care or support action without replacing clinical or physical emergency procedures. An application alert MUST NOT verify safety or authorize a diagnosis or treatment; the current emergency/break-glass actor, reason and minimum disclosure MUST be recorded, and manual care MUST remain usable during an outage.
  - Acceptance `BP-HEALTH-EMERGENCY-ACTION-AC-001`: An app alert neither verifies safety nor authorizes a diagnosis/treatment; current emergency/break-glass actor, reason and minimum disclosure are recorded and manual care remains usable during outage.
- **FR-006** (BP-HEALTH-SCREENING-001): The platform MUST record a consented screening observation under a named approved clinical protocol. A screening result MUST NOT be a diagnosis or an automatic exclusion; invalid units, protocol version and missing consent MUST require review; access MUST be private professional and corrected versions MUST be retained.
  - Acceptance `BP-HEALTH-SCREENING-AC-001`: A screening result is not a diagnosis or automatic exclusion; invalid units/protocol version and missing consent require review, with private professional access and corrected versions retained.
- **FR-007** (BP-HEALTH-REFERRAL-001): The platform MUST issue or update a minimum-data clinical referral under current professional and recipient authority. A referral MUST NOT publish the whole health record, MUST NOT claim the external clinician received it, MUST NOT grant unrelated care access, and MUST keep dispatch outcome and professional follow-up as distinct states.
  - Acceptance `BP-HEALTH-REFERRAL-AC-001`: A referral cannot publish the whole health record, claim the external clinician received it or grant unrelated care access; dispatch outcome and professional follow-up remain distinct.
- **FR-008** (BP-HEALTH-BILLING-001): The platform MUST create an authorized financial obligation from a clinical service without exposing diagnosis or treatment reason to finance. An encounter MUST NOT silently charge a payer; an approved item, currency, payer authority and minimum financial fields MUST be required; billing state MUST NOT prove clinical outcome.
  - Acceptance `BP-HEALTH-BILLING-AC-001`: A health encounter cannot silently charge a payer; approved item/currency/payer authority and minimum financial fields are required, and billing state never proves clinical outcome.
- **FR-009** (BP-RELEASE-AC-001): While the release profile does not enable a clinical operation (none of the eight requirements is in FIRST_SCHOOL_PORTAL_V1), the operation MUST have no reachable success path: routes, navigation and jobs are absent or answer a typed denial at the server. The existing `/clinic-visits` routes are legacy and MUST be gated the same way before any real learner data is entered, and so MUST the second live write path to the same row: the generic offline sync envelope (`POST /sync/:table` and `POST|PATCH|DELETE /sync/record/:table[/:id]` with `table = clinic_visits`, served by `backend/src/sync/sync-clinic.runner.ts`, `sync-upsert.service.ts` and the `ALLOWED_SYNC_TABLES` list in `sync-helper.service.ts`), which today upserts `diagnosis`, `treatment` and `prescription` from a device payload. `clinic_visits` MUST be removed from every offline/sync allowlist; replacing the generic envelope with generated per-operation records is owned by [Feature 57 — API Sync](feature-57-api-sync.md) (FR-008), and no clinical operation may appear in that generated allowlist while this family is online-only. Today the temporary `ReleaseAdmissionGuard` already answers 503 on every product operation in production/Vercel runtimes except two tenant-data-free probes; that is containment, not the future ADR-007 envelope.
- **FR-010** (INV-TENANCY-001, ADR-006): Every clinical query and write MUST carry explicit `tenant_id` and the learner's school leaf `organization_id` and predicate the learner and resource; Prisma `service_role` bypasses RLS, so RLS is never the isolation boundary.
- **FR-011** (INV-CONC-002, INV-CONC-008, INV-CONC-014): Every mutating clinical operation MUST declare `ZERO_OR_ONE` effect cardinality, bind `idempotency_key` to the operation, actor/scope, `intent_id` and effect digest, and an indeterminate dispatch (referral, billing) MUST remain non-repeatable until reconciled.
- **FR-012** (INV-SEC-005, INV-TRUTH-015): Logs, audit facts, errors and telemetry MUST NOT carry diagnoses, medication names, free text or learner identifiers; unknown clinical state MUST be displayed as unknown, never as "no allergy" or "not treated".

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-CLINICAL-CARE-BOUNDARY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-HEALTH-BILLING-001`, `BP-HEALTH-EMERGENCY-ACTION-001`, `BP-HEALTH-ENCOUNTER-001`, `BP-HEALTH-MEDICATION-ADMINISTER-001`, `BP-HEALTH-MEDICATION-ORDER-001`, `BP-HEALTH-REFERRAL-001`, `BP-HEALTH-SCREENING-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 (draft) lists none of the eight clinical rows; the LB-04 planning default school has no clinic. The family is specified in full but ships disabled and no clinical data is collected in V1 (profile section 5 excludes health).
- The live `backend/src/clinic-visits` module is legacy: one `clinic_visits` row holds complaint, diagnosis, treatment, prescription, vitals, referral and notes together; it carries `tenant_id` but no `organization_id` column (the school is resolved through the student); roles are `ADMIN`, `NURSE` and `PRINCIPAL`; `GET /clinic-visits/student/:studentId` returns the full history. It models none of order/administration/screening/referral/billing separation. Its spec files (organization scope helper, controller, helpers, service, DTOs) were listed; they cover legacy behaviour and, at most, fragments of the eight criteria, and none is reused as an anchor.
- Clinical authority (who may order, administer, screen, break glass), lawful basis, consent/assent, medication safety content and retention are professional and legal inputs from the school and counsel (LB-07, LB-08); the platform enforces the configured authority and never supplies clinical content such as dosage tables.
- The portal clinic and medical-record pages and the separate `health`, `medical-records` and `immunizations` backend modules are outside the declared write paths of this graph feature; they are tracked as risks to be swept for the same disclosure rule.
- Capability names here are working labels; `catalogue_operation_id` values come from the ADR-007 catalogue (LB-09).

---

## Edge Cases

- Duplicate visit creation after a lost response: same `intent_id` returns the same encounter; the same key with different learner or content is a conflict.
- Correction of an encounter by a different clinician: appended as a new attributable version; earlier versions stay visible only to the private professional audience.
- Order recorded for learner A and administration attempted for learner B (wrong patient): refused; the event is not recorded and the attempt is audited.
- Order superseded between preparation and administration (wrong order version): refused with `ORDER_VERSION_STALE`; the nurse must re-read the current order.
- Duplicate dose within the order interval, or a replay of the same administration intent: collapses to one event; a second distinct administration inside the safe interval is refused unless the professional override path is used and audited.
- Missing required safety check (allergy confirmation, identity check): refused; a nurse cannot record "administered" to skip it.
- No record of administration exists: displayed as "not recorded", never as "not given" or "no treatment".
- Screening result outside protocol range or in the wrong unit: held for review, not auto-excluded, not shown to non-clinical staff.
- Referral dispatch response lost: the referral shows "dispatch unconfirmed"; retry replays the same effect; the recipient's follow-up is a separate state.
- Break-glass actor with an expired window: denied; an unexpired one is audited with reason and minimum disclosure and a review task is created.
- Learner changes school leaf or is soft-deleted: clinical history stays with the originating leaf; no merge into the destination; access only through a separately authorized purpose.
- Outage of the platform during an emergency: manual procedures remain the authority; the application never blocks or replaces them.

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor for each of PRODUCT-D1..D5-BPA-CLINICAL (8 requirements x 1 AC x 5 tasks = 40 rows).
- **SC-002**: A search over every general learner profile, finance, report, export and event projection finds no diagnosis, medication reason, insurance or clinical free text field (mutation proof: add the field to a general projection and watch the D3 and D5 anchors fail).
- **SC-003**: Replaying one administration intent N times yields exactly one administration event and one audit fact.
- **SC-004**: An order cannot be satisfied by an administration, nurse visit or parent message; the administration refusal reasons are typed and counted.
- **SC-005**: With the release profile lacking these operations, the inventory test finds no reachable success path: the legacy `/clinic-visits` routes are denied by the release gate, and a `POST /sync/clinic_visits` or `POST /sync/record/clinic_visits` request (any payload, valid staff session) is refused with zero rows written (route probe plus a row-count assertion on `clinic_visits`).
- **SC-006**: Second tenant and sibling-leaf actors cannot read or write any clinical record of the first (two tenants, two sibling leaves in test).

---

## Data Ownership & Isolation

Scope discriminant: **SCHOOL** scope (exact `tenant_id` plus the learner's leaf `organization_id`) plus the clinical relationship. No tenant-wide or null scope ever reads clinical content.

| Rule | Requirement |
|------|-------------|
| Read scope | Clinical content (diagnosis, treatment, medication reason, screening values, free text) is readable only by principals holding the matching clinical capability for that learner's leaf in a purpose-limited professional audience. General learner profile, dashboards and finance see none of it. |
| Write scope | Encounter, order, administration, emergency action, screening, referral and billing are separate capabilities. A principal/administrator role grants none by rank (INV-AUTHZ-001): today's `PRINCIPAL` read of full visit history must be removed unless the school's configured policy grants a purpose-specific projection. |
| Delegation ceiling | Prescriber and administering roles are configured by the school's clinical authority policy; a delegator cannot grant a clinical capability they do not hold; break-glass is time-boxed, reasoned and reviewed. |
| Separation of duties | The ordering actor and the administering actor are distinct records; billing is a distinct finance capability that can only read the minimum financial fields. |
| Consent/assent | Read server-side at commit from the consent owner; never taken from the request. |
| Cross-scope access | Wrong tenant, wrong leaf, unknown id and unauthorized resource answer an identical not-found/denied body (INV-AUTHZ-025). |
| Implementation | A shared clinical scope helper resolves the learner's canonical school before any read or write (the existing `clinic-visit-organization-scope.helper.ts` is the seed) and is used by every equivalent route (INV-AUTHZ-007). |

---

## Key Entities

- **ClinicalEncounter / EncounterVersion**: one visit with immutable attributable versions; clinical content in a restricted field set.
- **MedicationOrder / OrderVersion**: authorized prescriber, exact learner, reviewed safety inputs, version; no software-invented dosage.
- **MedicationAdministration**: a distinct event referencing exactly one order version, with required-check results; replay-safe.
- **EmergencyAction**: actor (emergency or break-glass), reason, minimum disclosure, review state.
- **ScreeningObservation**: protocol id and version, units, consent reference, private audience, corrections.
- **ClinicalReferral**: minimum payload, recipient, dispatch state, follow-up state (separate).
- **ClinicalServiceCharge**: approved item, currency, payer reference, minimum financial fields; no clinical content.
- **Consent/assent facts, Custody facts, Audit fact** (inputs/outputs owned elsewhere or cross-cutting).

---

## API Requirements

Proposed operations (none exists today with these semantics; `catalogue_operation_id` assigned by LB-09). All mutations require `Idempotency-Key` plus a stable `intent_id`, declare `ZERO_OR_ONE` cardinality and write a required audit fact atomically. The legacy `/clinic-visits` routes stay behind the release gate and are not extended.

| Method | Path (proposed) | Requirement | DTO / response | Notable errors |
|--------|-----------------|-------------|----------------|----------------|
| `POST` | `/clinical/encounters` | BP-HEALTH-ENCOUNTER-001 | `CreateEncounterDto` -> `EncounterDto` v1 | 422 consent/assent missing, 409 intent conflict |
| `POST` | `/clinical/encounters/{id}/corrections` | BP-HEALTH-ENCOUNTER-001 | `CorrectEncounterDto` (`base_version`, `reason`) | 409 stale base |
| `POST` | `/clinical/medication-orders` | BP-HEALTH-MEDICATION-ORDER-001 | `RecordOrderDto` (`learner_id`, `prescriber_id`, `safety_review_ref`) | 403 not prescriber, 422 `SAFETY_INPUT_MISSING` |
| `POST` | `/clinical/medication-orders/{id}/administrations` | BP-HEALTH-MEDICATION-ADMINISTER-001 | `RecordAdministrationDto` (`order_version`, `checks[]`) | 422 `WRONG_LEARNER`, `ORDER_VERSION_STALE`, `CHECK_MISSING`, 409 duplicate dose |
| `POST` | `/clinical/emergency-actions` | BP-HEALTH-EMERGENCY-ACTION-001 | `RecordEmergencyActionDto` (`reason`, `disclosure_scope`) | 403 actor window expired |
| `POST` | `/clinical/screenings` | BP-HEALTH-SCREENING-001 | `RecordScreeningDto` (`protocol_id`, `protocol_version`, `unit`, `value`) | 422 `UNIT_INVALID`, `PROTOCOL_UNKNOWN`, `CONSENT_MISSING` (held for review) |
| `POST` | `/clinical/referrals` and `PATCH /clinical/referrals/{id}` | BP-HEALTH-REFERRAL-001 | `IssueReferralDto` (minimum payload) | 409 dispatch unconfirmed |
| `POST` | `/clinical/encounters/{id}/charges` | BP-HEALTH-BILLING-001 | `CreateClinicalChargeDto` (`item_id`, `currency`, `payer_ref`) | 422 `PAYER_AUTHORITY_MISSING`, `ITEM_NOT_APPROVED` |
| `GET` | `/clinical/encounters`, `/clinical/medication-orders` | boundary | cursor pagination `limit` <= 100; projection by capability | 403 no purpose |

Authorization predicate for every row: authenticated principal, exact clinical capability, `tenant_id` + learner leaf `organization_id`, learner relationship, fresh consent/assent, then the operation's own authority (prescriber, break-glass window, payer authority). Rate limits: authenticated default plus a stricter per-actor bucket on order, administration and emergency endpoints (calibrated by LB-34). DTOs use class-validator and Swagger decorators; OpenAPI and generated clients are regenerated through the pinned scripts.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) is the only surface of the draft profile. The route table classes `/nurse/*` as APP (mobile-first), so a Material 3 nurse surface is the intended later-profile target; neither exists in V1.

| Screen | States that MUST exist |
|--------|------------------------|
| Encounter list/detail (clinician only) | loading; empty ("No visits recorded"); error with retry; denied (no clinical capability); version-conflict dialog; "not recorded" shown as unknown, never as none |
| Medication order / administration | order and administration on separate screens; refusal banners with typed reason; duplicate-dose warning; "check required" blocking state; offline = "online only", nothing saved locally |
| Emergency action | one-tap break-glass with required reason; clear "this app does not replace your emergency procedure" notice; outage banner with manual-procedure link |
| Screening, referral | protocol and unit pickers (no free dosage entry); "dispatch unconfirmed" and "follow-up pending" as separate chips |
| Clinic billing | item/currency/payer only; no clinical text anywhere in the finance UI |
| General learner profile / dashboards | no clinical fields; no empty placeholders that hint at a condition |

Accessibility: WCAG 2.2 AA, status not by colour alone, large touch targets for the later native surface, no gesture-only actions, long and multi-part names.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on every new table, `tenant_id` and leaf `organization_id` on each (school-scoped transactional data). Clinical content columns live in tables with a restricted read grant, not in general student or finance tables.

| Table (proposed) | Key columns and constraints |
|------------------|-----------------------------|
| `clinical_encounters` / `clinical_encounter_versions` | `learner_id`, `status`, version rows hold clinical content; unique `(tenant_id, intent_id)`; immutable versions |
| `clinical_medication_orders` / `_versions` | `learner_id`, `prescriber_id`, `safety_review_ref`, `version`; no dosage default |
| `clinical_medication_administrations` | `order_id`, `order_version`, `administered_by`, `checks jsonb`, unique `(order_id, intent_id)` and a safe-interval guard |
| `clinical_emergency_actions` | `actor_id`, `window_id`, `reason`, `disclosure_scope`, `review_state` |
| `clinical_screenings` | `protocol_id`, `protocol_version`, `unit`, `value`, `consent_ref`, `review_state` |
| `clinical_referrals` | `minimum_payload`, `recipient_ref`, `dispatch_state`, `followup_state` |
| `clinical_charges` | `encounter_id`, `item_id`, `currency`, `payer_ref`, minimum financial fields only |

Existing `clinic_visits` (diagnosis, treatment, prescription, referred_to, vitals, `deleted_at`) is migrated forward by an expand/contract sequence: backfill leaf `organization_id` through the student, move clinical columns into versioned encounters under the restricted grant, stop returning them from general reads, and keep history (soft delete only; no cascade). Never hand-edit generated Prisma/Supabase types.

---

## Security, Privacy & Offline

**Threats:** disclosure of diagnoses/medication reasons through general profiles, finance views, exports, logs or error bodies; wrong-patient or duplicate-dose records; order forged from a message or visit; cross-leaf access by a group-wide actor; break-glass abuse; replay of dispatch/billing effects; stale-version overwrite of an encounter.

**PII classes:** health data of minors (special class), identity, consent/assent references, payer identity. Logs and telemetry carry none of the clinical content (INV-SEC-005).

**Audit events (atomic, redacted):** encounter created/corrected, order recorded/superseded, administration recorded/refused, emergency action, screening held/recorded, referral issued/updated/unconfirmed, charge created, every clinical read by a purpose capability, every break-glass use. A missing audit write blocks the mutation (BP-AUDIT-WRITE-001).

**Offline:** none in the draft profile. Current-state gap: the generic sync envelope already accepts `clinic_visits` writes from devices (see FR-009); until it is removed from the allowlist that path is an unapproved offline clinical write and is in scope for the release-gate proof. All clinical operations are online-only because administration and ordering must be checked against the current order/consent at commit; a queued administration could duplicate a dose. A later native profile may keep only an unsent local draft and must queue only allowlisted, key-bound operation records with explicit conflict and indeterminate states; the app remains supplemental to manual care at all times (CLAUDE.md rule 6).

---

## Non-Functional Requirements

Budgets are planning values; thresholds are versioned profile evidence measured on a current, obtainable low-end Android phone and constrained mobile network (CLAUDE.md rule 7).

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | Encounter/charge mutations <= 500 ms; order and administration <= 600 ms (include order-version and safe-interval check); list reads <= 300 ms at `limit=100`. |
| Portal / phone | Lazy-loaded clinical routes; no clinical data in the shared app shell or service-worker caches; usable on 2-3 GB RAM Android over 3G-class latency for the later native surface. |
| Scale | Planning ceiling per school: 1,500 learners, 30,000 encounters/year, 60,000 administrations/year; indexes on `(tenant_id, organization_id, learner_id, created_at)`. |
| Concurrency | Encounter correction by `base_version`; administration unique per `(order_id, intent_id)` plus safe-interval guard serialized in the database (INV-CONC-001). |
| Availability / RPO / RTO | Online-only; acknowledged commits are durable in the primary database (a durability statement, not a platform RPO); outage never blocks manual emergency care (the app is explicitly supplemental). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English-only UI in the draft profile; units and protocol labels come from the approved protocol version, not from a locale default; dates in school timezone resolved once. |
| Accessibility | WCAG 2.2 AA; medication and allergy states never conveyed by colour alone. |
| Retention | Clinical retention periods are professional/legal values from the legal matrix (LB-08); none assumed. Corrected versions and refusals are retained as history. |

---

## Observability & Operations

- **Logs:** structured, redacted; operation id, intent id, outcome code, tenant/leaf hashes; no clinical content, names or free text.
- **Metrics:** operation counts and latency; refusal counters by typed reason (`WRONG_LEARNER`, `ORDER_VERSION_STALE`, `CHECK_MISSING`, `CONSENT_MISSING`, `UNIT_INVALID`, `PAYER_AUTHORITY_MISSING`); duplicate-dose refusals; break-glass uses; dispatch-unconfirmed referrals.
- **Traces:** spans for consent read, order-version read and safe-interval check.
- **Alerts / SLO impact:** page on any clinical field present in a general projection (invariant breach), on break-glass use without a review task, on audit-write failure and on administration refusals spiking; thresholds and runbook owner from OWNER-OPS-001, none invented.
- **Audit events:** as listed under Security; searchable by authorized audit search with purpose.
- **Runbook entries:** "wrong-patient record reported", "mis-disclosure of clinical detail" (stop access, contain, notify per LB-08 incident procedure), "manual emergency procedure during outage".
- **Support tooling:** read-only clinical timeline for one learner for authorized clinical purpose; support staff see operation metadata but never content.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Network loss during a mutation | client timeout | explicit "not confirmed", nothing queued | retry with same `intent_id`/key; original outcome returned (INV-CONC-006) |
| Lost response after commit | retry with same key | original result shown | idempotency record returns the committed `effect_id` |
| Duplicate administration / double click | unique key + safe-interval guard | one event; second refused | refusal audited; clinician reviews |
| Concurrent encounter correction | `base_version` mismatch | conflict dialog with both versions | author re-bases deliberately |
| Order superseded mid-flow | order-version read at commit | `ORDER_VERSION_STALE` | re-read current order |
| Consent/assent revoked mid-flow | commit-time consent read | operation denied | reviewed; new consent required |
| Referral dispatch outage | dispatch state | "dispatch unconfirmed" | durable outbox retries same effect; never auto-claims receipt (INV-CONC-014) |
| Billing effect indeterminate | effect state | obligation shown as pending | reconcile by `effect_id`; no duplicate charge |
| Capability revoked mid-flow | authorization snapshot (INV-AUTHZ-022) | denied on next call | no partial write |
| Audit write fails | atomic transaction | mutation fails closed | retry; no unaudited clinical write |
| Platform outage during emergency | health signal | outage banner | manual procedure is authoritative; records entered later are marked late-entered |
| Wrong-patient record reported | report/alert | record flagged, hidden from non-clinical views | correction version, review and audit; no deletion |

---

## Rollout, Migration & Feature Flags

- **Gating:** none of the eight rows is enabled in FIRST_SCHOOL_PORTAL_V1; each operation is gated by an ADR-007 profile entry. The legacy `/clinic-visits` routes are placed behind the same gate before any real learner data exists. Profile entry is the kill switch.
- **Migration order (expand / contract):** (1) add `organization_id` to `clinic_visits` and backfill through the student, failing closed on ambiguity; (2) add the versioned clinical tables with a restricted read grant and RLS; (3) dual-write encounters, then move clinical columns and stop returning them from general reads; (4) replace `CLINIC_ROLES` with capability checks and drop the `PRINCIPAL` full-history read; (5) contract: remove legacy columns after verification. Every step additive first and reversible; history never cascade-deleted.
- **Import from existing systems:** none in scope; any import of paper or legacy clinical records needs its own spec, consent basis and restartable batch.
- **Flags:** profile membership only.
- **Rollback:** disable the operation in the profile; keep tables and history; reconcile by `intent_id`/`effect_id`, never re-create.

---

## Dependencies, Risks & Open Questions

| Item | Type | Mitigation / owner |
|------|------|--------------------|
| Clinical authority, safety checks and protocol content are professional inputs not yet supplied | open question | school clinical lead via LB-07; due before any profile enabling the family |
| Lawful basis, consent/assent and retention for children's health data | open question | counsel via LB-08; due before real data |
| Legacy `clinic_visits` rows hold diagnoses already readable by `PRINCIPAL` | risk | gate routes now; migration plan above; inventory before real data |
| `health`, `medical-records`, `immunizations` modules and portal pages are outside this feature's write paths | risk | sweep for the same disclosure rule as a follow-up graph item; do not claim coverage |
| Consent and custody facts are not yet verified inputs (BPA-IDENTITY-RELATIONSHIPS) | upstream dependency | typed interface with contract-test fakes; family stays disabled |
| Native nurse surface needs a native release profile and offline custody design | dependency | out of scope here (BPA-NATIVE-OFFLINE-JOURNEYS, BPA-NATIVE-SESSION-CUSTODY) |
| Generic sync envelope (`/sync/:table`, `/sync/record/:table`) writes `clinic_visits` clinical columns from device payloads (`sync-clinic.runner.ts`) | risk | FR-009/SC-005: deny now through the release gate and remove `clinic_visits` from `ALLOWED_SYNC_TABLES`; the replacement allowlist is owned by Feature 57; the sync files are outside this feature's declared write paths, so the removal is recorded as a Feature 57 obligation, not claimed here |
| OPEN: declared D3-D5 write paths list only the existing `backend/src/clinic-visits` files plus the D2/D5 specs; none lists `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json`, `packages/*`, new `clinical-*` controller/service/helper files or `backend/src/sync/*`, yet this spec requires versioned tables, a restricted grant, new routes and regenerated clients | open question | owner: engineering lead (write-path reconciliation through the task catalogue, same mechanism as [Feature 15](feature-15-durable-process.md) C1); due before D3 starts. Recommended default: add those paths to D3/D4. Until reconciled, anchors in the declared files are placement, not evidence that the prototype satisfies a criterion, and no D3 state may be reported VERIFIED |
| Do clinical charges flow through the finance collection feature or a separate ledger? | open question | owner: product owner with BPA-FINANCE-COLLECTION; default through finance obligations with minimum fields |
| Does emergency action have a statutory notification duty in the school's country? | open question | owner: counsel (LB-08); the software never reports automatically (Blueprint 12.7) |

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
- **LB-07-SCHOOL-FACTS** (OWNER-ONLY). School decisions for which the specs deliberately state no default: whether restorative practice is offered (60 Q5), maximum attempts per assignment and whether redo is a separate operation (64 Q3), disposal accounting treatment (58 Q4), clinical authority and protocol content (07), emergency authority holders and templates (09). **Decided value:** Not decided here: each is a fact the school's competent authority supplies through the LB-07 questionnaire (sent within one working day of the school being named, latest 2026-10-26). Until supplied the dependent capability does not exist. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-07-1** (DECIDED). Do clinical charges flow through finance collection or a separate ledger (07)? **Decided value:** Through the finance collection obligations with minimum fields (no diagnosis or clinical detail on the obligation).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Anchor counts come from the Test Coverage Map: D1 8 `SPEC-CASE requirement-trace`; D2 8; D3 8; D4 8; D5 8 (one anchor per `ac_map` entry per task; no AC is closed by another task's evidence).

| Layer | Scope for this feature | Runner / gate |
|---|---|---|
| Unit | Scope helper (learner leaf resolution), DTO bounds (no free dosage field), pure order/administration checks (learner match, order version, required checks, safe interval), projection allow-lists, idempotency-key binding (Jest in `backend/src/clinic-visits/**` and the D2 policy-helper spec). | Jest (backend), Vitest (portal), `flutter test` (only where a Dart anchor exists) |
| Integration (real PostgreSQL) | Real PostgreSQL: restricted read grant on clinical tables, unique `(order_id, intent_id)` and safe-interval guard, immutable version tables, two-tenant and sibling-leaf isolation, audit row in the same transaction, general-projection queries never select clinical columns. | canonical backend verification in Docker (`node scripts/canonical-backend-verification.mjs run` then `check`) |
| Contract (OpenAPI / generated clients) | OpenAPI documents typed errors (`WRONG_LEARNER`, `ORDER_VERSION_STALE`, `CHECK_MISSING`, `CONSENT_MISSING`, `UNIT_INVALID`, `PAYER_AUTHORITY_MISSING`); generated clients refreshed; response schemas for general projections contain no clinical property (a schema-level assertion). | `pnpm --filter backend swagger:export`; gates [25]-[27] (OpenAPI freshness, deterministic export, Dart SDK match); TypeScript projection typecheck gate [23] |
| End-to-end (Playwright) | None required in the draft profile (operations disabled; portal clinic pages are outside this feature's write paths); a Playwright journey is added when a profile enables a clinical operation. | Playwright chromium against a fresh production build, gate [32] |
| Device (Flutter integration) | None: no native surface in the draft profile; the nurse native surface needs its own Dart anchors and offline custody design. | `flutter test` / integration_test; gate [40] and [58] when a Dart anchor exists |
| Load / performance | Order/administration p95 <= 600 ms at 20 concurrent nurses; duplicate-dose guard holds under 50 concurrent identical intents (exactly one event). | measured against the profile budgets (CLAUDE.md rule 7), thresholds are profile evidence |
| Security (authz / IDOR / isolation negative) | IDOR across tenants/leaves; `PRINCIPAL`/`ADMIN` rank-only denied clinical read; non-clinical staff on learner profile, finance and report views; wrong-patient and stale-order cases; break-glass window expiry; log/response scan for diagnoses and medication names. | Jest negative suites with two tenants and two sibling leaves; semgrep ratchet gate [8]; gate [37] (role rank is never authorization) |

Anchor files (all new test names; an existing test is never reused as an anchor):

| File | Runner | Anchors by task | Status |
|---|---|---|---|
| `backend/src/common/graph-clinical-policy-helper.spec.ts` | jest | D2: 8 | declared write path |
| `backend/src/clinic-visits/clinic-visit-organization-scope.helper.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/clinic-visits/clinic-visits.service.spec.ts` | jest | D3: 4 | declared write path |
| `backend/src/clinic-visits/clinic-visits.helpers.spec.ts` | jest | D3: 2 | declared write path |
| `backend/src/clinic-visits/dto/create-clinic-visit.dto.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/clinic-visits/clinic-visits.controller.spec.ts` | jest | D4: 8 | declared write path |
| `backend/src/common/graph-clinical-acceptance.spec.ts` | jest | D5: 8 | declared write path |

**Coverage and mutation expectation.** Mutation proof: add a clinical field to a general projection, ignore the order version, drop the duplicate-dose guard and drop the commit-time consent read; each must make its D3 and D5 anchor fail, then restore and watch them pass. Backend coverage gate stays 99/99/99/81 (lines/statements/functions/branches); a test that cannot fail does not count (gates [11], [34], [34b] reject assertion-free and vacuous specs; gate [44] requires a behavioural proof for an invokable subject).

**Static and structural gates that must pass:** backend lint and the `tsc` build (ts-jest is transpile-only, so type errors are not caught by unit tests; gate [6]); god-file caps (gates [1]-[4]: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200 - extract to `-helper.ts`/`-guard.ts`); no unbounded `findMany` (gate [5]); DTO runtime validation and column bounds (gates [42], [46], [54]); only applied-schema dependencies (gates [43], [52]); schema changes only via migrations (gate [55]); money and calendar semgrep rules (gates [8], [38]); spec-clause gate [41]. Run the whole mirror with `bash scripts/ci-local-gates.sh` before any claim of done.

**Canonical backend battery.** Check `docker info` first (a dead daemon gives an empty-log false green), then run the canonical backend verification and, immediately before reporting, its `check`; the receipt binds PASS to the exact HEAD and tracked/untracked backend inputs. Run the relevant section of `docs/audit/VERIFICATION.md` before marking any register entry closed.

---

## DevSecOps & Supply Chain

**STRIDE per operation group.** Rows below are the threats this feature adds beyond the platform baseline (SECURITY_SPEC, ADR-005 session boundary, ADR-006 scope).

| Operation group | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Encounter | Staff impersonating a clinician | Editing a prior encounter in place | Clinician denies a recorded visit | Diagnosis leaks to the general profile or a log | Mass listing of visits | Principal rank treated as clinical read |
| Medication order / administration | Forged prescriber identity; nurse recording as someone else | Altered dose or order version after review | Nurse denies an administration | Medication reason visible to finance or teachers | Replay storm creating duplicate doses | Nurse visit or parent message used as an order |
| Emergency action | Fake emergency actor claims break-glass | Back-dated action to hide delay | Actor denies using break-glass | Disclosure beyond the minimum | Alert flood masking a real emergency | Break-glass reused after the window |
| Screening, referral, billing | Referral recipient impersonation | Altered protocol version or units | Referral claimed as received | Whole record sent in a referral; reason shown to finance | Repeated dispatch retries | Billing capability reading clinical text |

**OWASP mapping (API Security Top 10 2023 and ASVS 4.0).**

| Item | How this feature addresses it |
|---|---|
| API1 Broken object level authorization | Learner resolved to its canonical school before any read/write; foreign ids answer the same not-found body. |
| API3 Broken object property level authorization | Clinical properties exist only in clinical DTOs behind clinical capabilities; general and finance DTOs are allow-listed. |
| API4 Unrestricted resource consumption | Lists capped at 100; per-actor buckets on order, administration and emergency routes. |
| API5 Broken function level authorization | One capability per operation; no role-rank authority (gate [37]); break-glass is a time-boxed capability. |
| API6 Unrestricted access to sensitive business flows | Administration and emergency flows are idempotent, audited and rate-limited. |
| ASVS V4 / V8 / V13 | Data-layer access control, special-category data handling for minors, schema validation with runtime DTOs. |

**SAST / DAST / semgrep.** Rules touched or relied on in `.claude/semgrep/brightpath-invariants.yml`: `brightpath-tenant-scope-on-service-id-lookups`, `brightpath-tenant-scope-on-skiproles-lookups`, `brightpath-no-success-false-200-in-controllers`, `brightpath-no-unguarded-console-log`, `brightpath-no-unlocked-count-then-cascade-delete`, `brightpath-no-money-arithmetic-after-display-conversion` (clinic charges, if money is computed). The finding count may never exceed `.semgrep-baseline` (gate [8]); new invariants are added as rules there, not as one-off scripts. DAST: authorized active scans only against an allowlisted non-production origin (INV-SEC-019).

**Secrets and keys.** No secret, token or provider credential in code, tests, fixtures, logs or migrations (INV-SEC-001, gate [16]); test data is synthetic; any new configuration is read from the environment through the validated config module, and rotation follows OWNER-OPS-001 / OPS-KEYS-001. Referral dispatch credentials (if a later profile adds a provider) belong to the provider-custody feature; none is introduced here.

**Dependencies and supply chain.** No new runtime dependency is introduced; any addition needs a licence check (INV-SEC-016), a pinned lockfile entry, CVE policy review, and appears in the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) / signed-release impact assessment of the release-trust work (ADR-007). Generated clients (`backend/openapi.json`, `packages/shared`, `packages/dart-sdk`) are regenerated only through the pinned scripts and never hand-edited.

**Least privilege.** The backend uses `service_role` and bypasses RLS, so least privilege is enforced in code: capability + tenant + school-leaf + resource predicates on every query, no caller-selected scope, no role-rank authority. Clinical tables get a restricted read grant for the backend role only; no direct client grant; general read paths use views/DTOs that exclude clinical columns.

---

## Code Quality & Consistency

**Layering.** controller (thin: DTO binding, guards, capability decorator, Swagger) -> service (use case, transaction, idempotency, audit) -> helper/guard files (`-helper.ts`, `-guard.ts`, uncapped) -> Prisma with explicit `tenant_id` and school-leaf predicates. DTOs use class-validator with bounds that fit the columns they write (gate [42]) and every input binding is a runtime-validated class (gates [46], [54]). Errors use the shared error envelope and registered error codes (INV-TRUTH-009: a failed mutation has a visible outcome; no `success:false` with HTTP 200).

**Existing modules to reuse (extend, do not duplicate):**

- `backend/src/clinic-visits/clinic-visit-organization-scope.helper.ts` (learner-to-school resolution; generalise into the clinical scope helper)
- `clinic-visits-controller.helper.ts`, `clinic-visits-list.helper.ts`, `clinic-visits-statistics.helper.ts` (list/statistics helpers - statistics must stay clinical-content-free aggregates)
- `clinic-visits.service.ts` soft-delete pattern (`deleted_at`) for history retention
- `backend/src/common/dto/pagination.dto.ts` (cursor lists capped at 100)
- Existing `consents` module as the source of consent facts (read-only interface)

**Declared write-path footprint of the D3 task** (from `PRODUCT_DEVELOPMENT_TASKS.json`; nothing outside these paths may change until the OPEN write-path reconciliation in Dependencies, Risks & Open Questions adds the migration, schema, OpenAPI, generated-client and new clinical module paths this spec requires): `backend/src/clinic-visits/` (8 files); `backend/src/clinic-visits/dto/` (3 files).

**New code to add:**

- `backend/src/common/graph-clinical-policy-helper.ts` (D2): pure decision functions for order/administration/consent/break-glass, no I/O
- Clinical capability constants and a restricted-projection mapper (allow-list per audience)
- Typed error classes and registered error codes for each refusal reason
- Migration-backed versioned tables and a read-only view for finance with minimum fields

**Naming and consistency.** Files are kebab-case with role suffixes (`*.controller.ts`, `*.service.ts`, `*-helper.ts`, `*.dto.ts`, `*.spec.ts`); DTO class names end in `Dto`; operation vocabulary is `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id` (never a bare `operation_id`); dates are school-calendar days resolved once from the tenant timezone; money (where present) is exact minor units. Web code uses MUI `sx`/`styled()` only (gate [49]); the portal uses `@brightpath/shared/api` and never calls Supabase for business data. Generated code (`backend/openapi.json`, `packages/*` generated files, `apps/portal/src/integrations/supabase/*`, `supabase/config.toml`) is never hand-edited.

- The existing `PRINCIPAL` full-history read in `clinic-visits.controller.ts` is removed unless a configured purpose projection grants it.

---

## UX Content, Design System & Accessibility

**Design system.** Web: MUI v7 components with `sx`/`styled()` and the portal theme tokens (spacing, palette, typography); no Tailwind in new web code. Native (later profile only): Flutter Material 3 / Cupertino, no WebView. Information architecture follows `docs/architecture/ROUTE_CLASSIFICATION.md`. Clinical screens sit in a dedicated area reachable only with a clinical capability; they never appear in the general learner profile, finance or reports navigation.

**Copy and microcopy.** Plain language, one idea per message, every error says what happened and what to do next, no blame, no internal codes in the visible text (codes appear only as a support reference). Registered messages for this feature:

| Situation | User-facing copy (English, draft profile) |
|---|---|
| Administration refused: wrong learner | This doesn't match the learner on the order. Check the name and try again. |
| Administration refused: order changed | The order changed since you opened it. Open the current order and check it before recording. |
| Administration refused: check missing | A required safety check isn't complete. Finish it before recording this dose. |
| Duplicate dose | A dose for this order was already recorded in this period. It was not recorded again. |
| No record | Not recorded. This does not mean no treatment was given. |
| Emergency reminder | This app does not replace your emergency procedure. Follow your school's emergency plan first. |
| Referral status | Sent, not confirmed. The recipient has not acknowledged yet. |
| Online only | You're offline. Nothing was saved. Reconnect and try again. |

**Localisation and RTL readiness.** The draft profile is English-only (OWNER-UX-001); all strings live in message catalogues keyed by id so later locales add translations without code changes; layouts use logical properties (`margin-inline`, `padding-inline`) so right-to-left scripts do not need a redesign; names, dates and numbers use locale-aware formatters with the school timezone; no string concatenation of sentence fragments. No language availability is claimed by this file.

**Responsive and low-bandwidth behaviour.** Lists are cursor-paged at <= 100 rows with text only, no attachment fetch, lazy chunk; every submit is single-flight and a lost response shows "not confirmed" with a safe retry that replays the same intent.

**WCAG 2.2 AA checks and how they are tested.**

- Medication and allergy states are text plus icon, never colour alone; blocking checks are announced with an explanation.
- Order and administration forms use pickers for units and protocols; no free-text dosage field exists.
- Keyboard-only walkthrough, visible focus, no focus traps in dialogs, logical tab order, target size >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), contrast >= 4.5:1 text and 3:1 UI, status never by colour alone, labels and error text programmatically associated, live regions for async outcomes; verified by Vitest + Testing Library role/label queries, an axe pass in the existing Playwright accessibility spec pattern (`apps/portal/e2e/accessibility.spec.ts`), and a manual screen-reader pass recorded as profile evidence (BP-GLOBAL-AC-008).

---

## Compliance & Data Governance

**Data classes and minimisation.** Collect only what the operation needs; a field absent from the approved data inventory is not collected (FIRST_SCHOOL_PORTAL_V1 section 5 lists what V1 does not collect).

| Data class | Fields | Lawful basis / consent | Retention and deletion | Subject access / export |
|---|---|---|---|---|
| Health data of a minor (special class) | encounter content, order, administration, screening, referral | Professional duty and lawful basis from counsel (LB-08); consent/assent per matrix | Counsel-set professional retention; history retained, never cascade-deleted | Through the school as controller; clinical audience only |
| Identity and relationship | learner id, prescriber, administering staff, payer reference | School purpose / contract | Retained with the record | Through the school |
| Financial minimum | item, currency, amount, payer reference | Contract / school fees policy | Per finance retention | Through the school; no clinical text |
| Audit facts | actor, capability, scope, outcome, reference ids | Legitimate interest / legal duty | Counsel-set audit retention | Authorized audit search |

**Lawful basis and consent.** Set by the legal and data-class matrix of the school's jurisdiction (LB-08, SECURITY_SPEC section 3); no basis, period or deadline is invented here and no real learner or staff data enters any environment, staging included, until the matrix exists. The school is the controller and BrightPath acts on its written instruction.

**Retention and deletion.** Periods are counsel-set planning values; history is retained by design (no cascading deletes of academic, financial, safeguarding or audit history); deletion periods must exceed the longest backup age-out or the procedure must purge backups on request (LB-08-RIGHTS-INCIDENT).

**Subject access, correction, restriction, erasure.** Handled manually through the school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled), performed through an enabled product operation where one exists and otherwise by holding the record restricted; this is a planning assumption until counsel accepts it, not a legal conclusion.

**Cross-border transfer and processors.** Hosting regions and the subprocessor list are chosen once under LB-08-SUBPROCESSORS after counsel's transfer analysis; this feature adds no new processor.

**Audit trail.** Every protected mutation writes a required, redacted audit fact atomically with the effect (BP-AUDIT-WRITE-001); audit search is authorized and scope-limited (BP-AUDIT-SEARCH-001); audit retention is a counsel-set value.

- Children's health data is the most sensitive class in the platform; in-country storage or registration rules may apply and are an explicit counsel showstopper question (LB-08 item 1) before any real data.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every controller and DTO (`@ApiOperation`, `@ApiResponse` for each typed error); `backend/openapi.json` regenerated with `pnpm --filter backend swagger:export`; generated clients refreshed through the pinned scripts; operation entries carry the `catalogue_operation_id` once LB-09 assigns it.
- Clinician guide: encounter, order, administration, screening, referral; what the system will refuse and why.
- Runbooks: wrong-patient record, mis-disclosure, manual emergency procedure during outage.
- Admin note: clinical operations are disabled under FIRST_SCHOOL_PORTAL_V1; what enabling them requires (clinical authority policy, legal matrix, profile).
- Training material: one-page card on order vs administration vs "not recorded".
- **Release notes and living references:** release note entry stating the enabled/disabled state under the active release profile (never an availability claim beyond the profile); `docs/architecture/RBAC.md` and the route/operation inventory updated when capabilities or routes change; register cells changed only through the governed rebind.
- **Support routes:** the school administrator contacts the BrightPath operator through the controlled-release support channel defined with OWNER-OPS-001; operator runbooks above are the escalation path; support staff see operation metadata, never protected content.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature are the department row `BP-DEPT-HEALTH-001` (section 5, L1420) and the family boundary bullet "Health: emergency action, encounter, medication order/administration, screening, referral and billing are distinct..." (section 5.2, L1460-1463), reconciled as BP-CAND-0163. Both spans are NORMATIVE and ACCEPTED; canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically approved. Consistent statements elsewhere: section 2.4 (L428-436) and section 4 data partitioning (L1716-1722) say health is a separate aggregate with no broadly returned full learner profile; section 12.7 (L2722-2728) says health has independent safeguarding/privacy gates and software never combines sensitive domains into risk labels.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirements in this feature |
|---|---|---|---|---|
| BP-CAND-0163 | Clinical care separates encounter, medication and emergency authority. | BP-SPAN-0263 (BLUEPRINT.md L1420-1421, 5. Candidate Department Outcomes); BP-SPAN-0275 (BLUEPRINT.md L1460-1463, 5.2 Family-specific safety boundaries) | ACCEPTED | `BP-CLINICAL-CARE-BOUNDARY-001`, `BP-HEALTH-BILLING-001`, `BP-HEALTH-EMERGENCY-ACTION-001`, `BP-HEALTH-ENCOUNTER-001`, `BP-HEALTH-MEDICATION-ADMINISTER-001`, `BP-HEALTH-MEDICATION-ORDER-001`, `BP-HEALTH-REFERRAL-001`, `BP-HEALTH-SCREENING-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Blueprint 5.2: a general learner profile never exposes diagnosis, medication reason, insurance or clinical free text. | Live code: `clinic_visits` stores diagnosis, treatment and prescription in one row; `GET /clinic-visits/student/:studentId` returns the full history to `ADMIN`, `NURSE` and `PRINCIPAL`. | Target: versioned clinical tables under a restricted grant; principal/administrator rank grants no clinical read; only purpose-limited projections. Until migrated the legacy routes are release-gated. | RESOLVED (design); implementation pending D3 |
| 2 | Blueprint section 5: health scope needs clinical authority, lawful basis, consent/assent, medication safety, break-glass and retention policy. | FIRST_SCHOOL_PORTAL_V1 section 5: health, disability and safeguarding data are "not collected in V1"; LB-04 planning default has no clinic. | The family ships disabled; no clinical policy value is invented by this spec. | RESOLVED (scope) / OPEN: LB-07 school policy, LB-08 legal matrix |
| 3 | CLAUDE.md surface table lists "Nurse clinic visits (when separately specified/enabled)" as Native App; ROUTE_CLASSIFICATION classes `/nurse/*` as APP. | FIRST_SCHOOL_PORTAL_V1 is portal-only (D3.6); the existing nurse portal pages are under `apps/portal/src/pages/health`, outside this feature's write paths. | No native surface and no new portal clinical screens are specified for V1; the later native surface is a separate profile decision. | OPEN: OWNER-UX-001 (surface) and a native release profile |
| 4 | Blueprint 5.2 treats billing as distinct from the encounter. | FIRST_SCHOOL_PORTAL_V1 lists finance operations with manual settlement only and no clinic charges. | Clinical billing creates an obligation through the finance collection feature using minimum fields; no payment provider is assumed. | OPEN: product owner with BPA-FINANCE-COLLECTION (see risks) |
| 5 | Blueprint 12.7: software does not automatically report to police or combine sensitive domains into risk labels. | Emergency action requirement allows recording a human-authorized action. | The emergency operation records a human action only; no automatic report, no risk score from health data. | RESOLVED |
| 6 | BP-CAND-0163 is shared by eight requirements, each owning one criterion. | PRODUCT_DEVELOPMENT_PLAN: each phase requires its own evidence and cannot close another phase. | One scenario per AC with its own anchor in every task. | RESOLVED |

---

## Acceptance Criteria (Gherkin)

### US-07.1 — Separate encounter, medication and emergency authority

#### Scenario: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason (`BP-CLINICAL-CARE-BOUNDARY-AC-001`, `BP-CLINICAL-CARE-BOUNDARY-001`)
*   **Given** a school with clinical records, a non-clinical staff member holding a general learner profile or clinic billing request, and a clinician
*   **When** the staff member reads the profile or billing request, or an order, an administration and an emergency action are recorded
*   **Then** a general learner profile and clinic billing request cannot reveal diagnosis/medication reason
*   **And** medication order and administration require distinct authorized versioned records with wrong-patient and duplicate-dose refusal

---

### US-07.2 — Record or correct a clinical encounter

#### Scenario: Encounter: a general learner profile cannot read diagnoses or clinical free text (`BP-HEALTH-ENCOUNTER-AC-001`, `BP-HEALTH-ENCOUNTER-001`)
*   **Given** a learner in the clinician's school leaf scope and a clinician holding the encounter capability under the lawful consent/assent policy
*   **When** the clinician records or corrects a clinical encounter
*   **Then** a general learner profile cannot read diagnoses or clinical free text
*   **And** duplicate visit creation and correction preserve one encounter identity and attributable history

---

### US-07.3 — Record a medication order

#### Scenario: Medication order: a nurse visit, parent message or prior administration cannot create an order (`BP-HEALTH-MEDICATION-ORDER-AC-001`, `BP-HEALTH-MEDICATION-ORDER-001`)
*   **Given** an authorized prescriber and the exact learner with reviewed safety inputs
*   **When** an order is recorded, or someone attempts to create one from a nurse visit, a parent message or a prior administration
*   **Then** a nurse visit, parent message or prior administration cannot create an order
*   **And** the exact learner, authorized prescriber, version and reviewed safety inputs are required without software inventing dosage

---

### US-07.4 — Record a medication administration

#### Scenario: Medication administration: an order is not administration (`BP-HEALTH-MEDICATION-ADMINISTER-AC-001`, `BP-HEALTH-MEDICATION-ADMINISTER-001`)
*   **Given** a current applicable medication order version and a nurse authorized to administer
*   **When** the nurse records an administration, replays it, or records it against the wrong learner, order or version
*   **Then** an order is not administration
*   **And** wrong learner/order/version, duplicate replay and missing required checks refuse the recorded event, while omitted capture is not proof treatment did not occur

---

### US-07.5 — Record an emergency care or support action

#### Scenario: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment (`BP-HEALTH-EMERGENCY-ACTION-AC-001`, `BP-HEALTH-EMERGENCY-ACTION-001`)
*   **Given** an emergency in progress, a current emergency or break-glass actor and an application alert
*   **When** the actor records an emergency care or support action
*   **Then** an app alert neither verifies safety nor authorizes a diagnosis/treatment
*   **And** current emergency/break-glass actor, reason and minimum disclosure are recorded and manual care remains usable during outage

---

### US-07.6 — Record a consented screening observation

#### Scenario: Screening: a screening result is not a diagnosis or automatic exclusion (`BP-HEALTH-SCREENING-AC-001`, `BP-HEALTH-SCREENING-001`)
*   **Given** a consented learner and a named approved screening protocol version
*   **When** the clinician records a screening observation
*   **Then** a screening result is not a diagnosis or automatic exclusion
*   **And** invalid units/protocol version and missing consent require review, with private professional access and corrected versions retained

---

### US-07.7 — Issue or update a minimum-data referral

#### Scenario: Referral: a referral cannot publish the whole health record, claim the external clinician received it or (`BP-HEALTH-REFERRAL-AC-001`, `BP-HEALTH-REFERRAL-001`)
*   **Given** a clinician with current professional authority and a recipient with current recipient authority
*   **When** the clinician issues or updates a clinical referral
*   **Then** a referral cannot publish the whole health record, claim the external clinician received it or grant unrelated care access
*   **And** dispatch outcome and professional follow-up remain distinct

---

### US-07.8 — Create a clinical-service obligation without exposing the reason

#### Scenario: Clinical billing: a health encounter cannot silently charge a payer (`BP-HEALTH-BILLING-AC-001`, `BP-HEALTH-BILLING-001`)
*   **Given** a completed encounter and a finance preparer with an approved item, currency and payer authority
*   **When** the preparer creates a financial obligation from a clinical service
*   **Then** a health encounter cannot silently charge a payer
*   **And** approved item/currency/payer authority and minimum financial fields are required, and billing state never proves clinical outcome

---

---

## Test Coverage Map

One row per `ac_map` entry of every graph task (anchors are mirrored in `features/anchors/BPA-CLINICAL.json`). `SPEC-CASE requirement-trace` is the only anchor kind allowed for the D1 specification task. Every D2-D5 anchor names a new test case that proves the whole criterion; the existing specs in the declared files cover legacy behaviour and, at most, fragments of a criterion, so none is reused as an anchor. Test name convention: `describe("<FID> <Dn>")` + `it("<AC id>: <scenario title>")`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason | D1 | `BP-CLINICAL-CARE-BOUNDARY-001` | `BP-CLINICAL-CARE-BOUNDARY-AC-001` | `SPEC-CASE requirement-trace` |
| Clinical billing: a health encounter cannot silently charge a payer | D1 | `BP-HEALTH-BILLING-001` | `BP-HEALTH-BILLING-AC-001` | `SPEC-CASE requirement-trace` |
| Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment | D1 | `BP-HEALTH-EMERGENCY-ACTION-001` | `BP-HEALTH-EMERGENCY-ACTION-AC-001` | `SPEC-CASE requirement-trace` |
| Encounter: a general learner profile cannot read diagnoses or clinical free text | D1 | `BP-HEALTH-ENCOUNTER-001` | `BP-HEALTH-ENCOUNTER-AC-001` | `SPEC-CASE requirement-trace` |
| Medication administration: an order is not administration | D1 | `BP-HEALTH-MEDICATION-ADMINISTER-001` | `BP-HEALTH-MEDICATION-ADMINISTER-AC-001` | `SPEC-CASE requirement-trace` |
| Medication order: a nurse visit, parent message or prior administration cannot create an order | D1 | `BP-HEALTH-MEDICATION-ORDER-001` | `BP-HEALTH-MEDICATION-ORDER-AC-001` | `SPEC-CASE requirement-trace` |
| Referral: a referral cannot publish the whole health record, claim the external clinician received it or | D1 | `BP-HEALTH-REFERRAL-001` | `BP-HEALTH-REFERRAL-AC-001` | `SPEC-CASE requirement-trace` |
| Screening: a screening result is not a diagnosis or automatic exclusion | D1 | `BP-HEALTH-SCREENING-001` | `BP-HEALTH-SCREENING-AC-001` | `SPEC-CASE requirement-trace` |
| Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason | D2 | `BP-CLINICAL-CARE-BOUNDARY-001` | `BP-CLINICAL-CARE-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-clinical-policy-helper.spec.ts::BPA-CLINICAL D2 BP-CLINICAL-CARE-BOUNDARY-AC-001: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason` |
| Clinical billing: a health encounter cannot silently charge a payer | D2 | `BP-HEALTH-BILLING-001` | `BP-HEALTH-BILLING-AC-001` | `JEST-CASE backend/src/common/graph-clinical-policy-helper.spec.ts::BPA-CLINICAL D2 BP-HEALTH-BILLING-AC-001: Clinical billing: a health encounter cannot silently charge a payer` |
| Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment | D2 | `BP-HEALTH-EMERGENCY-ACTION-001` | `BP-HEALTH-EMERGENCY-ACTION-AC-001` | `JEST-CASE backend/src/common/graph-clinical-policy-helper.spec.ts::BPA-CLINICAL D2 BP-HEALTH-EMERGENCY-ACTION-AC-001: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment` |
| Encounter: a general learner profile cannot read diagnoses or clinical free text | D2 | `BP-HEALTH-ENCOUNTER-001` | `BP-HEALTH-ENCOUNTER-AC-001` | `JEST-CASE backend/src/common/graph-clinical-policy-helper.spec.ts::BPA-CLINICAL D2 BP-HEALTH-ENCOUNTER-AC-001: Encounter: a general learner profile cannot read diagnoses or clinical free text` |
| Medication administration: an order is not administration | D2 | `BP-HEALTH-MEDICATION-ADMINISTER-001` | `BP-HEALTH-MEDICATION-ADMINISTER-AC-001` | `JEST-CASE backend/src/common/graph-clinical-policy-helper.spec.ts::BPA-CLINICAL D2 BP-HEALTH-MEDICATION-ADMINISTER-AC-001: Medication administration: an order is not administration` |
| Medication order: a nurse visit, parent message or prior administration cannot create an order | D2 | `BP-HEALTH-MEDICATION-ORDER-001` | `BP-HEALTH-MEDICATION-ORDER-AC-001` | `JEST-CASE backend/src/common/graph-clinical-policy-helper.spec.ts::BPA-CLINICAL D2 BP-HEALTH-MEDICATION-ORDER-AC-001: Medication order: a nurse visit, parent message or prior administration cannot create an order` |
| Referral: a referral cannot publish the whole health record, claim the external clinician received it or | D2 | `BP-HEALTH-REFERRAL-001` | `BP-HEALTH-REFERRAL-AC-001` | `JEST-CASE backend/src/common/graph-clinical-policy-helper.spec.ts::BPA-CLINICAL D2 BP-HEALTH-REFERRAL-AC-001: Referral: a referral cannot publish the whole health record, claim the external clinician received it or` |
| Screening: a screening result is not a diagnosis or automatic exclusion | D2 | `BP-HEALTH-SCREENING-001` | `BP-HEALTH-SCREENING-AC-001` | `JEST-CASE backend/src/common/graph-clinical-policy-helper.spec.ts::BPA-CLINICAL D2 BP-HEALTH-SCREENING-AC-001: Screening: a screening result is not a diagnosis or automatic exclusion` |
| Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason | D3 | `BP-CLINICAL-CARE-BOUNDARY-001` | `BP-CLINICAL-CARE-BOUNDARY-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visit-organization-scope.helper.spec.ts::BPA-CLINICAL D3 BP-CLINICAL-CARE-BOUNDARY-AC-001: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason` |
| Clinical billing: a health encounter cannot silently charge a payer | D3 | `BP-HEALTH-BILLING-001` | `BP-HEALTH-BILLING-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.service.spec.ts::BPA-CLINICAL D3 BP-HEALTH-BILLING-AC-001: Clinical billing: a health encounter cannot silently charge a payer` |
| Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment | D3 | `BP-HEALTH-EMERGENCY-ACTION-001` | `BP-HEALTH-EMERGENCY-ACTION-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.service.spec.ts::BPA-CLINICAL D3 BP-HEALTH-EMERGENCY-ACTION-AC-001: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment` |
| Encounter: a general learner profile cannot read diagnoses or clinical free text | D3 | `BP-HEALTH-ENCOUNTER-001` | `BP-HEALTH-ENCOUNTER-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.service.spec.ts::BPA-CLINICAL D3 BP-HEALTH-ENCOUNTER-AC-001: Encounter: a general learner profile cannot read diagnoses or clinical free text` |
| Medication administration: an order is not administration | D3 | `BP-HEALTH-MEDICATION-ADMINISTER-001` | `BP-HEALTH-MEDICATION-ADMINISTER-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.helpers.spec.ts::BPA-CLINICAL D3 BP-HEALTH-MEDICATION-ADMINISTER-AC-001: Medication administration: an order is not administration` |
| Medication order: a nurse visit, parent message or prior administration cannot create an order | D3 | `BP-HEALTH-MEDICATION-ORDER-001` | `BP-HEALTH-MEDICATION-ORDER-AC-001` | `JEST-CASE backend/src/clinic-visits/dto/create-clinic-visit.dto.spec.ts::BPA-CLINICAL D3 BP-HEALTH-MEDICATION-ORDER-AC-001: Medication order: a nurse visit, parent message or prior administration cannot create an order` |
| Referral: a referral cannot publish the whole health record, claim the external clinician received it or | D3 | `BP-HEALTH-REFERRAL-001` | `BP-HEALTH-REFERRAL-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.service.spec.ts::BPA-CLINICAL D3 BP-HEALTH-REFERRAL-AC-001: Referral: a referral cannot publish the whole health record, claim the external clinician received it or` |
| Screening: a screening result is not a diagnosis or automatic exclusion | D3 | `BP-HEALTH-SCREENING-001` | `BP-HEALTH-SCREENING-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.helpers.spec.ts::BPA-CLINICAL D3 BP-HEALTH-SCREENING-AC-001: Screening: a screening result is not a diagnosis or automatic exclusion` |
| Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason | D4 | `BP-CLINICAL-CARE-BOUNDARY-001` | `BP-CLINICAL-CARE-BOUNDARY-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.controller.spec.ts::BPA-CLINICAL D4 BP-CLINICAL-CARE-BOUNDARY-AC-001: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason` |
| Clinical billing: a health encounter cannot silently charge a payer | D4 | `BP-HEALTH-BILLING-001` | `BP-HEALTH-BILLING-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.controller.spec.ts::BPA-CLINICAL D4 BP-HEALTH-BILLING-AC-001: Clinical billing: a health encounter cannot silently charge a payer` |
| Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment | D4 | `BP-HEALTH-EMERGENCY-ACTION-001` | `BP-HEALTH-EMERGENCY-ACTION-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.controller.spec.ts::BPA-CLINICAL D4 BP-HEALTH-EMERGENCY-ACTION-AC-001: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment` |
| Encounter: a general learner profile cannot read diagnoses or clinical free text | D4 | `BP-HEALTH-ENCOUNTER-001` | `BP-HEALTH-ENCOUNTER-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.controller.spec.ts::BPA-CLINICAL D4 BP-HEALTH-ENCOUNTER-AC-001: Encounter: a general learner profile cannot read diagnoses or clinical free text` |
| Medication administration: an order is not administration | D4 | `BP-HEALTH-MEDICATION-ADMINISTER-001` | `BP-HEALTH-MEDICATION-ADMINISTER-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.controller.spec.ts::BPA-CLINICAL D4 BP-HEALTH-MEDICATION-ADMINISTER-AC-001: Medication administration: an order is not administration` |
| Medication order: a nurse visit, parent message or prior administration cannot create an order | D4 | `BP-HEALTH-MEDICATION-ORDER-001` | `BP-HEALTH-MEDICATION-ORDER-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.controller.spec.ts::BPA-CLINICAL D4 BP-HEALTH-MEDICATION-ORDER-AC-001: Medication order: a nurse visit, parent message or prior administration cannot create an order` |
| Referral: a referral cannot publish the whole health record, claim the external clinician received it or | D4 | `BP-HEALTH-REFERRAL-001` | `BP-HEALTH-REFERRAL-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.controller.spec.ts::BPA-CLINICAL D4 BP-HEALTH-REFERRAL-AC-001: Referral: a referral cannot publish the whole health record, claim the external clinician received it or` |
| Screening: a screening result is not a diagnosis or automatic exclusion | D4 | `BP-HEALTH-SCREENING-001` | `BP-HEALTH-SCREENING-AC-001` | `JEST-CASE backend/src/clinic-visits/clinic-visits.controller.spec.ts::BPA-CLINICAL D4 BP-HEALTH-SCREENING-AC-001: Screening: a screening result is not a diagnosis or automatic exclusion` |
| Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason | D5 | `BP-CLINICAL-CARE-BOUNDARY-001` | `BP-CLINICAL-CARE-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-clinical-acceptance.spec.ts::BPA-CLINICAL D5 BP-CLINICAL-CARE-BOUNDARY-AC-001: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason` |
| Clinical billing: a health encounter cannot silently charge a payer | D5 | `BP-HEALTH-BILLING-001` | `BP-HEALTH-BILLING-AC-001` | `JEST-CASE backend/src/common/graph-clinical-acceptance.spec.ts::BPA-CLINICAL D5 BP-HEALTH-BILLING-AC-001: Clinical billing: a health encounter cannot silently charge a payer` |
| Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment | D5 | `BP-HEALTH-EMERGENCY-ACTION-001` | `BP-HEALTH-EMERGENCY-ACTION-AC-001` | `JEST-CASE backend/src/common/graph-clinical-acceptance.spec.ts::BPA-CLINICAL D5 BP-HEALTH-EMERGENCY-ACTION-AC-001: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment` |
| Encounter: a general learner profile cannot read diagnoses or clinical free text | D5 | `BP-HEALTH-ENCOUNTER-001` | `BP-HEALTH-ENCOUNTER-AC-001` | `JEST-CASE backend/src/common/graph-clinical-acceptance.spec.ts::BPA-CLINICAL D5 BP-HEALTH-ENCOUNTER-AC-001: Encounter: a general learner profile cannot read diagnoses or clinical free text` |
| Medication administration: an order is not administration | D5 | `BP-HEALTH-MEDICATION-ADMINISTER-001` | `BP-HEALTH-MEDICATION-ADMINISTER-AC-001` | `JEST-CASE backend/src/common/graph-clinical-acceptance.spec.ts::BPA-CLINICAL D5 BP-HEALTH-MEDICATION-ADMINISTER-AC-001: Medication administration: an order is not administration` |
| Medication order: a nurse visit, parent message or prior administration cannot create an order | D5 | `BP-HEALTH-MEDICATION-ORDER-001` | `BP-HEALTH-MEDICATION-ORDER-AC-001` | `JEST-CASE backend/src/common/graph-clinical-acceptance.spec.ts::BPA-CLINICAL D5 BP-HEALTH-MEDICATION-ORDER-AC-001: Medication order: a nurse visit, parent message or prior administration cannot create an order` |
| Referral: a referral cannot publish the whole health record, claim the external clinician received it or | D5 | `BP-HEALTH-REFERRAL-001` | `BP-HEALTH-REFERRAL-AC-001` | `JEST-CASE backend/src/common/graph-clinical-acceptance.spec.ts::BPA-CLINICAL D5 BP-HEALTH-REFERRAL-AC-001: Referral: a referral cannot publish the whole health record, claim the external clinician received it or` |
| Screening: a screening result is not a diagnosis or automatic exclusion | D5 | `BP-HEALTH-SCREENING-001` | `BP-HEALTH-SCREENING-AC-001` | `JEST-CASE backend/src/common/graph-clinical-acceptance.spec.ts::BPA-CLINICAL D5 BP-HEALTH-SCREENING-AC-001: Screening: a screening result is not a diagnosis or automatic exclusion` |

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 07 from @features/feature-07-clinical.md on branch `feature/07-clinical` for graph feature BPA-CLINICAL.

Follow the graph task order: D2 (non-activating policy-input and target-contract boundary in backend/src/common/graph-clinical-policy-helper.ts) -> D3 (backend primitives under backend/src/clinic-visits, migrations, DTOs, regenerate backend/openapi.json and the client projections through the pinned scripts) -> D4 (joined journey through the declared backend files) -> D5 (acceptance in backend/src/common/graph-clinical-acceptance.spec.ts).
Create every test named in the Test Coverage Map with the exact fullName `<FID> <Dn> <AC id>: <scenario title>` (describe `<FID> <Dn>`, it `<AC id>: <scenario title>`). Run the canonical backend verification (docker-verify) before finishing.
Every query predicates tenant_id and the learner school leaf organization_id; no role label grants a clinical operation; the software never supplies dosage or clinical content; clinical fields never appear in general projections, logs or errors.
Do not enable any operation in a release profile and do not invent clinical, consent, retention or legal values (LB-07, LB-08).
Do not implement behaviour not in this spec. Update living references and the graph completion record in the same change.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (clinical capabilities), `docs/architecture/MULTI_TENANCY.md` (only if scope rules change).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-CLINICAL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-CLINICAL`: `backend/src/clinic-visits/clinical.controller.ts`, `backend/src/clinic-visits/clinical.helper.ts`, `backend/src/clinic-visits/dto/clinical.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (D1 trace; D2-D5 Jest)
- [ ] migrations applied and reversible; `backend/openapi.json` and generated projections regenerated and freshness checks green
- [ ] isolation / authorization negative tests pass: second tenant, sibling leaf, principal-rank-only actor, non-clinical staff, revoked capability
- [ ] mutation proof: add a clinical field to a general projection, make administration ignore the order version, drop the duplicate-dose guard; each makes its anchor fail and is restored
- [ ] UX states (loading, empty, error, denied, conflict, unknown-not-none, online-only) and WCAG 2.2 AA verified; no clinical placeholder appears on general screens
- [ ] audit facts atomic with every mutation; logs and telemetry carry no clinical content
- [ ] `POST /sync/clinic_visits` and `/sync/record/clinic_visits` refused with zero rows written, and `clinic_visits` absent from every offline/sync allowlist (cross-checked with Feature 57)
- [ ] write-path reconciliation recorded in the task catalogue before D3 starts (or the affected anchors stay labelled as placement)
- [ ] docs and living reference updated; graph product completion recorded; release-profile status updated (still disabled for FIRST_SCHOOL_PORTAL_V1)

---

## Out of Scope

- Medical records, immunization records and allergy lists as a records module (`medical-records`, `immunizations`, `health` modules and portal pages); a follow-up graph item must apply the same disclosure rule.
- Counselling referrals and case notes (graph feature BPA-COUNSELING; see its feature file in this series).
- Boarding welfare (feature-06-boarding); this feature only guarantees clinical detail never appears on a dormitory dashboard.
- Consent/assent and custody collection and revocation (BPA-IDENTITY-RELATIONSHIPS).
- Payment provider settlement of clinic charges and insurance claims (BPA-FINANCE-COLLECTION; the profile has no provider).
- Clinical decision support, dosage calculation, drug databases and automated diagnosis or risk scoring: never in scope.
- Automatic notification of guardians, police or external clinicians (BPA-COMMUNICATION-MODERATION; Blueprint 12.7).
- Native nurse surface and native offline queues; any country-, institution- or language-availability claim.

---

## Release Status

| Requirement | Register profile | FIRST_SCHOOL_PORTAL_V1 status |
|---|---|---|
| `BP-CLINICAL-CARE-BOUNDARY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-HEALTH-BILLING-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-HEALTH-EMERGENCY-ACTION-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-HEALTH-ENCOUNTER-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-HEALTH-MEDICATION-ADMINISTER-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-HEALTH-MEDICATION-ORDER-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-HEALTH-REFERRAL-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-HEALTH-SCREENING-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |

FIRST_SCHOOL_PORTAL_V1 (draft, unapproved) enables none of these rows: all eight are full-scope proposal rows and the planning default school has no clinic; health data is excluded from the V1 data classes. Rows waiting on owner decisions: the school's clinical authority and safety policy (LB-07), the legal matrix for children's health data and retention (LB-08), the file decision for any attachment (OWNER-FILE-001) and the native surface decision (OWNER-UX-001). Post-launch: all eight rows, with consent/custody and finance prerequisites, in a later profile for a school that runs a clinic. Until then the routes, navigation and jobs are absent or denied at the server, including the legacy `/clinic-visits` routes.

**Activation blockers from the register (generated).** 8 of the 8 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The three parts below answer it; where the honest answer is "not in this release profile", that is stated rather than implied.

### 1. Specification integrity

What objective evidence shows this file is the correct, current, complete-enough expression of the approved outcome:

| Claim | Objective evidence |
|---|---|
| Requirement and AC text | 8 requirements and 8 acceptance-criterion rows copied from `PRODUCT_SPEC.md` by id (FR list, Gherkin and Test Coverage Map cite every id); their `APPROVED_REQUIREMENT` label is a preparer's label, not approval (independent review of the Blueprint reconciliation is still null, `INV-VERIFY-056`). |
| Blueprint basis | 2 NORMATIVE spans in 1 ACCEPTED candidates of `BLUEPRINT_RECONCILIATION.json`, listed with line ranges in Blueprint Reconciliation; contradictions are resolved or OPEN with a decision id. |
| Owner position | LB-04 planning default has no clinic; FIRST_SCHOOL_PORTAL_V1 section 5 excludes health data; LB-08 requires counsel's matrix before any real data; PRODUCT_SPEC scenario BP-CAND-0163 is the criterion source. |
| Observed code reality | `clinic_visits` model and `backend/src/clinic-visits` controller/roles/scope helper were read in the live repo: one row holds complaint, diagnosis, treatment, prescription and vitals; `ADMIN`, `NURSE`, `PRINCIPAL` read full history; no organization column on the visit row. |
| Constraints | ADR-006, ADR-007, Blueprint 2.4/4/12.7 (health is a separate aggregate; no combined risk labels), INV-TENANCY-001, INV-AUTHZ-001/025, INV-CONC-002/008/014, INV-SEC-005, INV-TRUTH-015. |

What would prove this specification wrong (falsifiers - any one returns the work to the earliest affected phase before code or tests are made green against it):

- A clinical authority or counsel states a different separation (for example order and administration by one role under a verified protocol) for the school's jurisdiction.
- The school's regulator requires clinical records to be held in-country or in a registered system, making a shared multi-tenant store unlawful (LB-08 showstopper).
- Clinicians report that a minimum referral payload cannot support safe referral, requiring a wider payload under explicit consent.
- The independent Blueprint review re-classifies BP-CAND-0163 or finds billing must not be part of the clinical family.
- A pilot school operates a clinic and needs offline administration capture (would require an allowlisted native offline record with duplicate-dose protection).

### 2. Implementation conformance

Requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control, per reconciled candidate (the per-AC chain with executable anchors is the Test Coverage Map):

| Candidate | Requirements (acceptance criteria) | Decision | Implementation boundary and independent evidence | Production signal (detect) | Recovery control (reverse) |
|---|---|---|---|---|---|
| `BP-CAND-0163` | `BP-CLINICAL-CARE-BOUNDARY-001` (1 AC); `BP-HEALTH-BILLING-001` (1 AC); `BP-HEALTH-EMERGENCY-ACTION-001` (1 AC); `BP-HEALTH-ENCOUNTER-001` (1 AC); `BP-HEALTH-MEDICATION-ADMINISTER-001` (1 AC); `BP-HEALTH-MEDICATION-ORDER-001` (1 AC); `BP-HEALTH-REFERRAL-001` (1 AC); `BP-HEALTH-SCREENING-001` (1 AC) | `DECISION-d6e3eae6dbd403fb0478` | `PRODUCT-D3-BPA-CLINICAL`; D5 `backend/src/common/graph-clinical-acceptance.spec.ts` | wrong-patient/duplicate administration or access denial. | Stop unsafe action and use clinical incident/manual recovery. |

**Detect, contain, reverse.** Detect: the production signals above plus the feature's observability alerts. Contain: the release profile (clinical operations and the legacy `/clinic-visits` routes absent or denied at the server), the per-operation profile entry as kill switch, access revocation for the clinical capability and the clinical incident procedure. Reverse: the recovery controls above; every mutation is reversible by a reasoned forward version or by the profile gate, never by deleting history.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | D2-D5 code merged on `feature/07-clinical` with every anchor of the Test Coverage Map present (verification may still be open). |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: canonical backend verification receipt current (`check`), portal/Dart suites where an anchor exists, OpenAPI and generated-client freshness, isolation and authorization negative tests, mutation proofs recorded. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid for the whole contract (graph-level state; this file cannot declare it). |
| RELEASE-READY | The exact artifact, migrations (leaf backfill, restricted-grant clinical tables, projection allow-lists), configuration, recovery runbooks (wrong patient, mis-disclosure, manual emergency procedure), security review of the disclosure paths and operational alerts are ready; for FIRST_SCHOOL_PORTAL_V1 this means the operations are proved absent/denied. |
| PRODUCTION-COMPLETE | Not claimed for FIRST_SCHOOL_PORTAL_V1: the family is disabled there, so its production-complete obligation is "disabled and contained" (no reachable clinical success path, no clinical field in any general projection, through the observation window). Full PRODUCTION-COMPLETE needs a later profile for a school with a clinic, a deployed artifact, healthy critical journeys and SLO signals through its observation window, and owned follow-ups. |
| FIXED-NOT-LIVE | Repository work verified but a declared owner action remains: clinical authority policy (LB-07), legal matrix for children's health data (LB-08), the profile entry and the native surface decision. Never reported as deployed or closed. |

**Critical journeys and SLO signals.** Critical journeys when enabled: record an encounter; record an order; record an administration; record an emergency action; record a screening; issue a referral; create a clinical charge. Signals: clinical-field-in-general-projection count (must be zero), administration refusals by reason, duplicate-dose refusals, break-glass use without review, dispatch-unconfirmed referrals, audit-write failure rate, p95 latency of order/administration.

**Owned follow-ups (nothing here may stay FIXED-NOT-LIVE without a named owner action):**

- School clinical lead: clinical authority, safety checks and protocol versions (LB-07) - due before any profile enabling the family.
- Counsel: lawful basis, consent/assent, in-country/registration rules and retention for children's health data (LB-08).
- Owner: decide the surface for clinicians (portal now, native later) with OWNER-UX-001.
- Engineering: gate the legacy `/clinic-visits` routes and the `/sync/*` `clinic_visits` envelope, and sweep the `health`, `medical-records` and `immunizations` modules for the same disclosure rule before any real data.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

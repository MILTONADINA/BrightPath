# Feature: Learner Membership Transitions: Progression, Re-entry and External Transfer

**Feature ID:** 22
**BrightPath feature:** BPA-LEARNER-MEMBERSHIP
**Branch pattern:** `feature/22-learner-membership`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Move a learner through authorized, reasoned, versioned membership transitions (promote, repeat, graduate, re-enter, transfer in or out) where scores, attendance, balances or models never decide automatically, history is retained, batches keep independent per-learner outcomes, and an external transfer is an explicit recoverable saga that grants neither source relationships nor destination access early.
**Graph tasks:** PRODUCT-D1-BPA-LEARNER-MEMBERSHIP (spec) · PRODUCT-D2..D5-BPA-LEARNER-MEMBERSHIP (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-14](feature-14-domain-persistence.md) `PRODUCT-D3-BPA-DOMAIN-PERSISTENCE` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (verified learner identity, guardian and payer relationships that a transfer must not copy), [Feature 24 — Locale and jurisdiction policy](feature-24-locale-policy.md) (school level structure and institution-type variants that memberships reference); platform prerequisites BP-ENROLMENT-CREATE-001 (owned by BPA-RECORD-BOUNDARIES), BP-PROGRESSION-WITHDRAW-001 (owned by BPA-DOMAIN-PERSISTENCE), BP-EXPORT-001 (owned by BPB-API-COHORT-EXPORT) and BP-AUTHORITY. Graph `requires` edges (D3 of each must be proved before this feature's D4/D5): [Feature 05 — Auth ceremonies](feature-05-auth-ceremonies.md), [Feature 09 — Communication moderation](feature-09-communication-moderation.md), [Feature 14 — Domain persistence](feature-14-domain-persistence.md), [Feature 15 — Durable process](feature-15-durable-process.md), [Feature 21 — Identity relationships](feature-21-identity-relationships.md), [Feature 26 — Native session custody](feature-26-native-session-custody.md), [Feature 31 — Record boundaries](feature-31-record-boundaries.md); Feature 24 is an informational input without a graph edge.
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0211-001, BP-PROGRESSION-GRADUATE-001, BP-PROGRESSION-PROMOTE-001, BP-PROGRESSION-REENTER-001, BP-PROGRESSION-REPEAT-001, BP-TRANSFER-EXTERNAL-IN-001, BP-TRANSFER-EXTERNAL-OUT-001 (parents BP-PROGRESSION-001 and BP-TRANSFER-001; candidates BP-CAND-0206 to 0212, 0352, 0471, 0548, 0549, 0552, 0555); BLUEPRINT.md 7.4 to 7.6, 12.8, 17.3, 20.2, 20.3; ADR-005, ADR-006, ADR-007; owner decisions LB-07-ACADEMIC, LB-04 (standalone topology, no sibling schools in V1), OWNER-FILE-001, OWNER-EXPORT-001.

---

## User Stories

### US-22.1: Promote a learner through an authorized, reasoned decision
**As a** school administrator or principal  
**I want to** record one learner's promotion as a human decision that binds policy version, evidence, conflict check, notice and appeal  
**So that** changing a score, attendance figure or balance never promotes, streams or excludes anyone automatically, and replays or corrections never rewrite history

**Priority:** P1  
**Independent test:** Change a learner's scores, attendance and balance: nothing is promoted. Record an authorized promotion twice with the same intent: one effective membership results and the prior period is retained.  
**Owned requirements:** BP-PROGRESSION-PROMOTE-001  
**Acceptance scenarios:** see US-22.1 under Acceptance Criteria

### US-22.2: Record an authorized repeat transition
**As a** school administrator  
**I want to** record that a learner repeats a level under the policy in force  
**So that** concurrent promotion, policy version changes and corrections resolve to exactly one effective membership outcome and the prior period is retained

**Priority:** P2  
**Independent test:** Record repeat and promotion concurrently for one learner: one outcome is effective and the other is refused, with the prior period retained.  
**Owned requirements:** BP-PROGRESSION-REPEAT-001  
**Acceptance scenarios:** see US-22.2 under Acceptance Criteria

### US-22.3: Record graduation without debt conditions or alumni side effects
**As a** school administrator  
**I want to** record a graduation transition against the exact evidence the programme rule names  
**So that** incomplete or contested prerequisites stay pending, no transcript or GPA capability is invented, unrelated debt or library custody never silently blocks completion, and no alumni directory, subscription or perpetual access appears without a separate eligible-adult opt-in

**Priority:** P2  
**Independent test:** Record graduation for a learner with unrelated debt: completion is not blocked and no alumni flag or subscription is created; with a missing required result the decision stays pending.  
**Owned requirements:** BP-PROGRESSION-GRADUATE-001  
**Acceptance scenarios:** see US-22.3 under Acceptance Criteria

### US-22.4: Re-enter after withdrawal or graduation as a new membership
**As a** school administrator  
**I want to** create a new authorized membership after a prior withdrawal or graduation  
**So that** re-entry references but never reopens the old membership, and identity, school, period, capacity and relationships are revalidated without inheriting source-school, guardian or payer grants

**Priority:** P2  
**Independent test:** Re-enter a withdrawn learner: a new membership is created and the old one is unchanged; a concurrent withdrawal or promotion cannot yield a contradictory state.  
**Owned requirements:** BP-PROGRESSION-REENTER-001  
**Acceptance scenarios:** see US-22.4 under Acceptance Criteria

### US-22.5: Progression batches keep independent per-learner outcomes under interruption
**As a** school administrator  
**I want to** apply already approved per-learner decisions as a batch that survives interruption  
**So that** an interrupted batch resumes with stable per-item identities, never defaults the remainder, never duplicates membership and never creates invoices implicitly, and every learner has an atomic audit fact

**Priority:** P1  
**Independent test:** Interrupt a 50-learner batch after 20 transitions and resume: the first 20 are not repeated, the remaining 30 follow their own approved decisions, mixed outcomes are reported and no invoices appear.  
**Owned requirements:** BP-BLUEPRINT-0211-001  
**Acceptance scenarios:** see US-22.5 under Acceptance Criteria

### US-22.6: Admit a minimum external record into one destination scope
**As a** destination school administrator  
**I want to** admit a minimum authorized transfer-in packet for one learner  
**So that** untrusted sources, duplicate identities, partial imports and disputed records never overwrite local history or import unmapped sensitive data, and pending requests grant no learner access

**Priority:** P3  
**Independent test:** Admit a packet whose identity duplicates an existing learner: no overwrite, a reconciliation case opens; a failed destination import shows pending/failed stages and no false completion.  
**Owned requirements:** BP-TRANSFER-EXTERNAL-IN-001  
**Acceptance scenarios:** see US-22.6 under Acceptance Criteria

### US-22.7: Issue a minimum authorized handover to an external destination
**As a** source school administrator  
**I want to** issue a handover/export limited to the approved packet to a confirmed destination  
**So that** recipient, scope, basis, expiry and irreversible-download warning are confirmed, unapproved financial, clinical or conduct evidence is omitted, and unrelated debt or library clearance never withholds a lawful transfer

**Priority:** P3  
**Independent test:** Issue a handover for a learner with debt and conduct records: only the approved packet is exported, the recipient is confirmed, and debt does not block it.  
**Owned requirements:** BP-TRANSFER-EXTERNAL-OUT-001  
**Acceptance scenarios:** see US-22.7 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-GLOBAL-AC-003): Every operation in this feature MUST derive tenant, school (ADR-006 leaf) and actor from the verified server-side principal and MUST predicate every applicable tenant, organization/school and resource scope in the NestJS query path; client-supplied scope is never authority, RLS never repairs an unscoped service-role query, and a cross-scope or direct-object-reference attempt is denied with a non-leaking error and a redacted denial log.
- **FR-002** (BP-GLOBAL-AC-002): Every endpoint MUST have a class-validator DTO with bounded lengths, closed vocabularies and `whitelist`/`forbidNonWhitelisted` behaviour; invalid, oversized or malicious input is rejected with no partial effect and no sensitive leakage, and every list endpoint is paginated (max 100 per page) with declared completeness.
- **FR-003** (BP-GLOBAL-AC-004): Every effectful mutation MUST declare its durable idempotency contract (`NONE`, `ZERO_OR_ONE` or a finite effect graph) bound to catalogue operation, intent, actor/scope and semantic digest; retries reproduce the same server-issued effect and an unknown outcome stays visibly indeterminate, never converted to success.
- **FR-004** (BP-AUDIT-WRITE-001): Every protected mutation MUST write its audit fact atomically with the effect (BP-AUDIT-ATOMICITY-001); the audit and operational signals carry opaque identifiers only, never credentials, diagnostic payloads or personal data (BP-GLOBAL-AC-007).
- **FR-005** (BP-RELEASE-AC-001): A requirement not named by an approved release profile MUST have no reachable success path: its routes, navigation and jobs are absent or denied at the server, and an installed route, role label or client flag never enables it. This feature's rows are NOT enabled by FIRST_SCHOOL_PORTAL_V1 unless the Release Status table says so.
- **FR-006** (BP-GLOBAL-AC-005): This feature is online-only in every admitted profile until a release profile names an offline-capable portion with allowlisted generated operation records; the portal queues, caches and replays nothing for it, and a lost response retries online under the same intent.
- **FR-007** (BP-GLOBAL-AC-008): Every screen of this feature MUST meet WCAG 2.2 AA with loading, empty, error, offline and denied states, keyboard operation and screen-reader names, built with MUI v7 (`sx`/`styled()`), and MUST use plain, locale-neutral wording without Western-format assumptions (BP-GLOBAL-AC-009).
- **FR-008** (BP-GLOBAL-AC-013): Every requirement carries exactly one explicit applicability entry per global criterion and profile; `PENDING` blocks activation, and the operation/capability vocabulary is defined in backend DTOs and OpenAPI and consumed unchanged by the generated TypeScript and Dart projections (CLAUDE.md rule 10).
- **FR-009** (BP-CAND-0210): Promotion, repeat, graduation, withdrawal, re-entry and any involuntary exclusion MUST be separate human-authorized, versioned transitions; each binds policy and evidence versions, actor and conflict checks, reason, effective period, notice, accommodation, appeal/correction and retained prior history (BLUEPRINT.md 7.6). Scores, attendance, balances, protected traits or opaque models never decide or stream learners automatically.
- **FR-010** (BP-CAND-0211): A batch MAY apply only already approved per-learner decisions; each learner keeps a stable item `intent_id` and server `effect_id` under the same catalogue operation type and an independent outcome. Partial failure, changed capacity or policy, missing evidence and appeal cannot default the remainder or duplicate enrolment; a new-period invoice is a separate finance command (BLUEPRINT.md 7.6).
- **FR-011** (BP-CAND-0209): An external transfer MUST be an explicit saga of distinct states (request, source decision, destination decision, effective handover, source closure, destination enrolment); pending or failed states grant no destination access and no false completed handover, compensation never erases source history, and a sibling school gains no learner access merely because it shares the tenant (BLUEPRINT.md 7.5).
- **FR-012** (BP-CAND-0352): Mixed policy versions MUST preserve prior decisions and corrections; a changed grade threshold, payment status or attendance percentage cannot promote, repeat or graduate anyone. Tertiary credit, competency and award rules are separately admitted variants; an unsupported programme type answers explicitly "unavailable pending its own schema and acceptance".
  - **FR-012 policy publication (J165).** A school progression policy version MUST be drafted, approved, listed and read only through `/progression/policy-versions`, and each of those routes is disabled like every other route of this feature (FR-005).
    - (a) Approval is allowed only to a person the school named for the approver family `progression.policy` (feature-30 FR-019 to FR-028), decided inside the approval's own transaction. No role label, administrator, platform operator or `progression.policy.approve` operation grant approves. Refusals carry `APPROVER_NOT_NAMED_YET` or `APPROVER_NOT_NAMED`, and a caller who is not named cannot tell an existing draft from a missing one.
    - (b) Nobody approves their own work: the server records the drafter on the version, never from the request. The drafter's approval is refused `APPROVER_OWN_WORK`, and a version with no recorded drafter is refused `APPROVER_WORK_AUTHOR_UNKNOWN`. The database refuses an approver equal to the recorded drafter.
    - (c) Draft, list and read are open to a person the school named for the approver family `progression.policy`, so that a named approver can prepare a version and can see the version they are asked to approve, and to the holder of the school-issued `progression.policy.approve` operation grant. No role label, administrator or platform operator qualifies by itself, and anyone else is refused `PROGRESSION.CAPABILITY.NOT_GRANTED`. A named drafter still needs a second named person to approve. Whether the operation grant path is retired is an open owner decision.
    - (d) Tenant and actor come from the verified session and the school is the one leaf school the server resolved for the request. A caller-supplied scope field is refused, an impersonated request is refused, and a version of another school or tenant answers not found.
    - (e) Draft and approval are `ZERO_OR_ONE` under `Idempotency-Key` and a body `intent_id`; a refusal is proven to have no effect. A replay answers exactly what the first request answered, even after a later approval superseded the version. The intent stores no response snapshot: the answer is rebuilt from the version of the caller's own school, the intent's operation (which fixes the status answered), the interval end held in a typed column and the replayed request, which must match the stored digest, so that no status is held in JSON (feature-14 FR-008). The list is cursor paginated, at most 100 per page, and declares completeness. Adding a reference follows the same rule. A stored answer is read out again only while its record belongs to the school the repeating session acts in.
    - (f) PROVISIONAL J165: a school keeps its own references, each of one kind: rule, evidence, notice or appeal. A person who may draft a policy adds one with a title and a short text; tenant, school, author, number and code are the server's. A reference is never edited or removed, only replaced by adding another, and it confers no authority. The list is one school's, newest first, at most 100 a page, and declares completeness. A draft cites one rule, one notice and one appeal reference and any number of evidence references; the reason, evidence and provenance of a draft and of an approval are evidence references. Inside the write transaction each must be a stored reference of the acting school and of that kind: another school's, another kind and an unknown one are refused alike with no effect. The screen offers stored references only, never a file or a typed identifier. Leaving a school empties the choices and stops every send still under way, one waiting for the second factor included.
    - (g) Both writes require current session second-factor proof. Under the school lock an identical retry by the same author returns the latest open draft even with a new intent. Changed decision evidence is a different draft. Approval takes only the newest draft.
- **FR-013** (BP-BLUEPRINT-0211-001): Control prerequisite (never an operation by itself): the system MUST ensure that progression batches preserve independent learner outcomes under interruption. Acceptance obligations: [BP-BLUEPRINT-0211-AC-001] Interrupt after some approved learner transitions: resume stable per-item intent/effect identities without defaulting remainder, duplicate membership or implicit invoices; report mixed outcomes and atomic per-item audit.
- **FR-014** (BP-PROGRESSION-GRADUATE-001): the system MUST ensure that record one authorized graduation transition. Acceptance obligations: [BP-PROGRESSION-GRADUATE-AC-001] incomplete/contested prerequisites, duplicate execution and later correction preserve the issued decision and do not invent transcript/GPA capability. [BP-BLUEPRINT-0210-R03-AC-001] Change score/attendance/balance and assert no automatic progression/streaming; each authorized human decision binds policy, evidence, conflict check, notice and appeal. [BP-BLUEPRINT-0212-R01-AC-001] Record graduation with unresolved unrelated debt/library custody: no silent completion block; no alumni directory, communication subscription or perpetual access appears without separate eligible-adult opt-in. [BP-BLUEPRINT-0352-R03-AC-001] A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate; mixed policy versions preserve prior decisions and corrections. [BP-BLUEPRINT-0471-R04-AC-001] Transfer a learner while debt and conduct records exist; retain protected history without copying ambient source-school authority or automatically linking payer/guardian grants. [BP-BLUEPRINT-0548-R03-AC-001] Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral; reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete. Remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry. The proposal cannot claim probation coverage; none of those other decisions implicitly creates probation. [BP-BLUEPRINT-0552-AC-001] Issue an award while a required result is unpublished or changed; freeze the exact approved component evidence and refuse an unsupported completion decision. Evaluate award eligibility across approved credit/contact-hour units, required components, GPA precision/scale and programme-specific research, placement or competency requirements. Missing/contested prerequisites stay pending; neither 120 credits nor 2.0 substitutes for a missing rule, and eligibility does not itself issue an award.
- **FR-015** (BP-PROGRESSION-PROMOTE-001): the system MUST ensure that promote one learner through an authorized, reasoned transition. Acceptance obligations: [BP-PROGRESSION-PROMOTE-AC-001] scores/attendance/balance are evidence only; replay, exception, appeal and correction never decide automatically or rewrite history. [BP-BLUEPRINT-0210-R01-AC-001] Change score/attendance/balance and assert no automatic progression/streaming; each authorized human decision binds policy, evidence, conflict check, notice and appeal. [BP-BLUEPRINT-0352-R01-AC-001] A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate; mixed policy versions preserve prior decisions and corrections. [BP-BLUEPRINT-0471-R03-AC-001] Transfer a learner while debt and conduct records exist; retain protected history without copying ambient source-school authority or automatically linking payer/guardian grants. [BP-BLUEPRINT-0548-R01-AC-001] Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral; reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete. Remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry. The proposal cannot claim probation coverage; none of those other decisions implicitly creates probation. [BP-BLUEPRINT-0549-AC-001] Pass a learner's credit threshold under a stale programme rule; no automatic promotion occurs and the current authorized decision records exact evidence.
- **FR-016** (BP-PROGRESSION-REENTER-001): the system MUST ensure that create one new authorized membership after prior withdrawal/graduation status. Acceptance obligations: [BP-PROGRESSION-REENTER-AC-001] re-entry references but does not reopen/overwrite the prior membership and revalidates identity, school, period, capacity and relationships. [BP-BLUEPRINT-0210-R05-AC-001] Change score/attendance/balance and assert no automatic progression/streaming; each authorized human decision binds policy, evidence, conflict check, notice and appeal. [BP-BLUEPRINT-0548-R05-AC-001] Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral; reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete. Remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry. The proposal cannot claim probation coverage; none of those other decisions implicitly creates probation. [BP-BLUEPRINT-0471-FRESH011-AC-001] Exercise an authorized repeat, withdrawal and later re-entry independently against their exact policy versions. Each creates its own effective membership transition with retained history; denied or concurrent promotion/withdrawal cannot create contradictory membership or inherit source-school, guardian or payer grants.
- **FR-017** (BP-PROGRESSION-REPEAT-001): the system MUST ensure that record one authorized repeat transition. Acceptance obligations: [BP-PROGRESSION-REPEAT-AC-001] policy version, notice/appeal, concurrent promotion and correction yield one effective membership outcome with retained prior period. [BP-BLUEPRINT-0210-R02-AC-001] Change score/attendance/balance and assert no automatic progression/streaming; each authorized human decision binds policy, evidence, conflict check, notice and appeal. [BP-BLUEPRINT-0352-R02-AC-001] A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate; mixed policy versions preserve prior decisions and corrections. [BP-BLUEPRINT-0548-R02-AC-001] Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral; reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete. Remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry. The proposal cannot claim probation coverage; none of those other decisions implicitly creates probation.
- **FR-018** (BP-TRANSFER-EXTERNAL-IN-001): the system MUST ensure that admit a minimum authorized external record into one destination scope. Acceptance obligations: [BP-TRANSFER-EXTERNAL-IN-AC-001] untrusted source, duplicate identity, partial import, disputed record and correction do not overwrite local history or import unmapped sensitive data. [BP-BLUEPRINT-0206-R02-AC-001] Open a transfer request and query destination school before authorized handover: reveal only approved packet, not full learner history; source/destination decisions remain distinct. [BP-BLUEPRINT-0208-R02-AC-001] Lose handover response, revoke consent/authority and retry: reconcile same transition without copying full profile, reusing source relationships or overwriting source history. [BP-BLUEPRINT-0209-R01-AC-001] Accept source handover while destination import fails: expose pending/failed stages, no false completion or destination authority; compensation preserves source history.
- **FR-019** (BP-TRANSFER-EXTERNAL-OUT-001): the system MUST ensure that issue one minimum authorized handover/export to an external destination. Acceptance obligations: [BP-TRANSFER-EXTERNAL-OUT-AC-001] recipient/destination confirmation, scope, consent/basis, expiry and irreversible-download warning pass `BP-EXPORT-001` without blocking lawful transfer for unrelated debt. [BP-BLUEPRINT-0206-R03-AC-001] Open a transfer request and query destination school before authorized handover: reveal only approved packet, not full learner history; source/destination decisions remain distinct. [BP-BLUEPRINT-0207-R01-AC-001] Omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library clearance from withholding lawful records without specific proportionate authority. [BP-BLUEPRINT-0209-R02-AC-001] Accept source handover while destination import fails: expose pending/failed stages, no false completion or destination authority; compensation preserves source history.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0211-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-PROGRESSION-GRADUATE-001`, `BP-PROGRESSION-PROMOTE-001`, `BP-PROGRESSION-REENTER-001`, `BP-PROGRESSION-REPEAT-001`, `BP-TRANSFER-EXTERNAL-IN-001`, `BP-TRANSFER-EXTERNAL-OUT-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |

---

## Assumptions

- The first-school profile disables all six row-level requirements (PROMOTE, REPEAT, GRADUATE, REENTER, TRANSFER-EXTERNAL-IN and OUT are list C "Academic movement"); BP-BLUEPRINT-0211-001 is an unlisted control. The first school does not promote, repeat, graduate or transfer through the product; enrolment creation (list A row 21) is owned by BPA-RECORD-BOUNDARIES and withdrawal (list A row 22) by BPA-DOMAIN-PERSISTENCE.
- The topology is one tenant, one group root and one leaf school (LB-04), so internal transfer between sibling schools has no production meaning in V1; external transfer is a separately admitted saga with a counterpart institution outside BrightPath.
- The live enrolment and student modules are current-state evidence only. Their class-wide promotion, complete/transfer endpoints and status updates are gaps against the human-decision requirements, not a design.
- Policy values (promotion thresholds, repeat limits, graduation requirements, notice, appeal windows) are owner/school facts (LB-07-ACADEMIC) and are never invented here; where a requirement mentions credit, competency or GPA, the rule must come from an explicitly admitted programme variant.
- Alumni directories, communications and perpetual access are not part of graduation (BP-ALUMNI-001 requires a separate eligible-adult, default-private, purpose-specific opt-in) and are out of scope here.
- Portal only for the near term (MUI); a phone-first progression flow would need its own wireframes before any Flutter work (CLAUDE.md).

## Edge Cases

- A learner's average improves above a configured threshold: nothing promotes; a human decision is still required.
- A promotion is replayed after a timeout: the same intent returns the same effective membership; no duplicate row.
- A repeat and a promotion are submitted concurrently for one learner: one is effective, the other is refused with a conflict; the prior period is retained.
- A graduation is recorded while a required result is unpublished or changed: refused as unsupported completion; the exact approved component evidence is frozen only when complete.
- A tertiary credit threshold (for example "120 credits") is cited for a school: not honoured; thresholds apply only if an admitted programme rule names the exact unit and threshold.
- Graduation with unrelated debt or an overdue library item: completes; the debt and custody remain in their own domains.
- Re-entry is attempted into a full cohort or a period that no longer exists: refused; capacity and period are revalidated.
- A batch is interrupted at item 21 of 50 and rerun with the same item identities: items 1 to 20 are not repeated; items 22 to 50 are processed by their own decisions; item 21 resolves by its stored outcome.
- Capacity of the target cohort changes mid-batch: affected items fail independently with a capacity outcome; the remainder is not defaulted into another cohort.
- A transfer-in packet matches an existing learner's name and date of birth: reported as a conflict or new-learner warning; never a merge (identity rules of Feature 21).
- Destination import fails after the source handed over: both sides show pending/failed stages; no destination access; compensation preserves source history.
- Consent or authority is revoked between request and handover: the retried transition reconciles to the same transition without copying the full profile or reusing source relationships.
- A handover export is requested for a learner with debt: it proceeds on lawful basis; debt or library clearance is not a reason to withhold, unless a specific proportionate authority exists.

## Success Criteria

- **SC-001**: All 7 requirements and 30 acceptance criteria have a Gherkin scenario, 150 Test Coverage Map rows and an anchor that fails when its guarantee is removed (BP-GLOBAL-AC-012).
- **SC-002**: No code path promotes, repeats, graduates or excludes a learner from a score, attendance, balance or model value; a static check and negative tests assert this for every transition type.
- **SC-003**: A batch interrupted at a random item and rerun yields exactly one effective membership per learner and zero implicit invoices, across a stress loop with injected failures.
- **SC-004**: Every transition retains the prior membership and its period; a reopen or overwrite of a prior membership is impossible at the database level.
- **SC-005**: External transfer pending and failed states grant zero destination access and zero copied relationships (verified by access probes at each saga stage).

---

## Data Ownership & Isolation

Authority is never inferred from a role label, rank or wildcard (`docs/architecture/RBAC.md`). The authoritative boundary is NestJS authorization plus explicit tenant and school/resource predicates; client navigation and guards are presentation only. Backend Prisma runs as `service_role` and bypasses RLS, so RLS independently protects non-bypassing roles but can never repair an unscoped backend query. The ADR-006 topology applies: one group root, one school per leaf, with sibling leaves isolated from each other.

| Rule | Requirement |
|---|---|
| Tenant and school scope | Memberships, decisions, batch items and transfer sagas carry `tenant_id` and the leaf `organization_id` (the live `student_enrollments` has no school column and reaches the leaf only through class and grade-level joins; it must gain it). Every query predicates both. |
| Sibling schools | A sibling leaf in the same tenant gains no access to a learner while a transfer is pending merely because it shares the tenant (BLUEPRINT.md 7.5). |
| Decision authority | Distinct capabilities: `progression.promote`, `progression.repeat`, `progression.graduate`, `progression.reenter`, `progression.batch.apply`, `progression.correct`, `progression.appeal.review`, `progression.reasons.read`, `transfer.in.admit`, `transfer.out.issue`. The appeal reviewer MUST be a different principal from the original decider (separation of duties, enforced at commit). No role label confers them; the decider must pass a conflict check (not the learner's relative or payer where policy forbids). |
| Relationships | A transition never copies guardian, payer, pickup or consent grants from a source membership or school; relationships are re-established through Feature 21 relationships after the new scope exists. |
| Batch | Only a decision already approved for that learner can be applied in a batch; the applier cannot approve. |
| Audit | Every transition, batch item, saga stage and compensation writes an atomic audit fact binding policy version, evidence version, actor, reason and intent id. |

---

## Key Entities

- **Membership**: exact tenant, leaf school, academic period and cohort membership with effective start/end/status and immutable history (BLUEPRINT.md 2.4).
- **ProgressionDecision**: human decision (promote, repeat, graduate, withdraw, re-enter, exclude) binding policy version, evidence version, reason, conflict check, effective period, notice and appeal.
- **ProgressionPolicyVersion**: effective-dated rule set owned by the school (never a universal default).
- **EvidenceSnapshot**: frozen approved component evidence for an award or completion decision.
- **ProgressionBatch / BatchItem**: batch of already-approved decisions with a stable item `intent_id`/`effect_id` and an independent outcome per learner.
- **TransferSaga**: request, source decision, destination decision, effective handover, source closure, destination enrolment, each a distinct state with compensation.
- **HandoverPacket**: minimum approved disclosure for an external destination, with recipient confirmation, basis, expiry and an export record.
- **TransferInRecord**: untrusted external record staged for review before any local membership is created.

---

## API Requirements

NestJS is the only business API. None of these operations is enabled in the first-school profile; the table is the target contract. Lists use cursor pagination (limit 1..100) and every mutation carries an `Idempotency-Key` header (SECURITY_SPEC; `X-Idempotency-Key` accepted only for legacy clients) plus a body `intent_id`, both bound to the catalogue operation, actor/scope and semantic digest; a reused key with a different digest answers `409` with no effect.

| Operation | Method and path (proposed) | Purpose | Authorization predicate | Idempotency |
|---|---|---|---|---|
| Record promotion / repeat / graduation | `POST /progression/decisions` (body: kind, learner, policy version, evidence ref, reason, effective period) | One reasoned human decision, effective as a new membership transition | `progression.<kind>` for the leaf; conflict check; learner in the same leaf | `ZERO_OR_ONE` |
| Re-enter | `POST /progression/reentries` | New membership referencing the prior one | `progression.reenter`; revalidates identity, school, period, capacity, relationships | `ZERO_OR_ONE` |
| Apply approved batch | `POST /progression/batches`, `GET /progression/batches/:id` | Apply approved decisions; per-item outcomes | `progression.batch.apply`; every item references an approved decision | per-item `ZERO_OR_ONE` with stable `intent_id`/`effect_id` |
| Correct / appeal a decision | `POST /progression/decisions/:id/corrections` | Append a linked correction; never rewrite | `progression.correct`; distinct reviewer for appeals | `ZERO_OR_ONE` |
| Open / progress a transfer saga | `POST /transfers`, `POST /transfers/:id/source-decision`, `POST /transfers/:id/destination-decision`, `POST /transfers/:id/handover` | Distinct saga states | `transfer.out.issue` / `transfer.in.admit` per side | `ZERO_OR_ONE` per stage |
| Admit transfer-in packet | `POST /transfers/:id/admit` | Stage and reconcile an external record | `transfer.in.admit`; duplicate identity opens a conflict | `ZERO_OR_ONE` |
| Issue handover / export | `POST /transfers/:id/export` | Minimum packet; passes the export controls (BP-EXPORT-001) | `transfer.out.issue`; recipient confirmed | `ZERO_OR_ONE` |
| Read a learner's membership and decision history | `GET /progression/learners/:learnerId/history` (cursor, `limit` <= 100) | Timeline of memberships, decisions and corrections | any `progression.*` capability for the leaf, learner in the same leaf; reasons/appeals projected only to the decider, reviewer and holders of `progression.reasons.read` | `NONE` (read) |
| List decisions, batches and transfer sagas | `GET /progression/decisions`, `GET /progression/batches`, `GET /transfers` (cursor, `limit` <= 100, filters by period, kind, state) | Work queues for staff | matching capability for the leaf; foreign ids filtered by predicate, never post-filtered | `NONE` (read) |
| Resume an interrupted batch | `POST /progression/batches/:id/resume` | Re-run items without outcomes under their stored item identities | `progression.batch.apply`; same leaf | `ZERO_OR_ONE` per item (stored `item_intent_id`) |
| Compensate a saga stage | `POST /transfers/:id/compensations` | Append a compensation; never erase source history | `transfer.out.issue` or `transfer.in.admit` for the side that owns the stage | `ZERO_OR_ONE` |

Error codes: `400` DTO, `401`, `403` capability missing, `404` uniform for out-of-scope ids, `409` concurrent transition or capacity/duplicate conflict, `422` missing policy or evidence, unsupported programme type ("unavailable pending its own schema") or unverified destination, `429`. Batch responses report per-item outcomes (succeeded, failed with reason class, skipped as already applied). OpenAPI regenerated through `swagger:export`; clients regenerated by the pinned scripts only.

### Existing operations in the live repository (current-state inventory, read-only evidence; not approval)

| Method | Path | Handler | Controller | Declared role/capability guard |
|---|---|---|---|---|
| `POST` | `/enrollments/bulk` | `bulkEnroll` | `enrollments-bulk.controller.ts` | UserRole.ADMIN |
| `POST` | `/enrollments/bulk-students` | `bulkEnrollStudents` | `enrollments-bulk.controller.ts` | UserRole.ADMIN |
| `POST` | `/enrollments/promote` | `promote` | `enrollments-bulk.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/enrollments/batch-promote` | `batchPromote` | `enrollments-bulk.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/enrollments/batch-withdraw` | `batchWithdraw` | `enrollments-bulk.controller.ts` | UserRole.ADMIN |
| `GET` | `/enrollments/class/:classSectionId` | `findByClass` | `enrollments-class-queries.controller.ts` | UserRole.ADMIN, UserRole.TEACHER |
| `GET` | `/enrollments/class/:classSectionId/detailed` | `findByClassDetailed` | `enrollments-class-queries.controller.ts` | UserRole.ADMIN, UserRole.TEACHER |
| `GET` | `/enrollments/class/:classSectionId/stats` | `getClassStats` | `enrollments-class-queries.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL |
| `GET` | `/enrollments/class/:classSectionId/count` | `getActiveCount` | `enrollments-class-queries.controller.ts` | UserRole.ADMIN, UserRole.TEACHER |
| `GET` | `/enrollments/:id` | `findOne` | `enrollments-class-queries.controller.ts` | UserRole.ADMIN, UserRole.TEACHER |
| `POST` | `/enrollments` | `create` | `enrollments-mutations.controller.ts` | UserRole.ADMIN, UserRole.TEACHER |
| `PATCH` | `/enrollments/:id` | `update` | `enrollments-mutations.controller.ts` | UserRole.ADMIN |
| `POST` | `/enrollments/:id/withdraw` | `withdraw` | `enrollments-mutations.controller.ts` | UserRole.ADMIN |
| `POST` | `/enrollments/:id/transfer` | `transfer` | `enrollments-mutations.controller.ts` | UserRole.ADMIN |
| `POST` | `/enrollments/:id/complete` | `complete` | `enrollments-mutations.controller.ts` | UserRole.ADMIN |
| `DELETE` | `/enrollments/:id` | `delete` | `enrollments-mutations.controller.ts` | UserRole.ADMIN |
| `GET` | `/enrollments` | `findAll` | `enrollments.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL |
| `GET` | `/enrollments/stats` | `getStats` | `enrollments.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL |
| `GET` | `/enrollments/check` | `checkExisting` | `enrollments.controller.ts` | UserRole.ADMIN, UserRole.TEACHER |
| `GET` | `/enrollments/student/:studentId` | `findByStudent` | `enrollments.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole. |
| `GET` | `/enrollments/student/:studentId/detailed` | `findByStudentDetailed` | `enrollments.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT |
| `GET` | `/student-enrollments` | `list` | `student-enrollments-compat.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER |
| `GET` | `/students/child-consent-policy` | `getPolicy` | `child-consent-policy.controller.ts` | UserRole.ADMIN,     UserRole.PRINCIPAL,     UserRole.OR |
| `PUT` | `/students/child-consent-policy` | `updatePolicy` | `child-consent-policy.controller.ts` | UserRole.ADMIN, UserRole.ORG_ADMIN, UserRole.PLATFORM_ADMIN |
| `GET` | `/students/by-profile/:profileId` | `getByProfile` | `students-by-profile.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole. |
| `GET` | `/students/by-profile/:profileId/with-enrollments` | `getByProfileWithEnrollments` | `students-by-profile.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole. |
| `GET` | `/students/by-profile/:profileId/id` | `getStudentIdByProfile` | `students-by-profile.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole. |
| `POST` | `/students/create-with-profile` | `create` | `students-create-with-profile.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD |
| `POST` | `/students/import` | `importRecord` | `students-enroll-ops.controller.ts` | UserRole.ADMIN |
| `PATCH` | `/students/:id/class` | `assignClass` | `students-enroll-ops.controller.ts` | UserRole.ADMIN |
| `POST` | `/students/import-row` | `create` | `students-import-row.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/students/:id/activities` | `activities` | `students-pages.controller.ts` | ...READ_ROLES |
| `GET` | `/students/:id/class-section` | `classSection` | `students-pages.controller.ts` | ...READ_ROLES |
| `GET` | `/students/:id/certificates` | `getCertificates` | `students-profile.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole. |
| `GET` | `/students/:id/achievements` | `getAchievements` | `students-profile.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole. |
| `GET` | `/students/counseling/sessions` | `getCounselingSessions` | `students-profile.controller.ts` | ...COUNSELING_ROLES |
| `GET` | `/students/:id/courses-count` | `getCoursesCount` | `students-profile.controller.ts` | UserRole.ADMIN,     UserRole.TEACHER,     UserRole.PRIN |
| `POST` | `/students/counseling/sessions` | `createCounselingSession` | `students-profile.controller.ts` | ...COUNSELING_ROLES |
| `POST` | `/students/bulk-import` | `bulkImportStudents` | `students-profile.controller.ts` | UserRole.ADMIN |
| `POST` | `/students/provisioned-account` | `create` | `students-provisioned-account.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/students/:id/transcript-info` | `getInfo` | `students-transcript.controller.ts` | UserRole.ADMIN,     UserRole.PRINCIPAL,     UserRole.TE |
| `GET` | `/students/:id/transcript-history` | `getHistory` | `students-transcript.controller.ts` | UserRole.ADMIN,     UserRole.PRINCIPAL,     UserRole.TE |
| `POST` | `/students` | `create` | `students.controller.ts` | UserRole.ADMIN, UserRole.TEACHER |
| `GET` | `/students` | `findAll` | `students.controller.ts` | ...STUDENT_LIST_ROLES |
| `GET` | `/students/stats` | `getStats` | `students.controller.ts` | ...STUDENT_STATS_ROLES |
| `GET` | `/students/count` | `countStudents` | `students.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL |
| `GET` | `/students/:id` | `findOne` | `students.controller.ts` | UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT |
| `PATCH` | `/students/:id` | `update` | `students.controller.ts` | UserRole.ADMIN |
| `PATCH` | `/students/:id/status` | `updateStatus` | `students.controller.ts` | UserRole.ADMIN |
| `DELETE` | `/students/:id` | `remove` | `students.controller.ts` | UserRole.ADMIN |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only (MUI v7). Existing pages that D4 will reshape (live repo, read-only evidence): `apps/portal/src/pages/students/Students.tsx` and `apps/portal/src/pages/students/useStudentBatchActions.ts`.

| View | Content | States |
|---|---|---|
| Learner progression panel | Current membership, history timeline, decision form (kind, policy version, evidence, reason, effective period) with a visible "no automatic decision" notice; scores/attendance/balance shown as evidence only | loading; empty "No decisions yet"; error with request id; offline banner, nothing queued; denied; conflict |
| Batch apply | Preview of approved decisions only, per-item outcome table after run, resume after interruption showing what was and was not applied; no implicit invoice option | partial failure, resumed, complete |
| Re-entry | Prior membership reference, revalidation results (identity, school, period, capacity, relationships) | refused-with-reason |
| Transfer saga | Stage tracker with pending/failed stages, no completion banner until effective handover and destination enrolment | each stage state; failure; compensation |
| Handover packet | Approved fields only, recipient confirmation, basis, expiry, irreversible-download warning | confirmation, error |

Accessibility: WCAG 2.2 AA; stage and outcome conveyed by text; keyboard-complete batch review; long and multi-part learner names and any script render fully (BP-GLOBAL-AC-009). English only in the first profile (OWNER-UX-001).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Current state: `student_enrollments` (`tenant_id`, `student_id`, `academic_year_id`, `term_id`, `grade_level_id`, `class_section_id`, `status` string, `enrollment_date`, `completion_date`, `promoted_to` self-reference, `transfer_details` JSON, `deleted_at`; unique on student, year and term) has no `organization_id`, no policy or evidence version, no decision record and no per-item batch identity; `promote` and `batch-promote` move every enrolled student of a class section; `complete` and `transfer` mutate the row; transfer details sit in JSON.

Required target (migrations only; RLS on every table; `tenant_id` and `organization_id` on every tenant-scoped row; reversible):

| Table | Key columns | Constraints |
|---|---|---|
| `learner_memberships` | `id`, `tenant_id`, `organization_id`, `learner_id`, `period_id`, `cohort_id`, `status`, `effective_from`, `effective_to`, `prior_membership_id`, `decision_id` | partial unique index one active membership per learner and period; prior rows immutable |
| `progression_policy_versions` | `id`, `tenant_id`, `organization_id`, `version`, `effective_from`, `rule_ref` | values supplied by the school; no numeric default |
| `progression_decisions` | `id`, `tenant_id`, `organization_id`, `learner_id`, `kind`, `policy_version_id`, `evidence_snapshot_ref`, `reason`, `conflict_check_ref`, `effective_*`, `notice_ref`, `decided_by`, `intent_id` | unique (tenant_id, intent_id); append-only; corrections link to the prior decision |
| `progression_batches` + `progression_batch_items` | `tenant_id`, `organization_id` (both tables), `batch_id`, `item_intent_id`, `effect_id`, `decision_id`, `outcome`, `outcome_reason` | unique (tenant_id, item_intent_id); item references an approved decision of the same `organization_id` (composite FK) |
| `transfer_sagas` + `transfer_stages` | `id`, `tenant_id`, `organization_id` (the BrightPath leaf that owns this side of the saga; `source_organization_id` for transfer-out, destination leaf for transfer-in), `counterpart_ref` (external institution), `direction`, `state`, per-stage state and evidence; `transfer_stages` repeat `tenant_id` and `organization_id` | stage order enforced by a check on allowed transitions; no destination access granted until `effective` |
| `handover_packets` | `id`, `tenant_id`, `organization_id`, `saga_id`, `approved_fields`, `recipient_confirmation_ref`, `basis`, `expires_at`, `export_ref` | recipient confirmation not null; `expires_at` not null; composite FK to the saga's `(tenant_id, organization_id)` |
| `transfer_in_records` | `id`, `tenant_id`, `organization_id`, `source_ref`, `staged_payload_ref`, `reconciliation_state` | staged apart from local learner tables |

Migration backfills `learner_memberships` from `student_enrollments` (adding the school via class-section and grade-level joins, quarantining rows that cannot be resolved), converts `promoted_to` chains into decision rows marked `legacy`, and moves `transfer_details` JSON into saga rows. No generated Supabase types or client files are hand-edited.

---

**Batch routes in the release catalogue (PROVISIONAL 2026-12-31, ledger BM-296; owner confirms before main)**: creating, reading, committing and cancelling a learner batch, reading its rows and superseding one row are catalogued operations `enrolment.batch.*`, each citing its own `BP-ENROLMENT-BATCH-*` id (pending registration, on no release list), so a restricted runtime refuses them until a signed manifest names the exact id. *Verified by:* `backend/src/release-catalogue/fragments/learner-batch.entries.spec.ts`.

## Security, Privacy & Offline

**PII and data classes:** learner identity and membership history are children's personal data; decision reasons and appeals may include conduct, health or family information and are restricted to the decider, reviewer and authorized staff; handover packets are minimum-disclosure exports with a recipient and expiry; transfer-in payloads are untrusted external data.

**Audit events:** `progression.decision.recorded|corrected`, `progression.batch.item.applied|failed|skipped`, `membership.reentered`, `transfer.stage.advanced|failed|compensated`, `transfer.handover.issued`, `transfer.in.staged|admitted|rejected`, `progression.access.denied`.

**Threats specific to this feature:** automatic or class-wide promotion by a rule or UI action, replay or concurrency producing contradictory memberships, relationship and grant inheritance across a transition, over-disclosure in handover packets, sibling-school access during a pending transfer, identity merges from imported records, and debt or custody used to withhold lawful transfers or completion.

**Threats considered (STRIDE-level, per `SECURITY_SPEC.md`):** spoofing of the acting principal (actor always from the verified session, never from a body field); tampering with scope (tenant/school/resource ids in paths and bodies are untrusted); repudiation (append-only audit facts with actor, scope, operation id and request id); information disclosure (minimized projections, redacted logs and telemetry, uniform not-found for foreign resources); denial of service (pagination caps, per-route throttling, bounded payloads); elevation of privilege (no role-label authority, no operation reachable through a sibling capability).

**Offline (rule 6 of `CLAUDE.md`):** online-only. The portal's generic offline queue is disabled for the first-school profile (FIRST_SCHOOL_PORTAL_V1 section 6); this feature adds no service-worker cache, IndexedDB or localStorage business data and no replayable write. Recovery point: every server-acknowledged commit is durable; unsaved form input on a lost device or tab is lost and the UI says so.

---

## Non-Functional Requirements

No numeric latency, byte, memory, battery or frame threshold is approved by `UX_SPEC.md` section 9 or any owner decision; this spec therefore invents none. Each threshold below is a profile-evidence item that stays OPEN until a release profile records it from measurement (decision owner: the release-profile approver at PROFILE-R1, 2026-11-06 latest).

Fixed constraints that do not wait for measurement:
- Every list endpoint is cursor-paginated with at most 100 rows per page and declares completeness (BP-PAGE-COMPLETENESS-001); no unbounded result set.
- Web surfaces meet WCAG 2.2 AA (BP-GLOBAL-AC-008); the supported-browser and device matrix is the one named by FIRST_SCHOOL_PORTAL_V1 section 7 (current Chrome or Edge on Windows laptops; current Chrome on a current, obtainable low-end Android phone, measured).
- Money uses exact decimal/minor units and one currency per amount; dates use the authoritative school timezone and calendar (BP-GLOBAL-AC-006).
- Sensitive data is minimized, purpose-bound, redacted from telemetry and retained or deleted under the approved data-class policy (BP-GLOBAL-AC-007); retention periods are planning values for counsel (LB-08), not set here.

Evidence the release profile must record per critical journey of this feature: representative device/OS and adverse network, warm/cold/cache states, percentile task time, error rate, transferred bytes and memory, the measurement method and raw trace, the abort threshold and its owner (`UX_SPEC.md` section 9, UX-BUDGET-AC-001).

Feature-specific constraints:
- **Scale (planning, profile section 9):** up to 1,500 active enrolments at the first school; an end-of-year progression batch is of the order of the whole roster; batches are processed in resumable bounded chunks with per-item transactions and must not hold one long transaction.
- **Concurrency:** a learner has at most one active membership per period (partial unique index); capacity is enforced from authoritative memberships under concurrency (BLUEPRINT.md 2.4), never from a mutable count.
- **Interruption:** a batch resumes from stored item outcomes; no reliance on process memory.
- **Availability and RPO/RTO:** progression is a periodic, non-real-time operation; every acknowledged transition is durable; the platform backup targets apply (LB-32). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in the first profile; learner and school names in any script; dates in the school timezone and calendar (BP-GLOBAL-AC-006); the effective date of a decision is a school-local date.
- **Data retention:** membership history and decisions are academic records retained per the approved policy (LB-08, OPEN); handover packets and transfer-in staging have their own shorter retention classes (OPEN).

---

## Observability & Operations

Every operation emits a redacted structured log line (operation id, request id, tenant and school as opaque ids, outcome class, latency; never request bodies, credentials, tokens or personal data), a counter and latency histogram by outcome, and an audit fact for protected mutations (BP-AUDIT-WRITE-001). Authorization denials are counted and logged without protected identifiers or payloads. Production signals follow BP-GLOBAL-AC-011: user-outcome success, failures, latency, traffic, saturation, queue and reconciliation age, and denials, without high-cardinality or personal-data labels. The alert owner is decided (the platform owner as solo on-call in school hours, OWNER-OPS-001-ONCALL) and alerts route through the OPS-ALERTING-001 provider; numeric alert thresholds and runbooks are profile evidence (LB-26) that stay OPEN until the owner sets them, and any recommended default in this file is a planning value; product analytics and session replay stay off for the first school (LB-26).

Feature-specific signals: counters for `progression.decision.recorded|corrected|refused` by kind, `progression.batch.item.applied|failed|skipped` by outcome class, and `transfer.stage.failed|compensated` by stage; gauges for the age of the oldest batch with unresolved failed items and the oldest transfer saga in a non-terminal stage (no learner labels). A non-zero count of any class-wide or rule-driven progression is an invariant alarm (it must be zero). Alert thresholds and the on-call owner are OPEN (OWNER-OPS-001). Runbook entries: resume an interrupted batch, correct a wrong decision by appended correction, roll a saga forward or compensate it, revoke a handover packet. Support tooling: audit search by decision id, batch id or saga id; no tool edits a membership row.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Network loss during a write | Client request timeout or transport error; no response | Explicit offline/failed state; nothing is saved locally; message says unsaved input is lost if the tab or device is lost | Retry online with the same `intent_id`; the server returns the first outcome (zero-or-one effect) | User retries; if the outcome is indeterminate the UI shows status and reconciles on next load |
| Duplicate or replayed request | Idempotency key collides with an existing intent bound to the same operation, actor, scope and digest | Original result returned; no second record | `idempotency_key` bound to operation + intent + actor/scope + semantic digest; a different digest under the same key is a conflict | None needed; the duplicate is observable in the audit trail |
| Concurrent edit of one record | Version or compare-and-set mismatch | Conflict message naming the changed fields; the user's draft is kept on screen | One ordered outcome; the loser is never silently overwritten | User reloads and reapplies; history preserved |
| Lost response after commit | Client sees timeout though the server committed | Status lookup by intent id shows committed | Reconcile by `intent_id`; uncertainty never converts to a second effect | Read the committed state; no retry-driven duplication |
| Access revoked mid-flow | Authorization re-evaluated at each protected boundary; grant or session revoked | Next call returns the standard denial; screen shows the denied state and keeps no protected data | A revoked actor's in-flight intent is refused at commit, not honoured from a stale check | Re-grant through the grant workflow; sessions re-established through the BFF |
| Sibling-school or foreign-tenant identifier supplied | Scope predicate returns no row | Uniform not-found; no existence signal | No state change | None; denial counted and logged without identifiers |
| Batch interrupted mid-run | Batch state `running` with items missing outcomes after the process dies | Batch shows applied, failed and not-yet-run items separately | Item `intent_id`/`effect_id` stable; rerun skips applied items and never defaults the rest | Resume the batch; resolve failed items individually |
| Concurrent promotion and repeat | Partial unique index or version compare-and-set | One decision is effective; the other is refused with a conflict | One effective membership outcome; both attempts audited | Decider reviews and, if needed, records a correction |
| Target cohort full or removed | Capacity/liveness check inside the transition | Item fails with a capacity outcome | Failure is item-local; no default placement | Adjust capacity or choose another cohort and apply a new approved decision |
| Destination import fails after source handover | Saga stage `failed` at destination enrolment | Both sides show pending/failed; no completion banner | Stage retries are idempotent; compensation preserves source history | Retry the stage or compensate; destination access stays off until effective |
| Consent or authority revoked mid-saga | Authority re-verified at each stage | Saga paused with a reason | Retry reconciles to the same transition without copying the full profile | Re-obtain authority or cancel with compensation |
| Wrong promotion recorded | Human review or appeal | Decision shows a correction action | Correction appends a linked decision; the original is never edited | Appended correction restores the intended membership and notifies as policy requires |

---

## Rollout, Migration & Feature Flags

Release-profile gating comes first: a requirement not named by an approved profile has no reachable success path (BP-RELEASE-AC-001), so this feature ships dark. Nothing is activated by deploying code; activation is the ADR-007 runtime envelope plus the owner's trust decisions (TRUST-R1 by 2026-10-30, TRUST-R2 by 2026-11-16, PROFILE-R1 by 2026-11-06), and no live Supabase action happens before development and testing are complete (owner policy 2026-09-29). Schema changes follow expand/contract: add nullable or new tables and backfill first, dual-read behind the flag, switch reads, then contract in a later release; every migration has a rehearsed rollback or forward-recovery path (BP-GLOBAL-AC-010). A kill switch disables the feature's routes server-side and leaves data intact.

Order: (1) add the new tables empty with RLS and `tenant_id`/`organization_id`; (2) backfill `learner_memberships` and `legacy` decision rows from `student_enrollments`, adding the school via class-section and grade-level joins and quarantining unresolved rows; (3) dual-read comparison; (4) introduce per-learner decisions and stable batch items, then remove class-wide `promote`/`batch-promote` from the default path (the old endpoints answer a disabled response behind the flag rather than keep automatic behaviour); the same disposition applies to `POST /enrollments/:id/transfer`, `POST /enrollments/:id/complete` and to any `PATCH /students/:id/status` value that implies graduation, transfer or promotion: under any profile that does not list the owning row they answer the standard disabled response at the server (BP-RELEASE-AC-001), with a D3 negative test per route, and withdrawal stays with BPA-DOMAIN-PERSISTENCE; (5) saga tables for external transfer ship dark; (6) contract: drop `promoted_to` and `transfer_details` in a later release. Flags: `progression.decisions`, `progression.batches`, `transfer.saga`, each default off. Kill switch answers the standard disabled response and leaves data intact. Rollback: steps 1-3 additive; step 4 reversible by flag while legacy rows remain authoritative. First-school note: the first school's roster arrives through the enrolment rows owned by BPA-RECORD-BOUNDARIES; nothing here is required for launch.

---

## Dependencies, Risks & Open Questions

**Upstream:** [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (learner identity, guardian/payer relationships not to be copied), [Feature 24 — Locale and jurisdiction policy](feature-24-locale-policy.md) (level structure), BPA-RECORD-BOUNDARIES (enrolment, calendar, cohort), BPA-DOMAIN-PERSISTENCE (withdrawal), the finance features ([Feature 19](feature-19-finance-collection.md), [Feature 18](feature-18-finance-adjustments.md): new-period invoices are separate finance commands), BP-EXPORT-001 (export controls, BPB-API-COHORT-EXPORT), OWNER-FILE-001. **Downstream:** report cards, transcripts, alumni (separate opt-in), library and finance clearance (must not block).

| Risk | Mitigation |
|---|---|
| Existing class-wide promotion is mistaken for a lawful progression decision | Replace with per-learner decisions; static and negative tests; legacy endpoints disabled behind the flag |
| A membership table without a school column cannot enforce leaf scope | Add `organization_id`; backfill by joins; quarantine unresolved rows |
| Batch resumes duplicate memberships or create invoices | Stable item identities, partial unique index, invoice creation absent from the batch |
| Graduation drifts into alumni, transcript or GPA features | Out of Scope; unsupported types answer "unavailable pending its own schema" |
| Debt or library custody used as leverage over records | Explicit negative tests; no clearance dependency in transition code |

| Open question | Owner | Due |
|---|---|---|
| The school's written promotion, repeat and graduation policy values and appeal rules | School via owner (LB-07-ACADEMIC) | 2026-11-06 (decision rule in LB-07-ACADEMIC) |
| Whether external transfer is ever enabled for the first school and with which counterpart | Owner | Before D3 for transfer saga |
| Retention of membership history, handover packets and transfer-in staging | Counsel via LB-08 | PROFILE-R1 2026-11-06 |
| Whether tertiary/TVET credit and award rules are ever admitted (variants) | Owner | Before any tertiary profile |
| How existing learners enter the first school's roster (profile section 9 spec gap; row 21 `BP-ENROLMENT-CREATE-001` is reachable only through the disabled admissions chain) | Independent subset review (LB-06), then owner | Before PROFILE-R1 2026-11-06 |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **O-11-1** (DECIDED). Who owns the first_name/last_name to full_name expand/contract on students, guardians, public_users and transport_drivers (BP-LOCALE-NAMES; README structural item)? **Decided value:** Feature 24 owns the shared name-migration helper and the full_name contract (single field, UTF-8, NFC, no assumption of two parts); each record owner adds its model under its own write paths (students: 22, guardians: 21, public_users: 21, transport_drivers: 38), as expand (add full_name, dual-write), backfill, dual-read, then contract (drop NOT NULL VarChar(100) on first_name/last_name) in a later release with zero readers. Until a model lands, BP-LOCALE-NAMES-AC-001 cannot be claimed for it and the single-part-name fixture stays red.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-22-2** (DECIDED). External transfer, tertiary/TVET credit rules, promotion/repeat/graduation in release 1 (22). **Decided value:** None enabled: PROMOTE, REPEAT, REENTER and GRADUATE rows stay disabled; the new period is entered through the onboarding rows; no external transfer; no tertiary credit or award rules.
- **O-22-5** (DECIDED). How existing learners enter the first school's roster (22, 31 Q1; profile section 9 gap). **Decided value:** LB-06-F01 Path 1: BP-LEARNER-ONBOARD-001 and BP-LEARNER-ONBOARD-BATCH-001 (at most 1,500 items, validate then commit, restartable, composite create-and-enrol subject to the second reviewer), school administrator only, typed or pasted, no file, minimum data, nothing historical imported.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Every executable anchor of this feature is a Jest case in the backend. The acceptance criteria are server-boundary invariants (scope refusal, idempotency, concurrency, append-only history, no automatic consequence), and under CLAUDE.md rule 8 and ADR-006 client guards and screens are presentation controls only, so NestJS is the authoritative surface that must prove them; the graph also declares no `.test.tsx`, Playwright or Flutter test path for these tasks. A portal state or accessibility anchor would need a UI-provable criterion plus a Vitest file under `new_paths` in `features/anchors/<FEATURE-ID>.json`; none is invented here, and the screen states in the Screen Requirements section are verified by the accessibility checks below and the D4/D5 review rather than by an anchor. Pyramid and ownership by graph task:

| Layer | Graph task | What it proves | Anchor files (count of cases) |
|---|---|---|---|
| Specification trace | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | every requirement and AC of this file is traceable to PRODUCT_SPEC (SPEC-CASE requirement-trace) | `requirement-trace` (30) |
| Unit: policy helper | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | the nonactivating, versioned policy-input and target-contract boundary behaves per the AC without enabling any operation | `backend/src/common/graph-learner-membership-policy-helper.spec.ts` (30) |
| Unit and contract: server trust/data primitives | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | DTO validation, explicit tenant/school/resource predicates, idempotency and OpenAPI contract of the server primitives | `backend/src/enrollments/dto/bulk-enroll.dto.spec.ts` (1); `backend/src/enrollments/enrollment-create-year-natural-key.spec.ts` (4); `backend/src/enrollments/enrollment-promote-year-natural-key.spec.ts` (6); `backend/src/enrollments/enrollments.controller.spec.ts` (4); `backend/src/students/dto/import-student-record.dto.spec.ts` (4); `backend/src/students/dto/update-student-status.dto.spec.ts` (7); and 1 more files |
| Integration: joined journey | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | primitives compose into the admitted portal journeys with the right states and no direct provider access | `backend/src/enrollments/enrollment-create-concurrency.spec.ts` (4); `backend/src/enrollments/enrollment-serializable-transaction.spec.ts` (4); `backend/src/enrollments/enrollments-bulk.service.spec.ts` (1); `backend/src/enrollments/enrollments.service.spec.ts` (6); `backend/src/students/enrollment-status.spec.ts` (7); `backend/src/students/students-enroll-ops.service.spec.ts` (4); and 1 more files |
| Acceptance, adverse and mutation | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | the AC holds in the target environment, adverse cases are refused, and each controlling check fails when mutated | `backend/src/common/graph-learner-membership-acceptance.spec.ts` (30) |

Gates that must pass before any anchor is claimed (CLAUDE.md verification battery; no result is claimed by this spec):
- Backend authoritative run: verify `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; coverage gate 99/99/99/81 (lines/statements/functions/branches).
- Fast mirror `bash scripts/ci-local-gates.sh`, including the `tsc` gate (ts-jest is transpile-only, so type errors do not fail unit tests), lint, the god-file caps and the semgrep invariants ratchet (`bash scripts/semgrep-invariants-ratchet.sh`; the finding count may never exceed `.semgrep-baseline`).
- OpenAPI freshness: `cd backend && npm run swagger:export`; the `openapi-freshness` gate fails a PR that changes controllers or DTOs without the regenerated `backend/openapi.json`; the TypeScript and Dart projections are regenerated only by the pinned scripts.
- Portal pages touched by D4: `pnpm --filter @brightpath/portal test` (Vitest), MUI only, no direct Supabase business-data calls.
- Mutation proof for every controlling check (BP-GLOBAL-AC-012): revert the guard, watch the anchor fail, restore, watch it pass; the receipt is retained with the anchor, and no skip, mask or implementation-authored assertion is sole proof.
- Real database: migrations and RLS are exercised against a disposable PostgreSQL through the canonical runner, with the non-bypassing role used for RLS negatives and the service role used to prove the backend adds its own predicates; where the runner cannot supply it the item stays OPEN rather than being mocked.
- Load, device and network budgets: profile evidence (UX_SPEC section 9), OPEN until measured; Flutter and device tests are not applicable to the first-school profile.

Feature-specific cases D3 to D5 must contain: (1) a "no automatic progression" test that changes score, attendance and balance fixtures across all transition kinds and asserts zero transitions; (2) replay and concurrency tests for promote, repeat, graduate and re-enter (partial unique index and compare-and-set), asserting one effective membership and a retained prior period; (3) an interrupt-and-resume stress loop for batches with injected failures at random items, asserting stable item identities, no duplicate membership and no invoices; (4) a capacity-change test; (5) a relationship non-inheritance test (guardian, payer, pickup grants absent after transfer and re-entry); (6) saga stage probes asserting zero destination access while pending or failed; (7) a handover-packet minimization test (unapproved financial, clinical, conduct evidence absent) with a debt fixture that must not block; (8) a sibling-school probe during a pending transfer. Load: a roster-sized batch exercised in bounded chunks; no latency figure asserted (OPEN).

---

## DevSecOps & Supply Chain

STRIDE per operation family (mitigations name the control that the anchors prove):

| Operation family | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Progression decisions | Decider identity from the verified session; conflict check against relationships | Append-only decisions; policy and evidence versions bound; partial unique index on active membership | Atomic audit with reason, policy, evidence and intent id | Reasons and appeals visible only to decider, reviewer and authorized staff | Bounded list sizes; throttled writes | No score, attendance, balance or model path can create a decision; batch applier cannot approve |
| Batches | Applier identity verified; each item references an approved decision | Stable item identities; unique index on item intent | Per-item audit | Per-item outcomes shown to authorized staff only | Chunked, resumable processing; one transaction per item | A batch cannot widen the set of approved learners |
| External transfer saga | Counterpart and recipient confirmed before handover | Stage order enforced; packet fields allowlisted | Every stage and compensation audited | Minimum packet only; debt, clinical and conduct evidence excluded unless specifically authorized | Saga count bounded per learner; export throttled | Pending or failed stages grant no destination access; sibling schools gain none |
| Transfer-in staging | Source marked untrusted until verified | Staged apart from local tables; no overwrite path | Admission decision audited | Unmapped sensitive fields dropped at staging | Payload size and field-count limits | Staging cannot create local learners, merges or relationships |

OWASP API Security Top 10 (2023) mapping: API1 broken object-level authorization and API5 broken function-level authorization are answered by the explicit tenant/school/resource predicate plus capability per operation and the uniform not-found; API2 broken authentication by the ADR-005 BFF session (opaque HttpOnly cookie, CSRF contract, no provider token in browser JavaScript); API3 broken object property-level authorization by per-partition response allowlists and DTO whitelisting; API4 unrestricted resource consumption by pagination (max 100), bounded payloads and per-route throttling (limits are provisional until LB-34); API6 unrestricted access to sensitive business flows by idempotent, reviewed workflows; API7 SSRF is not applicable (no server-side fetch of caller URLs in this feature); API8 security misconfiguration by Helmet and the SECURITY_SPEC header policy; API9 improper inventory management by OpenAPI as the single operation inventory and release-profile discovery (LB-12); API10 unsafe consumption of APIs by treating any provider data as untrusted and unverified until reconciled.

Tooling and supply chain: the semgrep rules live in `.claude/semgrep/brightpath-invariants.yml` and run as a ratchet; new invariants for this feature are added there, never as one-off scripts. Secrets are never in code, fixtures or logs; provider credentials stay in custody outside this feature and rotate through the provider-custody process. This feature introduces no new third-party dependency by design; if D3 needs one, record licence, maintenance status, known CVEs and a pinned lockfile entry first, and regenerate the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`). Service roles are least-privilege: the backend `service_role` is used only through the Prisma service with explicit predicates, and no client receives a service key. A signed-release impact exists only through ADR-007: this feature adds catalogue operations that stay unlisted until the owner's trust decisions.

Dependencies: none new. Semgrep rules to add under `.claude/semgrep/brightpath-invariants.yml`: fail any code that derives a membership transition from a score, attendance or balance symbol, any `updateMany` over a whole class section in the progression module, any copy of guardian/payer grant tables inside transition code, and any join from debt or library tables into a transition or export gate. Secrets: handover packets are signed-capability downloads under the file-capability contract; no signed URL is persisted or logged.

---

## Code Quality & Consistency

Layering is controller -> service -> helper: controllers validate DTOs and delegate (cap 150 lines), services orchestrate (cap 200 lines), and scope predicates, transitions and policy rules live in extracted `-helper.ts` / `-guard.ts` files (uncapped); portal sources stay under 300 lines per file by extracting components and hooks. The god-files guard denies growing an over-limit file, so plan edits under the caps. Errors use the registered error envelope and codes (BP-ERROR-CONTRACT-001); ids follow BP-IDENTIFIER-CONTRACT-001. Never hand-edit generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients); regenerate through the pinned scripts and review the whole diff. Naming follows the existing module conventions (`<module>.controller.ts`, `<module>-<concern>.helper.ts`, DTOs under `dto/` with `*.dto.spec.ts`).

Existing modules to reuse and extend (from the D3 write paths): `backend/src/enrollments`, `backend/src/enrollments/dto`, `backend/src/students`, `backend/src/students/dto`. Reuse `common/organization-scope.helper`, `common/keyset-pagination.helper` and `common/tenant-timezone.util` rather than re-implementing scope, paging or timezone logic.

Concrete reuse: keep the enrolment guards (`enrollment-capacity-guard`, `enrollment-tenant-guard`, `enrollment-status-guard`, `enrollment-serializable-transaction`, `enrollment-promotion-fk-guard`) and `student-membership-release.helper` as patterns; add `progression-decision.helper.ts`, `progression-batch-item.helper.ts`, `transfer-saga.helper.ts` and `handover-packet.helper.ts`; do not grow `enrollments-mutations.service.ts` or `enrollments-bulk.service.ts`. Portal `Students.tsx` and `useStudentBatchActions.ts` must be split below 300 lines per file as they change. Status vocabularies come from the backend (no duplicated client enums).

---

## UX Content, Design System & Accessibility

Web uses MUI v7 only (`sx` or `styled()`, no Tailwind in new code) with the portal theme tokens; native Material 3 is not in scope for the first-school profile. Information architecture follows ROUTE_CLASSIFICATION.md (admin workflows under `/portal/*`); navigation and discovery show only operations the active release profile lists, and a deep link to a disabled operation is denied by the server. Copy is plain language: every error says what happened and what to do next, never blames the user and never exposes internal ids or provider text (UX_SPEC). Required screen states for every view: loading, empty, partial, error, offline, stale, denied, conflict, success. Localisation and RTL readiness: strings externalised, no concatenated sentences, plural and gender formatting through the message system, long and multi-part names and non-Latin scripts supported, dates and numbers formatted by locale in the school timezone; the first profile ships English only (OWNER-UX-001). Responsive and low-bandwidth: usable at phone width on a current low-end Android in Chrome, no unbounded lists or images, skeletons instead of spinners that hide layout, and no feature depends on a service worker.

Accessibility checks (WCAG 2.2 AA, BP-GLOBAL-AC-008) and how they are tested: keyboard-only completion of each journey (Vitest plus manual script), accessible names, roles and live regions for status and conflict messages (testing-library queries by role), colour contrast of tokens (design token check), target size at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), focus order and focus return for dialogs, reduced motion, screen-reader pass on the primary journeys (NVDA with Chrome) recorded as profile evidence, and error identification in text rather than colour alone.

Copy examples: decision form note "A person decides this. Scores, attendance and fees are shown for information only."; batch result "20 done, 1 needs attention, 29 not run. Nothing was applied twice."; saga "Waiting for the new school to confirm. They cannot see this learner yet."; handover "These details will be shared with the school you named. Once downloaded they cannot be taken back." Outcomes are never labelled "failed student" or similar.

---

## Compliance & Data Governance

Governing decisions are LB-08 (legal and privacy matrix, retention, lawful basis, rights handling) and the planning default of a standalone, staff-only, English-medium day school whose country is the owner's one outstanding fact (LB-04-FACTS). No legal period, lawful basis or cross-border conclusion is asserted here; each is a planning value for counsel. The platform principles that apply to every data class below: minimise at collection, bind to a purpose, redact from telemetry, encrypt as required, retain and delete under the approved data-class policy, and keep an audit trail of protected mutations (BP-GLOBAL-AC-007).

| Data class | Treatment |
|---|---|
| Learner membership and progression history | Children's personal data; academic record retained per policy (OPEN, LB-08); visible to authorized staff only |
| Decision reasons, appeal and notice | May include conduct, health or family information; restricted audience; separate retention |
| Handover packets | Minimum disclosure to a named recipient, with basis and expiry; export record kept |
| Transfer-in staged records | Untrusted external data; dropped if unmapped; short retention class (OPEN) |
| Audit facts | Opaque ids and operation names |

Lawful basis and consent: progression is a school administrative function; transfers require a lawful basis and, where a child's data moves to another controller, counsel's confirmation (LB-08); consent is purpose-specific, withdrawable and never a blanket enrolment checkbox. Subject access and export: handled manually through the school in V1; decisions and memberships are enumerable per learner. Cross-border transfer: an external destination in another country is a transfer analysis item for counsel (LB-08); the hosting region is OPEN (J-C06). Processor obligations: Vercel and Supabase under the agreement; the receiving institution is an independent controller.

---

## Documentation & Support

API documentation is the generated OpenAPI/Swagger from DTO and decorator metadata (`backend/openapi.json`); every new endpoint carries summary, DTO schemas, error responses and an example. Docs to update in the same change as the code: `docs/architecture/ROUTE_CLASSIFICATION.md` for new portal routes, `docs/architecture/RBAC.md` for the capability additions, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only through the governed graph process, and the living reference for the feature. Release notes name the profile row and state plainly whether the operation is enabled. Training material and support routes are written only for operations the active profile enables; for the first school, nothing in this feature is enabled, so no end-user guide ships with it.

When enabled: a school administrator guide for recording decisions, running and resuming batches, re-entry, and transfers, stating plainly that nothing is automatic. Until enabled no end-user guide ships.

---

## Blueprint Reconciliation

Normative spans: BLUEPRINT.md 7.5 (transfer: request, source decision, destination decision, effective handover, source closure and destination enrolment are distinct; minimum disclosure; saga with no implied access; recovery), 7.6 (progression: separate human-authorized transitions; batches apply approved decisions with stable item identities; completion not conditioned on debt, library custody or conduct; graduation sets no alumni flag), 12.8 (no threshold, rank, attendance, payment or provider result admits, promotes, repeats, graduates or excludes), 17.3 (enrolment creates one exact membership and grants no guardian/payer authority), 20.2 and 20.3 (programme progression and award evidence, tertiary variants).

**Resolved points**
- Blueprint 7.6 and PRODUCT_SPEC agree that promotion is a human, reasoned, versioned decision; FIRST_SCHOOL_PORTAL_V1 lists the movement rows under C (disabled) and the LB-07 decisions invent no thresholds. Resolved: the requirements stand; the first school does not use them.
- Blueprint 20.3 cites "120 credits" and "2.0" as examples. PRODUCT_SPEC AC BP-BLUEPRINT-0552-AC-001 says neither substitutes for a missing rule. Resolved: they are examples only; tertiary credit rules are an admitted variant, not a default.
- Blueprint 20.2 lists successor requirements `BP-PROGRESSION-WITHDRAW-001` and `BP-PROGRESSION-REENTER-001` alongside promote, repeat and graduate; withdrawal is owned by BPA-DOMAIN-PERSISTENCE (list A row 22). Resolved: referenced, not duplicated here.
- Blueprint 7.5 describes internal-network transfer with the same principle; LB-04 makes the first school standalone. Resolved: internal transfer is not specified here and has no V1 meaning.

**Contradictions between the live code and the Blueprint spans**
- `POST /enrollments/promote` and `/batch-promote` move every enrolled student of a class section without a per-learner decision, policy or evidence binding (7.6, 12.8).
- `POST /enrollments/:id/complete` and `PATCH /students/:id/status` mutate status in place without a decision record or retained prior version.
- `student_enrollments` has no school scope column and keeps transfer details in JSON.

**OPEN items**
- OPEN (decision id `DECISION::BP-PROGRESSION-PROMOTE-001`): the school's promotion policy and appeal stages (LB-07-ACADEMIC).
- OPEN (decision id `DECISION::BP-TRANSFER-EXTERNAL-OUT-001`): the lawful basis and export controls for handovers (LB-08, BP-EXPORT-001).
- OPEN (decision id `DECISION::BP-PROGRESSION-GRADUATE-001`): the awards, ceremony and certificate states and any tertiary variant.
- OPEN (decision id `DECISION::BP-BLUEPRINT-0211-001`): the batch size and chunking limits are not decided.
- OPEN (decision id `DECISION::BP-ENROLMENT-CREATE-001`): FIRST_SCHOOL_PORTAL_V1 section 9 records that existing learners cannot enter the first school except through the disabled admissions chain; the independent subset review must settle onboarding. This feature's progression and transfer behaviour does not depend on the answer.

### Source candidates and spans (from BLUEPRINT_RECONCILIATION.json)

| Candidate | Outcome | Disposition | Carried by |
|---|---|---|---|
| `BP-CAND-0206` | Pending transfer does not grant destination learner access. | ACCEPTED | BP-TRANSFER-EXTERNAL-IN-001 (FR-018), BP-TRANSFER-EXTERNAL-OUT-001 (FR-019) |
| `BP-CAND-0207` | Transfer evidence and clearance follow lawful minimum disclosure. | ACCEPTED | BP-TRANSFER-EXTERNAL-OUT-001 (FR-019) |
| `BP-CAND-0208` | Transfer recovery preserves source history and new destination scope. | ACCEPTED | BP-TRANSFER-EXTERNAL-IN-001 (FR-018) |
| `BP-CAND-0209` | External transfer is an explicit recoverable saga. | ACCEPTED | BP-TRANSFER-EXTERNAL-IN-001 (FR-018), BP-TRANSFER-EXTERNAL-OUT-001 (FR-019) |
| `BP-CAND-0210` | Progression is a reasoned human decision with appeal and retained history. | ACCEPTED | BP-PROGRESSION-GRADUATE-001 (FR-014), BP-PROGRESSION-PROMOTE-001 (FR-015), BP-PROGRESSION-REENTER-001 (FR-016), BP-PROGRESSION-REPEAT-001 (FR-017) |
| `BP-CAND-0211` | Progression batches preserve independent learner outcomes under interruption. | ACCEPTED | BP-BLUEPRINT-0211-001 (FR-013) |
| `BP-CAND-0212` | Graduation does not impose debt conditions or create alumni consent. | ACCEPTED | BP-PROGRESSION-GRADUATE-001 (FR-014) |
| `BP-CAND-0352` | Academic outcomes require explicit human policy and preserved historical versions. | ACCEPTED | BP-PROGRESSION-GRADUATE-001 (FR-014), BP-PROGRESSION-PROMOTE-001 (FR-015), BP-PROGRESSION-REPEAT-001 (FR-017) |
| `BP-CAND-0471` | Separate scoped enrollment, transfer and human-authorized academic progression. | ACCEPTED | BP-PROGRESSION-GRADUATE-001 (FR-014), BP-PROGRESSION-PROMOTE-001 (FR-015), BP-PROGRESSION-REENTER-001 (FR-016), BP-PROGRESSION-REPEAT-001 (FR-017) |
| `BP-CAND-0548` | Preserve separate progression mappings and add standing, probation and deferral requirements. | ACCEPTED | BP-PROGRESSION-GRADUATE-001 (FR-014), BP-PROGRESSION-PROMOTE-001 (FR-015), BP-PROGRESSION-REENTER-001 (FR-016), BP-PROGRESSION-REPEAT-001 (FR-017) |
| `BP-CAND-0549` | Evaluate human-authorized progression from exact programme credit/competency rules. | ACCEPTED | BP-PROGRESSION-PROMOTE-001 (FR-015) |
| `BP-CAND-0552` | Freeze programme, results and competency evidence before academic award decisions. | ACCEPTED | BP-PROGRESSION-GRADUATE-001 (FR-014) |
| `BP-CAND-0555` | Separate award, ceremony, certificate issuance and alumni invitation states. | ACCEPTED | BP-PROGRESSION-GRADUATE-001 (FR-014) |

| Span | BLUEPRINT.md location | Classification | Excerpt | Candidate |
|---|---|---|---|---|
| `BP-SPAN-0337` | ## 7.4 Atomic enrolment > ## 7.5 Transfer | NORMATIVE | Internal-network and external transfer use the same minimum-disclosure principle: request, source decision, destination decision, effective handover, source closure and destination enrolment are distinct states. A sibling school... | `BP-CAND-0206` |
| `BP-SPAN-0338` | ## 7.4 Atomic enrolment > ## 7.5 Transfer | NORMATIVE | The owner-approved target-profile policy, followed by exact-artifact release admission, specifies necessary evidence, authority, timing, accommodation/ placement review, destination capacity and disclosure. No fixed certificate... | `BP-CAND-0207` |
| `BP-SPAN-0339` | ## 7.4 Atomic enrolment > ## 7.5 Transfer | NORMATIVE | One idempotent transition preserves source history and establishes new destination scope without copying a full profile or reusing source relationships. Partial handover, duplicate/lost response, changed consent/authority and... | `BP-CAND-0208` |
| `BP-SPAN-0340` | ## 7.4 Atomic enrolment > ## 7.5 Transfer | NORMATIVE | Each local authoritative transition is atomic. Where an external institution or system prevents one database transaction, the transfer is an explicit saga whose pending/failed states grant neither implied destination access nor a... | `BP-CAND-0209` |
| `BP-SPAN-0342` | ## 7.5 Transfer > ## 7.6 Progression, completion and exit | NORMATIVE | Promotion, repeat, graduation/completion, withdrawal, re-entry and any involuntary exclusion are separate human-authorized, versioned transitions. A decision binds its policy and evidence versions, actor/conflict checks, reason... | `BP-CAND-0210` |
| `BP-SPAN-0343` | ## 7.5 Transfer > ## 7.6 Progression, completion and exit | NORMATIVE | Batch execution may apply already approved per-learner decisions, but every learner retains a stable item `intent_id`/server `effect_id` under the same catalogue operation type and an independent outcome. Partial failure, changed... | `BP-CAND-0211` |
| `BP-SPAN-0344` | ## 7.5 Transfer > ## 7.6 Progression, completion and exit | NORMATIVE | Academic completion is not conditioned silently on debt, library custody or conduct. Ceremony timing, awards, national/external examination artifacts and certificate types come only from the approved institution/profile.... | `BP-CAND-0212` |
| `BP-SPAN-0551` | ## 12.7 Privacy, residency and safeguarding > ## 12.8 Curriculum, assessment and institutional diversity | NORMATIVE | The configured policy defines academic periods, subjects, grading, accommodations, progression and documents. No threshold, rank, attendance, payment or provider result automatically admits, promotes, repeats, graduates or... | `BP-CAND-0352` |
| `BP-SPAN-0741` | ## 17.2 Tenant bootstrap, identity and invitation > ## 17.3 Admission, enrollment, transfer and progression | NORMATIVE | Enrollment creates one exact school/period/cohort membership and does not grant guardian/payer authority or future promotion. Transfer closes/creates explicit source/destination scope without copying a “full profile,” blocking... | `BP-CAND-0471` |
| `BP-SPAN-0910` | ### Application Process > ## 20.2 Program Progression | NORMATIVE | **Existing non-approved Product-draft successors:** promotion, repeat, graduation, withdrawal and re-entry map to `BP-PROGRESSION-PROMOTE-001`, `BP-PROGRESSION-REPEAT-001`, `BP-PROGRESSION-GRADUATE-001`... | `BP-CAND-0548` |
| `BP-SPAN-0912` | ## 20.2 Program Progression > ### Year Advancement | NORMATIVE | Progression is an explicit decision in both school and tertiary models. A tertiary profile may evaluate credits, competencies, prerequisites, attempts and standing under one effective-dated programme rule; no taxonomy implies... | `BP-CAND-0549` |
| `BP-SPAN-0921` | ## 20.3 Graduation Requirements > ### Requirements Checking | NORMATIVE | Before issuing an academic completion/award decision, the system evaluates the exact programme/catalog/assessment versions and records the evidence snapshot: 1. **Credits/contact hours:** only if the programme rule names the... | `BP-CAND-0552` |
| `BP-SPAN-0927` | ## 20.3 Graduation Requirements > ### Requirements Checking | NORMATIVE | - Academic award, ceremony eligibility/attendance, certificate issuance and alumni invitation are distinct, idempotent states - Ceremony dates and authorized audiences are versioned and school-local - Certificates/transcripts are... | `BP-CAND-0555` |

### Requirement decisions (from BLUEPRINT_REQUIREMENT_DECISIONS.json)

| Requirement | Decision id | Disposition | Register parent | Source refs | Candidates |
|---|---|---|---|---|---|
| `BP-BLUEPRINT-0211-001` | `DECISION::BP-BLUEPRINT-0211-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§7\|BLUEPRINT.md#BP-CAND-0211 | BP-CAND-0211 |
| `BP-PROGRESSION-GRADUATE-001` | `DECISION::BP-PROGRESSION-GRADUATE-001` | APPROVED_REQUIREMENT | BP-PROGRESSION-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5\|BLUEPRINT.md§20.2 | BP-CAND-0210, BP-CAND-0212, BP-CAND-0352, BP-CAND-0471, BP-CAND-0548, BP-CAND-0552, BP-CAND-0555 |
| `BP-PROGRESSION-PROMOTE-001` | `DECISION::BP-PROGRESSION-PROMOTE-001` | APPROVED_REQUIREMENT | BP-PROGRESSION-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5\|BLUEPRINT.md§20.2 | BP-CAND-0210, BP-CAND-0352, BP-CAND-0471, BP-CAND-0548, BP-CAND-0549 |
| `BP-PROGRESSION-REENTER-001` | `DECISION::BP-PROGRESSION-REENTER-001` | APPROVED_REQUIREMENT | BP-PROGRESSION-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5\|BLUEPRINT.md§20.2 | BP-CAND-0210, BP-CAND-0471, BP-CAND-0548 |
| `BP-PROGRESSION-REPEAT-001` | `DECISION::BP-PROGRESSION-REPEAT-001` | APPROVED_REQUIREMENT | BP-PROGRESSION-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5\|BLUEPRINT.md§20.2 | BP-CAND-0210, BP-CAND-0352, BP-CAND-0471, BP-CAND-0548 |
| `BP-TRANSFER-EXTERNAL-IN-001` | `DECISION::BP-TRANSFER-EXTERNAL-IN-001` | APPROVED_REQUIREMENT | BP-TRANSFER-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5 | BP-CAND-0206, BP-CAND-0208, BP-CAND-0209 |
| `BP-TRANSFER-EXTERNAL-OUT-001` | `DECISION::BP-TRANSFER-EXTERNAL-OUT-001` | APPROVED_REQUIREMENT | BP-TRANSFER-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5 | BP-CAND-0206, BP-CAND-0207, BP-CAND-0209 |

Every decision above carries `implementation_approval: false`, `activation_approval: false` and `canonical_blueprint_admission: false`; none selects a policy value, provider, threshold or profile. Draft status of this file follows from that.

---

## Acceptance Criteria (Gherkin)

### US-22.1 — Promote a learner through an authorized, reasoned decision

#### Scenario: Scores/attendance/balance are evidence only (BP-PROGRESSION-PROMOTE-AC-001)
*   **Given** an authorized decider at leaf S1, a learner with an active membership in the current period, an approved policy version and a target cohort with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-PROMOTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: promote one learner through an authorized, reasoned transition
*   **Then** scores/attendance/balance are evidence only
*   **And** replay, exception, appeal and correction never decide automatically or rewrite history

#### Scenario: Change score/attendance/balance and assert no automatic progression/streaming (BP-BLUEPRINT-0210-R01-AC-001)
*   **Given** an authorized decider at leaf S1, a learner with an active membership in the current period, an approved policy version and a target cohort with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-PROMOTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: promote one learner through an authorized, reasoned transition
*   **Then** change score/attendance/balance and assert no automatic progression/streaming
*   **And** each authorized human decision binds policy, evidence, conflict check, notice and appeal

#### Scenario: A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate (BP-BLUEPRINT-0352-R01-AC-001)
*   **Given** an authorized decider at leaf S1, a learner with an active membership in the current period, an approved policy version and a target cohort with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-PROMOTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: promote one learner through an authorized, reasoned transition
*   **Then** A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate
*   **And** mixed policy versions preserve prior decisions and corrections

#### Scenario: Transfer a learner while debt and conduct records exist (BP-BLUEPRINT-0471-R03-AC-001)
*   **Given** an authorized decider at leaf S1, a learner with an active membership in the current period, an approved policy version and a target cohort with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-PROMOTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: promote one learner through an authorized, reasoned transition
*   **Then** transfer a learner while debt and conduct records exist
*   **And** retain protected history without copying ambient source-school authority or automatically linking payer/guardian grants

#### Scenario: Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral (BP-BLUEPRINT-0548-R01-AC-001)
*   **Given** an authorized decider at leaf S1, a learner with an active membership in the current period, an approved policy version and a target cohort with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-PROMOTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: promote one learner through an authorized, reasoned transition
*   **Then** map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral
*   **And** reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete. Remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry. The proposal cannot claim probation coverage
*   **And** none of those other decisions implicitly creates probation

#### Scenario: Pass a learner's credit threshold under a stale programme rule (BP-BLUEPRINT-0549-AC-001)
*   **Given** an authorized decider at leaf S1, a learner with an active membership in the current period, an approved policy version and a target cohort with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-PROMOTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: promote one learner through an authorized, reasoned transition
*   **Then** pass a learner's credit threshold under a stale programme rule
*   **And** no automatic promotion occurs and the current authorized decision records exact evidence

---

### US-22.2 — Record an authorized repeat transition

#### Scenario: Policy version, notice/appeal, concurrent promotion and correction yield one effective membership outcome with retained (BP-PROGRESSION-REPEAT-AC-001)
*   **Given** a learner at the end of a period, an approved repeat policy version and a concurrent promotion attempt
*   **And** the operation or boundary of `BP-PROGRESSION-REPEAT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized repeat transition
*   **Then** policy version, notice/appeal, concurrent promotion and correction yield one effective membership outcome with retained prior period

#### Scenario: Change score/attendance/balance and assert no automatic progression/streaming (BP-BLUEPRINT-0210-R02-AC-001)
*   **Given** a learner at the end of a period, an approved repeat policy version and a concurrent promotion attempt
*   **And** the operation or boundary of `BP-PROGRESSION-REPEAT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized repeat transition
*   **Then** change score/attendance/balance and assert no automatic progression/streaming
*   **And** each authorized human decision binds policy, evidence, conflict check, notice and appeal

#### Scenario: A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate (BP-BLUEPRINT-0352-R02-AC-001)
*   **Given** a learner at the end of a period, an approved repeat policy version and a concurrent promotion attempt
*   **And** the operation or boundary of `BP-PROGRESSION-REPEAT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized repeat transition
*   **Then** A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate
*   **And** mixed policy versions preserve prior decisions and corrections

#### Scenario: Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral (BP-BLUEPRINT-0548-R02-AC-001)
*   **Given** a learner at the end of a period, an approved repeat policy version and a concurrent promotion attempt
*   **And** the operation or boundary of `BP-PROGRESSION-REPEAT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized repeat transition
*   **Then** map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral
*   **And** reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete. Remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry. The proposal cannot claim probation coverage
*   **And** none of those other decisions implicitly creates probation

---

### US-22.3 — Record graduation without debt conditions or alumni side effects

#### Scenario: Incomplete/contested prerequisites, duplicate execution and later correction preserve the issued decision (BP-PROGRESSION-GRADUATE-AC-001)
*   **Given** a learner with unrelated debt and an overdue library item, an approved graduation rule and published results
*   **And** the operation or boundary of `BP-PROGRESSION-GRADUATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized graduation transition
*   **Then** incomplete/contested prerequisites, duplicate execution and later correction preserve the issued decision and do not invent transcript/GPA capability

#### Scenario: Change score/attendance/balance and assert no automatic progression/streaming (BP-BLUEPRINT-0210-R03-AC-001)
*   **Given** a learner with unrelated debt and an overdue library item, an approved graduation rule and published results
*   **And** the operation or boundary of `BP-PROGRESSION-GRADUATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized graduation transition
*   **Then** change score/attendance/balance and assert no automatic progression/streaming
*   **And** each authorized human decision binds policy, evidence, conflict check, notice and appeal

#### Scenario: Record graduation with unresolved unrelated debt/library custody: no silent completion block (BP-BLUEPRINT-0212-R01-AC-001)
*   **Given** a learner with unrelated debt and an overdue library item, an approved graduation rule and published results
*   **And** the case under test is: Record graduation with unresolved unrelated debt/library custody
*   **And** the operation or boundary of `BP-PROGRESSION-GRADUATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized graduation transition
*   **Then** record graduation with unresolved unrelated debt/library custody: no silent completion block
*   **And** no alumni directory, communication subscription or perpetual access appears without separate eligible-adult opt-in

#### Scenario: A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate (BP-BLUEPRINT-0352-R03-AC-001)
*   **Given** a learner with unrelated debt and an overdue library item, an approved graduation rule and published results
*   **And** the operation or boundary of `BP-PROGRESSION-GRADUATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized graduation transition
*   **Then** A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate
*   **And** mixed policy versions preserve prior decisions and corrections

#### Scenario: Transfer a learner while debt and conduct records exist (BP-BLUEPRINT-0471-R04-AC-001)
*   **Given** a learner with unrelated debt and an overdue library item, an approved graduation rule and published results
*   **And** the operation or boundary of `BP-PROGRESSION-GRADUATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized graduation transition
*   **Then** transfer a learner while debt and conduct records exist
*   **And** retain protected history without copying ambient source-school authority or automatically linking payer/guardian grants

#### Scenario: Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral (BP-BLUEPRINT-0548-R03-AC-001)
*   **Given** a learner with unrelated debt and an overdue library item, an approved graduation rule and published results
*   **And** the operation or boundary of `BP-PROGRESSION-GRADUATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized graduation transition
*   **Then** map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral
*   **And** reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete. Remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry. The proposal cannot claim probation coverage
*   **And** none of those other decisions implicitly creates probation

#### Scenario: Issue an award while a required result is unpublished or changed (BP-BLUEPRINT-0552-AC-001)
*   **Given** a learner with unrelated debt and an overdue library item, an approved graduation rule and published results
*   **And** the operation or boundary of `BP-PROGRESSION-GRADUATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized graduation transition
*   **Then** issue an award while a required result is unpublished or changed
*   **And** freeze the exact approved component evidence and refuse an unsupported completion decision. Evaluate award eligibility across approved credit/contact-hour units, required components, GPA precision/scale and programme-specific research, placement or competency requirements. Missing/contested prerequisites stay pending
*   **And** neither 120 credits nor 2.0 substitutes for a missing rule, and eligibility does not itself issue an award

---

### US-22.4 — Re-enter after withdrawal or graduation as a new membership

#### Scenario: Re-entry references but does not reopen/overwrite the prior membership and revalidates identity, school, period (BP-PROGRESSION-REENTER-AC-001)
*   **Given** a learner whose earlier membership ended by withdrawal, and a current period with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-REENTER-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create one new authorized membership after prior withdrawal/graduation status
*   **Then** re-entry references but does not reopen/overwrite the prior membership and revalidates identity, school, period, capacity and relationships

#### Scenario: Change score/attendance/balance and assert no automatic progression/streaming (BP-BLUEPRINT-0210-R05-AC-001)
*   **Given** a learner whose earlier membership ended by withdrawal, and a current period with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-REENTER-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create one new authorized membership after prior withdrawal/graduation status
*   **Then** change score/attendance/balance and assert no automatic progression/streaming
*   **And** each authorized human decision binds policy, evidence, conflict check, notice and appeal

#### Scenario: Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral (BP-BLUEPRINT-0548-R05-AC-001)
*   **Given** a learner whose earlier membership ended by withdrawal, and a current period with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-REENTER-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create one new authorized membership after prior withdrawal/graduation status
*   **Then** map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral
*   **And** reconciliation reports those distinct missing requirements rather than declaring lifecycle coverage complete. Remove the independent probation/standing decision from a lifecycle proposal while retaining promotion, repetition, withdrawal, graduation and re-entry. The proposal cannot claim probation coverage
*   **And** none of those other decisions implicitly creates probation

#### Scenario: Exercise an authorized repeat, withdrawal and later re-entry independently against their exact policy versions. Each (BP-BLUEPRINT-0471-FRESH011-AC-001)
*   **Given** a learner whose earlier membership ended by withdrawal, and a current period with capacity
*   **And** the operation or boundary of `BP-PROGRESSION-REENTER-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create one new authorized membership after prior withdrawal/graduation status
*   **Then** exercise an authorized repeat, withdrawal and later re-entry independently against their exact policy versions. Each creates its own effective membership transition with retained history
*   **And** denied or concurrent promotion/withdrawal cannot create contradictory membership or inherit source-school, guardian or payer grants

---

### US-22.5 — Progression batches keep independent per-learner outcomes under interruption

#### Scenario: Interrupt after some approved learner transitions: resume stable per-item intent/effect identities (BP-BLUEPRINT-0211-AC-001)
*   **Given** fifty learners each with an approved decision, a batch that fails after twenty, and a capacity change in the target cohort
*   **And** the case under test is: Interrupt after some approved learner transitions
*   **And** the operation or boundary of `BP-BLUEPRINT-0211-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: progression batches preserve independent learner outcomes under interruption)
*   **Then** interrupt after some approved learner transitions: resume stable per-item intent/effect identities without defaulting remainder, duplicate membership or implicit invoices
*   **And** report mixed outcomes and atomic per-item audit

---

### US-22.6 — Admit a minimum external record into one destination scope

#### Scenario: Untrusted source, duplicate identity, partial import, disputed record and correction do not overwrite local history (BP-TRANSFER-EXTERNAL-IN-AC-001)
*   **Given** a destination school S1, an external packet from an unverified source, and an existing learner who may be the same person
*   **And** the operation or boundary of `BP-TRANSFER-EXTERNAL-IN-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: admit a minimum authorized external record into one destination scope
*   **Then** untrusted source, duplicate identity, partial import, disputed record and correction do not overwrite local history or import unmapped sensitive data

#### Scenario: Open a transfer request and query destination school before authorized handover: reveal only approved packet (BP-BLUEPRINT-0206-R02-AC-001)
*   **Given** a destination school S1, an external packet from an unverified source, and an existing learner who may be the same person
*   **And** the case under test is: Open a transfer request and query destination school before authorized handover
*   **And** the operation or boundary of `BP-TRANSFER-EXTERNAL-IN-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: admit a minimum authorized external record into one destination scope
*   **Then** open a transfer request and query destination school before authorized handover: reveal only approved packet, not full learner history
*   **And** source/destination decisions remain distinct

#### Scenario: Lose handover response, revoke consent/authority and retry: reconcile same transition without copying full profile (BP-BLUEPRINT-0208-R02-AC-001)
*   **Given** a destination school S1, an external packet from an unverified source, and an existing learner who may be the same person
*   **And** the case under test is: Lose handover response, revoke consent/authority and retry
*   **And** the operation or boundary of `BP-TRANSFER-EXTERNAL-IN-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: admit a minimum authorized external record into one destination scope
*   **Then** lose handover response, revoke consent/authority and retry: reconcile same transition without copying full profile, reusing source relationships or overwriting source history

#### Scenario: Accept source handover while destination import fails: expose pending/failed stages, no false completion (BP-BLUEPRINT-0209-R01-AC-001)
*   **Given** a destination school S1, an external packet from an unverified source, and an existing learner who may be the same person
*   **And** the case under test is: Accept source handover while destination import fails
*   **And** the operation or boundary of `BP-TRANSFER-EXTERNAL-IN-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: admit a minimum authorized external record into one destination scope
*   **Then** accept source handover while destination import fails: expose pending/failed stages, no false completion or destination authority
*   **And** compensation preserves source history

---

### US-22.7 — Issue a minimum authorized handover to an external destination

#### Scenario: Recipient/destination confirmation, scope, consent/basis, expiry (BP-TRANSFER-EXTERNAL-OUT-AC-001)
*   **Given** a learner with debt and a conduct record, a confirmed destination and a lawful basis
*   **And** the operation or boundary of `BP-TRANSFER-EXTERNAL-OUT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one minimum authorized handover/export to an external destination
*   **Then** recipient/destination confirmation, scope, consent/basis, expiry and irreversible-download warning pass `BP-EXPORT-001` without blocking lawful transfer for unrelated debt

#### Scenario: Open a transfer request and query destination school before authorized handover: reveal only approved packet (BP-BLUEPRINT-0206-R03-AC-001)
*   **Given** a learner with debt and a conduct record, a confirmed destination and a lawful basis
*   **And** the case under test is: Open a transfer request and query destination school before authorized handover
*   **And** the operation or boundary of `BP-TRANSFER-EXTERNAL-OUT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one minimum authorized handover/export to an external destination
*   **Then** open a transfer request and query destination school before authorized handover: reveal only approved packet, not full learner history
*   **And** source/destination decisions remain distinct

#### Scenario: Omit unapproved financial/clinical/conduct evidence from a handover packet (BP-BLUEPRINT-0207-R01-AC-001)
*   **Given** a learner with debt and a conduct record, a confirmed destination and a lawful basis
*   **And** the operation or boundary of `BP-TRANSFER-EXTERNAL-OUT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one minimum authorized handover/export to an external destination
*   **Then** omit unapproved financial/clinical/conduct evidence from a handover packet and prevent debt/library clearance from withholding lawful records without specific proportionate authority

#### Scenario: Accept source handover while destination import fails: expose pending/failed stages, no false completion (BP-BLUEPRINT-0209-R02-AC-001)
*   **Given** a learner with debt and a conduct record, a confirmed destination and a lawful basis
*   **And** the case under test is: Accept source handover while destination import fails
*   **And** the operation or boundary of `BP-TRANSFER-EXTERNAL-OUT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one minimum authorized handover/export to an external destination
*   **Then** accept source handover while destination import fails: expose pending/failed stages, no false completion or destination authority
*   **And** compensation preserves source history

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPA-LEARNER-MEMBERSHIP.json`. D1 rows prove the specification trace; D2 the nonactivating policy-input and target-contract boundary; D3 the server trust/data primitive; D4 the joined journey across admitted surfaces; D5 target acceptance, adverse cases, mutation and recovery evidence.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| US-22.5 Interrupt after some approved learner transitions: resume stable per-item intent/effect identities | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-BLUEPRINT-0211-001 | BP-BLUEPRINT-0211-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.3 Incomplete/contested prerequisites, duplicate execution and later correction preserve the issued decision | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-PROGRESSION-GRADUATE-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.3 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0210-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.3 Record graduation with unresolved unrelated debt/library custody: no silent completion block | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0212-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.3 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0352-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.3 Transfer a learner while debt and conduct records exist | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0471-R04-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.3 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0548-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.3 Issue an award while a required result is unpublished or changed | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0552-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.1 Scores/attendance/balance are evidence only | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-PROGRESSION-PROMOTE-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.1 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0210-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.1 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0352-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.1 Transfer a learner while debt and conduct records exist | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0471-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.1 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0548-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.1 Pass a learner's credit threshold under a stale programme rule | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0549-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.4 Re-entry references but does not reopen/overwrite the prior membership and revalidates identity, school, period | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-PROGRESSION-REENTER-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.4 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0210-R05-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.4 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0548-R05-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.4 Exercise an authorized repeat, withdrawal and later re-entry independently against their exact policy versions. Each | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0471-FRESH011-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.2 Policy version, notice/appeal, concurrent promotion and correction yield one effective membership outcome with retained | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-PROGRESSION-REPEAT-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.2 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0210-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.2 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0352-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.2 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0548-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.6 Untrusted source, duplicate identity, partial import, disputed record and correction do not overwrite local history | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-TRANSFER-EXTERNAL-IN-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.6 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0206-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.6 Lose handover response, revoke consent/authority and retry: reconcile same transition without copying full profile | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0208-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.6 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0209-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.7 Recipient/destination confirmation, scope, consent/basis, expiry | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-TRANSFER-EXTERNAL-OUT-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.7 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0206-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.7 Omit unapproved financial/clinical/conduct evidence from a handover packet | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0207-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.7 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D1-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0209-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-22.5 Interrupt after some approved learner transitions: resume stable per-item intent/effect identities | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-BLUEPRINT-0211-001 | BP-BLUEPRINT-0211-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0211-AC-001 interrupt after some approved learner transitions: resume stable` |
| US-22.3 Incomplete/contested prerequisites, duplicate execution and later correction preserve the issued decision | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-PROGRESSION-GRADUATE-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-PROGRESSION-GRADUATE-AC-001 incomplete/contested prerequisites, duplicate execution` |
| US-22.3 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0210-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0210-R03-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.3 Record graduation with unresolved unrelated debt/library custody: no silent completion block | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0212-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0212-R01-AC-001 record graduation with unresolved unrelated debt/library custody: no` |
| US-22.3 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0352-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0352-R03-AC-001 a changed grade threshold, payment status` |
| US-22.3 Transfer a learner while debt and conduct records exist | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0471-R04-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0471-R04-AC-001 transfer a learner while debt and conduct records exist` |
| US-22.3 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0548-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0548-R03-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.3 Issue an award while a required result is unpublished or changed | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0552-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0552-AC-001 issue an award while a required result is unpublished or changed` |
| US-22.1 Scores/attendance/balance are evidence only | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-PROGRESSION-PROMOTE-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-PROGRESSION-PROMOTE-AC-001 scores/attendance/balance are evidence only` |
| US-22.1 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0210-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0210-R01-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.1 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0352-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0352-R01-AC-001 a changed grade threshold, payment status` |
| US-22.1 Transfer a learner while debt and conduct records exist | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0471-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0471-R03-AC-001 transfer a learner while debt and conduct records exist` |
| US-22.1 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0548-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0548-R01-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.1 Pass a learner's credit threshold under a stale programme rule | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0549-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0549-AC-001 pass a learner's credit threshold under a stale programme rule` |
| US-22.4 Re-entry references but does not reopen/overwrite the prior membership and revalidates identity, school, period | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-PROGRESSION-REENTER-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-PROGRESSION-REENTER-AC-001 re-entry references but does not reopen/overwrite the prior` |
| US-22.4 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0210-R05-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0210-R05-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.4 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0548-R05-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0548-R05-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.4 Exercise an authorized repeat, withdrawal and later re-entry independently against their exact policy versions. Each | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0471-FRESH011-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0471-FRESH011-AC-001 exercise an authorized repeat, withdrawal` |
| US-22.2 Policy version, notice/appeal, concurrent promotion and correction yield one effective membership outcome with retained | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-PROGRESSION-REPEAT-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-PROGRESSION-REPEAT-AC-001 policy version, notice/appeal, concurrent promotion` |
| US-22.2 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0210-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0210-R02-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.2 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0352-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0352-R02-AC-001 a changed grade threshold, payment status` |
| US-22.2 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0548-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0548-R02-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.6 Untrusted source, duplicate identity, partial import, disputed record and correction do not overwrite local history | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-TRANSFER-EXTERNAL-IN-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-TRANSFER-EXTERNAL-IN-AC-001 untrusted source, duplicate identity, partial import` |
| US-22.6 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0206-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0206-R02-AC-001 open a transfer request and query destination school before` |
| US-22.6 Lose handover response, revoke consent/authority and retry: reconcile same transition without copying full profile | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0208-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0208-R02-AC-001 lose handover response, revoke consent/authority` |
| US-22.6 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0209-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0209-R01-AC-001 accept source handover while destination import fails: expose` |
| US-22.7 Recipient/destination confirmation, scope, consent/basis, expiry | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-TRANSFER-EXTERNAL-OUT-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-TRANSFER-EXTERNAL-OUT-AC-001 recipient/destination confirmation, scope, consent/basis, expiry` |
| US-22.7 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0206-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0206-R03-AC-001 open a transfer request and query destination school before` |
| US-22.7 Omit unapproved financial/clinical/conduct evidence from a handover packet | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0207-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0207-R01-AC-001 omit unapproved financial/clinical/conduct evidence from a handover` |
| US-22.7 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D2-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0209-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-policy-helper.spec.ts::LearnerMembership policy helper BP-BLUEPRINT-0209-R02-AC-001 accept source handover while destination import fails: expose` |
| US-22.5 Interrupt after some approved learner transitions: resume stable per-item intent/effect identities | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-BLUEPRINT-0211-001 | BP-BLUEPRINT-0211-AC-001 | `JEST-CASE backend/src/enrollments/dto/bulk-enroll.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0211-AC-001 interrupt after some approved learner transitions: resume stable` |
| US-22.3 Incomplete/contested prerequisites, duplicate execution and later correction preserve the issued decision | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-PROGRESSION-GRADUATE-AC-001 | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::LearnerMembership D3 server primitive BP-PROGRESSION-GRADUATE-AC-001 incomplete/contested prerequisites, duplicate execution` |
| US-22.3 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0210-R03-AC-001 | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0210-R03-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.3 Record graduation with unresolved unrelated debt/library custody: no silent completion block | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0212-R01-AC-001 | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0212-R01-AC-001 record graduation with unresolved unrelated debt/library custody: no` |
| US-22.3 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0352-R03-AC-001 | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0352-R03-AC-001 a changed grade threshold, payment status` |
| US-22.3 Transfer a learner while debt and conduct records exist | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0471-R04-AC-001 | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0471-R04-AC-001 transfer a learner while debt and conduct records exist` |
| US-22.3 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0548-R03-AC-001 | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0548-R03-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.3 Issue an award while a required result is unpublished or changed | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0552-AC-001 | `JEST-CASE backend/src/students/dto/update-student-status.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0552-AC-001 issue an award while a required result is unpublished or changed` |
| US-22.1 Scores/attendance/balance are evidence only | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-PROGRESSION-PROMOTE-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-promote-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-PROGRESSION-PROMOTE-AC-001 scores/attendance/balance are evidence only` |
| US-22.1 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0210-R01-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-promote-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0210-R01-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.1 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0352-R01-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-promote-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0352-R01-AC-001 a changed grade threshold, payment status` |
| US-22.1 Transfer a learner while debt and conduct records exist | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0471-R03-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-promote-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0471-R03-AC-001 transfer a learner while debt and conduct records exist` |
| US-22.1 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0548-R01-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-promote-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0548-R01-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.1 Pass a learner's credit threshold under a stale programme rule | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0549-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-promote-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0549-AC-001 pass a learner's credit threshold under a stale programme rule` |
| US-22.4 Re-entry references but does not reopen/overwrite the prior membership and revalidates identity, school, period | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-PROGRESSION-REENTER-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-create-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-PROGRESSION-REENTER-AC-001 re-entry references but does not reopen/overwrite the prior` |
| US-22.4 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0210-R05-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-create-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0210-R05-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.4 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0548-R05-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-create-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0548-R05-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.4 Exercise an authorized repeat, withdrawal and later re-entry independently against their exact policy versions. Each | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0471-FRESH011-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-create-year-natural-key.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0471-FRESH011-AC-001 exercise an authorized repeat, withdrawal` |
| US-22.2 Policy version, notice/appeal, concurrent promotion and correction yield one effective membership outcome with retained | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-PROGRESSION-REPEAT-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::LearnerMembership D3 server primitive BP-PROGRESSION-REPEAT-AC-001 policy version, notice/appeal, concurrent promotion` |
| US-22.2 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0210-R02-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0210-R02-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.2 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0352-R02-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0352-R02-AC-001 a changed grade threshold, payment status` |
| US-22.2 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0548-R02-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.controller.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0548-R02-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.6 Untrusted source, duplicate identity, partial import, disputed record and correction do not overwrite local history | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-TRANSFER-EXTERNAL-IN-AC-001 | `JEST-CASE backend/src/students/dto/import-student-record.dto.spec.ts::LearnerMembership D3 server primitive BP-TRANSFER-EXTERNAL-IN-AC-001 untrusted source, duplicate identity, partial import` |
| US-22.6 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0206-R02-AC-001 | `JEST-CASE backend/src/students/dto/import-student-record.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0206-R02-AC-001 open a transfer request and query destination school before` |
| US-22.6 Lose handover response, revoke consent/authority and retry: reconcile same transition without copying full profile | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0208-R02-AC-001 | `JEST-CASE backend/src/students/dto/import-student-record.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0208-R02-AC-001 lose handover response, revoke consent/authority` |
| US-22.6 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0209-R01-AC-001 | `JEST-CASE backend/src/students/dto/import-student-record.dto.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0209-R01-AC-001 accept source handover while destination import fails: expose` |
| US-22.7 Recipient/destination confirmation, scope, consent/basis, expiry | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-TRANSFER-EXTERNAL-OUT-AC-001 | `JEST-CASE backend/src/students/students-enroll-ops.controller.spec.ts::LearnerMembership D3 server primitive BP-TRANSFER-EXTERNAL-OUT-AC-001 recipient/destination confirmation, scope, consent/basis, expiry` |
| US-22.7 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0206-R03-AC-001 | `JEST-CASE backend/src/students/students-enroll-ops.controller.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0206-R03-AC-001 open a transfer request and query destination school before` |
| US-22.7 Omit unapproved financial/clinical/conduct evidence from a handover packet | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0207-R01-AC-001 | `JEST-CASE backend/src/students/students-enroll-ops.controller.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0207-R01-AC-001 omit unapproved financial/clinical/conduct evidence from a handover` |
| US-22.7 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D3-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0209-R02-AC-001 | `JEST-CASE backend/src/students/students-enroll-ops.controller.spec.ts::LearnerMembership D3 server primitive BP-BLUEPRINT-0209-R02-AC-001 accept source handover while destination import fails: expose` |
| US-22.5 Interrupt after some approved learner transitions: resume stable per-item intent/effect identities | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-BLUEPRINT-0211-001 | BP-BLUEPRINT-0211-AC-001 | `JEST-CASE backend/src/enrollments/enrollments-bulk.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0211-AC-001 interrupt after some approved learner transitions: resume stable` |
| US-22.3 Incomplete/contested prerequisites, duplicate execution and later correction preserve the issued decision | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-PROGRESSION-GRADUATE-AC-001 | `JEST-CASE backend/src/students/enrollment-status.spec.ts::LearnerMembership D4 joined journey BP-PROGRESSION-GRADUATE-AC-001 incomplete/contested prerequisites, duplicate execution` |
| US-22.3 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0210-R03-AC-001 | `JEST-CASE backend/src/students/enrollment-status.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0210-R03-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.3 Record graduation with unresolved unrelated debt/library custody: no silent completion block | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0212-R01-AC-001 | `JEST-CASE backend/src/students/enrollment-status.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0212-R01-AC-001 record graduation with unresolved unrelated debt/library custody: no` |
| US-22.3 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0352-R03-AC-001 | `JEST-CASE backend/src/students/enrollment-status.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0352-R03-AC-001 a changed grade threshold, payment status` |
| US-22.3 Transfer a learner while debt and conduct records exist | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0471-R04-AC-001 | `JEST-CASE backend/src/students/enrollment-status.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0471-R04-AC-001 transfer a learner while debt and conduct records exist` |
| US-22.3 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0548-R03-AC-001 | `JEST-CASE backend/src/students/enrollment-status.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0548-R03-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.3 Issue an award while a required result is unpublished or changed | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0552-AC-001 | `JEST-CASE backend/src/students/enrollment-status.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0552-AC-001 issue an award while a required result is unpublished or changed` |
| US-22.1 Scores/attendance/balance are evidence only | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-PROGRESSION-PROMOTE-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::LearnerMembership D4 joined journey BP-PROGRESSION-PROMOTE-AC-001 scores/attendance/balance are evidence only` |
| US-22.1 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0210-R01-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0210-R01-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.1 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0352-R01-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0352-R01-AC-001 a changed grade threshold, payment status` |
| US-22.1 Transfer a learner while debt and conduct records exist | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0471-R03-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0471-R03-AC-001 transfer a learner while debt and conduct records exist` |
| US-22.1 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0548-R01-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0548-R01-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.1 Pass a learner's credit threshold under a stale programme rule | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0549-AC-001 | `JEST-CASE backend/src/enrollments/enrollments.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0549-AC-001 pass a learner's credit threshold under a stale programme rule` |
| US-22.4 Re-entry references but does not reopen/overwrite the prior membership and revalidates identity, school, period | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-PROGRESSION-REENTER-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::LearnerMembership D4 joined journey BP-PROGRESSION-REENTER-AC-001 re-entry references but does not reopen/overwrite the prior` |
| US-22.4 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0210-R05-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0210-R05-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.4 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0548-R05-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0548-R05-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.4 Exercise an authorized repeat, withdrawal and later re-entry independently against their exact policy versions. Each | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0471-FRESH011-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-create-concurrency.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0471-FRESH011-AC-001 exercise an authorized repeat, withdrawal` |
| US-22.2 Policy version, notice/appeal, concurrent promotion and correction yield one effective membership outcome with retained | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-PROGRESSION-REPEAT-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-serializable-transaction.spec.ts::LearnerMembership D4 joined journey BP-PROGRESSION-REPEAT-AC-001 policy version, notice/appeal, concurrent promotion` |
| US-22.2 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0210-R02-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-serializable-transaction.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0210-R02-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.2 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0352-R02-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-serializable-transaction.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0352-R02-AC-001 a changed grade threshold, payment status` |
| US-22.2 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0548-R02-AC-001 | `JEST-CASE backend/src/enrollments/enrollment-serializable-transaction.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0548-R02-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.6 Untrusted source, duplicate identity, partial import, disputed record and correction do not overwrite local history | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-TRANSFER-EXTERNAL-IN-AC-001 | `JEST-CASE backend/src/students/students-mutations-import.service.spec.ts::LearnerMembership D4 joined journey BP-TRANSFER-EXTERNAL-IN-AC-001 untrusted source, duplicate identity, partial import` |
| US-22.6 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0206-R02-AC-001 | `JEST-CASE backend/src/students/students-mutations-import.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0206-R02-AC-001 open a transfer request and query destination school before` |
| US-22.6 Lose handover response, revoke consent/authority and retry: reconcile same transition without copying full profile | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0208-R02-AC-001 | `JEST-CASE backend/src/students/students-mutations-import.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0208-R02-AC-001 lose handover response, revoke consent/authority` |
| US-22.6 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0209-R01-AC-001 | `JEST-CASE backend/src/students/students-mutations-import.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0209-R01-AC-001 accept source handover while destination import fails: expose` |
| US-22.7 Recipient/destination confirmation, scope, consent/basis, expiry | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-TRANSFER-EXTERNAL-OUT-AC-001 | `JEST-CASE backend/src/students/students-enroll-ops.service.spec.ts::LearnerMembership D4 joined journey BP-TRANSFER-EXTERNAL-OUT-AC-001 recipient/destination confirmation, scope, consent/basis, expiry` |
| US-22.7 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0206-R03-AC-001 | `JEST-CASE backend/src/students/students-enroll-ops.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0206-R03-AC-001 open a transfer request and query destination school before` |
| US-22.7 Omit unapproved financial/clinical/conduct evidence from a handover packet | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0207-R01-AC-001 | `JEST-CASE backend/src/students/students-enroll-ops.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0207-R01-AC-001 omit unapproved financial/clinical/conduct evidence from a handover` |
| US-22.7 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D4-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0209-R02-AC-001 | `JEST-CASE backend/src/students/students-enroll-ops.service.spec.ts::LearnerMembership D4 joined journey BP-BLUEPRINT-0209-R02-AC-001 accept source handover while destination import fails: expose` |
| US-22.5 Interrupt after some approved learner transitions: resume stable per-item intent/effect identities | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-BLUEPRINT-0211-001 | BP-BLUEPRINT-0211-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0211-AC-001 interrupt after some approved learner transitions: resume stable` |
| US-22.3 Incomplete/contested prerequisites, duplicate execution and later correction preserve the issued decision | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-PROGRESSION-GRADUATE-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-PROGRESSION-GRADUATE-AC-001 incomplete/contested prerequisites, duplicate execution` |
| US-22.3 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0210-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0210-R03-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.3 Record graduation with unresolved unrelated debt/library custody: no silent completion block | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0212-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0212-R01-AC-001 record graduation with unresolved unrelated debt/library custody: no` |
| US-22.3 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0352-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0352-R03-AC-001 a changed grade threshold, payment status` |
| US-22.3 Transfer a learner while debt and conduct records exist | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0471-R04-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0471-R04-AC-001 transfer a learner while debt and conduct records exist` |
| US-22.3 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0548-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0548-R03-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.3 Issue an award while a required result is unpublished or changed | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-GRADUATE-001 | BP-BLUEPRINT-0552-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0552-AC-001 issue an award while a required result is unpublished or changed` |
| US-22.1 Scores/attendance/balance are evidence only | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-PROGRESSION-PROMOTE-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-PROGRESSION-PROMOTE-AC-001 scores/attendance/balance are evidence only` |
| US-22.1 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0210-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0210-R01-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.1 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0352-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0352-R01-AC-001 a changed grade threshold, payment status` |
| US-22.1 Transfer a learner while debt and conduct records exist | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0471-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0471-R03-AC-001 transfer a learner while debt and conduct records exist` |
| US-22.1 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0548-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0548-R01-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.1 Pass a learner's credit threshold under a stale programme rule | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-PROMOTE-001 | BP-BLUEPRINT-0549-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0549-AC-001 pass a learner's credit threshold under a stale programme rule` |
| US-22.4 Re-entry references but does not reopen/overwrite the prior membership and revalidates identity, school, period | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-PROGRESSION-REENTER-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-PROGRESSION-REENTER-AC-001 re-entry references but does not reopen/overwrite the prior` |
| US-22.4 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0210-R05-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0210-R05-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.4 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0548-R05-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0548-R05-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.4 Exercise an authorized repeat, withdrawal and later re-entry independently against their exact policy versions. Each | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REENTER-001 | BP-BLUEPRINT-0471-FRESH011-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0471-FRESH011-AC-001 exercise an authorized repeat, withdrawal` |
| US-22.2 Policy version, notice/appeal, concurrent promotion and correction yield one effective membership outcome with retained | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-PROGRESSION-REPEAT-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-PROGRESSION-REPEAT-AC-001 policy version, notice/appeal, concurrent promotion` |
| US-22.2 Change score/attendance/balance and assert no automatic progression/streaming | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0210-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0210-R02-AC-001 change score/attendance/balance and assert no automatic` |
| US-22.2 A changed grade threshold, payment status or attendance percentage cannot automatically promote, repeat or graduate | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0352-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0352-R02-AC-001 a changed grade threshold, payment status` |
| US-22.2 Map promotion/repeat/graduation/withdrawal/re-entry and omit standing/deferral | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-PROGRESSION-REPEAT-001 | BP-BLUEPRINT-0548-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0548-R02-AC-001 map promotion/repeat/graduation/withdrawal/re-entry` |
| US-22.6 Untrusted source, duplicate identity, partial import, disputed record and correction do not overwrite local history | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-TRANSFER-EXTERNAL-IN-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-TRANSFER-EXTERNAL-IN-AC-001 untrusted source, duplicate identity, partial import` |
| US-22.6 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0206-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0206-R02-AC-001 open a transfer request and query destination school before` |
| US-22.6 Lose handover response, revoke consent/authority and retry: reconcile same transition without copying full profile | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0208-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0208-R02-AC-001 lose handover response, revoke consent/authority` |
| US-22.6 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-IN-001 | BP-BLUEPRINT-0209-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0209-R01-AC-001 accept source handover while destination import fails: expose` |
| US-22.7 Recipient/destination confirmation, scope, consent/basis, expiry | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-TRANSFER-EXTERNAL-OUT-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-TRANSFER-EXTERNAL-OUT-AC-001 recipient/destination confirmation, scope, consent/basis, expiry` |
| US-22.7 Open a transfer request and query destination school before authorized handover: reveal only approved packet | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0206-R03-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0206-R03-AC-001 open a transfer request and query destination school before` |
| US-22.7 Omit unapproved financial/clinical/conduct evidence from a handover packet | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0207-R01-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0207-R01-AC-001 omit unapproved financial/clinical/conduct evidence from a handover` |
| US-22.7 Accept source handover while destination import fails: expose pending/failed stages, no false completion | PRODUCT-D5-BPA-LEARNER-MEMBERSHIP | BP-TRANSFER-EXTERNAL-OUT-001 | BP-BLUEPRINT-0209-R02-AC-001 | `JEST-CASE backend/src/common/graph-learner-membership-acceptance.spec.ts::LearnerMembership acceptance BP-BLUEPRINT-0209-R02-AC-001 accept source handover while destination import fails: expose` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 22 (BPA-LEARNER-MEMBERSHIP) from @features/feature-22-learner-membership.md on branch `feature/22-learner-membership`.
Work strictly layer by layer, one graph task at a time, and only after the previous task's evidence is retained:
  D1 PRODUCT-D1-BPA-LEARNER-MEMBERSHIP: keep the requirement trace (SPEC-CASE requirement-trace) true; do not edit requirements to fit code.
  D2 PRODUCT-D2-BPA-LEARNER-MEMBERSHIP: add the nonactivating policy helper and its spec at backend/src/common/graph-learner-membership-policy-helper.spec.ts; it enables no operation and carries no secret, provider or tenant value.
  D3 PRODUCT-D3-BPA-LEARNER-MEMBERSHIP: implement the server-side trust/data primitives behind NestJS DTOs with explicit tenant plus school/resource predicates; regenerate OpenAPI and the TypeScript and Dart client projections through the pinned scripts only.
  D4 PRODUCT-D4-BPA-LEARNER-MEMBERSHIP: compose the D3 primitives into the portal journeys named under Screen Requirements (MUI, same-origin /api BFF); no direct Supabase business-data calls.
  D5 PRODUCT-D5-BPA-LEARNER-MEMBERSHIP: write the acceptance, adverse-case and mutation proofs at backend/src/common/graph-learner-membership-acceptance.spec.ts and retain environment evidence; infer no deployment or production success.
Map every Gherkin scenario to its Test Coverage Map anchor and make each anchor a real, passing case in its canonical check (backend: node scripts/canonical-backend-verification.mjs run, then check, with the Docker daemon verified first).
Respect the god-file caps (service <= 200 lines, controller <= 150) by extracting -helper.ts files; never hand-edit generated files; every schema change is a migration with RLS and tenant_id.
Do not implement behavior not in this spec. Where this spec says OPEN, stop and record the owner decision instead of choosing a value.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-LEARNER-MEMBERSHIP.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-LEARNER-MEMBERSHIP`: `backend/src/enrollments/learner-membership.controller.ts`, `backend/src/enrollments/learner-membership.helper.ts`, `backend/src/enrollments/dto/learner-membership.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all 19 functional requirements (FR-001..FR-019) and Success Criteria SC-001..SC-005 satisfied
- [ ] Test Coverage Map complete: 150 anchors across the five graph tasks in `features/anchors/BPA-LEARNER-MEMBERSHIP.json`, none renamed or weakened to pass
- [ ] no code path promotes, repeats, graduates or excludes a learner from a score, attendance, balance or model value (static check plus negative tests for every transition type)
- [ ] an interrupted batch rerun yields exactly one effective membership per learner and zero implicit invoices (stress loop with injected failures)
- [ ] prior memberships cannot be reopened or overwritten at the database level, and external transfer pending/failed states grant zero destination access and copied relationships
- [ ] legacy `POST /enrollments/promote`, `/enrollments/batch-promote`, `/enrollments/:id/transfer`, `/enrollments/:id/complete` and graduation/transfer/promotion values of `PATCH /students/:id/status` answer the standard disabled response under FIRST_SCHOOL_PORTAL_V1, each with a negative test
- [ ] all seven rows are absent from navigation, OpenAPI discovery and the SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof, and the profile onboarding gap (`DECISION::BP-ENROLMENT-CREATE-001`) is recorded as unresolved here

---

## Out of Scope

- Enrolment creation, calendar and cohort configuration (owned by BPA-RECORD-BOUNDARIES; list A row 21) and withdrawal (owned by BPA-DOMAIN-PERSISTENCE; list A row 22).
- Internal transfer between sibling schools of a network (`BP-TRANSFER-INTERNAL-001`), not meaningful in the standalone first-school topology.
- Transcripts, GPA, certificates, ceremonies, awards and alumni directories or communications (`BP-ALUMNI-001` needs its own eligible-adult opt-in).
- Standing, probation and deferral decisions (Blueprint candidate BP-CAND-0548 reports them as separate missing requirements).
- Tertiary and TVET credit, competency and programme rules (separately admitted variants).
- Invoicing for a new period (a separate finance command; see [Feature 19](feature-19-finance-collection.md)).
- Bulk student import and roster onboarding of existing learners. This is an open gap in `FIRST_SCHOOL_PORTAL_V1.md` section 9 that blocks the profile (no atomic row creates a learner outside the disabled admissions chain). It is not decided here: the independent subset review (LB-06) must decide whether an existing roster record is an authorized prerequisite for `BP-ENROLMENT-CREATE-001` (owned by BPA-RECORD-BOUNDARIES, `DECISION::BP-ENROLMENT-CREATE-001`) or needs a new atomic onboarding row, and a file import also needs OWNER-FILE-001. No behaviour of this feature depends on the outcome.
- Native-app progression screens.

---

## Release Status

Profile positions come from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (itself a DRAFT, unapproved proposal). Nothing in this table enables an operation; enabling needs the ADR-007 envelope and the owner's trust decisions.

| Requirement | Register profile | Record kind | FIRST_SCHOOL_PORTAL_V1 position |
|---|---|---|---|
| `BP-BLUEPRINT-0211-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-PROGRESSION-GRADUATE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-PROGRESSION-PROMOTE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-PROGRESSION-REENTER-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-PROGRESSION-REPEAT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-TRANSFER-EXTERNAL-IN-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-TRANSFER-EXTERNAL-OUT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |

**FIRST_SCHOOL_PORTAL_V1:** `BP-PROGRESSION-PROMOTE-001`, `-REPEAT-001`, `-GRADUATE-001`, `-REENTER-001`, `BP-TRANSFER-EXTERNAL-IN-001` and `BP-TRANSFER-EXTERNAL-OUT-001` are list C: disabled, with no reachable success path. `BP-BLUEPRINT-0211-001` is an unlisted control. The first school's learner lifecycle in V1 is enrolment and withdrawal only (list A rows 21, 22).

**Waiting on owner decisions:** LB-07-ACADEMIC (policy values), LB-04 (topology; external transfer scope), LB-08 and OWNER-EXPORT-001 / OWNER-FILE-001 (handover packets and files).

**Post-launch rows:** all seven. Suggested order: promote, repeat, batch control, re-entry, graduation, then external transfer out and in.

**Activation blockers from the register (generated).** 7 of the 7 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows a release profile enables, and only after the evidence below exists; this file is a Draft control hypothesis, not an approval (every governing decision carries `implementation_approval: false`).

### 1. Specification integrity

Evidence that this file is the correct, current, complete-enough expression of the outcome: it traces 7 PRODUCT_SPEC requirements and 30 acceptance criteria (each cited by id in Functional Requirements, Gherkin and the Test Coverage Map) to 13 accepted Blueprint candidates and 13 normative Blueprint spans (Blueprint Reconciliation), to the release-profile position of every row (Release Status) and to the owner decisions named under Related. Facts cite their source; assumptions are labelled under Assumptions; every material unknown is an OPEN item with a decision id or an owner and due date (Dependencies, Risks & Open Questions), and none is resolved by invention.

Evidence that would prove this specification wrong (falsifiers; any one returns the work to the earliest affected phase and repairs the clause before code or tests are made green against it):

1. The school's real end-of-year practice is a rule-based promotion list reviewed in bulk: the per-learner decision with batch application must still hold, but the review UX would need a bulk-approval step that records an individual decision per learner.
2. Counsel finds that recording the reason for each promotion is not lawful or is disproportionate: the reason field and its audience would be narrowed while the human-decision requirement stays.
3. The first school is not a day school with a single leaf: the sibling-school and internal-transfer assumptions would need to be revisited (LB-04).
4. A live-code review shows that completion or transfer already relies on debt or library clearance in practice: the explicit negative requirements would need migration of existing blocking rules.
5. The expected external counterpart cannot confirm a recipient or stage handover: the saga would need a manual-confirmation stage that still grants no early access.

### 2. Implementation conformance

Chain per requirement: requirement -> acceptance criteria -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control. Detection is the anchor set plus the production signals; containment is the release-profile gate (no row is reachable unless a profile names it), the per-feature flag and the server-side kill switch; reversal is the expand/contract rollback or forward-recovery path in Rollout, Migration & Feature Flags.

| Requirement | ACs | Decision | Implementation boundary (graph tasks) | Independent evidence (D5 acceptance anchors) | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0211-001` | 1 | `DECISION::BP-BLUEPRINT-0211-001` | PRODUCT-D2..D5-BPA-LEARNER-MEMBERSHIP | `backend/src/common/graph-learner-membership-acceptance.spec.ts` | oldest batch with unresolved items; item outcomes by class | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PROGRESSION-GRADUATE-001` | 7 | `DECISION::BP-PROGRESSION-GRADUATE-001` | PRODUCT-D2..D5-BPA-LEARNER-MEMBERSHIP | `backend/src/common/graph-learner-membership-acceptance.spec.ts` | `progression.decision.recorded` by kind | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PROGRESSION-PROMOTE-001` | 6 | `DECISION::BP-PROGRESSION-PROMOTE-001` | PRODUCT-D2..D5-BPA-LEARNER-MEMBERSHIP | `backend/src/common/graph-learner-membership-acceptance.spec.ts` | `progression.decision.recorded\|refused`; automatic-progression alarm (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PROGRESSION-REENTER-001` | 4 | `DECISION::BP-PROGRESSION-REENTER-001` | PRODUCT-D2..D5-BPA-LEARNER-MEMBERSHIP | `backend/src/common/graph-learner-membership-acceptance.spec.ts` | `membership.reentered`; refused revalidations | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PROGRESSION-REPEAT-001` | 4 | `DECISION::BP-PROGRESSION-REPEAT-001` | PRODUCT-D2..D5-BPA-LEARNER-MEMBERSHIP | `backend/src/common/graph-learner-membership-acceptance.spec.ts` | `progression.decision.refused` conflicts | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-TRANSFER-EXTERNAL-IN-001` | 4 | `DECISION::BP-TRANSFER-EXTERNAL-IN-001` | PRODUCT-D2..D5-BPA-LEARNER-MEMBERSHIP | `backend/src/common/graph-learner-membership-acceptance.spec.ts` | `transfer.in.staged\|admitted\|rejected` | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-TRANSFER-EXTERNAL-OUT-001` | 4 | `DECISION::BP-TRANSFER-EXTERNAL-OUT-001` | PRODUCT-D2..D5-BPA-LEARNER-MEMBERSHIP | `backend/src/common/graph-learner-membership-acceptance.spec.ts` | oldest non-terminal saga; `transfer.handover.issued` | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |

A check counts as evidence only if it exercises the authoritative NestJS boundary, can fail (mutation proof, BP-GLOBAL-AC-012), and is bound to the exact tree and environment claimed; a green unit test, a contained release guard or a dormant route is not conformance evidence for the code behind it.

### 3. Completion path

- **IMPLEMENTED**: code written for D2 to D4; verification may still be open.
- **VERIFIED**: every anchor in the Test Coverage Map is green on the exact tree through the canonical backend battery.
- **CODE-CONVERGED**: the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; this proves repository convergence only.
- **RELEASE-READY**: exact artifact, migration, configuration, recovery, security and operational evidence ready for promotion under a named profile.
- **PRODUCTION-COMPLETE**: deployed, the critical journeys below and their SLO signals healthy through the observation window, follow-ups owned.
- **FIXED-NOT-LIVE**: repository work verified but a declared owner action (profile approval, counsel matrix, provider decision, deployment) remains; it is never called deployed or closed, and each such item has a named owner in Open Questions.

Critical journeys that define completion for this feature:

- An authorized decider records a promotion for one learner; a new membership exists and the prior period is retained.
- An end-of-year batch of approved decisions is interrupted and resumed with no duplicates and no invoices.
- A learner with unrelated debt graduates; nothing is blocked and no alumni side effect occurs.
- An external handover is issued as a minimum packet to a confirmed recipient and the saga reaches a terminal state without early destination access.

Observation window, SLO thresholds and the on-call owner are profile evidence and stay OPEN until the owner sets them (OWNER-OPS-001); no number is claimed here.

Reachability: none of the progression or transfer rows is enabled in FIRST_SCHOOL_PORTAL_V1, so for that profile the feature stays dark; the live enrolment and student modules are admitted code serving enrolment and withdrawal, and their class-wide promotion, complete and transfer behaviours are in audit scope and are not conformance evidence. Highest attainable claim in the first profile: VERIFIED and CODE-CONVERGED as dark target code. FIXED-NOT-LIVE items and owners: promotion policy and calendar (school via owner, LB-07-ACADEMIC, 2026-11-06), handover legal basis and export controls (counsel, LB-08), topology and external counterpart (owner, LB-04).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

# Feature: Conduct and Due Process

**Feature ID:** 60
**BrightPath feature:** BPB-CONDUCT-DUE-PROCESS
**Branch pattern:** `feature/60-conduct-due-process`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Handle a school conduct matter - report, safety triage, evidence, hearing, finding, outcome, appeal, restoration and retention - as separate versioned records with fair-process gates, so an allegation is never a finding, emergency protection is never punishment and nothing is sanctioned, fined or referred automatically.
**Graph tasks:** PRODUCT-D1-BPB-CONDUCT-DUE-PROCESS (spec) · PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 62 — Institution Model](feature-62-institution-model.md) (school-leaf scope); the private-file lifecycle (evidence custody, OWNER-FILE-001); counseling and safeguarding features for support and mandatory-reporting boundaries (`BP-SAFEGUARDING-DOMAIN-BOUNDARY-001`); [Feature 27](feature-27-offline-boundaries.md) and [Feature 28](feature-28-offline-recovery.md) for offline custody; the grant/delegation rows for purpose partitions
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0734-001` .. `0748-001` and `0743-APPEAL/FINDING/OUTCOME-EXECUTE/RETENTION-001`; candidate family `BP-CONDUCT-001`; BLUEPRINT.md conduct chapter (candidates BP-CAND-0734..0748); `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001`; ADR-005/006/007; owner decisions LB-08 (legal/privacy), OWNER-FILE-001, LB-18; `FIRST_SCHOOL_PORTAL_V1.md` section 5 (discipline not collected)

---

## User Stories

### US-60.1: Intake records an allegation, not a finding
**As a** teacher, security guard or other authorized reporter, and the safety triager  
**I want to** record a report with minimal scoped provenance, replay it safely and have it triaged for safety by an independent authority  
**So that** intake never implies guilt, a sanction, a criminal label or broad disclosure

**Priority:** P1  
**Independent test:** Record a report alleging misconduct; the learner status is "allegation"; replay the report and get one intake; label it criminal without referral authority and see it refused  
**Acceptance scenarios:** see ### US-60.1 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0734-001, BP-BLUEPRINT-0737-001, BP-BLUEPRINT-0742-001

### US-60.2: Emergency protective measures are not punishment
**As a** authorized safety authority  
**I want to** apply the least restrictive time-bounded protective measure for current triage with manual escalation available  
**So that** protection of people cannot be read as a finding or sanction and always gets independent review

**Priority:** P1  
**Independent test:** Create an emergency measure; it shows an expiry and review-by time, cannot appear as a finding or sanction, and escalates when the review is overdue  
**Acceptance scenarios:** see ### US-60.2 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0735-001

### US-60.3: Separate versioned records and partitioned access
**As a** conduct officer, evidence custodian and school administrator  
**I want to** keep protective measure, investigation, allegation, evidence disclosure, finding, sanction, appeal, correction and restoration as independent versioned records with purpose-partitioned access  
**So that** one mutable status cannot collapse them, witnesses and protected evidence are not exposed through general incident access, and school-admin or guardian roles do not see everything

**Priority:** P1  
**Independent test:** Try to read witness statements with general incident access (denied) and to change a case status to alter a finding (rejected); request all partitions as school admin (only granted purposes returned)  
**Acceptance scenarios:** see ### US-60.3 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0736-001, BP-BLUEPRINT-0738-001, BP-BLUEPRINT-0741-001

### US-60.4: Fair hearing and reasoned findings
**As a** learner (and advocate or guardian), impartial decision maker  
**I want to** receive accessible notice, respond meaningfully and have each allegation decided by an impartial current authority with reasons  
**So that** absence or missing accommodation is never read as waiver and no finding is issued without fair process

**Priority:** P1  
**Independent test:** Finalize a hearing with a conflicted panel, a missing accommodation or an absent learner; each is refused until the fair-process condition or an authorized exception is evidenced  
**Acceptance scenarios:** see ### US-60.4 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0739-001, BP-BLUEPRINT-0743-001, BP-BLUEPRINT-0743-FINDING-001

### US-60.5: Proportionate outcomes executed separately from the finding
**As a** authorized outcome approver and independent executor  
**I want to** approve an exact proportionate outcome and execute it only under separate authority, keeping support and money obligations independent  
**So that** a finding alone never executes a sanction and counseling is not converted into punishment

**Priority:** P1  
**Independent test:** Approve an outcome; try to execute it with an active stay or without execution permission (denied); store a fine as exact money on a separately authorized financial effect only  
**Acceptance scenarios:** see ### US-60.5 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0740-001, BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001

### US-60.6: Appeal and restoration
**As a** learner or representative and an independent appeal reviewer  
**I want to** file an accessible timely appeal that is decided by a stale-proof, unconflicted reviewer and that restores records truthfully  
**So that** an overturned finding corrects the learner projection, service outcomes and notices without silently changing protected academic or financial history

**Priority:** P1  
**Independent test:** Overturn a finding on appeal: the learner projection shows the correction, affected service outcomes and notices follow, lawful history is retained, and a conflicted reviewer is denied  
**Acceptance scenarios:** see ### US-60.6 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0743-APPEAL-001

### US-60.7: Conduct policy, rights and no automation
**As a** school administrator and rights officer  
**I want to** version conduct policy by jurisdiction and school authority, keep disability, advocacy, safeguarding and restorative-practice rules authoritative, and prohibit automatic sanctions or inferences  
**So that** no example rule, local custom, category, history or model recommendation can decide an outcome

**Priority:** P1  
**Independent test:** Use an expired policy (outcomes deny); omit the proof standard (only the dependent decision refuses); supply a severe category plus a model recommendation (nothing automatic happens)  
**Acceptance scenarios:** see ### US-60.7 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0744-001, BP-BLUEPRINT-0745-001, BP-BLUEPRINT-0746-001

### US-60.8: Retention, offline drafts and end-to-end verification
**As a** evidence custodian, reporter on a native device and QA  
**I want to** execute a reviewed retention plan across all copies, keep offline report drafts protected without promising eventual-sync protection, and verify the whole due-process chain before activation  
**So that** holds and sealing are honoured, immediate danger gets manual response, and a closed case alone never proves fairness

**Priority:** P1  
**Independent test:** Run a retention plan with one purge, one hold and one seal; save an encrypted offline report draft in danger and see the manual-escalation prompt; run the verification matrix  
**Acceptance scenarios:** see ### US-60.8 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0743-RETENTION-001, BP-BLUEPRINT-0747-001, BP-BLUEPRINT-0748-001

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0734-001): Intake MUST create an `ALLEGATION` record whose learner-facing status stays "allegation"; intake, triage and assignment MUST NOT set a finding, sanction, guilt label or broad disclosure, and the reporter's narrative MUST be stored as reported.
- **FR-002** (BP-BLUEPRINT-0735-001): An emergency protective measure MUST be a distinct record with the least restrictive approved action, an expiry or independent review-by time and a named safety authority; on expiry or missed review it MUST escalate for independent review and it MUST NOT appear in finding or sanction lists.
- **FR-003** (BP-BLUEPRINT-0736-001): Protective measure, investigation, allegation, evidence disclosure, finding, sanction, appeal, correction and restoration MUST be independently versioned, scoped facts with their own authority and history; a single mutable case `status` MUST NOT carry their meaning, and mutating one record MUST NOT traverse another tenant, leaf or resource.
- **FR-004** (BP-BLUEPRINT-0737-001): Incident provenance MUST be minimal: permitted reporter contact and narrative, occurred and reported instants with school time zone, vocabulary and policy version, triage, assigned authority and immutable transition provenance. A "criminal" or external-outcome label MUST be denied unless a separate current referral authority exists; external referral MUST be its own operation.
- **FR-005** (BP-BLUEPRINT-0738-001): Witness identities and protected evidence MUST sit in a purpose partition separate from general incident access, with immutable object custody (digest, custodian, chain events) and legal-hold controls; a wrong-purpose request, a quarantined object or a broken custody chain MUST deny or flag, and correction MUST preserve lawful originals and the attributable gap.
- **FR-006** (BP-BLUEPRINT-0739-001): A hearing MUST bind its exact local and versioned interval, actual notice and accommodation receipts, the authorized participation of learner, advocate or guardian, and minimum evidence and statements; an impartial current decision maker MUST apply the approved proof standard per allegation with reasons and any dissent, and issuance and correction MUST be immutable. Absence MUST NOT be inferred as waiver.
- **FR-007** (BP-BLUEPRINT-0740-001): A sanction or outcome MUST be approved by a separately authorized actor against a valid finding or hearing version with exact proportionate content, reason, local interval and conditions under the current policy; notice, stay/review/appeal and supersession MUST be explicit. Support (counseling) and money obligations MUST be separate records with their own authority; a fine MUST be exact decimal money with currency on a separately authorized financial effect, never a float on the sanction.
- **FR-008** (BP-BLUEPRINT-0741-001): Conduct access MUST be partitioned by purpose (allegation, witness, protected evidence, safeguarding, appeal, outcome). School-admin, group-root and guardian roles MUST NOT gain universal access; each protected partition requires its exact current purpose grant.
- **FR-009** (BP-BLUEPRINT-0742-001): Report intake MUST be idempotent (a stable intent identity: replay returns one intake), MUST run minimum safety triage and MUST offer authorized manual or emergency escalation; an investigator MUST hold a current conflict-checked assignment and the code/policy version, and exculpatory material and allegation status MUST NOT be erased by emergency action.
- **FR-010** (BP-BLUEPRINT-0743-001): Finalizing a finding MUST be refused until accessible notice, a meaningful response opportunity and an authorized advocate are evidenced, or an approved exception is recorded.
- **FR-011** (BP-BLUEPRINT-0743-FINDING-001): After meaningful accessible response and impartial current authority, a finding or dismissal MUST be issued per allegation with reasons under the approved evidentiary standard; missing notice or advocate, a conflicted decision maker or an unsupported allegation MUST NOT yield guilt, and dismissal MUST retain only the lawfully retained audit and correction history without silently sanctioning.
- **FR-012** (BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001): A separately authorized executor MAY apply only the exact policy-approved proportionate outcome of a current valid finding; a missing execution permission, active stay, overturned finding or protected-rights conflict MUST deny before any effect, and correction or restoration MUST use independently authorized forward actions that retain factual and academic/financial history. No sanction policy is invented.
- **FR-013** (BP-BLUEPRINT-0743-APPEAL-001): A timely (filed within the appeal window of the applicable conduct policy version, or under a recorded deadline exception) accessible appeal MUST be decided by a non-conflicted current reviewer with a reasoned versioned decision that supersedes affected outcomes and records actual restoration; the learner projection, separately authorized service outcomes and notices MUST reflect the correction while lawful history is retained and protected academic or financial history is not changed implicitly. Stale or conflicted reviewers MUST be denied and unavailable channels MUST follow approved accessibility or outage exceptions.
- **FR-014** (BP-BLUEPRINT-0743-RETENTION-001): A separately authorized operator MUST execute one exact reviewed retention plan across evidence, projections, exports and backups with a completed or explicit-exception state per copy; a legal hold MUST prevent destruction; sealing MUST deny ordinary access without pretending the object was deleted; aggregate differencing MUST NOT identify a protected learner; no legal retention period is invented.
- **FR-015** (BP-BLUEPRINT-0744-001): Conduct policy MUST be versioned by competent jurisdiction and school authority. A decision MUST deny when the exact applicable rule or version is missing or expired (violation/severity vocabulary, proof standard, decision authority, protective/outcome/duration rule, repeat and academic-integrity treatment, restorative option, appeal window); only the dependent decision refuses, the missing competent policy is named, and no example or automatic sanction is applied.
- **FR-016** (BP-BLUEPRINT-0745-001): No category, severity, history or model recommendation MAY automatically suspend, expel, fine, change a grade, notify police or external agencies, or establish guilt. A decision-support proposal MUST be explainable, contestable, bias-evaluated and visible only to actors entitled to its minimum sources; disability and safeguarding context MUST NOT be replaced by labels.
- **FR-017** (BP-BLUEPRINT-0746-001): Current competent rights and safeguarding policy MUST govern: local custom MUST NOT bypass disability rights, safe advocacy or safeguarding escalation, and restorative participation MUST be voluntary and non-retaliatory.
- **FR-018** (BP-BLUEPRINT-0747-001): Offline conduct drafts MUST live in an encrypted principal/tenant/school partition with bounded durable intent; the UI MUST route urgent manual or emergency response in immediate danger and MUST NOT promise background sync as protection; submission and unsynced-data recovery states MUST be truthful and MUST NOT leak protected reports across logout, user switch, revocation, custody change or device loss.
- **FR-019** (BP-BLUEPRINT-0748-001): Before activation the due-process chain MUST be verified by a matrix covering direct-object and cross-school access, stale role, conflicted panel, evidence tamper and misuse, replayed report, withdrawn or disproven allegation, emergency-authority misuse, withheld notice, unavailable advocate, policy change, appeal and correction, lawful hold, sealing, offline drafting, device loss and aggregate re-identification; a closed case alone MUST NOT satisfy acceptance.
- **FR-020** (BP-BLUEPRINT-0734-001, BP-BLUEPRINT-0735-001, BP-BLUEPRINT-0736-001, BP-BLUEPRINT-0737-001, BP-BLUEPRINT-0738-001, BP-BLUEPRINT-0739-001, BP-BLUEPRINT-0740-001, BP-BLUEPRINT-0741-001, BP-BLUEPRINT-0742-001, BP-BLUEPRINT-0743-001, BP-BLUEPRINT-0744-001, BP-BLUEPRINT-0745-001, BP-BLUEPRINT-0746-001, BP-BLUEPRINT-0747-001, BP-BLUEPRINT-0748-001, BP-BLUEPRINT-0743-APPEAL-001, BP-BLUEPRINT-0743-FINDING-001, BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001, BP-BLUEPRINT-0743-RETENTION-001): Every query and write MUST explicitly predicate tenant, school leaf and resource because Prisma uses `service_role` and bypasses RLS; the existing pass-through of `Prisma.behavior_incidentsUncheckedCreateInput` MUST be replaced by validated DTOs that reject `tenant_id`, status and finding fields; every mutation MUST be idempotent and audited atomically; lists are paginated (max 100); denials are logged without protected identifiers.
- **FR-021** (BP-BLUEPRINT-0734-001, BP-BLUEPRINT-0735-001, BP-BLUEPRINT-0736-001, BP-BLUEPRINT-0737-001, BP-BLUEPRINT-0738-001, BP-BLUEPRINT-0739-001, BP-BLUEPRINT-0740-001, BP-BLUEPRINT-0741-001, BP-BLUEPRINT-0742-001, BP-BLUEPRINT-0743-001, BP-BLUEPRINT-0744-001, BP-BLUEPRINT-0745-001, BP-BLUEPRINT-0746-001, BP-BLUEPRINT-0747-001, BP-BLUEPRINT-0748-001, BP-BLUEPRINT-0743-APPEAL-001, BP-BLUEPRINT-0743-FINDING-001, BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001, BP-BLUEPRINT-0743-RETENTION-001): Conduct data is high-sensitivity child data: minimum disclosure applies on every read, no export or analytics feed may include it by default, and conduct, counseling, health and transport data MUST NOT be combined into a dangerousness label or automatic referral (`BP-SAFEGUARDING-DOMAIN-BOUNDARY-001`).
- **FR-022** (BP-BLUEPRINT-0735-001, BP-BLUEPRINT-0738-001, BP-BLUEPRINT-0741-001): Purpose-grant issue, renewal and withdrawal, and safety or retention assignment appointment, revocation and reinstatement, MUST admit only a person the school has named, through the school-named approver grant (feature 30), for the family of that step: `conduct.purpose_grants`, `conduct.safety_appointments` or `conduct.retention_appointments`. That live nomination is the sole authority: a role title, an administrator or platform account, another family's nomination or any other access grant MUST NOT admit the step, and the request MUST pin the actor's own nomination row and its version. Nobody acts on themselves, however their identifier is spelled, and impersonation MUST be refused. Where the school has named no usable approver only that step is refused, with `APPROVER_NOT_NAMED_YET`; a person not named is refused with `APPROVER_NOT_NAMED`; neither refusal writes anything. The server MUST decide the actor's nomination before it reads or writes the record a step names, so a person named for no family of that step gets the same answer whether the record exists or not. A safety or retention transition learns its family only from the stored record; a person named for one of those two families MUST get, for a record of the other family, the same answer as for no record. The person who receives a grant or an assignment MUST, at issue, renewal, appointment and reinstatement, be an active user of the tenant and a member of that school; a person who belongs only to another school is refused like an unknown person. Withdrawal and revocation MUST stay possible after the person has left.
- **FR-023** (BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001, PROVISIONAL 2026-12-29): The safety and retention assignments of one school, ended ones included, MUST be listed only to a person the school has currently named for `conduct.safety_appointments`, never to a support impersonation session, tenant and school predicated, at most 100 per page. (FR-022 is taken by the open conduct branch.)
- **FR-024** (BP-CONDUCT-PURPOSE-GRANT-READ-001, BP-CONDUCT-AUTHORITY-CANDIDATE-READ-001, PROVISIONAL 2026-12-31): The purpose grants of one school, ended ones included, MUST be listed only to a person the school has currently named for `conduct.purpose_grants`. The staff a ceremony may name MUST be listed only to a person currently named for one of the three conduct families. Neither read admits a support impersonation session; both are tenant and school predicated, at most 100 per page. Both lists of FR-023 and FR-024 answer the reader's own current nomination and the policy version in force, so no identifier is typed.
- **FR-025** (PROVISIONAL 2027-01-01): A conduct policy version MUST be recorded only when one person drafts it and another publishes the version they read, compared under the lock. Both hold, at the acting school, a live stored school grant of `conduct.policy.publish` with its second factor, read again after the lock in the writing transaction and before a stored answer is repeated. No role label admits. A grant at another school, no grant, a support impersonation session and the drafter publishing their own draft MUST be refused and nothing written. Only the newest draft of the school is publishable; another answers `CONDUCT.DRAFT.SUPERSEDED`. A draft is never edited. The portal screen drafts and publishes for the acting school, types no identifier, and its menu entry opens on that grant.
- **FR-026** (BP-CONDUCT-PURPOSE-GRANT-ISSUE-001, BP-CONDUCT-PURPOSE-GRANT-RENEW-001, BP-CONDUCT-PURPOSE-GRANT-WITHDRAW-001, BP-CONDUCT-SAFETY-ASSIGNMENT-APPOINT-001, BP-CONDUCT-SAFETY-ASSIGNMENT-REVOKE-001, BP-CONDUCT-SAFETY-ASSIGNMENT-REINSTATE-001, PROVISIONAL 2026-12-31): The six ceremony routes of FR-022 MUST answer in a runtime that is not release-restricted, each catalogued under its own pending id on no release list, so a release-restricted runtime refuses every one of them.
- **FR-027** (BP-CONDUCT-POLICY-PUBLISH-001, BP-CONDUCT-POLICY-DRAFT-CREATE-001, BP-CONDUCT-POLICY-DRAFT-LIST-001, PROVISIONAL 2027-01-01): The draft, publish and draft-list routes of FR-025 MUST be catalogued under their own pending ids on no release list, so a release-restricted runtime refuses them. A draft and a publication MUST carry an `intent_id`, stored with person, school, act and content in the writing transaction: a repeat of the same person's same content MUST answer the stored result and write nothing; the same intent with any other content or person MUST be refused with `DUPLICATE_INTENT_DIFFERENT_BODY` and write nothing. A request without an intent MUST be refused. The version published carries the draft's identifier and its drafter as creator. (J141, J142)
- **FR-028** (BP-CONDUCT-ASSIGNMENT-DRAFT-CREATE-001, BP-CONDUCT-ASSIGNMENT-DRAFT-APPROVE-001, BP-CONDUCT-ASSIGNMENT-DRAFT-LIST-001, PROVISIONAL 2027-01-01; replaces the one-person issue and renewal of FR-022): A conduct purpose grant MUST take effect only when one person named for `conduct.purpose_grants` drafts it (person, purpose from the closed partition list, end) and another person so named, who is not its subject, approves the version they read, compared under the lock. Only the newest draft for that person and purpose is approvable; a newer one answers `CONDUCT.DRAFT.SUPERSEDED`. The one-step issue and renewal routes MUST refuse with `CONDUCT.AUTHORITY.SECOND_PERSON_REQUIRED`; renewing is drafting again. Withdrawal stays one named person, at once. Each step reads the actor's nomination and any required second factor again inside the writing transaction, stores its intent with person, school, act and content, and refuses the same intent with other content. A grant covers a purpose partition of one school, or one record of it (FR-032).
- **FR-029** (BP-CONDUCT-MEASURE-RESPONSIBILITY-LIST-001, BP-CONDUCT-MEASURE-RESPONSIBILITY-END-001, BP-CONDUCT-MEASURE-RESPONSIBILITY-OWN-LIST-001, BP-CONDUCT-SAFETY-MEASURE-LIST-001, PROVISIONAL 2027-01-01): The person responsible for one learner's safety measure MUST be drafted by one person named for `conduct.safety_appointments` and approved by another, as in FR-028, for a measure in force at that school and an active member of the school. At most one responsibility per measure is live. Either named person MAY end it at once. The assigned person MUST see it on their own list while still a member of the school; nobody else's list carries it, and a support session reads none. No list carries an allegation, incident or narrative.
- **FR-030** (PROVISIONAL 2027-01-01, J142): A person linked to any learner record MUST NOT receive a conduct purpose grant or a safety responsibility, checked when drafted and again when approved, and MUST NOT be offered by the staff picker. The learner a safety measure is about MUST NOT draft, approve or end the responsibility for it.
- **FR-031** (BP-CONDUCT-MEASURE-RESPONSIBILITY-OWN-LIST-001, PROVISIONAL 2027-01-01, J142): The own list MUST carry only current responsibilities (approved, not ended, measure in force) at the reader's acting school; a session with no single acting school is answered none. The server MUST publish the id that opens the own page only, outside a release-restricted runtime, to a person with such a responsibility; no role label or allowlist entry opens it, and the menu shows it to nobody else.
- **FR-032** (BP-CONDUCT-GRANT-RECORD-LIST-001, PROVISIONAL 2027-01-01, J141): A purpose grant MAY name one conduct record (a behaviour incident of that school); no record keeps the meaning of the whole school. A record grant MUST disclose that record for that purpose and no other, and a read that does not know its record MUST NOT count it. The record is checked at draft and approval, is picked from a paged list (at most 100) that only a person named for `conduct.purpose_grants` reads, carrying learner name and day only, and the learner it concerns MUST NOT draft or approve the grant.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0734-001`, `BP-BLUEPRINT-0735-001`, `BP-BLUEPRINT-0736-001`, `BP-BLUEPRINT-0738-001`, `BP-BLUEPRINT-0741-001`, `BP-BLUEPRINT-0743-001`, `BP-BLUEPRINT-0744-001`, `BP-BLUEPRINT-0745-001`, `BP-BLUEPRINT-0746-001`, `BP-BLUEPRINT-0747-001`, `BP-BLUEPRINT-0748-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0737-001`, `BP-BLUEPRINT-0739-001`, `BP-BLUEPRINT-0740-001`, `BP-BLUEPRINT-0742-001`, `BP-BLUEPRINT-0743-APPEAL-001`, `BP-BLUEPRINT-0743-FINDING-001`, `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001`, `BP-BLUEPRINT-0743-RETENTION-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Conduct (`BP-CONDUCT-001`) is a full-scope proposal row; `FIRST_SCHOOL_PORTAL_V1` section 5 lists discipline as "not collected in V1", so nothing here is enabled in the first-school release.
- Every policy value (proof standard, decision authority, durations, appeal windows, vocabularies, retention periods) comes from the competent jurisdiction and the school; none is invented or defaulted (BP-BLUEPRINT-0744).
- Learner and guardian access, accessible-channel provisioning and advocate roles are separate features and decisions (LB-04, LB-08); the spec defines the due-process gates, not those access features.
- Evidence files use the private file lifecycle, disabled in release 1; until it ships, evidence is a typed reference record and custody events are modelled without bytes.
- Counseling and safeguarding mandatory-reporting are separate domains with their own authority; conduct only references them through explicit, authorized links.
- The Flutter security app today queues guard incidents and rounds; conduct report drafting is a distinct admitted operation with an encrypted partition and is not assumed to exist.

---

## Edge Cases

- The same report is submitted twice from two devices with the same intent id: one intake; with different intent ids but identical narrative within the policy window: two intakes flagged "possible duplicate" for the triager, never silently merged.
- The reporter is also a witness: roles are recorded separately; witness identity stays in the witness partition.
- The investigator has an undeclared conflict discovered mid-case: the assignment ends, a new assignment starts, and all prior investigator actions remain attributable.
- The learner is a minor with a disability needing an accessible hearing format: hearing cannot be finalized until the accommodation receipt exists or an approved exception is recorded.
- The learner is absent after valid notice: absence is recorded as a fact; the panel decides under policy without inferring waiver, and the record shows the notice receipts.
- A protective measure expires on a weekend: it escalates to the on-call safety authority rather than lapsing silently.
- An allegation is withdrawn or disproven: the status becomes dismissed/withdrawn with reasons; the original report stays under lawful retention and is not shown broadly.
- A finding is overturned after a sanction was partly executed: restoration is a forward action; executed effects are not erased and the record says what was restored.
- Retention plan hits an object under legal hold: the copy is marked excepted, the hold wins, and the plan reports partial completion truthfully.
- Small class: aggregate conduct counts below the policy minimum are suppressed so a protected learner cannot be identified.
- A school administrator requests all partitions: only partitions with a current purpose grant are returned; the response lists which were withheld by class, not their content.

---

## Success Criteria

- **SC-001**: All 19 acceptance-criterion entries have anchors for D1..D5 (95 anchor rows); every Gherkin scenario passes in the canonical backend check, and the offline draft scenario passes the Flutter widget/integration anchors.
- **SC-002**: No code path in test creates a finding, sanction, fine, grade change, police notification or guilt label from an intake, category, history or model recommendation.
- **SC-003**: A request with only general incident access never returns witness identity or protected evidence (partition matrix, 100 percent denial).
- **SC-004**: Every finalized finding has stored notice receipt, accommodation receipt or approved exception, decision maker conflict check and reasons.
- **SC-005**: Retention plan execution reports a completed or explicit-exception state for 100 percent of copies in the synthetic plan.
- **SC-006**: No test shows protected report content readable after logout, user switch, revocation or simulated device loss on the native draft store.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Scope** | Tenant + school leaf + case/learner resource on every read and write. A group-root user needs an explicit leaf grant naming the purpose; no network-wide conduct reader exists. |
| **Purpose partitions** | `allegation`, `witness`, `protected_evidence`, `safeguarding`, `appeal`, `outcome` are separate purposes, each needing its exact current grant; holding one never implies another. School-admin and guardian are roles, not purposes. |
| **Learner and representative** | A learner (or an authorized guardian/advocate) sees their own notices, hearing record and appeal; never other learners' matters, witness identities or other cases. |
| **Conflict checks** | Investigator, decision maker, appeal reviewer and executor must pass a current conflict check for the case; the reporter and any witness cannot decide; the decision maker cannot be the executor of the same sanction (policy may add pairs). |
| **Separation of duties** | Finding != outcome approval != execution; support and money effects have their own approvers. |
| **Direct object references** | Foreign tenant or school case ids answer `404`; stale role or conflicted participant answers `403` with a typed class (not a case existence leak). |
| **Operators** | Platform operators have no routine access to conduct content; retention operator acts only on a reviewed plan. |
| **Denial logging** | Operation id, purpose, denial class and hashed case reference; never names, narratives or evidence names. |

---

## Key Entities

- **Report / allegation**: reported matter with minimal provenance and a learner-facing status "allegation".
- **Triage and protective measure**: safety triage record and time-bounded measure with independent review-by time.
- **Investigation**: assigned authority, conflict check, exculpatory material list.
- **Evidence item**: object reference with digest, custodian, chain events, hold and seal states; **witness statement** in the witness partition.
- **Hearing**: interval, notice and accommodation receipts, participants, evidence list, decision maker, dissent.
- **Finding / dismissal**: per-allegation reasoned decision with standard and version.
- **Outcome / sanction**: approved proportionate content, interval, conditions, stay and review; **support plan** and **financial obligation** as separate linked records.
- **Execution record**: separately authorized application of an outcome.
- **Appeal and restoration**: appeal, reviewer, decision, supersession and restoration actions.
- **Conduct policy version**: jurisdiction, school, vocabulary, proof standard, authorities, durations, appeal window.
- **Retention plan**: reviewed plan, per-copy result, hold, seal.
- **Offline draft**: encrypted principal/tenant/school-partitioned report draft with durable intent.

---

## API Requirements

Paths below are relative to the global `/api/v1` prefix set in `backend/src/app-setup.ts` (the portal reaches them through the same-origin `/api` BFF of ADR-005).

Existing routes (`backend/src/disciplinary`, `backend/src/files`, `backend/src/security`) are reshaped: `POST|GET|PATCH|DELETE /disciplinary/incidents`, `POST|PATCH /disciplinary/actions`, `POST /disciplinary/actions/:id/complete`, `POST|GET|PATCH /disciplinary/hearings`, `POST /disciplinary/hearings/:id/outcome`, `POST|GET|PATCH /disciplinary/sanctions`, `POST /disciplinary/sanctions/:id/complete`, counseling routes, `POST /files/upload-url`, `POST /files/confirm`. New operations are proposed (operation ids assigned by LB-09). Lists `limit <= 100` (default 25, keyset cursor); mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`; Postgres `idempotency_keys`, 24 h dedup horizon) plus a stable body `intent_id` whose `unique(tenant_id, intent_id)` index is the backstop beyond that horizon; conduct routes use a purpose-grant guard and a dedicated stricter throttle class on top of the `AppThrottlerGuard` per-user defaults in `backend/src/app.module.ts` (5 per 1 s, 30 per 10 s, 120 per 60 s; provisional until LB-34): report intake 10 per 60 s per principal and 200 per 24 h per school, every other conduct mutation 30 per 60 s per principal, conduct reads 60 per 60 s per principal, retention execution 1 concurrent run per tenant. A throttled call returns `429` with `Retry-After`, creates no effect and never blocks the emergency-call prompt, which does not depend on the API.

| Method | Path | Purpose | Key errors |
|--------|------|---------|-----------|
| `POST` | `/conduct/reports` | idempotent intake; body `{ intent_id, narrative, occurredAt, reportedAt, studentRef?, reporterContact? }` (no status/finding fields) | `400`, `403`, `409 DUPLICATE_INTENT_DIFFERENT_BODY` |
| `POST` | `/conduct/reports/:id/triage` | minimum safety triage and assignment | `403`, `404` |
| `POST` | `/conduct/protective-measures` | time-bounded least restrictive measure | `422 NO_EXPIRY`, `403` |
| `POST` | `/conduct/protective-measures/:id/review` | independent review / extend / end | `403` conflicted |
| `POST` | `/conduct/cases/:id/investigations` | assign investigator with conflict check | `403`, `409`, `422 CONFLICT_UNDECLARED` |
| `POST` | `/conduct/cases/:id/evidence` | register evidence reference (typed, later file id) with custody event | `403`, `422` |
| `GET` | `/conduct/cases/:id/witness-statements` | purpose-partitioned read | `403 PURPOSE_REQUIRED` |
| `POST` | `/conduct/cases/:id/hearings` | schedule hearing, record notice and accommodation receipts | `422 NOTICE_MISSING` |
| `POST` | `/conduct/hearings/:id/findings` | issue per-allegation finding or dismissal with reasons | `422 FAIR_PROCESS_INCOMPLETE`, `403 CONFLICTED` |
| `POST` | `/conduct/findings/:id/outcomes` | approve exact proportionate outcome | `403`, `422 POLICY_MISSING` |
| `POST` | `/conduct/outcomes/:id/executions` | execute under separate authority | `403`, `409 STAY_ACTIVE`, `409 FINDING_OVERTURNED` |
| `POST` | `/conduct/findings/:id/appeals` | file appeal | `422 OUT_OF_WINDOW` |
| `POST` | `/conduct/appeals/:id/decisions` | decide appeal, supersede, restore | `403 CONFLICTED`, `409` |
| `POST` | `/conduct/retention-plans/:id/executions` | execute reviewed plan | per-copy result list |
| `GET` | `/conduct/cases` | list the caller's granted partitions only | cursor, `limit<=100` |
| `POST` | `/conduct/offline-drafts/validate` | server contract for typed draft intent (no raw table/creds) | per-item results |

The legacy `DELETE /disciplinary/incidents/:id` and the pass-through create are retired. Fines are never accepted on `/conduct/*`; a financial obligation is a separate finance operation referencing the outcome id.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7): conduct workspace pages for authorised school staff (new pages next to `apps/portal/src/pages/security/*`); learner/guardian screens are native (Flutter, Material 3) or a later portal profile. Native: reporter draft screen in the existing security feature.

- **Report intake form (staff, native)**: plain-language form; "In immediate danger? Call {emergency contact} now" banner shown first; draft saved encrypted; clear status "Saved on this device - not sent" versus "Received".
- **Case list and detail (staff)**: only granted partitions render, withheld partitions show a locked row with the purpose name; protective-measure panel with countdown to independent review; investigation, evidence, hearing, finding, outcome, execution, appeal and restoration as separate tabs with their own versions.
- **Hearing scheduler**: notice and accommodation receipt checklist; "Finalize" disabled until fair-process conditions or an approved exception is recorded, with the reason shown.
- **Learner/representative view**: notices, hearing details in accessible formats, appeal form; never other learners' data.
- **States**: loading skeleton; empty ("No cases"); error alert with safe retry; denied ("You do not have access to this part of the case") without confirming content; offline: portal shows explicit offline state and saves nothing (LB-18); native shows the draft states above.
- **Accessibility**: WCAG 2.2 AA; plain language reading level; screen-reader labels for states; alternatives to colour; touch targets >= 48 dp native; accessible notice formats (large print, audio, sign-language request) are fields on the notice.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

New tables (RLS on; `tenant_id` + school-leaf `organization_id` on each; append-only versions unless noted; money `numeric(18,4)` + `currency char(3)`). Names are proposals.

| Table | Purpose and constraints |
|-------|-------------------------|
| `conduct_reports` | intake: `intent_id` unique per tenant, reporter ref, narrative (encrypted column class), occurred/reported instants + time zone, vocabulary/policy version; no status of guilt |
| `conduct_triage`, `conduct_protective_measures`, `conduct_measure_reviews` | triage and measures: `expires_at NOT NULL`, `review_by NOT NULL`, reviewer != measure author |
| `conduct_investigations`, `conduct_conflict_checks` | assignment with current conflict check required |
| `conduct_evidence_items`, `conduct_custody_events`, `conduct_holds`, `conduct_seals` | immutable object identity (digest), chain events, hold/seal states |
| `conduct_witness_statements` | witness partition; separate purpose grant; identity encrypted |
| `conduct_hearings`, `conduct_notice_receipts`, `conduct_accommodations` | interval, receipts, accommodations; finalize requires receipts or exception row |
| `conduct_findings` | per allegation, reasons, standard, dissent; decision maker != investigator CHECK |
| `conduct_outcomes`, `conduct_executions`, `conduct_stays` | outcome and execution separate; execution requires no active stay and non-overturned finding |
| `conduct_support_links`, `conduct_obligation_links` | references to counseling and finance records; no money columns here |
| `conduct_appeals`, `conduct_appeal_decisions`, `conduct_restorations` | appeal chain with supersession |
| `conduct_policy_versions` | jurisdiction, school, vocabulary, proof standard, authorities, durations, appeal window; `effective_from/to` |
| `conduct_retention_plans`, `conduct_retention_copy_results` | reviewed plan and per-copy result (`COMPLETED`/`EXCEPTED`) |
| `conduct_audit_events` (or the shared audit lane) | atomic with each mutation |

Existing tables to retire or wrap: `behavior_incidents` (single mutable `status`, `witnesses` free text, `resolution_notes`, soft `deleted_at`), `disciplinary_hearings` (`student_present`/`parent_present` booleans, final `decision` text, `minutes_document_url`), `disciplinary_sanctions` (`fine_amount numeric(10,2)` with no currency, appeal columns on the sanction), `discipline_actions`. Migration: expand, dual-write, backfill each legacy incident as a report plus a legacy-labelled record with `source = 'LEGACY'` and no inferred findings (a legacy "resolved" status never becomes a finding), then freeze the old tables read-only. Every migration is reversible until the contract step; no hard delete of conduct history.

---

## Security, Privacy & Offline

- **Threats**: false accusation and unfair process; leaking learner identity or witness identity; tampering with or substituting evidence; conflicted decision makers; automatic sanctions or police referrals from labels or models; retaliation against reporters or witnesses; coerced restorative practice; protected report exposed on a lost phone; aggregate re-identification in small classes; cross-school IDOR.
- **PII classes**: child safeguarding/conduct data (highest class), witness identities, reporter contact, advocate and guardian data, health/disability accommodation data referenced but not copied. Minimum disclosure on every read.
- **Audit events** (atomic): `conduct.report.received`, `conduct.measure.applied|reviewed|expired`, `conduct.investigation.assigned`, `conduct.evidence.registered|custody.changed|hold|seal`, `conduct.hearing.noticed|finalized`, `conduct.finding.issued`, `conduct.outcome.approved|executed`, `conduct.appeal.filed|decided`, `conduct.restoration.recorded`, `conduct.retention.executed`, `conduct.access.denied` (class only).
- **Offline**: an offline report draft is the only offline-capable portion: an allowlisted native operation with an encrypted principal/tenant/school partition, bounded item/byte quota, key/schema/corruption and logout/switch/revocation/device-loss behaviour. Everything else (review, hearing, findings, outcomes, appeals, retention) is online-only. The UI never presents sync as emergency protection. The portal is online-only (LB-18).
- **Signals** (source candidates): `protective_measure_review_age`, `notice_incomplete`, `conduct_access_denied`, `appeal_age`. Recovery: contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review, correction or restoration.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| **Performance (p95)** | Report intake under 400 ms; case list (100 rows, granted partitions) under 600 ms; finding issue under 500 ms. Safety triage notification is not performance-optimised at the cost of correctness. |
| **Phone / data budget** | Native report draft screen and submit payload <= 15 KB without attachments; works on a 2-3 GB RAM Android over 3G; draft save is local and instant; thresholds are profile evidence. |
| **Scale** | A school of 1,500 learners: tens of cases per term; at most a few hundred records per case; no unbounded queries; retention plans operate in bounded batches. |
| **Availability / RPO / RTO** | acknowledged server commits are durable in the primary database; an unsent device draft is lost with the device (the app states the measured RPO); the safety path (phone call) does not depend on the platform. RTO per backend profile. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| **Localisation** | School-local time; notice formats in the learner's language and accessible formats; English first; right-to-left readiness; legal vocabulary per jurisdiction policy version. |
| **Accessibility** | WCAG 2.2 AA; plain-language notices; alternatives for learners with disabilities as accommodation records. |
| **Retention** | Per competent retention plan (none invented); holds override; sealing denies ordinary access; backups included in plan results. |

---

## Observability & Operations

- **Logs**: redacted structured logs with operation id, purpose, denial class, hashed case reference; never narratives, names, witness identities or evidence names.
- **Metrics**: `conduct_protective_measure_review_age_seconds`, `conduct_notice_incomplete_total`, `conduct_access_denied_total{purpose}`, `conduct_appeal_age_seconds`, `conduct_hold_conflict_total`, `conduct_retention_exception_total`, `conduct_offline_draft_unsynced_age_seconds` (client-reported, coarse).
- **Alerts / SLO**: page the on-call safety authority when a protective measure passes its review-by time; ticket when one principal accrues >= 10 `conduct_access_denied_total` within 15 minutes (probe pattern) or any retention run ends with an unexplained copy state; alert on `notice_incomplete` for a scheduled hearing; alert on any conduct response containing a forbidden partition; SLO: 99.9 percent of intake writes acknowledged or refused with a typed reason within 2 s.
- **Audit**: events above; searchable by authorised auditors only (`BP-AUDIT-SEARCH-001`).
- **Runbook**: "Measure overdue for review", "Conflicted decision maker discovered", "Evidence custody gap", "Legal hold conflicts with retention plan", "Lost device with unsent draft".
- **Support tooling**: none with content access; support sees counts and states only.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation / recovery |
|---------|-----------|------------------------|-----------------------------------------|
| Network loss while reporting | Client timeout; no intake for `intent_id` | Draft shown as "Saved on this device - not sent"; emergency call prompt remains | Retry same intent; one intake |
| Lost response after intake | Retry finds intake | Confirmation on retry | Same intake id |
| Provider/channel outage for notices | Notice receipt absent | Hearing cannot finalize; accessible alternative channel offered | Record outage exception or use alternative; no waiver inferred |
| Concurrent edit of a finding | Version compare-and-set | `409` with latest version | Reload; corrections create new versions |
| Reviewer revoked mid-appeal | Scope/conflict check on decision | `403` typed | Reassign reviewer; prior work retained |
| Evidence tamper detected | Digest mismatch / custody gap | Item flagged, access denied | Preserve original, record gap, reassign under independent authority |
| Retention hits a hold | Plan result `EXCEPTED` | Plan shows partial completion | Hold wins; review later |
| Device lost with draft | Remote revoke / next login | Draft unavailable; app states RPO | Re-report from memory; no recovery of lost bytes promised |
| Duplicate request | `unique(intent_id)` | Existing record returned | None |
| Partial write | Single transaction | Rollback | Retry |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: discipline is "not collected in V1"; every `/conduct/*` operation is a new catalogue operation, absent from `FIRST_SCHOOL_PORTAL_V1`, and the legacy `/disciplinary/*` routes stay denied by `ReleaseAdmissionGuard` in production. A later profile enables operations in the order: intake and triage, protective measures, evidence, hearing/finding, outcome/execution, appeal/restoration, retention. Each needs its jurisdiction policy version first.
- **Migration order (expand/contract)**: (1) create the conduct tables; (2) dual-write new reports while legacy tables stay readable; (3) backfill legacy rows as `LEGACY` records without inferring findings; (4) switch reads to conduct tables; (5) freeze legacy tables read-only; (6) archive. Reversible until step 5; never delete.
- **Data import**: existing paper or spreadsheet case files are out of scope until the file lifecycle exists; manual entry only.
- **Flag / kill-switch**: per-operation profile rows; a protective-measure review alert escalates even if other rows are off; retention execution has its own row so it can be stopped.
- **Rollback**: revert to read-only legacy views; conduct histories are append-only and never removed.

---

## Dependencies, Risks & Open Questions

| Risk | Mitigation |
|------|------------|
| Legal and policy values are unknown per jurisdiction | Policy-version gate: only the dependent decision refuses; owner decisions LB-08 |
| Safety harm if staff rely on the app for emergencies | Emergency call prompt on every intake screen; no sync-as-protection wording |
| Schools expect fast sanctions | Execution is separate and needs finding, no stay and permission; training material explains |
| Evidence handling without a file lifecycle | Typed evidence references with custody events until files ship |
| Bias in decision support | Decision support disabled by default; if enabled needs bias evaluation and contestability |
| Overlap with counseling/safeguarding | Explicit links only; `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001` test |
| Large security write-path set (MFA, sessions) in the graph | Anchors target the disciplinary and files specs and one new Flutter test only |

**Upstream**: Feature 62, file lifecycle, grant/purpose rows, counseling/safeguarding features, Features 27/28. **Downstream**: report-card and transcript features read only the executed, appealed-final outcomes they are entitled to.

**Open questions**
1. Competent jurisdiction rules for the first deployment (proof standard, authorities, windows, vocabularies) - owner/counsel via LB-08, before D3.
2. Who is the independent safety authority and appeal reviewer in a one-school profile? - school policy (LB-07), before D3.
3. Is any learner-facing conduct access wanted at launch? - owner (LB-04); assumed no.
4. Acceptable evidence types before the file lifecycle ships - owner (OWNER-FILE-001).
5. Whether restorative practice is offered at all - school decision; no default.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-07-SCHOOL-FACTS** (OWNER-ONLY). School decisions for which the specs deliberately state no default: whether restorative practice is offered (60 Q5), maximum attempts per assignment and whether redo is a separate operation (64 Q3), disposal accounting treatment (58 Q4), clinical authority and protocol content (07), emergency authority holders and templates (09). **Decided value:** Not decided here: each is a fact the school's competent authority supplies through the LB-07 questionnaire (sent within one working day of the school being named, latest 2026-10-26). Until supplied the dependent capability does not exist. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-60-3** (DECIDED). Learner-facing conduct access at launch? **Decided value:** No.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Anchor mix for this feature: DART-CASE x1, JEST-CASE x75, SPEC-CASE x19.

| Layer | Plan for this feature |
|---|---|
| Unit (Jest, mocked Prisma) | Policy helper (`graph-conduct-due-process-policy-helper.spec.ts`): fair-process gate (notice, accommodation, advocate, conflict), partition guard, no-automation rule, policy-version resolution, retention plan evaluation with holds and seals. Disciplinary, files and security services with mocked Prisma. |
| Integration (real PostgreSQL via the canonical Docker battery) | Real PostgreSQL: append-only triggers on findings/outcomes/custody events; CHECKs (measure `expires_at`/`review_by` not null, decision maker != investigator, execution requires no stay); `unique(tenant_id, intent_id)` under concurrent replay; RLS on every new table; legacy backfill never produces a finding. |
| Contract (OpenAPI + generated TypeScript/Dart clients) | OpenAPI for all `/conduct/*` operations; DTOs reject `tenant_id`, status, finding and fine fields and unknown properties; generated TypeScript and Dart projections regenerated; error codes registered. |
| End-to-end (Playwright, portal) | Playwright (portal staff): case workspace shows only granted partitions with locked rows; hearing "Finalize" disabled until receipts exist; appeal decision denies a conflicted reviewer. No learner flows in the first-school profile. |
| Device (Flutter integration_test) | Flutter widget tests plus `integration_test` for the report draft: save offline in "danger" state shows the emergency prompt; kill app, restart, logout, switch user, revoke and simulated device loss never expose another principal's draft; unsynced states are truthful. |
| Load / performance (k6) | k6: 20 concurrent intakes and 100 case-list reads per minute for 5 minutes; p95 within budget; zero duplicate intakes; zero cross-partition leakage. |

**Security and isolation negative cases (each is a required test):**

- Cross-tenant and cross-school case, evidence, hearing, finding and appeal ids answer `404` on every route (IDOR matrix).
- General incident access never returns witness identity or protected evidence.
- School-admin and guardian roles without a purpose grant never receive a protected partition.
- Conflicted or stale investigator, decision maker, reviewer and executor are denied.
- A request that tries to set a finding, sanction, fine or guilt label on intake is rejected.
- Replay with a different body under the same `intent_id` returns `409`.
- Aggregate counts below the policy minimum are suppressed.

**Mutation proofs (revert, watch fail, restore, watch pass):**

- Let intake set a finding and watch the 0734 anchor fail; restore.
- Remove the stay check from execution and watch the EXEC anchor fail; restore.
- Treat absence as waiver in hearing finalization and watch the 0739 anchor fail; restore.
- Skip the hold check in the retention plan and watch the RETENTION anchor fail; restore.
- Store the draft unencrypted and watch the 0747 anchor fail; restore.

Standard gates for every task of this feature: `docker info` first (a dead daemon makes a run exit 0 with an empty log), then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only); god-file caps (backend services <= 200 lines, controllers <= 150, portal source <= 300, Flutter lib <= 200; specs exempt, extract `-helper.ts` files instead); `backend/openapi.json` freshness (`cd backend && npm run swagger:export`) and regenerated TypeScript/Dart projections; semgrep invariants ratchet (`scripts/semgrep-invariants-ratchet.sh`, finding count may not exceed `.semgrep-baseline`); portal `pnpm --filter @brightpath/portal test`; Flutter `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Every guard is proven by a mutation proof (revert the guard, watch the anchor fail, restore, watch it pass) and recorded in `scripts/masterpiece/state.json` with the clause id (`spec_clauses`).

---

## DevSecOps & Supply Chain

**STRIDE per operation group**

| Threat | Scenario | Control |
|---|---|---|
| Spoofing | Someone poses as a reviewer or advocate | Identity from session; reviewer/advocate capability and conflict check at the boundary |
| Tampering | Evidence altered or substituted; finding edited | Digest and custody chain; append-only versions; audit |
| Repudiation | Decision maker denies a finding | Atomic audit with actor, version, reasons |
| Information disclosure | Witness identity or protected report leaks | Purpose partitions; encrypted columns; encrypted device partition; suppression of small aggregates |
| Denial of service | Flooding intake or case list | Dedicated throttle class; page <= 100; intent idempotency |
| Elevation of privilege | School admin or guardian reads all partitions; executor bypasses stay | Purpose grants; execution permission and stay checks; separation of duties |

**OWASP API Top 10 / ASVS mapping**

- API1 BOLA on case/evidence/hearing/appeal ids; API2 broken authentication via session-only identity.
- API3 property-level authorization: no client-set status or finding fields.
- API5 function-level authorization: per-purpose grants on every route.
- API6 sensitive business flows: intake, finding, execution, retention are idempotent and gated.
- API8 misconfiguration: retire `DELETE /disciplinary/incidents/:id` and the unchecked pass-through create.

- OWASP API Top 10 mapping for this feature is given per row; ASVS V4 (access control), V5 (validation), V7 (error handling and logging) and V13 (API) are the controlling chapters.

**SAST / DAST / semgrep:** Semgrep: Prisma `create`/`update` on conduct tables with untyped passthrough input fails; any property named finding/sanction/guilt on an intake DTO fails; log statements containing narrative fields fail. Baseline must not grow.

**Secrets:** Encryption keys for the narrative/witness columns and the device partition are held by the key-custody lane (OPS-KEYS-001) and rotated there; never in code, logs or audit payloads.

**Dependencies and SBOM:** No new runtime dependency planned. A native encrypted-storage plugin or a column-encryption library needs licence, maintenance and CVE review and a pinned lockfile entry in its own change; SBOM impact recorded.

**Least privilege:** `service_role` queries carry explicit tenant + leaf + resource + purpose predicates; migrations create RLS for non-bypass roles; no `anon` grants; retention executor uses a dedicated narrow role limited to the reviewed plan.

---

## Code Quality & Consistency

**Layering.** controller (`disciplinary*.controller.ts`, new `conduct-*.controller.ts`) -> service (`disciplinary-incidents.service.ts`, `disciplinary-hearings.service.ts`, new conduct services) -> helpers (`disciplinary-presider.guard.ts`, `disciplinary-hearing-outcome.helper.ts`, `disciplinary-sanction-*.helper.ts`, new `conduct-fair-process.helper.ts`, `conduct-partition.guard.ts`).

**Reuse (named modules).**

- `disciplinary-access.ts` and `disciplinary-authorization.spec.ts` for access rules (extend to purpose grants)
- `disciplinary-presider.guard.ts` for decision-maker checks (add conflict check)
- `disciplinary-hearing-outcome.helper.ts` compare-and-set pattern
- `files` module (`files.service.ts`, `files-storage-gc.helper.ts`, `path-safety.helper.ts`) for custody and cleanup
- `security-incidents-write.service.ts` intake pattern
- Flutter `apps/flutter/lib/core/offline/*` and `apps/flutter/lib/features/security/screens/incident_save_service.dart`

**Naming and errors.** Error codes registered in the `ErrorCode` enum (`backend/src/common/errors/error-codes.ts`, `DOMAIN.CATEGORY.SPECIFIC` values; none exists for conduct today) before use: `CONDUCT.FAIR_PROCESS.INCOMPLETE`, `CONDUCT.PURPOSE.REQUIRED`, `CONDUCT.CONFLICT.UNDECLARED`, `CONDUCT.CONFLICT.CONFLICTED`, `CONDUCT.STAY.ACTIVE`, `CONDUCT.FINDING.OVERTURNED`, `CONDUCT.POLICY.MISSING`, `CONDUCT.MEASURE.NO_EXPIRY`, `CONDUCT.NOTICE.MISSING`, `CONDUCT.APPEAL.OUT_OF_WINDOW`, `CONDUCT.INTENT.DIFFERENT_BODY` (the short names in API Requirements map one-to-one to these); vocabulary "allegation", "finding", "outcome", "execution", "restoration" used exactly; never "guilty" as a field.

**File-size caps.** Services <= 200 lines, controllers <= 150: new logic in helpers/guards; do not grow `disciplinary.service.ts`; Flutter lib files <= 200 lines.

**Generated code.** Prisma client, OpenAPI and Dart projection via pinned scripts only.

**Sibling consistency.** Same human-review and no-automation vocabulary as Feature 63 support cues; same custody/hold vocabulary as the file features; same offline descriptor as Features 27/28.

---

## UX Content, Design System & Accessibility

**Design system.** Portal MUI v7 `Tabs`, `Chip`, `Alert`, `Dialog`, `Stepper`; native Material 3 forms; no Tailwind; calm palette (no alarm red for allegations); status chips with text.

**Information architecture.** Conduct -> Cases (list, detail with Report, Safety, Evidence, Hearing, Finding, Outcome, Appeal tabs). Native: Report -> Draft -> Sent. Learner/representative view (later profile): Notices -> Hearing -> Appeal.

**Copy and microcopy (plain language, say what to do).**

| Situation | Text |
|---|---|
| Emergency prompt | If someone is in immediate danger, call {emergency contact} now. This app does not send alerts by itself. |
| Draft saved | Saved on this device. Not sent yet. |
| Received | Report received. A safety check is the next step. |
| Finalize blocked | This hearing cannot be finalized: accessible notice has not been recorded yet. |
| Locked partition | You do not have access to witness information for this case. |
| Execution blocked | This outcome cannot be carried out: an appeal stay is active. |
| Allegation label | Allegation - not a finding. |

**Localisation / RTL readiness.** Plain-language notices at a stated reading level, translatable and available in accessible formats (large print, audio, sign-language interpretation request); jurisdiction vocabulary per policy version; RTL readiness through logical properties.

**Responsive and low-bandwidth.** Native report screen works fully offline for drafting and sends a <= 15 KB payload; portal pages <= 40 KB gzipped; no images by default.

**WCAG 2.2 AA checks and how they are tested.**

| Check | How tested |
|---|---|
| Keyboard operation of tabs, hearing scheduler and dialogs | Vitest + testing-library; Playwright keyboard run |
| Screen reader: status chips, locked rows and prompts announced as text | Axe + manual TalkBack/NVDA pass |
| Contrast >= 4.5:1; no meaning by colour alone | Axe color-contrast |
| Touch targets >= 48 dp, emergency prompt first in tab order | Flutter semantics tests |
| Plain-language reading level of notices | Content review checklist with school reviewer |

---

## Compliance & Data Governance

**Data classes and minimisation.**

| Class | Examples in this feature | Minimisation rule |
|---|---|---|
| Child safeguarding / conduct data | allegations, findings, hearing records, outcomes | Highest class: purpose-partitioned, minimum disclosure, encrypted at rest |
| Witness and reporter identity | names, contact | Separate partition; reporter contact only if permitted |
| Evidence | objects and custody events | Typed reference now, private file later; holds and seals |
| Accommodation data | disability or language needs referenced | Reference only; not copied into conduct tables |
| Audit facts | actor, version, purpose | Ids and classes only |

**Lawful basis and consent.** The school is controller acting under its statutory/policy duty; lawful basis, consent where applicable, child-protection duties and any mandatory reporting are set per jurisdiction in the LB-08 legal matrix (open). No basis is assumed here.

**Retention and deletion.** Only by a reviewed retention plan with holds and seals; no legal period invented; backups included in plan results; erasure requests are handled through the school as controller and may be refused when a hold or legal duty applies.

**Subject access / export.** Learner/guardian access, correction and restriction requests follow the rights process (`BP-RIGHTS-*`, disabled in V1 and handled manually through the school); exports exclude witness identities and other learners' data.

**Cross-border transfer.** No conduct data leaves the platform; no analytics or AI provider receives it; hosting region per LB-28; no external referral is automated.

**Processors.** Hosting only (Vercel, Supabase) with processor agreements (LB-08-SUBPROCESSORS); any notice-delivery provider is a processor needing its own agreement.

**Audit trail.** Atomic audit events listed in Security; access denials logged by class; retention execution logged per copy.

All values that need a legal or policy decision are tracked in owner decision LB-08 (legal matrix) and are not invented here.

---

## Documentation & Support

- Swagger for all `/conduct/*` operations with examples of each denial code and the fair-process checklist.
- Conduct officer guide: intake, triage, evidence custody, hearing, finding, outcome, execution, appeal, restoration.
- Reporter guide (native): drafting offline, what "saved" and "sent" mean, emergency prompt.
- Learner/representative guide in accessible formats (later profile).
- Administrator guide: policy versions, purpose grants, retention plans, holds and seals.
- Runbooks: measure overdue, conflicted decision maker, custody gap, retention hold conflict, lost device with draft; release notes; support route: school conduct lead, then platform support with counts only.

---

## Blueprint Reconciliation

BLUEPRINT.md conduct material (candidates BP-CAND-0734..0748) requires separation of allegation from finding, emergency protection from punishment, purpose-partitioned access, fair-process gates, separate execution, appeal and restoration, retention with holds, prohibition of automation, and offline draft protection. All candidates are reconciled as `ACCEPTED` future specifications; profile cells `BP_GLOBAL_AC_001..012` remain `PENDING`.

| Requirement | Kind | Candidate(s) | BLUEPRINT.md source | Disposition |
|---|---|---|---|---|
| `BP-BLUEPRINT-0734-001` | control prerequisite | BP-CAND-0734 | L7365 25.1 Overview | DECISION::BP-BLUEPRINT-0734-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0735-001` | control prerequisite | BP-CAND-0735 | L7373 25.1 Overview | DECISION::BP-BLUEPRINT-0735-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0736-001` | control prerequisite | BP-CAND-0736 | L7380 25.2 Database Tables | DECISION::BP-BLUEPRINT-0736-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0737-001` | atomic requirement | BP-CAND-0737 | L7389 disciplinary_incidents | DECISION::BP-BLUEPRINT-0737-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0738-001` | control prerequisite | BP-CAND-0738 | L7397 disciplinary_incidents | DECISION::BP-BLUEPRINT-0738-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0739-001` | atomic requirement | BP-CAND-0739 | L7404 disciplinary_hearings | DECISION::BP-BLUEPRINT-0739-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0740-001` | atomic requirement | BP-CAND-0740 | L7414 disciplinary_sanctions | DECISION::BP-BLUEPRINT-0740-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0741-001` | control prerequisite | BP-CAND-0741 | L7423 disciplinary_sanctions | DECISION::BP-BLUEPRINT-0741-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0742-001` | atomic requirement | BP-CAND-0742 | L7429 25.3 Candidate Lifecycle Skeleton | DECISION::BP-BLUEPRINT-0742-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0743-001` | control prerequisite | BP-CAND-0743 | L7435 25.3 Candidate Lifecycle Skeleton | DECISION::BP-BLUEPRINT-0743-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0743-APPEAL-001` | atomic requirement | BP-CAND-0736, BP-CAND-0743 | L7380 25.2 Database Tables; L7435 25.3 Candidate Lifecycle Skeleton | DECISION::BP-BLUEPRINT-0743-APPEAL-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0743-FINDING-001` | atomic requirement | BP-CAND-0736, BP-CAND-0743 | L7380 25.2 Database Tables; L7435 25.3 Candidate Lifecycle Skeleton | DECISION::BP-BLUEPRINT-0743-FINDING-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001` | atomic requirement | BP-CAND-0736, BP-CAND-0740, BP-CAND-0743 | L7380 25.2 Database Tables; L7414 disciplinary_sanctions; L7435 25.3 Candidate Lifecycle Skeleton | DECISION::BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0743-RETENTION-001` | atomic requirement | BP-CAND-0736, BP-CAND-0743 | L7380 25.2 Database Tables; L7435 25.3 Candidate Lifecycle Skeleton | DECISION::BP-BLUEPRINT-0743-RETENTION-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0744-001` | control prerequisite | BP-CAND-0744 | L7451 25.4 Violations & Sanctions | DECISION::BP-BLUEPRINT-0744-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0745-001` | control prerequisite | BP-CAND-0745 | L7456 25.4 Violations & Sanctions | DECISION::BP-BLUEPRINT-0745-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0746-001` | control prerequisite | BP-CAND-0746 | L7467 25.5 African Context | DECISION::BP-BLUEPRINT-0746-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0747-001` | control prerequisite | BP-CAND-0747 | L7475 25.5 African Context | DECISION::BP-BLUEPRINT-0747-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0748-001` | control prerequisite | BP-CAND-0748 | L7482 25.5 African Context | DECISION::BP-BLUEPRINT-0748-001 / APPROVED_REQUIREMENT (future specification) |

**Contradictions and resolutions**

| # | Blueprint statement | Contradicts | Resolution |
|---|---------------------|-------------|------------|
| 1 | Allegations are distinct from findings (0734/0736). | `behavior_incidents.status` is one mutable string and `resolution_notes` mixes finding and notes. | Resolved by this feature: separate versioned records; legacy rows labelled `LEGACY`. |
| 2 | Protected evidence and witnesses in separate purpose partitions (0738/0741). | `behavior_incidents.witnesses` is plain text on the incident; `DISCIPLINE_READ_ROLES` role-based access. | Resolved: witness partition and purpose grants; role labels do not create authority. |
| 3 | A finding alone never executes a sanction (EXEC). | Hearing outcome helper finalizes `decision` and sanctions are created independently with `imposed_by`; no stay or execution permission concept. | Resolved: separate execution operation with stay and permission checks. |
| 4 | Sanctions carry no floating fine (0740). | `disciplinary_sanctions.fine_amount numeric(10,2)` without currency. | Resolved: money moves to a separately authorized obligation link with currency. |
| 5 | Meaningful response and appeal before finalization (0743). | `disciplinary_hearings.is_final` makes a ruling final immediately; `student_present` booleans can look like waiver. | Resolved: notice/accommodation receipts, appeal chain; absence is a fact, not waiver. |
| 6 | Offline drafts are encrypted and never promise protection (0747). | Flutter security feature queues guard incidents through a generic `SyncOperation` queue. | Resolved by scope: conduct drafts are a distinct admitted operation with an encrypted partition; the generic queue is not used for conduct. OPEN: native storage encryption design - decision ids LB-18 reversal and Feature 27/28. |
| 7 | Conduct is a roadmap family. | Release profile: discipline not collected; no learner/guardian actors. | Resolved by scope: disabled in V1. |
| 8 | Evidence is held with immutable object custody (0738). | OWNER-FILE-001: no uploads in release 1. | OPEN: typed evidence references until files ship; decision ids OWNER-FILE-001, `D3-FILE-FORMATS`. |

---

## Acceptance Criteria (Gherkin)

### US-60.1 — Intake records an allegation, not a finding

#### Scenario: Intake leaves the learner status at allegation
*Acceptance criteria:* BP-BLUEPRINT-0734-AC-001

*   **Given** an authorized reporter and a learner named in the report
*   **When** a report alleging misconduct is recorded
*   **Then** the learner-facing status is "allegation"
*   **And** no guilt, sanction or broad disclosure is implied by intake

#### Scenario: Unsupported criminal or external labels are denied
*Acceptance criteria:* BP-BLUEPRINT-0737-AC-001

*   **Given** a reporter with permitted contact and narrative, and no current referral authority
*   **When** the allegation is labelled criminal and external actors are to be notified
*   **Then** what was actually reported is retained with occurred and reported times, school time zone, vocabulary and policy, triage, assigned authority and transition provenance
*   **And** the unsupported label and external-outcome claim are denied
*   **And** external referral requires its own current authority

#### Scenario: Replayed reports yield one intake and triage precedes investigation
*Acceptance criteria:* BP-BLUEPRINT-0742-AC-001

*   **Given** a report submitted with an intent identity
*   **And** an investigator with an undeclared conflict
*   **When** the report is replayed
*   **And** the investigator is rushed onto the case
*   **Then** one intake and minimum safety triage exist with independently authorized investigation and exculpatory evidence retained
*   **And** the least restrictive approved time-bounded protective action is used with manual/emergency escalation available
*   **And** the investigator needs a current conflict-checked assignment and policy version
*   **And** emergency action cannot erase exculpatory material or the allegation status

---

### US-60.2 — Emergency protective measures are not punishment

#### Scenario: An emergency measure expires or escalates and is never a sanction
*Acceptance criteria:* BP-BLUEPRINT-0735-AC-001

*   **Given** a current safety authority and triage that requires protection
*   **When** an emergency protective measure is created
*   **Then** it has an expiry and a review-by time and escalates for independent review when overdue
*   **And** it cannot appear as a finding or sanction

---

### US-60.3 — Separate versioned records and partitioned access

#### Scenario: Distinct versioned records replace one mutable status
*Acceptance criteria:* BP-BLUEPRINT-0736-AC-001

*   **Given** a case with a protective measure, investigation, allegation, evidence disclosure, finding, sanction, appeal, correction and restoration
*   **When** a schema or contract proposes one mutable case status for allegation, finding, sanction and appeal without separate evidence
*   **And** a mutation of the case status is attempted from another tenant or leaf
*   **Then** schema and contract review rejects the collapsed authority and lost transition history
*   **And** each fact is independently versioned and scoped with its own authority and history
*   **And** the mutation cannot replace those facts or traverse tenants or leaves

#### Scenario: Witness statements and attachments need their own purpose and custody
*Acceptance criteria:* BP-BLUEPRINT-0738-AC-001

*   **Given** general incident access
*   **And** an evidence attachment under immutable object custody
*   **When** witness statements are requested through general incident access
*   **And** the attachment is tampered with or its custody chain breaks or it is quarantined
*   **Then** the purpose partition denies the witness request
*   **And** the tamper or gap is detected and disclosure or substitution is refused
*   **And** correction preserves lawful originals and the attributable gap for review

#### Scenario: School-admin and guardian roles do not see every partition
*Acceptance criteria:* BP-BLUEPRINT-0741-AC-001

*   **Given** a school administrator and a guardian without purpose grants for protected partitions
*   **When** all conduct partitions are requested
*   **Then** protected allegations, witnesses, safeguarding and appeals require their exact current purpose grants
*   **And** only granted partitions are returned

---

### US-60.4 — Fair hearing and reasoned findings

#### Scenario: A hearing cannot be finalized by inferring waiver
*Acceptance criteria:* BP-BLUEPRINT-0739-AC-001

*   **Given** a hearing with a conflicted panel, or a missing accommodation, or an absent learner
*   **When** the hearing is finalized
*   **Then** it is refused until approved notice and representation rules and reasoned findings exist
*   **And** the interval, notice and accommodation receipts and participation are bound to the hearing
*   **And** an impartial current decision maker applies the proof standard per allegation with reason and dissent
*   **And** absence is not inferred as waiver

#### Scenario: A finding is refused without notice or an advocate
*Acceptance criteria:* BP-BLUEPRINT-0743-AC-001

*   **Given** accessible notice has not been given, or the authorized advocate is unavailable
*   **When** a finding is finalized
*   **Then** finalization is refused until the fair-process condition or an authorized exception is evidenced

#### Scenario: A fully evidenced fair process yields a reasoned decision
*Acceptance criteria:* BP-BLUEPRINT-0743-FINDING-AC-001

*   **Given** a fixture with notice, advocate, impartial current decision maker and evidence
*   **And** a second fixture missing notice or advocate, or with a conflicted decision maker or an unsupported allegation
*   **When** a decision is issued for each fixture
*   **And** an allegation is dismissed
*   **Then** the evidenced fixture gets a reasoned decision
*   **And** the other fixtures cannot yield guilt
*   **And** dismissal preserves only lawfully retained audit and correction history and cannot silently sanction

---

### US-60.5 — Proportionate outcomes executed separately from the finding

#### Scenario: Counseling and money obligations stay separate from the sanction
*Acceptance criteria:* BP-BLUEPRINT-0740-AC-001

*   **Given** a valid finding or hearing version
*   **And** a separately authorized approver
*   **When** counseling is converted into punishment or a floating-point fine is stored on a sanction
*   **And** the approver approves the exact outcome
*   **Then** support and exact-money obligations remain distinct records with their own authority
*   **And** only the approved exact proportionate outcome, reason, local interval and conditions exist
*   **And** notice, stay, review, appeal and supersession are explicit

#### Scenario: Execution applies only the approved outcome of a current valid finding
*Acceptance criteria:* BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001

*   **Given** a fair-process finding and valid execution authority
*   **And** cases with missing permission, an active stay, an overturned finding or a protected-rights conflict
*   **When** execution is attempted for each case
*   **Then** only the exact approved proportionate outcome is permitted for the valid case
*   **And** the other cases deny before any effect
*   **And** correction and restoration use independently authorized forward actions with factual and academic/financial history retained
*   **And** no sanction policy is invented

---

### US-60.6 — Appeal and restoration

#### Scenario: An overturned finding corrects projections without changing protected history
*Acceptance criteria:* BP-BLUEPRINT-0743-APPEAL-AC-001

*   **Given** a timely approved appeal on a finding
*   **And** a stale or conflicted reviewer and an unavailable channel
*   **When** the appeal overturns the finding
*   **And** the stale or conflicted reviewer attempts to decide
*   **And** the channel is unavailable
*   **Then** the learner projection, separately authorized service outcomes and notices reflect the corrected decision
*   **And** lawful history is retained and protected academic or financial history is not changed implicitly
*   **And** the stale or conflicted reviewer is denied
*   **And** approved accessibility or outage exceptions apply to the unavailable channel

---

### US-60.7 — Conduct policy, rights and no automation

#### Scenario: Expired or incomplete conduct policy refuses only the dependent decision
*Acceptance criteria:* BP-BLUEPRINT-0744-AC-001

*   **Given** a conduct policy past its effective approval
*   **And** another policy missing the proof standard or the appeal window
*   **When** an outcome decision relies on the expired policy
*   **And** a decision relies on a policy missing a required element
*   **Then** outcomes deny until the exact applicable rule and version is supplied
*   **And** only the dependent decision refuses and the missing competent policy is named
*   **And** no example or automatic sanction is applied

#### Scenario: Categories, history and model recommendations decide nothing automatically
*Acceptance criteria:* BP-BLUEPRINT-0745-AC-001

*   **Given** a severe incident category, past allegations and a model recommendation
*   **When** the case is processed
*   **Then** none automatically expels, suspends, fines, zeroes a grade, notifies police or establishes guilt
*   **And** an approved proposal stays explainable, contestable, bias-evaluated and visible only to entitled actors
*   **And** disability and safeguarding context is not replaced by labels

#### Scenario: Local custom cannot bypass rights or force restorative practice
*Acceptance criteria:* BP-BLUEPRINT-0746-AC-001

*   **Given** a request invoking local custom to bypass disability rights, safe advocacy or safeguarding escalation
*   **When** the request is processed
*   **And** a learner is asked to join a restorative process
*   **Then** current competent policy governs and the bypass is refused
*   **And** restorative participation cannot be coerced and is non-retaliatory

---

### US-60.8 — Retention, offline drafts and end-to-end verification

#### Scenario: A retention plan purges, holds and seals truthfully
*Acceptance criteria:* BP-BLUEPRINT-0743-RETENTION-AC-001

*   **Given** a reviewed synthetic plan with one permitted purge, one held item and one sealed item
*   **When** the plan is executed
*   **And** ordinary reads and exports of the sealed item are attempted
*   **And** aggregates are differenced
*   **Then** only allowed copies are purged
*   **And** the hold prevents destruction
*   **And** ordinary reads and exports of the sealed item deny while narrowly authorized lawful access stays auditable
*   **And** each copy has a completed or explicit-exception state
*   **And** aggregate differencing cannot identify a protected learner and no legal period is invented

#### Scenario: Offline drafts are encrypted and never replace emergency response
*Acceptance criteria:* BP-BLUEPRINT-0747-AC-001

*   **Given** a reporter on a native device in immediate danger with no connection
*   **When** an encrypted report draft is saved offline
*   **And** the app is restarted, storage quota is hit, keys or schema change, or the user logs out, switches, is revoked or loses the device
*   **Then** the UI routes urgent manual or emergency response and does not promise background sync as protection
*   **And** submission and unsynced-data recovery states are truthful
*   **And** protected reports never leak across principal, tenant or school partitions

#### Scenario: The due-process chain is verified end to end before activation
*Acceptance criteria:* BP-BLUEPRINT-0748-AC-001

*   **Given** a verification environment with two schools, a stale role and a conflicted panel
*   **When** the matrix below is run
*   **Then** a closed case alone does not satisfy acceptance
*   **And** each case denies the unfair action, preserves lawful original and exculpatory evidence and signals the failure
*   **And** reassignment or correction proceeds only under current independent authority

    **Examples:**

    | Case | Probe | Expected outcome |
    |---|---|---|
    | Access and conflict | direct-object and cross-school access, stale role, conflicted panel, evidence tamper and out-of-purpose disclosure | deny; preserve lawful original and exculpatory evidence; signal access, conflict or custody failure; reassign under independent authority |
    | Intake and protection | replay a report; withdraw or disprove an allegation; misuse emergency authority | one attributable intake; reasoned corrected or dismissed state; no guilt implied; independent review of protection gaps |
    | Fair process | withhold accessible notice; advocate unavailable; change the policy; exercise appeal and correction | refuse unfair or stale adjudication absent an approved exception; accessible response and appeal path; finding and restoration history retained |
    | Retention and disclosure | lawful hold; sealing; retention; aggregate re-identification | held evidence preserved; sealed access denied; identifying aggregates prevented; copy-by-copy recovery |
    | Offline and device | offline report drafting; device loss | only permitted encrypted draft/copy states retained; no erased history or invented recovered bytes |

---

---

## Test Coverage Map

This map has 95 rows: each of the 19 PRODUCT_SPEC acceptance-criterion entries (ac_map) appears once per graph task D1..D5, exactly matching `features/anchors/BPB-CONDUCT-DUE-PROCESS.json`. D1 rows are `SPEC-CASE requirement-trace` (specification task). D2 rows are policy-helper cases, D3 rows are service/domain cases, D4 rows are controller/DTO or surface cases, D5 rows are acceptance cases. "Case status" says whether the named case already exists in the live repository ("existing case") or must be written ("new case, declared file" = added to an already declared spec file; "new case, new file" = the file itself is new and listed under `new_paths`). No test in the live repository was found that fully proves a criterion unless a row says "existing case".

| Scenario | Task | Requirement | AC | Executable anchor | Case status |
|----------|------|-------------|----|-------------------|-------------|
| Intake leaves the learner status at allegation | D1 | `BP-BLUEPRINT-0734-001` | `BP-BLUEPRINT-0734-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An emergency measure expires or escalates and is never a sanction | D1 | `BP-BLUEPRINT-0735-001` | `BP-BLUEPRINT-0735-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Distinct versioned records replace one mutable status | D1 | `BP-BLUEPRINT-0736-001` | `BP-BLUEPRINT-0736-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Unsupported criminal or external labels are denied | D1 | `BP-BLUEPRINT-0737-001` | `BP-BLUEPRINT-0737-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Witness statements and attachments need their own purpose and custody | D1 | `BP-BLUEPRINT-0738-001` | `BP-BLUEPRINT-0738-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A hearing cannot be finalized by inferring waiver | D1 | `BP-BLUEPRINT-0739-001` | `BP-BLUEPRINT-0739-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Counseling and money obligations stay separate from the sanction | D1 | `BP-BLUEPRINT-0740-001` | `BP-BLUEPRINT-0740-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| School-admin and guardian roles do not see every partition | D1 | `BP-BLUEPRINT-0741-001` | `BP-BLUEPRINT-0741-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Replayed reports yield one intake and triage precedes investigation | D1 | `BP-BLUEPRINT-0742-001` | `BP-BLUEPRINT-0742-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A finding is refused without notice or an advocate | D1 | `BP-BLUEPRINT-0743-001` | `BP-BLUEPRINT-0743-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| An overturned finding corrects projections without changing protected history | D1 | `BP-BLUEPRINT-0743-APPEAL-001` | `BP-BLUEPRINT-0743-APPEAL-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A fully evidenced fair process yields a reasoned decision | D1 | `BP-BLUEPRINT-0743-FINDING-001` | `BP-BLUEPRINT-0743-FINDING-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Execution applies only the approved outcome of a current valid finding | D1 | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001` | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| A retention plan purges, holds and seals truthfully | D1 | `BP-BLUEPRINT-0743-RETENTION-001` | `BP-BLUEPRINT-0743-RETENTION-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Expired or incomplete conduct policy refuses only the dependent decision | D1 | `BP-BLUEPRINT-0744-001` | `BP-BLUEPRINT-0744-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Categories, history and model recommendations decide nothing automatically | D1 | `BP-BLUEPRINT-0745-001` | `BP-BLUEPRINT-0745-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Local custom cannot bypass rights or force restorative practice | D1 | `BP-BLUEPRINT-0746-001` | `BP-BLUEPRINT-0746-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Offline drafts are encrypted and never replace emergency response | D1 | `BP-BLUEPRINT-0747-001` | `BP-BLUEPRINT-0747-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| The due-process chain is verified end to end before activation | D1 | `BP-BLUEPRINT-0748-001` | `BP-BLUEPRINT-0748-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Intake leaves the learner status at allegation | D2 | `BP-BLUEPRINT-0734-001` | `BP-BLUEPRINT-0734-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0734-AC-001: Intake leaves the learner status at allegation` | new case, new file |
| An emergency measure expires or escalates and is never a sanction | D2 | `BP-BLUEPRINT-0735-001` | `BP-BLUEPRINT-0735-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0735-AC-001: An emergency measure expires or escalates and is never a sanction` | new case, new file |
| Distinct versioned records replace one mutable status | D2 | `BP-BLUEPRINT-0736-001` | `BP-BLUEPRINT-0736-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0736-AC-001: Distinct versioned records replace one mutable status` | new case, new file |
| Unsupported criminal or external labels are denied | D2 | `BP-BLUEPRINT-0737-001` | `BP-BLUEPRINT-0737-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0737-AC-001: Unsupported criminal or external labels are denied` | new case, new file |
| Witness statements and attachments need their own purpose and custody | D2 | `BP-BLUEPRINT-0738-001` | `BP-BLUEPRINT-0738-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0738-AC-001: Witness statements and attachments need their own purpose and custody` | new case, new file |
| A hearing cannot be finalized by inferring waiver | D2 | `BP-BLUEPRINT-0739-001` | `BP-BLUEPRINT-0739-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0739-AC-001: A hearing cannot be finalized by inferring waiver` | new case, new file |
| Counseling and money obligations stay separate from the sanction | D2 | `BP-BLUEPRINT-0740-001` | `BP-BLUEPRINT-0740-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0740-AC-001: Counseling and money obligations stay separate from the sanction` | new case, new file |
| School-admin and guardian roles do not see every partition | D2 | `BP-BLUEPRINT-0741-001` | `BP-BLUEPRINT-0741-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0741-AC-001: School-admin and guardian roles do not see every partition` | new case, new file |
| Replayed reports yield one intake and triage precedes investigation | D2 | `BP-BLUEPRINT-0742-001` | `BP-BLUEPRINT-0742-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0742-AC-001: Replayed reports yield one intake and triage precedes investigation` | new case, new file |
| A finding is refused without notice or an advocate | D2 | `BP-BLUEPRINT-0743-001` | `BP-BLUEPRINT-0743-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0743-AC-001: A finding is refused without notice or an advocate` | new case, new file |
| An overturned finding corrects projections without changing protected history | D2 | `BP-BLUEPRINT-0743-APPEAL-001` | `BP-BLUEPRINT-0743-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0743-APPEAL-AC-001: An overturned finding corrects projections without changing protected history` | new case, new file |
| A fully evidenced fair process yields a reasoned decision | D2 | `BP-BLUEPRINT-0743-FINDING-001` | `BP-BLUEPRINT-0743-FINDING-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0743-FINDING-AC-001: A fully evidenced fair process yields a reasoned decision` | new case, new file |
| Execution applies only the approved outcome of a current valid finding | D2 | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001` | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001: Execution applies only the approved outcome of a current valid finding` | new case, new file |
| A retention plan purges, holds and seals truthfully | D2 | `BP-BLUEPRINT-0743-RETENTION-001` | `BP-BLUEPRINT-0743-RETENTION-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0743-RETENTION-AC-001: A retention plan purges, holds and seals truthfully` | new case, new file |
| Expired or incomplete conduct policy refuses only the dependent decision | D2 | `BP-BLUEPRINT-0744-001` | `BP-BLUEPRINT-0744-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0744-AC-001: Expired or incomplete conduct policy refuses only the dependent decision` | new case, new file |
| Categories, history and model recommendations decide nothing automatically | D2 | `BP-BLUEPRINT-0745-001` | `BP-BLUEPRINT-0745-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0745-AC-001: Categories, history and model recommendations decide nothing automatically` | new case, new file |
| Local custom cannot bypass rights or force restorative practice | D2 | `BP-BLUEPRINT-0746-001` | `BP-BLUEPRINT-0746-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0746-AC-001: Local custom cannot bypass rights or force restorative practice` | new case, new file |
| Offline drafts are encrypted and never replace emergency response | D2 | `BP-BLUEPRINT-0747-001` | `BP-BLUEPRINT-0747-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0747-AC-001: Offline drafts are encrypted and never replace emergency response` | new case, new file |
| The due-process chain is verified end to end before activation | D2 | `BP-BLUEPRINT-0748-001` | `BP-BLUEPRINT-0748-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-policy-helper.spec.ts::graph conduct-due-process policy BP-BLUEPRINT-0748-AC-001: The due-process chain is verified end to end before activation` | new case, new file |
| Intake leaves the learner status at allegation | D3 | `BP-BLUEPRINT-0734-001` | `BP-BLUEPRINT-0734-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-incidents.service.spec.ts::BP-BLUEPRINT-0734-001 BP-BLUEPRINT-0734-AC-001: Intake leaves the learner status at allegation` | new case, declared file |
| An emergency measure expires or escalates and is never a sanction | D3 | `BP-BLUEPRINT-0735-001` | `BP-BLUEPRINT-0735-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-incidents.service.spec.ts::BP-BLUEPRINT-0735-001 BP-BLUEPRINT-0735-AC-001: An emergency measure expires or escalates and is never a sanction` | new case, declared file |
| Distinct versioned records replace one mutable status | D3 | `BP-BLUEPRINT-0736-001` | `BP-BLUEPRINT-0736-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.service.spec.ts::BP-BLUEPRINT-0736-001 BP-BLUEPRINT-0736-AC-001: Distinct versioned records replace one mutable status` | new case, declared file |
| Unsupported criminal or external labels are denied | D3 | `BP-BLUEPRINT-0737-001` | `BP-BLUEPRINT-0737-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-incidents.service.spec.ts::BP-BLUEPRINT-0737-001 BP-BLUEPRINT-0737-AC-001: Unsupported criminal or external labels are denied` | new case, declared file |
| Witness statements and attachments need their own purpose and custody | D3 | `BP-BLUEPRINT-0738-001` | `BP-BLUEPRINT-0738-AC-001` | `JEST-CASE backend/src/files/files.service.spec.ts::BP-BLUEPRINT-0738-001 BP-BLUEPRINT-0738-AC-001: Witness statements and attachments need their own purpose and custody` | new case, declared file |
| A hearing cannot be finalized by inferring waiver | D3 | `BP-BLUEPRINT-0739-001` | `BP-BLUEPRINT-0739-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-hearings.service.spec.ts::BP-BLUEPRINT-0739-001 BP-BLUEPRINT-0739-AC-001: A hearing cannot be finalized by inferring waiver` | new case, declared file |
| Counseling and money obligations stay separate from the sanction | D3 | `BP-BLUEPRINT-0740-001` | `BP-BLUEPRINT-0740-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.service.spec.ts::BP-BLUEPRINT-0740-001 BP-BLUEPRINT-0740-AC-001: Counseling and money obligations stay separate from the sanction` | new case, declared file |
| School-admin and guardian roles do not see every partition | D3 | `BP-BLUEPRINT-0741-001` | `BP-BLUEPRINT-0741-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-authorization.spec.ts::BP-BLUEPRINT-0741-001 BP-BLUEPRINT-0741-AC-001: School-admin and guardian roles do not see every partition` | new case, declared file |
| Replayed reports yield one intake and triage precedes investigation | D3 | `BP-BLUEPRINT-0742-001` | `BP-BLUEPRINT-0742-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-incidents.service.spec.ts::BP-BLUEPRINT-0742-001 BP-BLUEPRINT-0742-AC-001: Replayed reports yield one intake and triage precedes investigation` | new case, declared file |
| A finding is refused without notice or an advocate | D3 | `BP-BLUEPRINT-0743-001` | `BP-BLUEPRINT-0743-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-hearings.service.spec.ts::BP-BLUEPRINT-0743-001 BP-BLUEPRINT-0743-AC-001: A finding is refused without notice or an advocate` | new case, declared file |
| An overturned finding corrects projections without changing protected history | D3 | `BP-BLUEPRINT-0743-APPEAL-001` | `BP-BLUEPRINT-0743-APPEAL-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-hearings.service.spec.ts::BP-BLUEPRINT-0743-APPEAL-001 BP-BLUEPRINT-0743-APPEAL-AC-001: An overturned finding corrects projections without changing protected history` | new case, declared file |
| A fully evidenced fair process yields a reasoned decision | D3 | `BP-BLUEPRINT-0743-FINDING-001` | `BP-BLUEPRINT-0743-FINDING-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-hearings.service.spec.ts::BP-BLUEPRINT-0743-FINDING-001 BP-BLUEPRINT-0743-FINDING-AC-001: A fully evidenced fair process yields a reasoned decision` | new case, declared file |
| Execution applies only the approved outcome of a current valid finding | D3 | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001` | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.service.spec.ts::BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001 BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001: Execution applies only the approved outcome of a current valid finding` | new case, declared file |
| A retention plan purges, holds and seals truthfully | D3 | `BP-BLUEPRINT-0743-RETENTION-001` | `BP-BLUEPRINT-0743-RETENTION-AC-001` | `JEST-CASE backend/src/files/files-storage-gc.helper.spec.ts::BP-BLUEPRINT-0743-RETENTION-001 BP-BLUEPRINT-0743-RETENTION-AC-001: A retention plan purges, holds and seals truthfully` | new case, declared file |
| Expired or incomplete conduct policy refuses only the dependent decision | D3 | `BP-BLUEPRINT-0744-001` | `BP-BLUEPRINT-0744-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.service.spec.ts::BP-BLUEPRINT-0744-001 BP-BLUEPRINT-0744-AC-001: Expired or incomplete conduct policy refuses only the dependent decision` | new case, declared file |
| Categories, history and model recommendations decide nothing automatically | D3 | `BP-BLUEPRINT-0745-001` | `BP-BLUEPRINT-0745-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.service.spec.ts::BP-BLUEPRINT-0745-001 BP-BLUEPRINT-0745-AC-001: Categories, history and model recommendations decide nothing automatically` | new case, declared file |
| Local custom cannot bypass rights or force restorative practice | D3 | `BP-BLUEPRINT-0746-001` | `BP-BLUEPRINT-0746-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-authorization.spec.ts::BP-BLUEPRINT-0746-001 BP-BLUEPRINT-0746-AC-001: Local custom cannot bypass rights or force restorative practice` | new case, declared file |
| Offline drafts are encrypted and never replace emergency response | D3 | `BP-BLUEPRINT-0747-001` | `BP-BLUEPRINT-0747-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-incidents.service.spec.ts::BP-BLUEPRINT-0747-001 BP-BLUEPRINT-0747-AC-001: Offline drafts are encrypted and never replace emergency response` | new case, declared file |
| The due-process chain is verified end to end before activation | D3 | `BP-BLUEPRINT-0748-001` | `BP-BLUEPRINT-0748-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary-authorization.spec.ts::BP-BLUEPRINT-0748-001 BP-BLUEPRINT-0748-AC-001: The due-process chain is verified end to end before activation` | new case, declared file |
| Intake leaves the learner status at allegation | D4 | `BP-BLUEPRINT-0734-001` | `BP-BLUEPRINT-0734-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0734-001 BP-BLUEPRINT-0734-AC-001: Intake leaves the learner status at allegation` | new case, declared file |
| An emergency measure expires or escalates and is never a sanction | D4 | `BP-BLUEPRINT-0735-001` | `BP-BLUEPRINT-0735-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0735-001 BP-BLUEPRINT-0735-AC-001: An emergency measure expires or escalates and is never a sanction` | new case, declared file |
| Distinct versioned records replace one mutable status | D4 | `BP-BLUEPRINT-0736-001` | `BP-BLUEPRINT-0736-AC-001` | `JEST-CASE backend/src/disciplinary/dto/disciplinary.dto.spec.ts::BP-BLUEPRINT-0736-001 BP-BLUEPRINT-0736-AC-001: Distinct versioned records replace one mutable status` | new case, declared file |
| Unsupported criminal or external labels are denied | D4 | `BP-BLUEPRINT-0737-001` | `BP-BLUEPRINT-0737-AC-001` | `JEST-CASE backend/src/disciplinary/dto/disciplinary.dto.spec.ts::BP-BLUEPRINT-0737-001 BP-BLUEPRINT-0737-AC-001: Unsupported criminal or external labels are denied` | new case, declared file |
| Witness statements and attachments need their own purpose and custody | D4 | `BP-BLUEPRINT-0738-001` | `BP-BLUEPRINT-0738-AC-001` | `JEST-CASE backend/src/files/files.controller.spec.ts::BP-BLUEPRINT-0738-001 BP-BLUEPRINT-0738-AC-001: Witness statements and attachments need their own purpose and custody` | new case, declared file |
| A hearing cannot be finalized by inferring waiver | D4 | `BP-BLUEPRINT-0739-001` | `BP-BLUEPRINT-0739-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0739-001 BP-BLUEPRINT-0739-AC-001: A hearing cannot be finalized by inferring waiver` | new case, declared file |
| Counseling and money obligations stay separate from the sanction | D4 | `BP-BLUEPRINT-0740-001` | `BP-BLUEPRINT-0740-AC-001` | `JEST-CASE backend/src/disciplinary/dto/disciplinary.dto.spec.ts::BP-BLUEPRINT-0740-001 BP-BLUEPRINT-0740-AC-001: Counseling and money obligations stay separate from the sanction` | new case, declared file |
| School-admin and guardian roles do not see every partition | D4 | `BP-BLUEPRINT-0741-001` | `BP-BLUEPRINT-0741-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0741-001 BP-BLUEPRINT-0741-AC-001: School-admin and guardian roles do not see every partition` | new case, declared file |
| Replayed reports yield one intake and triage precedes investigation | D4 | `BP-BLUEPRINT-0742-001` | `BP-BLUEPRINT-0742-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0742-001 BP-BLUEPRINT-0742-AC-001: Replayed reports yield one intake and triage precedes investigation` | new case, declared file |
| A finding is refused without notice or an advocate | D4 | `BP-BLUEPRINT-0743-001` | `BP-BLUEPRINT-0743-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0743-001 BP-BLUEPRINT-0743-AC-001: A finding is refused without notice or an advocate` | new case, declared file |
| An overturned finding corrects projections without changing protected history | D4 | `BP-BLUEPRINT-0743-APPEAL-001` | `BP-BLUEPRINT-0743-APPEAL-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0743-APPEAL-001 BP-BLUEPRINT-0743-APPEAL-AC-001: An overturned finding corrects projections without changing protected history` | new case, declared file |
| A fully evidenced fair process yields a reasoned decision | D4 | `BP-BLUEPRINT-0743-FINDING-001` | `BP-BLUEPRINT-0743-FINDING-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0743-FINDING-001 BP-BLUEPRINT-0743-FINDING-AC-001: A fully evidenced fair process yields a reasoned decision` | new case, declared file |
| Execution applies only the approved outcome of a current valid finding | D4 | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001` | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001 BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001: Execution applies only the approved outcome of a current valid finding` | new case, declared file |
| A retention plan purges, holds and seals truthfully | D4 | `BP-BLUEPRINT-0743-RETENTION-001` | `BP-BLUEPRINT-0743-RETENTION-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0743-RETENTION-001 BP-BLUEPRINT-0743-RETENTION-AC-001: A retention plan purges, holds and seals truthfully` | new case, declared file |
| Expired or incomplete conduct policy refuses only the dependent decision | D4 | `BP-BLUEPRINT-0744-001` | `BP-BLUEPRINT-0744-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0744-001 BP-BLUEPRINT-0744-AC-001: Expired or incomplete conduct policy refuses only the dependent decision` | new case, declared file |
| Categories, history and model recommendations decide nothing automatically | D4 | `BP-BLUEPRINT-0745-001` | `BP-BLUEPRINT-0745-AC-001` | `JEST-CASE backend/src/disciplinary/dto/disciplinary.dto.spec.ts::BP-BLUEPRINT-0745-001 BP-BLUEPRINT-0745-AC-001: Categories, history and model recommendations decide nothing automatically` | new case, declared file |
| Local custom cannot bypass rights or force restorative practice | D4 | `BP-BLUEPRINT-0746-001` | `BP-BLUEPRINT-0746-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0746-001 BP-BLUEPRINT-0746-AC-001: Local custom cannot bypass rights or force restorative practice` | new case, declared file |
| Offline drafts are encrypted and never replace emergency response | D4 | `BP-BLUEPRINT-0747-001` | `BP-BLUEPRINT-0747-AC-001` | `DART-CASE apps/flutter/test/features/security/conduct_report_draft_test.dart::BP-BLUEPRINT-0747-AC-001: Offline drafts are encrypted and never replace emergency response` | new case, new file |
| The due-process chain is verified end to end before activation | D4 | `BP-BLUEPRINT-0748-001` | `BP-BLUEPRINT-0748-AC-001` | `JEST-CASE backend/src/disciplinary/disciplinary.controller.spec.ts::BP-BLUEPRINT-0748-001 BP-BLUEPRINT-0748-AC-001: The due-process chain is verified end to end before activation` | new case, declared file |
| Intake leaves the learner status at allegation | D5 | `BP-BLUEPRINT-0734-001` | `BP-BLUEPRINT-0734-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0734-AC-001: Intake leaves the learner status at allegation` | new case, new file |
| An emergency measure expires or escalates and is never a sanction | D5 | `BP-BLUEPRINT-0735-001` | `BP-BLUEPRINT-0735-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0735-AC-001: An emergency measure expires or escalates and is never a sanction` | new case, new file |
| Distinct versioned records replace one mutable status | D5 | `BP-BLUEPRINT-0736-001` | `BP-BLUEPRINT-0736-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0736-AC-001: Distinct versioned records replace one mutable status` | new case, new file |
| Unsupported criminal or external labels are denied | D5 | `BP-BLUEPRINT-0737-001` | `BP-BLUEPRINT-0737-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0737-AC-001: Unsupported criminal or external labels are denied` | new case, new file |
| Witness statements and attachments need their own purpose and custody | D5 | `BP-BLUEPRINT-0738-001` | `BP-BLUEPRINT-0738-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0738-AC-001: Witness statements and attachments need their own purpose and custody` | new case, new file |
| A hearing cannot be finalized by inferring waiver | D5 | `BP-BLUEPRINT-0739-001` | `BP-BLUEPRINT-0739-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0739-AC-001: A hearing cannot be finalized by inferring waiver` | new case, new file |
| Counseling and money obligations stay separate from the sanction | D5 | `BP-BLUEPRINT-0740-001` | `BP-BLUEPRINT-0740-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0740-AC-001: Counseling and money obligations stay separate from the sanction` | new case, new file |
| School-admin and guardian roles do not see every partition | D5 | `BP-BLUEPRINT-0741-001` | `BP-BLUEPRINT-0741-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0741-AC-001: School-admin and guardian roles do not see every partition` | new case, new file |
| Replayed reports yield one intake and triage precedes investigation | D5 | `BP-BLUEPRINT-0742-001` | `BP-BLUEPRINT-0742-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0742-AC-001: Replayed reports yield one intake and triage precedes investigation` | new case, new file |
| A finding is refused without notice or an advocate | D5 | `BP-BLUEPRINT-0743-001` | `BP-BLUEPRINT-0743-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0743-AC-001: A finding is refused without notice or an advocate` | new case, new file |
| An overturned finding corrects projections without changing protected history | D5 | `BP-BLUEPRINT-0743-APPEAL-001` | `BP-BLUEPRINT-0743-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0743-APPEAL-AC-001: An overturned finding corrects projections without changing protected history` | new case, new file |
| A fully evidenced fair process yields a reasoned decision | D5 | `BP-BLUEPRINT-0743-FINDING-001` | `BP-BLUEPRINT-0743-FINDING-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0743-FINDING-AC-001: A fully evidenced fair process yields a reasoned decision` | new case, new file |
| Execution applies only the approved outcome of a current valid finding | D5 | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001` | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001: Execution applies only the approved outcome of a current valid finding` | new case, new file |
| A retention plan purges, holds and seals truthfully | D5 | `BP-BLUEPRINT-0743-RETENTION-001` | `BP-BLUEPRINT-0743-RETENTION-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0743-RETENTION-AC-001: A retention plan purges, holds and seals truthfully` | new case, new file |
| Expired or incomplete conduct policy refuses only the dependent decision | D5 | `BP-BLUEPRINT-0744-001` | `BP-BLUEPRINT-0744-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0744-AC-001: Expired or incomplete conduct policy refuses only the dependent decision` | new case, new file |
| Categories, history and model recommendations decide nothing automatically | D5 | `BP-BLUEPRINT-0745-001` | `BP-BLUEPRINT-0745-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0745-AC-001: Categories, history and model recommendations decide nothing automatically` | new case, new file |
| Local custom cannot bypass rights or force restorative practice | D5 | `BP-BLUEPRINT-0746-001` | `BP-BLUEPRINT-0746-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0746-AC-001: Local custom cannot bypass rights or force restorative practice` | new case, new file |
| Offline drafts are encrypted and never replace emergency response | D5 | `BP-BLUEPRINT-0747-001` | `BP-BLUEPRINT-0747-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0747-AC-001: Offline drafts are encrypted and never replace emergency response` | new case, new file |
| The due-process chain is verified end to end before activation | D5 | `BP-BLUEPRINT-0748-001` | `BP-BLUEPRINT-0748-AC-001` | `JEST-CASE backend/src/common/graph-conduct-due-process-acceptance.spec.ts::graph conduct-due-process acceptance BP-BLUEPRINT-0748-AC-001: The due-process chain is verified end to end before activation` | new case, new file |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 60 (BPB-CONDUCT-DUE-PROCESS) from @features/feature-60-conduct-due-process.md on branch `feature/60-conduct-due-process`.

Scope: D2 policy helpers (fair-process gate, conflict check, partition guard, no-automation rule, retention plan evaluation), D3 services in disciplinary and files (the intake follows the security-incident intake pattern but lives in the disciplinary module), D4 controllers, DTOs and the Flutter report-draft screen, D5 acceptance. Do not add any automatic sanction, referral, fine or grade change. Do not enable learner access. Replace the pass-through create with validated DTOs.

Map every Gherkin scenario in the Test Coverage Map to its anchor in features/anchors/BPB-CONDUCT-DUE-PROCESS.json; a case marked "new" is written in the named declared file (or the listed new path) with exactly the anchor case name.
Order: migrations and Prisma schema -> DTOs and policy helpers (D2) -> services (D3) -> controllers, portal and native surfaces (D4) -> acceptance cases (D5).
Run the canonical backend verification (docker info first, then `node scripts/canonical-backend-verification.mjs run` and `check`), regenerate backend/openapi.json plus the TypeScript and Dart projections through the pinned scripts, and update the living reference docs named in this file.
Do not implement behavior that is not in this spec. A disabled row must have no reachable success path in the active release profile.
```

**Reference updates for this feature:** `docs/architecture/ROUTE_CLASSIFICATION.md`, `docs/architecture/RBAC.md` (purpose grants), `docs/architecture/specs/SECURITY_SPEC.md` (conduct data class), `backend/openapi.json` and generated clients, `docs/architecture/specs/UX_SPEC.md` (emergency prompt and draft states).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-CONDUCT-DUE-PROCESS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-CONDUCT-DUE-PROCESS`: `backend/src/disciplinary/conduct-due-process.controller.ts`, `backend/src/disciplinary/conduct-due-process.helper.ts`, `backend/src/disciplinary/dto/conduct-due-process.dto.ts`
- `PRODUCT-D4-BPB-CONDUCT-DUE-PROCESS`: `apps/flutter/lib/features/security/conduct_report_draft.dart`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` or the surface recipe for D2-D5)
- [ ] migrations applied and reversible; Prisma schema, `backend/openapi.json` and generated TypeScript/Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (cross-tenant, cross-school, cross-resource, stale-grant, group-root-without-leaf)
- [ ] UX states (loading, empty, error, offline/online-only, denied) and accessibility verified on the surfaces this feature touches; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated and no surface claims a row the active profile has not enabled
- [ ] partition matrix test: general incident access never returns witness or protected evidence
- [ ] no finding/sanction/fine/grade/referral is created by any automated path (negative tests recorded)
- [ ] native draft store: protected report unreadable after logout, switch, revocation and simulated device loss
- [ ] retention synthetic plan reports a completed or excepted state for every copy

---

## Out of Scope

- Counseling case work and mandatory-reporting escalation: counseling/safeguarding features ([Feature 10](feature-10-counseling.md)).
- Private file lifecycle (reserve, scan, attach, cleanup) and scanner policy: file features and OWNER-FILE-001.
- Learner/guardian portals, guardian link and advocate onboarding: identity and relationship features.
- Police or external agency referral processes: separate referral authority operation (not specified).
- Disciplinary fines collection and finance posting: finance features.
- Offline queue internals and native storage encryption: [Feature 27](feature-27-offline-boundaries.md), [Feature 28](feature-28-offline-recovery.md).
- Security-guard rounds, visitors and gate passes (`BP-DEPT-SECURITY-001`).
- Staff conduct and HR disciplinary matters (employment features).

---

## Release Status

| Row | State |
|-----|-------|
| `BP-BLUEPRINT-0734-001` .. `0748-001`, `0743-APPEAL/FINDING/OUTCOME-EXECUTE/RETENTION-001` | Not in list A, B or C of `FIRST_SCHOOL_PORTAL_V1`; discipline is "not collected in V1" and no learner/guardian actors exist. Disabled; routes absent or denied. |
| Waiting on owner decisions | Jurisdiction policy values and legal matrix (LB-08), appeal/safety authorities (LB-07), learner access (LB-04), evidence files (OWNER-FILE-001), offline admission (LB-18 reversal). |
| Post-launch | Staged by operation (intake first); retention execution and decision support last. |

**Activation blockers from the register (generated).** 19 of the 19 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature:

**1. Specification integrity** - evidence that this spec is the correct, current, complete-enough expression of the intended outcome, and what would prove it wrong.

- The 19 PRODUCT_SPEC requirements trace to BLUEPRINT.md conduct candidates BP-CAND-0734..0748 and to `BP-SAFEGUARDING-DOMAIN-BOUNDARY-001`; the separation of allegation, finding, outcome, appeal and retention is stated consistently across them.
- Live code was read: single mutable incident status, free-text witnesses, final hearing decision, `fine_amount` without currency, pass-through create, `DELETE` of incidents, generic offline queue in the security app; each contradicts a clause and is mapped to its fix.
- Release profile section 5 lists discipline as not collected in V1 and OWNER-FILE-001/LB-18 disable files and offline in the portal, so the spec states disabled-in-V1 rather than implying a launch feature.

*Falsifiers (any of these returns the work to the earliest affected phase and repairs the clause before code is made green):*

- Counsel or the regulator for the first jurisdiction prescribes a different process order than notice -> response -> finding -> outcome -> appeal.
- A school's existing code of conduct has no independent safety authority or appeal reviewer, making the conflict checks unsatisfiable.
- Child-protection law requires mandatory reporting that the "no automatic referral" rule conflicts with (then a separately authorized referral operation must be specified).
- A usability trial shows staff cannot complete intake without hands-on help in an emergency (the emergency prompt design is wrong).

**2. Implementation conformance** - requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0734-001` | `BP-BLUEPRINT-0734-AC-001` | DECISION::BP-BLUEPRINT-0734-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0735-001` | `BP-BLUEPRINT-0735-AC-001` | DECISION::BP-BLUEPRINT-0735-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0736-001` | `BP-BLUEPRINT-0736-AC-001` | DECISION::BP-BLUEPRINT-0736-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0737-001` | `BP-BLUEPRINT-0737-AC-001` | DECISION::BP-BLUEPRINT-0737-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0738-001` | `BP-BLUEPRINT-0738-AC-001` | DECISION::BP-BLUEPRINT-0738-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0739-001` | `BP-BLUEPRINT-0739-AC-001` | DECISION::BP-BLUEPRINT-0739-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0740-001` | `BP-BLUEPRINT-0740-AC-001` | DECISION::BP-BLUEPRINT-0740-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0741-001` | `BP-BLUEPRINT-0741-AC-001` | DECISION::BP-BLUEPRINT-0741-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0742-001` | `BP-BLUEPRINT-0742-AC-001` | DECISION::BP-BLUEPRINT-0742-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0743-001` | `BP-BLUEPRINT-0743-AC-001` | DECISION::BP-BLUEPRINT-0743-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0743-APPEAL-001` | `BP-BLUEPRINT-0743-APPEAL-AC-001` | DECISION::BP-BLUEPRINT-0743-APPEAL-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0743-FINDING-001` | `BP-BLUEPRINT-0743-FINDING-AC-001` | DECISION::BP-BLUEPRINT-0743-FINDING-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001` | `BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001` | DECISION::BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0743-RETENTION-001` | `BP-BLUEPRINT-0743-RETENTION-AC-001` | DECISION::BP-BLUEPRINT-0743-RETENTION-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0744-001` | `BP-BLUEPRINT-0744-AC-001` | DECISION::BP-BLUEPRINT-0744-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0745-001` | `BP-BLUEPRINT-0745-AC-001` | DECISION::BP-BLUEPRINT-0745-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0746-001` | `BP-BLUEPRINT-0746-AC-001` | DECISION::BP-BLUEPRINT-0746-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0747-001` | `BP-BLUEPRINT-0747-AC-001` | DECISION::BP-BLUEPRINT-0747-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |
| `BP-BLUEPRINT-0748-001` | `BP-BLUEPRINT-0748-AC-001` | DECISION::BP-BLUEPRINT-0748-001 | PRODUCT-D2..D5-BPB-CONDUCT-DUE-PROCESS | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | protective_measure_review_age, notice_incomplete, conduct_access_denied and appeal_age | Contain immediate risk through current safety authority, suspend unfair adjudication, preserve exculpatory/protected evidence and issue independent review/correction/restoration. |

*Detect:* Anchors D2-D5, partition-matrix and fair-process tests, `protective_measure_review_age`, `notice_incomplete`, `conduct_access_denied`, `appeal_age` signals, semgrep rules on conduct writes and logs.

*Contain:* Per-operation profile rows (intake first); retention execution has its own row; the safety-authority escalation works even if other rows are off; no environment bypass.

*Reverse:* Switch reads back to the frozen legacy views; conduct histories are append-only and never deleted; restoration is a forward action.

**3. Completion path**

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Conduct tables, services, controllers, the retired legacy endpoints and the Flutter draft screen merged with 95 anchors written. |
| VERIFIED | All anchors pass with recorded mutation proofs (intake finding, stay check, waiver inference, hold check, unencrypted draft). |
| CODE-CONVERGED | The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H and no open finding on these clauses. |
| RELEASE-READY | Jurisdiction policy version, authorities and learner-access decisions exist; the profile enabling intake is approved after independent review including counsel. |
| PRODUCTION-COMPLETE | A term of live use with every protective measure reviewed on time, zero finalized findings missing fair-process evidence, and zero partition leaks. |

*Critical journeys and SLO signals:* Critical journeys: intake and triage, measure review, hearing/finding, appeal; signals as listed; 99.9 percent of intakes acknowledged or typed-refused within 2 s.

*Observation window:* 28 days from go-live of the profile that first enables this (the OWNER-OPS-001-ONCALL convention: S3 to S3+28 with paper dual-running for FIRST_SCHOOL_PORTAL_V1); extending it to one full school term after the first intake-enabled profile is an OPEN recommendation for that profile's owner, not an approved value.

*Owned follow-ups:* Learner/guardian portal access, referral authority operation, decision support (if ever), file-backed evidence. Owner: engineering lead with counsel.

*FIXED-NOT-LIVE rule:* nothing in this feature may be reported fixed-but-not-live without a named owner action; the owner actions are: LB-08 jurisdiction policy and legal matrix, safety/appeal authorities (LB-07), learner access (LB-04), evidence files (OWNER-FILE-001).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

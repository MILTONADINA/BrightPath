# Feature: Communication Delivery, Safety and Moderation

**Feature ID:** 09  
**BrightPath feature:** BPA-COMMUNICATION-MODERATION  
**Branch pattern:** `feature/09-communication-moderation`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Messages, announcements and notices reach only current, authorized recipients through independently admitted channels with truthful per-recipient outcomes, while blocking, reporting, evidence preservation, triage, restriction, appeal, restoration and emergency communication are separate capabilities that no role label, priority flag or provider acceptance can substitute.  
**Graph tasks:** PRODUCT-D1-BPA-COMMUNICATION-MODERATION (spec) · PRODUCT-D2..D5-BPA-COMMUNICATION-MODERATION (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 14 — Domain Persistence](feature-14-domain-persistence.md); [Feature 15 — Durable Process](feature-15-durable-process.md); [Feature 21 — Identity Relationships](feature-21-identity-relationships.md); [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md)
**Related:** PRODUCT_SPEC requirements BP-COMMS-BLOCK-001, BP-COMMS-REPORT-001, BP-COMMS-PREFERENCE-001 (parent BP-COMMS-GOV-001), BP-COMMS-PROVIDER-CHANNEL-001, BP-COMMS-READ-ACK-001 (parent BP-COMMS-DELIVERY-001), BP-COMMS-EMERGENCY-001, BP-COMMS-MODERATE/TRIAGE/RESTRICT/APPEAL/RESTORE-001, BP-COMMS-EVIDENCE-PRESERVE-001, BP-COMMS-MESSAGE-LIFECYCLE-001, BP-COMMS-RECIPIENT-LINK-001 and the disclosure, localization, telemetry, verification, voice and WhatsApp controls; BLUEPRINT.md chapter 10 (10.1 to 10.7), 12.6, 12.7, 16.4, 17.7; ADR-003, ADR-005, ADR-007; owner decisions LB-07-COMMS, OWNER-PROVIDER-001, LB-04, LB-06-F15, LB-08; CLAUDE.md rules 3, 7 and 8

---

## User Stories

### US-09.1: Block, report and preserve evidence without granting authority
**As a** message participant  
**I want to** block an interaction under the safeguarding policy and to report a message or conversation for abuse, with the minimum evidence preserved and a stable message lifecycle  
**So that** I am protected, the reviewer sees only the minimum, and editing, retracting or reporting never destroys another participant's required evidence

**Priority:** P1  
**Independent test:** Block a sender while a group is shared and a report is open; new delivery stops, history visibility follows the policy, held evidence is intact and nobody gained moderation rights  
**Covers:** `BP-COMMS-BLOCK-001`, `BP-COMMS-REPORT-001`, `BP-COMMS-EVIDENCE-PRESERVE-001`, `BP-COMMS-MESSAGE-LIFECYCLE-001`  
**Acceptance scenarios:** see US-09.1 under Acceptance Criteria

### US-09.2: Moderate through separate, conflict-checked capabilities
**As a** moderation team member (triage, decider, restrictor, appeal reviewer, restorer)  
**I want** each step of moderation (triage, decision, restriction, appeal, restoration) to need its own current capability and a conflict check  
**So that** a report is never a finding, a reporter cannot restrict, the challenged decider cannot hear their own appeal and a successful appeal does not silently recreate revoked access

**Priority:** P1  
**Independent test:** As a triage actor try to restrict content (denied); as the original decider try to hear the appeal (denied); uphold an appeal and confirm revoked participant and file access is rechecked, not recreated  
**Covers:** `BP-COMMS-MODERATION-TRIAGE-001`, `BP-COMMS-MODERATE-001`, `BP-COMMS-MODERATION-RESTRICT-001`, `BP-COMMS-MODERATION-APPEAL-001`, `BP-COMMS-MODERATION-RESTORE-001`  
**Acceptance scenarios:** see US-09.2 under Acceptance Criteria

### US-09.3: Run emergency communication as a separately activated workflow
**As an** authorized incident actor  
**I want to** initiate, escalate, acknowledge, cancel and close an emergency communication with named authority, two-person confirmation or a justified exception, false-alert containment and a manual fallback  
**So that** no ordinary sender, message type, priority field or installed channel can manufacture emergency authority, and push delivery is never mistaken for human acknowledgement

**Priority:** P1  
**Independent test:** Mark an ordinary message high priority and attempt an emergency broadcast (denied); run a false alert with an absent confirmer and an unreachable recipient through cancel, exception and fallback paths  
**Covers:** `BP-COMMS-EMERGENCY-001`  
**Acceptance scenarios:** see US-09.3 under Acceptance Criteria

### US-09.4: Deliver through one provider operation with one truthful outcome
**As a** sender and recipient  
**I want** an authorized communication to be dispatched through one admitted channel per recipient, with consent, preference, quiet hours, cost, locale and provider provenance honored and the outcome reported truthfully (accepted, pushed and read are different states)  
**So that** revoked relationships and opt-outs suppress delayed sends, provider acceptance never becomes read, and a lost response never causes a blind resend

**Priority:** P1  
**Independent test:** Revoke a relationship while a job is queued; the provider effect is suppressed; lose the response after provider acceptance; no resend occurs and authenticated status resolves the same operation  
**Covers:** `BP-COMMS-PROVIDER-CHANNEL-001`, `BP-COMMS-READ-ACK-001`, `BP-COMMS-RECIPIENT-LINK-001`, `BP-COMMS-PREFERENCE-001`  
**Acceptance scenarios:** see US-09.4 under Acceptance Criteria

### US-09.5: Minimize disclosure, tracking and channel custody
**As a** privacy officer and school administrator  
**I want** email, SMS and push previews to omit sensitive learner detail, telemetry never to infer adverse outcomes, voice and WhatsApp to need distinct purpose and approved accounts, enabled languages to be fully reviewed, and communication verification to cover abuse and recovery  
**So that** a forwarded email, a lock-screen preview or a group chat never reveals debt, health, conduct or other members' numbers, and quiet failures are caught by mutation tests

**Priority:** P2  
**Independent test:** Send a message containing debt, absence reason and health detail to SMS, email and push; previews omit them even when the sender supplied them; a non-response creates no risk label  
**Covers:** `BP-COMMS-EMAIL-DISCLOSURE-001`, `BP-COMMS-SMS-DISCLOSURE-001`, `BP-COMMS-WHATSAPP-CUSTODY-001`, `BP-COMMS-VOICE-CONTACT-001`, `BP-COMMS-TELEMETRY-BOUNDARY-001`, `BP-COMMS-LOCALIZATION-001`, `BP-COMMS-VERIFICATION-001`  
**Acceptance scenarios:** see US-09.5 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-COMMS-BLOCK-001`): The platform MUST let a participant block or unblock one permitted sender or interaction under the safeguarding policy such that block races, emergency and legal exceptions, shared groups, history visibility, abuse by blocker or blockee and notice preserve safety without granting authority; after blocking or guardian relationship revocation, search and historical reload MUST return only currently allowed data and no leaked hit count. Proven by 5 acceptance criteria: `BP-COMMS-BLOCK-AC-001`, `BP-BLUEPRINT-0060-R02-AC-001`, `BP-BLUEPRINT-0284-R03-AC-001`, `BP-BLUEPRINT-0296-R01-AC-001`, `BP-BLUEPRINT-0479-R01-AC-001`.
- **FR-002** (`BP-COMMS-EMAIL-DISCLOSURE-001`): Forwarded email subjects, previews and attachments MUST reveal no sensitive learner detail; new document capability issuance and renewal MUST fail after relationship revocation, an already issued direct capability MAY remain usable only to its approved expiry, a proxy MUST stop at its declared request, range or chunk boundary, and neither path MAY claim recall of disclosed bytes. Proven by 1 acceptance criterion: `BP-COMMS-EMAIL-DISCLOSURE-AC-001`.
- **FR-003** (`BP-COMMS-EMERGENCY-001`): Emergency initiation, audience, multi-channel escalation, override, acknowledgement and closure MUST be a separately activated workflow with named emergency authority, lawful purpose, abuse protection, provider fallback, accessibility and after-action audit; no ordinary sender, message type, priority field, role label or installed channel MAY manufacture emergency authority, templates MUST NOT claim safety, police presence, closure or a next update without current incident evidence, and push delivery MUST NOT satisfy human acknowledgement; emergency communication MUST remain unavailable until the profile proves authorized initiation and cancellation, false or duplicate alert containment, provider and channel degradation, unreachable recipients, acknowledgement and escalation, consent and override policy, localization and a rehearsed manual recovery path. Proven by 6 acceptance criteria: `BP-COMMS-EMERGENCY-AC-001`, `BP-BLUEPRINT-0281-R02-AC-001`, `BP-BLUEPRINT-0298-R01-AC-001`, `BP-BLUEPRINT-0299-R01-AC-001`, `BP-BLUEPRINT-0347-R01-AC-001`, `BP-BLUEPRINT-0479-R03-AC-001`.
- **FR-004** (`BP-COMMS-EVIDENCE-PRESERVE-001`): The platform MUST preserve minimum immutable message and file evidence under a separately authorized safeguarding or dispute purpose; editing or retracting the user view MUST NOT destroy held evidence, unauthorized moderators or referrers MUST NOT read it, and expiry or legal-hold treatment MUST be explicit. Proven by 1 acceptance criterion: `BP-COMMS-EVIDENCE-PRESERVE-AC-001`.
- **FR-005** (`BP-COMMS-LOCALIZATION-001`): Communication language activation MUST include complete recovery content: an enabled right-to-left language MUST have reviewed critical and recovery templates with correct mixed-direction rendering, and missing text MUST yield the approved honest fallback rather than a guessed translation. Proven by 1 acceptance criterion: `BP-COMMS-LOCALIZATION-AC-001`.
- **FR-006** (`BP-COMMS-MESSAGE-LIFECYCLE-001`): Message editing and moderation MUST preserve attributable content history: editing, retracting and moderating a message containing hostile rich content MUST keep versioned sanitized content and lawful retained evidence while unauthorized viewers see only the permitted projection. Proven by 1 acceptance criterion: `BP-COMMS-MESSAGE-LIFECYCLE-AC-001`.
- **FR-007** (`BP-COMMS-MODERATE-001`): The platform MUST make a conflict-checked reasoned moderation decision separately from a report and from sender authority: a report, category or model inference MUST NOT impose a restriction, the authorized reviewer MUST see minimum evidence, and a versioned decision MUST support notice, appeal and restoration under policy. Proven by 1 acceptance criterion: `BP-COMMS-MODERATE-AC-001`.
- **FR-008** (`BP-COMMS-MODERATION-APPEAL-001`): The platform MUST receive and resolve a moderation appeal through an independently authorized reviewer distinct from the challenged deciding actor; current conflict-free authority and minimum evidence MUST determine a reasoned versioned outcome without deleting the original evidence. Proven by 1 acceptance criterion: `BP-COMMS-MODERATION-APPEAL-AC-001`.
- **FR-009** (`BP-COMMS-MODERATION-RESTORE-001`): The platform MUST apply an authorized moderation restoration or remedy under a distinct current restoration capability; a successful appeal MUST NOT silently recreate revoked participant or file access, and restoration MUST recheck current audience and purpose restrictions, record the remedy and preserve original evidence and decisions. Proven by 1 acceptance criterion: `BP-COMMS-MODERATION-RESTORE-AC-001`.
- **FR-010** (`BP-COMMS-MODERATION-RESTRICT-001`): The platform MUST apply a reasoned policy-bound moderation restriction through its distinct current capability: a reporter or triage actor MUST NOT impose a restriction, scope, reason, duration or conditions, notice and appeal MUST be retained, and changed authority MUST refuse the effect. Proven by 1 acceptance criterion: `BP-COMMS-MODERATION-RESTRICT-AC-001`.
- **FR-011** (`BP-COMMS-MODERATION-TRIAGE-001`): The platform MUST triage a moderation report through a separate conflict-checked minimum-evidence capability without making a finding: a report is not a finding, a triage actor MUST NOT restrict content or resolve an appeal without its separate capability, and a conflicted actor MUST NOT view the case. Proven by 1 acceptance criterion: `BP-COMMS-MODERATION-TRIAGE-AC-001`.
- **FR-012** (`BP-COMMS-PREFERENCE-001`): The platform MUST let a person set one channel and purpose preference or withdraw consent where consent is the approved basis, with purpose and channel granularity, effective time, mandatory lawful notices, delayed jobs, provider suppression and re-subscription explicit and not erasing evidence; revocation or opt-out while a job is queued MUST suppress the provider effect unless a separately admitted mandatory or emergency basis applies to that exact purpose, and a marketing opt-out MUST NOT define emergency policy. Proven by 5 acceptance criteria: `BP-COMMS-PREFERENCE-AC-001`, `BP-BLUEPRINT-0286-R01-AC-001`, `BP-BLUEPRINT-0295-R01-AC-001`, `BP-BLUEPRINT-0346-R02-AC-001`, `BP-BLUEPRINT-0452-R01-AC-001`.
- **FR-013** (`BP-COMMS-PROVIDER-CHANNEL-001`): The platform MUST dispatch one already-authorized communication through one named provider operation preserving one per-recipient and per-channel outcome across consent and basis, preference, quiet hours and override, cost and budget, locale, provider and account provenance, timeout and retry; provider acceptance MUST NOT be substituted for receipt, a lost response or process death after a possible effect MUST retain the same indeterminate operation resolved only by authenticated status, durable acceptance and outbox MUST survive worker death with lease and compare-and-set, and mutable authority MUST be rechecked before any retry effect. Proven by 15 acceptance criteria: `BP-COMMS-PROVIDER-CHANNEL-AC-001`, `BP-BLUEPRINT-0255-R02-AC-001`, `BP-BLUEPRINT-0267-R02-AC-001`, `BP-BLUEPRINT-0281-R01-AC-001`, `BP-BLUEPRINT-0285-R03-AC-001`, `BP-BLUEPRINT-0286-R02-AC-001`, `BP-BLUEPRINT-0287-R01-AC-001`, `BP-BLUEPRINT-0288-R01-AC-001`, `BP-BLUEPRINT-0289-R01-AC-001`, `BP-BLUEPRINT-0301-R02-AC-001`, `BP-BLUEPRINT-0320-R03-AC-001`, `BP-BLUEPRINT-0346-R01-AC-001`, `BP-BLUEPRINT-0451-AC-001`, `BP-BLUEPRINT-0452-R02-AC-001`, `BP-BLUEPRINT-0478-R04-AC-001`.
- **FR-014** (`BP-COMMS-READ-ACK-001`): The platform MUST record one recipient read acknowledgement independently of availability, push or provider delivery: caller identity, message and audience, duplicate or offline acknowledgement, multi-device ordering and revocation MUST NOT mark another recipient or an unavailable message read, and provider accepted, push wake and authenticated read MUST remain three different states. Proven by 4 acceptance criteria: `BP-COMMS-READ-ACK-AC-001`, `BP-BLUEPRINT-0060-R01-AC-001`, `BP-BLUEPRINT-0287-R02-AC-001`, `BP-BLUEPRINT-0478-R05-AC-001`.
- **FR-015** (`BP-COMMS-RECIPIENT-LINK-001`): The platform MUST establish, dispute, narrow or revoke one purpose-specific communication recipient relationship: a stored address or guardian or payer link MUST NOT silently subscribe a person, and current purpose, effective interval and revocation MUST be rechecked before delayed recipient dispatch. Proven by 1 acceptance criterion: `BP-COMMS-RECIPIENT-LINK-AC-001`.
- **FR-016** (`BP-COMMS-REPORT-001`): The platform MUST let a participant report one message or conversation for an approved abuse or safeguarding purpose with an explicit evidence minimum, reporter safety, restricted reviewer scope, duplicate and malicious-report handling, retention and legal hold, decision and appeal; an abusive report is not a finding and a reporter or ordinary sender MUST NOT moderate, restore or destroy evidence by changing message priority. Proven by 4 acceptance criteria: `BP-COMMS-REPORT-AC-001`, `BP-BLUEPRINT-0060-R03-AC-001`, `BP-BLUEPRINT-0296-R02-AC-001`, `BP-BLUEPRINT-0479-R02-AC-001`.
- **FR-017** (`BP-COMMS-SMS-DISCLOSURE-001`): SMS previews MUST reveal no sensitive school information: Unicode segmentation and encoding tests MUST retain the approved byte and segment budget, and previews MUST omit debt, absence reason, health, conduct and credentials even when the sender supplied them. Proven by 1 acceptance criterion: `BP-COMMS-SMS-DISCLOSURE-AC-001`.
- **FR-018** (`BP-COMMS-TELEMETRY-BOUNDARY-001`): Communication telemetry MUST NOT infer adverse human outcomes: non-response, sentiment and link opening MUST NOT create a learner risk label or alter eligibility, and unapproved pixels and fingerprinting MUST be absent from rendered messages. Proven by 1 acceptance criterion: `BP-COMMS-TELEMETRY-BOUNDARY-AC-001`.
- **FR-019** (`BP-COMMS-VERIFICATION-001`): Communication acceptance MUST cover privacy, abuse, interruption and recovery: mutation cases MUST catch forged audience, changed custody, rich-content and file attacks, callback replay, partial cohorts, moderation conflicts and false-alert cancellation under each admitted locale and channel. Proven by 1 acceptance criterion: `BP-COMMS-VERIFICATION-AC-001`.
- **FR-020** (`BP-COMMS-VOICE-CONTACT-001`): Voice contact and recording MUST require distinct purpose authority: a revoked guardian relationship MUST NOT reveal a phone number for click-to-call, and enabling calling MUST NOT enable recording or permit a new purpose. Proven by 1 acceptance criterion: `BP-COMMS-VOICE-CONTACT-AC-001`.
- **FR-021** (`BP-COMMS-WHATSAPP-CUSTODY-001`): WhatsApp MUST use approved accounts without exposing member numbers: an ordinary staff account or unofficial group MUST NOT dispatch school messages, and admitted official delivery MUST reveal no other recipient number. Proven by 1 acceptance criterion: `BP-COMMS-WHATSAPP-CUSTODY-AC-001`.

### Cross-cutting Requirements

- **FR-022**: In-app, push, SMS, email, WhatsApp and voice MUST be independent capabilities with their own provider, legal, privacy, accessibility, cost and outcome semantics; installing an SDK or naming a provider MUST NOT enable a channel or make it a fallback (BLUEPRINT.md chapter 10 preamble).
- **FR-023** (`BP-BLUEPRINT-0301-R02-AC-001`, `BP-BLUEPRINT-0478-R04-AC-001`): Message and audience acceptance, with its audit and outbox rows, MUST commit durably before dispatch; dispatch workers claim with lease and compare-and-set, use operation-specific retry and reconciliation, and recheck every mutable gate (relationship, preference, quiet hours, budget, entitlement, block, restriction) before the effect.
- **FR-024**: Every send, block, report, moderation step, preference change and emergency action MUST be authorized by an explicit capability plus current relationship, resource and purpose (never a role label); the legacy `communication_role_permissions` role matrix MUST NOT be the authority.
  - *Named-grant screens are reachable by their holder (FR-024.a, 2026-12-31, PROVISIONAL; the owner confirms before main).* The portal MUST read the `communication.moderation.*` and `communication.emergency.*` capabilities from `GET /me/capabilities` and from nothing else; no role label opens a screen or a control. CTO rulings (2026-12-31, PROVISIONAL). Moderation: the workspace, its case list and its menu entry are admitted by the operation that opens the list, `communication.moderation.triage`; a holder of `communication.moderation.view` without triage only opens the single case named by the link he is sent (`/communication/moderation?case=<report id>`), with no list and no menu entry. Emergency: the console and its menu entry are shown to a holder of ANY emergency grant (`initiate`, `confirm`, `exception`, `escalate`, `cancel` or `close`). While the projection loads, and when its read fails, both screens stay closed; a failed read MUST say "Could not load. Try again." with a retry, never "no access". `communication.report`, `communication.block`, `communication.preference.set` and `communication.outbox.read` are not named school grants and are never read from `GET /me/capabilities` (the first three are answered by FR-027 under FR-024.e); `communication.outbox.read` stays closed, so the dispatch status screen is not opened. Acceptance criteria: (a) a person with no role label who holds the admitting grant sees the entry and opens the screen, and a view-only holder opens the case he was sent with no list and no entry; (b) a person without it sees no entry and no screen content; (c) a loading projection grants nothing; (d) a failed projection read shows the load failure with a retry that reads again. *Verified by:* `apps/portal/src/tests/pages/communication/fr-024a-named-grant-screens.test.tsx`.
  - *The case decides the school (FR-024.b, 2026-12-31, CTO ruling, PROVISIONAL; the owner confirms before main).* A moderator MUST hold the stored named school grant of the act's `communication.moderation.*` capability at exactly the school of the case, checked on the list, the case read and every act (triage, decision, restriction, appeal outcome, restoration), at admission and again at the effect where the act has an effect recheck. The caller never names the school. The school of a case is: (1) the school recorded when the reported message's conversation was created (its earliest `conversation.member.add` audit record; if that record names no school the conversation has none); (2) when the conversation has none, the one school the author of the reported message belonged to when it was sent, read from dated records only: a school role grant in force at that instant, or a learner record of that school already made and not deleted or withdrawn by then. No school, or more than one for the author, means no school: the case is refused to everybody and is never opened by a tenant-wide grant. A case that concerns two schools is decided by the conversation's school; the other school gets no read. A notice has no report route today, so no case arises from one. The list holds only cases of schools where the caller holds the triage grant. A caller who holds the capability at no school is refused (403) before any case is read; a case of another school or of no school answers as not found (404). A support (impersonated) session holds nothing. The reporter, the author and any person who was ever a participant of the conversation never view, list or decide the case (the author's own appeal stays). An act whose capability needs a second factor refuses with the step-up code before anything is written, so the same intent completes after the step-up. For a tenant's grant approvers (a holder of a live `school_administrator` role grant) who are admitted to the list, its header counts the cases with no school (`without_school_count`; null when not counted). Acceptance criteria, on the real guard chain: (a) a person with no role label whose only grant is the capability at the case's school lists, opens and acts; (b) the same person is refused with no grant, with the grant at another school, in a support session, and as reporter, author or participant; (c) a case with no school is refused to every holder and counted for a grant approver; (d) a stale second factor refuses with the step-up code, and after the step-up the same intent is done exactly once.
  - *Restore targets are picked, never typed (FR-024.c, 2026-12-31, PROVISIONAL; the owner confirms before main).* `GET /communication/moderation/decisions/:decisionId/remedy-targets` MUST list the targets one restoration of that case may name, read from the case itself: the author of the reported message (`participant_access`), every other person who is or was in its conversation (`message_visibility`), the files attached to the reported message (`file_access`) and the recipient relationships of the guardians in that conversation (`recipient_relationship`, with its purpose). It is admitted exactly as the restoration is: the stored `communication.moderation.restore` grant at the case's school with a proven second factor, never a party to the message, never a support session, and only after a successful appeal. A label MUST NOT name a person or a file: it carries a position in the list and whether that person has left (the minimum projection of US-09.2 has no identity). Each source is bounded at 100, and a list that left any out says so (`complete` false). The portal MUST offer only these targets and MUST NOT offer a typed or pasted reference; a failed read is shown as a failure with a retry, never as "nothing to restore". Acceptance criteria: (a) a stored restore holder at the case's school reads the targets; (b) no grant, a grant at another school, a support session and a party to the message are refused; (c) a stale second factor refuses with the step-up code; (d) a case with no successful appeal is refused; (e) the form sends the picked target and has no reference field. The list header shows the count of cases with no school when the case list returns one, and says it was not counted when the value is null.
  - *A moderator's act is decided on what was read, and again where it is written (FR-024.d, 2027-01-01, PROVISIONAL; the owner confirms before main).* The appeal outcome and the restriction MUST carry `reviewed_version`, the sequence number of the last step the reviewer read; a case that moved on answers 409 `MODERATION_CASE_CHANGED`. Neither may be written by the person who recorded the decision. Every triage, decision, appeal outcome, restriction and restoration takes the case lock, then reads the live grant and this session's second factor in the writing transaction before it writes; a stored same-key answer passes the same live grant read. A refusal before the first write releases the intent, and an intent with other content is refused also without the header. A restoration naming a target outside the case's own list (message versions excepted: the upheld outcome names those) is refused and writes nothing. The screens keep one intent for one content and rely on the shared step-up, with no message of their own. Scenarios: (a) a stored holder who is not the decider resolves an appeal on the real guard chain; (b) the decider is refused the outcome and the restriction; (c) a version that is no longer current is refused with 409 and writes nothing; (d) a second factor that ran out while the case was locked refuses, with no step and a free intent; (e) a grant withdrawn after the act is not answered from the stored response; (f) the same intent with other content is refused; (g) a target outside the list is refused; (h) a holder at two schools whose session acts in one of them is listed and opens only that school's cases; (i) a holder at two schools whose session has no single acting school is refused (403). A stored answer is not narrowed by the acting school; it passes the live grant and case-school read. Scenario (h) is proven with an injected request snapshot.
  - *Blocking, reporting and one's own preferences need only being able to message (FR-024.e, 2027-01-01, PROVISIONAL; the owner confirms before main).* `communication.block` (block and lift), `communication.report` and `communication.preference.set` MUST NOT need a grant of their own name. Each asks the stored school grant `communication.message.send` at the school the session acts in, from the session only, and again in the writing transaction before the first write and before a stored same-intent answer. A session with no single acting school, a support session, a role label alone and a grant at another school are refused, and the refusal releases the intent. The other checks are unchanged (own block, participation, own guardian record). A grant belongs to a member of staff, so a guardian or learner with no staff role holds none and stays refused. Acceptance criteria, on the real guard chain: (a) a member of staff whose grant was issued through the grant door blocks, lifts, reports and sets their own preference; (b) no grant, a role label alone, a grant at another school and a support session are refused and write nothing; (c) a grant ended while the write waits writes nothing; (d) another person repeating the intent is refused; (e) a stored same-key answer is refused after the grant ended.
  - *Sending asks at the acting school (FR-024.f, 2027-01-01, PROVISIONAL; the owner confirms before main).* Starting a conversation, adding participants and sending a message ask the stored `communication.message.send` of the school the session acts in, taken from the session only. A session with no single acting school, a support session, a role label alone and a grant at another school are refused. The grant and the session's second factor are read again in the writing transaction, under its lock where it takes one, and before any stored answer (a same-key or same-client-message-id retry) is repeated. Relationship, block, restriction and tenant matrix checks are unchanged. A guardian or learner with no staff role holds no school grant and stays refused (unchanged from before this clause). *Verified by:* `backend/src/messages/conversation-send-grant.http.spec.ts`.
- **FR-025** (`BP-COMMS-MESSAGE-LIFECYCLE-001`, `BP-FILE-ATTACH-001`): Rich content MUST pass an allowlisted versioned sanitizer; attachments MUST use the file lifecycle of [Feature 15](feature-15-durable-process.md), never a public or provider URL.
- **FR-026** (all 21 rows; `BP-GLOBAL-AC-013`): Register applicability differs per row and MUST be honoured: the six atomic rows `BP-COMMS-BLOCK-001`, `BP-COMMS-EMERGENCY-001`, `BP-COMMS-PREFERENCE-001`, `BP-COMMS-PROVIDER-CHANNEL-001`, `BP-COMMS-READ-ACK-001` and `BP-COMMS-REPORT-001` have `BP_GLOBAL_AC_005` (offline/degraded states) and `BP_GLOBAL_AC_006` (school timezone, exact money for channel cost) `PENDING` and every other cell `APPLIES`; the remaining fifteen rows have `BP_GLOBAL_AC_001` to `012` `PENDING` and `013` `APPLIES`. A `PENDING` cell blocks activation of its row; the implementation MUST still meet AC-001 to AC-012 (notably AC-004 one `intent_id` per send/dispatch/moderation step, AC-006 quiet hours evaluated in the school timezone and cost as exact minor units with currency, AC-007 minimised previews, AC-011 signals with owner, threshold and runbook, AC-012 mutation proof) so the LB-06 review can mark them `APPLIES` or `N/A:<decision-receipt-ref>` without rework.
- **FR-027** (communication safety capability projection, roadmap item J063; applies FR-024 to one read): `GET /communication/capabilities` MUST tell the signed-in caller which of the sixteen communication safety capabilities the server would currently grant that caller (`communication.block`, `communication.report`, `communication.preference.set`, `communication.outbox.read`, `communication.moderation.view`, `.triage`, `.decide`, `.appeal.resolve`, `.restrict`, `.restore`, `communication.emergency.initiate`, `.confirm`, `.exception`, `.escalate`, `.cancel`, `.close`) as two lists, `{capabilities, undetermined}`. A capability MUST be in `capabilities` only when the caller-level authority its operation asks passes for that caller in the session's tenant and at the same scope the operation asks it: for block, report and preference (amended 2027-01-01 for FR-024.e, PROVISIONAL) `communication.message.send` at the session's acting school, whatever school the query names, never for a support session, and `undetermined` when the session names no single school or the school lookup fails; for moderation (amended 2026-12-31 for FR-024.b, PROVISIONAL) whether the caller holds it at one school or more, with the session's proven second factor where the capability needs one (unproven: `undetermined`) and never for a support session, the operation then asking it at the case's school; the named leaf school (`organization_id`) for outbox read and emergency; emergency MUST also pass that operation's release admission first. A role name or rank MUST NOT create a capability. A capability whose authority source errors, and a school-scoped capability when no school is named or the school cannot be checked, MUST be listed in `undetermined` and never in `capabilities`; only two empty lists mean "none". A named school that is not one of the tenant's schools MUST be refused with `RESOURCE.NOT_FOUND`, unknown and other-tenant ids alike. The projection is not authority: every operation decides again, including its participation, conflict and own-record checks and the global request gates, none of which the projection reflects. The response names no person, school or tenant, is not cached, is limited to 60 reads per minute, and the read stays refused in a release runtime until the release catalogue admits it.
- **FR-028** (`BP-COMMS-PROVIDER-CHANNEL-001`): Until a message composed in the browser has an approved governed server dispatch (SMS waits for the owner; FR-029), the portal composer MUST say that sending from it is not available before any send is attempted, MUST NOT claim that no send operation is published, and MUST NOT read recipients, reserve or record quota, or call a provider. *Verified by:* `apps/portal/src/tests/bindings-1/`.
- **FR-029** (`BP-COMMS-PROVIDER-CHANNEL-001`): The browser MUST NOT create recipient notification rows: no published operation accepts a browser-built recipient list, so the portal MUST refuse that action as not available, send no request and report no recipient as notified; a send goes only through the governed server dispatch. *Verified by:* `apps/portal/src/tests/bindings-1/`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-COMMS-BLOCK-001`, `BP-COMMS-EMERGENCY-001`, `BP-COMMS-PREFERENCE-001`, `BP-COMMS-PROVIDER-CHANNEL-001`, `BP-COMMS-READ-ACK-001`, `BP-COMMS-REPORT-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-COMMS-EMAIL-DISCLOSURE-001`, `BP-COMMS-LOCALIZATION-001`, `BP-COMMS-MESSAGE-LIFECYCLE-001`, `BP-COMMS-SMS-DISCLOSURE-001`, `BP-COMMS-TELEMETRY-BOUNDARY-001`, `BP-COMMS-VERIFICATION-001`, `BP-COMMS-VOICE-CONTACT-001`, `BP-COMMS-WHATSAPP-CUSTODY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-COMMS-EVIDENCE-PRESERVE-001`, `BP-COMMS-MODERATE-001`, `BP-COMMS-MODERATION-APPEAL-001`, `BP-COMMS-MODERATION-RESTORE-001`, `BP-COMMS-MODERATION-RESTRICT-001`, `BP-COMMS-MODERATION-TRIAGE-001`, `BP-COMMS-RECIPIENT-LINK-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Messaging, announcements, events and push are disabled and absent in FIRST_SCHOOL_PORTAL_V1 (LB-07-COMMS), and the profile has no guardian, learner or applicant users and no SMS, WhatsApp or push provider (OWNER-PROVIDER-001 allows one transactional email provider for invitation and recovery only). This feature specifies the full-scope target and its proofs.
- Emergency communication (`BP-COMMS-EMERGENCY-001`) is a separately owner-gated workflow; this feature specifies its contract and tests but enables nothing.
- The accountable moderation owner, safeguarding lead and escalation rules are school policy values supplied by competent authority (LB-07, LB-08); no default moderation policy is invented.
- Provider choice, per-country SMS pricing, sender registration and channel legality are provider operations decided per country profile ([Feature 11](feature-11-country-profiles.md)); named providers in discovery documents are candidates only.
- The existing communication, messages and notifications modules are unreleased prototype inventory; their presence is not conformance (BLUEPRINT.md chapter 10).
- The durable event feed (ADR-003) carries realtime updates; the in-app read model is authoritative, push is only a wake signal.

## Edge Cases

- Block while both users are in a shared group: new direct delivery stops; group behavior follows the policy; evidence is untouched; the blocker's relationship authority is not widened.
- Block and unblock race with an in-flight send: the final state is decided by the stored version, and delayed dispatch rechecks it.
- Guardian relationship revoked: search, history reload and hit counts return only currently allowed data.
- Report is malicious or duplicated: one case per reporter and target; an abusive report is not a finding; reporter identity stays minimized.
- Moderator is the reported person's line manager or the original decider: conflicted; cannot view or hear.
- Hostile rich content (script, tracking pixel, oversize table) is edited, retracted and moderated: sanitized versions retained; unauthorized viewers see only the permitted projection.
- A `javascript:`, `vbscript:` or `data:` scheme not preceded by a letter is split by a tag, bracket or other scheme the sanitizer removes: it is not reassembled on any surface, removal is bounded and linear, a second pass changes nothing, and the length cap leaves no half tag or half entity (FR-025; finding SEC-132). Proven by `backend/src/common/security-content/G3.6.rich-text-property.spec.ts`.
- A caller holding only an allowed role label emails a report card, requests a message approval or reviews one: refused until the capability is granted (`communication.message.send` for the report card and the request, `communication.broadcast.send` for the review), asked for the session's tenant, actor and single school (FR-024; finding SEC-135). Proven by `backend/src/communication/fr-024-outside-census-send-steps.spec.ts` and the send-step census.
- High priority flag set on an ordinary message: no emergency override, no moderation power, no safeguarding disclosure.
- Emergency: false alert, absent confirmer, unreachable recipient, feature-phone or offline recipient: documented cancel, exception and manual fallback paths; no claim of safety from provider acceptance.
- Relationship revoked or opt-out recorded while the job is queued: provider effect suppressed unless a mandatory or emergency basis applies to that exact purpose.
- Paid SMS excluded by effect-time channel policy: an urgent ordinary message cannot silently select it.
- Provider accepted, push wake and authenticated read arrive out of order or twice: three distinct states; reordered callbacks cannot skip eligibility or invent acknowledgement.
- Response lost after provider acceptance, malformed proxy response, process death after possible effect: same indeterminate operation; no blind resend; authenticated status resolves it.
- Worker killed before and after the provider effect: acceptance and outbox survive; lease/CAS prevents duplicate claim.
- SMS with expired pricing or an unsupported purpose: cannot dispatch; email's separately admitted contract remains usable.
- A partially materialized audience: estimates, exclusions and committed recipients are distinct; duplicate dispatch resumes the same recipient and channel operation; a CSV count is not trusted.
- WhatsApp group or personal staff account used: cannot dispatch; official delivery reveals no other numbers.
- Click-to-call after guardian revocation: no phone number is revealed; calling does not enable recording.
- Mixed-direction (Arabic and Latin) text and missing translations: correct rendering; honest fallback, no guessed translation.
- List and inbox endpoints return at most 100 rows per page with a stable cursor.

## Success Criteria

- **SC-001**: For every defined ordinary message state (draft, accepted, edited, retracted, moderated, retained) and every channel state (accepted, pushed, delivered, read), a state-machine test proves the permitted transitions and rejects all others.
- **SC-002**: No provider callback, push event or read-model status change can set `read` without an authenticated recipient acknowledgement (negative test over 100% of callback orderings in the fixture set).
- **SC-003**: 50 concurrent replays of one send intent, and 50 concurrent claims of one expired job generation, yield exactly one provider effect per recipient and channel.
- **SC-004**: Every moderation transition requires its own capability and passes a conflict check; a matrix test shows that 100% of cross-capability shortcuts are denied.
- **SC-005**: SMS, email and push previews of fixtures containing debt, absence reason, health and conduct detail omit those fields in 100% of cases.
- **SC-006**: No tracking pixel or fingerprinting artifact appears in any rendered message fixture.

- **SC-007**: All 54 acceptance criteria owned by the five graph tasks (see Test Coverage Map) are reachable from a passing executable anchor, and a mutation that removes the guarded predicate fails that anchor.

---

## Data Ownership & Isolation

Communication data spans tenants, leaf schools, relationships and purposes. The backend uses `service_role` which bypasses RLS, so every query keeps explicit predicates (CLAUDE.md rule 8).

| Rule | Requirement |
|------|-------------|
| **Tenant and school** | Every conversation, message, recipient, report, case and preference carries `tenant_id` and the exact leaf `organization_id`; every query predicates both from the verified principal. |
| **Audience** | The audience is server-derived from current relationship, resource and purpose; a caller-supplied recipient list, uploaded recipient role or priority flag never expands it. |
| **Relationship** | Guardian, payer, pickup and emergency relationships grant different purposes; revocation is visible to dispatch and reads immediately. |
| **Moderation partitions** | Report, triage, decision, restriction, appeal and restoration are separate resources with separate capabilities and conflict checks; holding one confers none of the others. |
| **Evidence** | Held evidence is readable only under its safeguarding or dispute purpose; reporters, referrers and ordinary moderators cannot read it. |
| **Channel contact data** | A stored number or email establishes no directory membership; contact values are revealed only under a current purpose. |
| **Emergency** | Emergency authority is a distinct, named, time-boxed capability; ordinary send capability, priority or role never confers it. |
| **Delegation ceilings** | A grantor can issue only the communication capabilities it holds at the same scope; the grantor of a restriction cannot grant the appeal-review capability for its own decision. |
| **Denials** | Logged with operation id and scope class only, never message bodies, recipient numbers or evidence. |

---

## Key Entities

- **Conversation / Message / MessageVersion**: tenant+leaf scoped content with purpose, sender capability, server-derived participants or audience, sanitized versions, accepted file references, locale and retention policy; states draft, accepted, edited, retracted, moderated, retained.
- **AudienceSnapshot / RecipientOperation**: committed recipient set and one operation per recipient and channel with outcome states accepted, pushed, delivered (where the provider supports it), read-acknowledged, failed, indeterminate.
- **RecipientRelationship**: purpose-specific link (guardian, payer, pickup, emergency) with effective interval, dispute and revocation.
- **ChannelPreference / ConsentRecord**: person, purpose, channel, effective time, basis, mandatory-notice flag.
- **Block**: blocker, blockee, scope, state and history visibility rule.
- **Report / ModerationCase**: reporter, target, evidence minimum, status; a report is not a finding.
- **TriageRecord / ModerationDecision / Restriction / Appeal / Restoration**: separately attributable, versioned moderation steps with conflict checks.
- **EvidenceHold**: minimum immutable content and file evidence with purpose, expiry and legal-hold flag.
- **EmergencyIncident / EmergencyBroadcast / Acknowledgement**: separately activated workflow records with named authority, confirmations, stop conditions and after-action review.
- **ProviderOperation / Outbox / Job**: durable dispatch state with provider and account provenance, cost, lease and generation.
- **Template / LocalePack**: reviewed critical and recovery templates per enabled language.
- **TelemetryEvent**: allowlisted operational signals only; never recipient or content values.

---

## API Requirements

All operations are NestJS-only with class-validator DTOs and OpenAPI; mutations require `Idempotency-Key`/`intent_id`; lists are capped at 100 (default 25, keyset); `401`, `403`, `404` (existence-hiding), `409` (version/state), `422` (policy), `429`. Provider callbacks arrive only on authenticated internal routes. Legacy prototype routes are not part of this contract.

| Method | Path | DTO | Result | Authorization predicate |
|--------|------|-----|--------|--------------------------|
| `POST` | `/messages` | `SendMessageDto {conversation_ref, body, file_refs[], intent_id}` | `201 MessageDto` | capability `message.send` plus current participant relationship; audience server-derived |
| `GET` | `/messages/inbox` | `PageQueryDto` | `200 Page<MessageSummaryDto>` | caller as recipient; block/restriction/relationship applied |
| `POST` | `/messages/{id}/read` | `AckReadDto {device_seq, intent_id}` | `200` | the recipient only; per-recipient idempotent |
| `POST` | `/messages/{id}/versions` | `EditMessageDto {body, base_version, intent_id}` | `201` | sender capability; cannot broaden audience |
| `POST` | `/messages/{id}/retract` | `RetractDto {intent_id}` | `200` | sender capability; evidence hold survives |
| `PUT` | `/blocks/{userId}` / `DELETE /blocks/{userId}` | `BlockDto {scope}` | `200` | the blocker; policy exceptions apply |
| `POST` | `/reports` | `ReportDto {target_ref, category, note_short, intent_id}` | `201 {case_ref}` | participant of the target; duplicate returns the same case |
| `GET` | `/moderation/cases` | `PageQueryDto` | `200 Page<CaseSummaryDto>` | `moderation.triage` plus conflict check; minimum projection |
| `POST` | `/moderation/cases/{id}/triage` | `TriageDto` | `200` | `moderation.triage`; no finding |
| `POST` | `/moderation/cases/{id}/decision` | `DecisionDto {reasons, outcome}` | `201` | `moderation.decide`; conflict-free |
| `POST` | `/moderation/decisions/{id}/restrictions` | `RestrictDto {scope, duration, conditions}` | `201` | `moderation.restrict`; authority rechecked at effect |
| `POST` | `/moderation/decisions/{id}/appeals` | `AppealDto` | `201` | the restricted party |
| `POST` | `/moderation/appeals/{id}/outcome` | `AppealOutcomeDto` | `200` | `moderation.appeal.review`; reviewer != decider |
| `POST` | `/moderation/decisions/{id}/restorations` | `RestoreDto {remedies[]}` | `201` | `moderation.restore`; rechecks audience, file access and purpose |
| `PUT` | `/communication/preferences` | `PreferenceDto {purpose, channel, state, effective_at, base_version}` | `200` | the person (or authorized relationship) |
| `POST` | `/communication/dispatches` | `DispatchDto {message_ref, audience_ref, channels[], intent_id}` | `202 {operation_refs[]}` | `communication.dispatch` per channel; entitlement and budget |
| `GET` | `/communication/dispatches/{id}` | none | `200 {states per recipient and channel; verified cost_minor as exact integer text with ISO currency, both null when unverified}` | sender or authorized reviewer |
| `POST` | `/emergency/incidents` and `/emergency/incidents/{id}/{escalate\|acknowledge\|cancel\|close}` | `IncidentDto` etc. | `201`/`200` | `emergency.initiate` etc.; two-person confirmation or recorded exception |
| `POST` | `/internal/communication/provider-callback/{provider}` | provider payload | `200` | provider signature, account provenance and replay protection only |

Rate limits: send 60/min per principal; report 10/min; moderation 60/min; dispatch 10/min; emergency 5/min; preference 30/min. Emergency and every paid channel are separately admitted per profile and absent otherwise.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal under `/portal/communication/*` (React 18 + MUI v7). Native (Material 3) message screens are specified by the native features; this feature defines the shared states. Nothing renders unless the operation is admitted and the principal holds the capability.

- **Messaging center**: conversation list and thread; states loading, empty ("No messages yet"), error, denied, offline ("Online required; nothing is saved here"), blocked ("You can no longer message this person"), retracted ("This message was removed by its sender"; held evidence not shown).
- **Report dialog**: category list, short note (280 chars), statement of what happens next and who sees it; reporter safety notice.
- **Moderation workspace**: case list with minimum projection; separate tabs and buttons per capability; buttons not permitted are absent, not disabled-with-hint, so the capability model is not disclosed; decision form requires reasons; appeal and restoration forms; conflict banner with auto-reassign.
- **Preferences**: per channel and purpose with plain explanation of mandatory notices; changes show effective time and what is suppressed.
- **Delivery status**: shows Sent, Delivered (only when the provider supports it), Read (only on acknowledgement), Failed, Being confirmed; never "Read" from push or provider acceptance.
- **Emergency console**: separate route, distinct visual identity, two-person confirmation, cancel and fallback list; accessible, localized templates; no ordinary compose path leads here.
- **Accessibility**: WCAG 2.2 AA; status by text and icon; live-region announcements for new messages; RTL mirroring tested; focus management in dialogs; touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); screen-reader labels for all icon buttons; error messages in plain language.
- **Performance**: thread lists virtualized beyond 100 rows; no content in the service worker; images/files only through the file lifecycle.

### Phone notification inbox

The caller's own in-app notification records, read on the native app. A notification is not a message: FR-014 (`BP-COMMS-READ-ACK-001`) owns the message read acknowledgement and its separation from push and provider delivery, and the same separation applies here (a push wake or a provider acceptance never marks a notification read). This section adds no register row, admits no operation and enables nothing: the three routes are listed DISABLED in the release catalogue under `BP-COMMS-READ-ACK-001`, which no profile enables, so a release runtime refuses them.

Served contract, caller and tenant taken from the verified session only:

| Method | Path | Request | Result |
|--------|------|---------|--------|
| `GET` | `/notifications` | `limit`, `after` (opaque cursor), `unreadOnly`; `before` and `sort` are published and not applied | `data[]` of `{id, title, message, type, channels[], read, createdAt, data {route?, type?, category?, id?}}`, `meta {total, limit, hasMore, nextCursor}` and `pagination: LIVE_KEYSET` |
| `GET` | `/notifications/unread-count` | none | `{count}` |
| `POST` | `/notifications/{id}/read` | none | `{success, read}` |

- **NI-1 Typed, minimal responses**: each of the three routes declares a response DTO and serves no field that DTO does not name. An item carries no tenant id, no recipient id and no stored metadata map: `data` holds only the four route fields, each only when it is well formed.
- **NI-2 Caller and tenant scope**: another user, or the same user in another tenant, never sees, counts or marks a notification. Every read and write carries both the recipient and the tenant predicate.
- **NI-3 Paging**: a page holds at most 100 rows. The cursor returns the following rows with none repeated and none skipped, including rows created in the same instant. Paging is by cursor only (INV-VERIFY-202): the response states `LIVE_KEYSET` and a page number is refused.
- **NI-4 Truthful receipt**: `read` is `true` only when the caller's own notification is now recorded as read. A missing id and another person's id answer identically with `read: false`.
- **NI-5 Session binding**: the screen's port is bound to the generated mobile operations only while a user is signed in with a tenant, one instance per user, tenant and school. A token refresh keeps the instance: while it re-hydrates the session, the same user and tenant still count as signed in. Sign-out or a change of user, tenant or school replaces it. With no such session the port is unavailable: the screen says notifications are not available on this phone and makes no request.
- **NI-6 Screen states**: loading; empty only after an authoritative empty answer; list with each row's read state in text; offline ("Connect to load notifications") when nothing reached the server, a rejected certificate included, but not a timeout after sending; refused (no records stay on screen, no retry of a refusal); error with retry; next page. A failed load is never shown as empty. The phone turns an unread row to read only on a `read: true` receipt; there is no queued or offline mark-read and no local copy.
- **NI-7 Session change**: an answer that arrives for an earlier feed or an earlier load is discarded.
- **NI-8 Destinations and accessibility**: a row opens a screen only through the native `NotificationRouter`; an unknown or malformed destination is not navigable. Rows and actions carry semantics labels and the screen holds at 200 percent text scale.
- **NI-9 Opening marks read** (decided 2026-12-23): opening an unread row records its read receipt, and the "Mark as read" button stays. The screen opens without waiting for the receipt and whatever its outcome; if the mark fails the row stays unread and says so. Opening a read row records nothing, and a row that cannot be opened is marked only by the button.
- **NI-10 Route**: the app serves the inbox at `/notifications` behind the same session redirect and capability admission as its sibling screens. A signed-out session is sent to sign in; a session whose admitted projection does not name `BP-COMMS-READ-ACK-001` for its own user and tenant reaches no inbox and sends no request.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

New tables via `supabase/migrations/YYYYMMDDHHMMSS_*.sql`, each with `tenant_id` and `organization_id`, RLS with `USING` and `WITH CHECK` for non-bypass roles, indexes and a restore path. Existing prototype tables (`messages`, `message_recipients`, `conversations`, `communications`, `communication_role_permissions`, `message_approvals`, `message_opt_ins`, `notifications`) are not extended in place; data is not migrated automatically.

| Table | Key columns | Constraints |
|-------|-------------|-------------|
| `comm_messages` / `comm_message_versions` | `id`, `conversation_id`, `sender_principal_id`, `purpose`, `version`, `body_sanitized`, `locale`, `state`, `intent_id` | unique `(tenant, school, sender, intent_id)`; append-only versions; base-version check |
| `comm_recipient_operations` | `message_id`, `recipient_principal_id`, `channel`, `state`, `provider_ref`, `account_ref`, `cost_minor`, `currency`, `attempt` | unique `(message_id, recipient, channel)`; provider reference unique per provider account |
| `comm_read_acks` | `message_id`, `recipient_principal_id`, `device_seq`, `acked_at` | unique `(message_id, recipient)`; only the recipient may write |
| `comm_recipient_relationships` | `learner_ref`, `person_ref`, `purpose`, `effective_from`, `effective_to`, `state` | no overlap per (person, learner, purpose) |
| `comm_preferences` | `person_ref`, `purpose`, `channel`, `state`, `effective_at`, `basis`, `version` | versioned; unique current row |
| `comm_blocks` | `blocker`, `blockee`, `scope`, `state`, `version` | unique active per pair and scope |
| `comm_reports` / `comm_moderation_cases` | `reporter`, `target_ref`, `category`, `status`, `intent_id` | one case per reporter and target; report is not a finding |
| `comm_moderation_steps` | `case_id`, `kind` (TRIAGE, DECISION, RESTRICTION, APPEAL, OUTCOME, RESTORATION), `actor`, `capability`, `conflict_checked_at`, `reasons` | append-only; `appeal reviewer <> decision actor` |
| `comm_evidence_holds` | `target_ref`, `purpose`, `legal_hold`, `expires_at`, `content_ref` | blocks purge and destruction by edit/retract |
| `comm_emergency_incidents` and `comm_emergency_steps` | `authority_refs`, `confirmations`, `exception_reason`, `state`, `after_action_ref` | two confirmations or exception row required |
| `comm_outbox` / `comm_jobs` | `effect_id`, `catalogue_operation_id`, `generation`, `lease_expires_at` | CAS completion |
| `comm_locale_packs` | `language`, `template_key`, `version`, `reviewed_by`, `state` | critical and recovery templates required before enablement |

Money columns (cost) use `Decimal` with currency; verify `@db.Date` versus `@db.Timestamptz` on the correct model before writing a time predicate; JSON is limited to validated provider evidence.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Forged audience / recipient list / priority flag | Audience server-derived; priority carries no authority; forged-list mutation test. |
| Role-label authority (matrix `can_send`, `can_broadcast`) | Capability plus relationship and purpose; matrix retired as authority. |
| Provider acceptance mistaken for receipt or read | Distinct states; read only on authenticated acknowledgement; callback ordering tests. |
| Blind resend after timeout | Indeterminate state with authenticated status resolution; same operation identity. |
| Duplicate dispatch / stale worker | Lease, generation, CAS, unique `(message, recipient, channel)`. |
| Evidence destruction by edit/retract/report | Evidence holds; append-only versions; no DELETE grant. |
| Retaliatory or abusive reports | Duplicate/malice handling; report is not a finding; conflict checks; appeal. |
| Moderator abuse and self-review | Separate capabilities; reviewer != decider; conflict checks at effect time. |
| Sensitive data in previews (SMS, email, push) | Minimum-content templates; preview allowlist; segmentation tests. |
| Contact disclosure (WhatsApp group, click-to-call) | Official accounts only; revoked relationship reveals no number. |
| Covert tracking | No pixels/fingerprinting; telemetry allowlist; no inference of adverse outcomes. |
| Emergency override abuse / false alert | Named authority, two confirmations or exception, cancellation path, after-action audit. |
| Rich-content and file attacks | Allowlisted sanitizer; file lifecycle (quarantine, scan); safe rendering. |
| Callback spoofing and replay | Provider signature and account provenance; replay protection; idempotent ack. |

**PII classes**: message bodies (may contain anything), recipient contacts, relationship and preference data, reports (special-category-adjacent), emergency incident data, minors' identities. Bodies are encrypted at rest where policy requires; logs carry ids only.

**Audit events** (atomic): `message.sent|edited|retracted`, `message.read.acked`, `comm.block.set|cleared`, `comm.report.created`, `moderation.triaged|decided|restricted|appealed|appeal.resolved|restored`, `comm.preference.changed`, `comm.dispatch.accepted|suppressed|failed|indeterminate`, `emergency.initiated|escalated|acknowledged|cancelled|closed`, `comm.access.denied`.

**Offline**: online-only in the first profile (and the operations are absent). For a later native profile the offline portion is an explicit allowlist: reading an already-synced thread; authoring a message as a queued intent with `intent_id`, base version and conflict state, never an arbitrary HTTP mutation; block, report, moderation, preference and emergency actions are online-only because they need current authority; push is only a wake signal; local copies are partitioned by principal, tenant and school and purged on logout or revocation.

---

## Non-Functional Requirements

Provisional targets, frozen from measurement per OWNER-UX-001 (not waivers):

| Area | Requirement |
|------|-------------|
| Latency (p95) | send accept <= 400 ms (acceptance and outbox commit, not provider time); inbox page <= 300 ms; read-ack <= 200 ms; report <= 400 ms; moderation step <= 500 ms; preference <= 300 ms; dispatch accept <= 500 ms; emergency initiate <= 500 ms to durable acceptance. |
| Size | pages <= 100 rows; message body <= 10,000 characters; SMS segmentation budget from the approved profile; list payload <= 40 KB gzip. |
| Portal budget (2-3 GB RAM Android, 3G-class link) | messaging route code-split <= 80 KB gzip over the shell; virtualized thread; no media preloading; interactive within the frozen LB-24 budget. |
| Scale | per school 1,500 learners, 150 staff; up to 20,000 messages/day with 1:N audiences; dispatch workers bounded by lease size and provider rate limits; outbox backlog age alerted. |
| Concurrency | read-ack, block, preference and edit are idempotent and serialize on version; dispatch claims by generation CAS. |
| Availability, RPO/RTO | RTO 4 h, RPO 24 h (OWNER-OPS-001); message and audience acceptance durable before dispatch; emergency path has a manual fallback independent of app availability. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English first; enabling a language needs complete critical and recovery templates, reviewed by context-competent reviewers, RTL mirroring and fonts (Arabic, Ethiopic, Latin), plural/number/date tests, text scaling, screen-reader semantics and safe fallback; no automatic translation; no embedded phone, currency or payment provider assumptions. |
| Accessibility | WCAG 2.2 AA; emergency flows additionally support non-visual and low-literacy fallbacks. |
| Retention | per approved policy; evidence holds and legal hold override expiry; no default period invented. |

---

## Observability & Operations

- **Logs** (redacted): operation id, `catalogue_operation_id`, `request_id`, `intent_id`, `effect_id`, tenant, school, channel, state transition, provider outcome code, denial reason category; never bodies, recipient numbers, evidence or provider payload values.
- **Metrics**: `comm_message_state_total{state}`, `comm_dispatch_state_total{channel,state}`, `comm_outbox_oldest_age_seconds`, `comm_indeterminate_age_seconds`, `comm_suppressed_total{reason}`, `comm_provider_callback_rejected_total{reason}`, `comm_cost_minor_total{currency,channel}`, `moderation_open_age_seconds`, `moderation_conflict_blocked_total`, `emergency_incident_open_seconds`, `comm_denied_total{reason}`; bounded cardinality.
- **Traces**: send accept, dispatch effect and callback with the operation identity; audit write as child span.
- **Alerts and SLO** (proposed thresholds, confirmed per communication profile; owner: the on-call role named by OWNER-OPS-001 or its successor):
  - Page: any emergency incident open past its declared stop condition; any `comm_indeterminate_age_seconds` above 1 hour for a paid channel or 24 hours for email/in-app; `comm_provider_callback_rejected_total` above 5 percent of callbacks or 20 rejections in 15 minutes; any dispatch without durable acceptance (must be zero; impossible by construction, alarmed anyway).
  - Ticket: `comm_outbox_oldest_age_seconds` above 10 minutes for ordinary messages (2 minutes for an admitted emergency channel); `comm_cost_minor_total` per channel per day above 150 percent of the trailing 7-day median or above the profile's daily budget; `moderation_open_age_seconds` above 2 school days for untriaged reports or above the policy's decision deadline; `comm_denied_total` above 3 times the trailing 7-day hourly median for one tenant (possible enumeration).
  - Objective: 99.5 percent of in-app send-accept requests per school-hours day succeed or return a typed refusal within the p95 budget below.
- **Audit**: events listed under Security; moderation case reads are audited by a separate authority.
- **Runbook**: provider outage and channel degradation; false emergency alert; unreachable recipients (manual fallback); evidence request under legal hold; suspected moderator abuse; mistaken broadcast; cost overrun and budget cutoff.
- **Support tooling**: support sees operation ids, states and ages, never content or numbers.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss while sending | client timeout | "Not confirmed. Retry sends the same message once." | Same `intent_id` returns the stored message. |
| Crash after acceptance, before provider dispatch | outbox age | Message shows Sent in-app | Durable audience and recipient rows survive; worker dispatches once; provider/read states stay distinct. |
| Provider timeout / lost response after possible effect | indeterminate state | "Being confirmed" | Authenticated status resolves the same account, recipient and template operation; no blind resend. |
| Worker death before/after effect | lease expiry | None | Next generation claims; mutable authority rechecked; no duplicate. |
| Callback duplicate/reordered | callback key | None | Idempotent; cannot skip eligibility or invent acknowledgement. |
| Relationship revoked or opt-out while queued | effect-time check | None for recipient | Provider effect suppressed unless a separately admitted basis applies; in-app catch-up where allowed. |
| Provider disabled / pricing expired / unsupported purpose | gate check | Channel unavailable notice | Other admitted channels unaffected; no silent fallback to a non-admitted channel. |
| Concurrent edit | base-version mismatch | "Message changed; review." | Reload; prior version retained. |
| Moderator conflict discovered late | conflict check | Case reassigned | Access removed; prior access audited. |
| Appeal upheld after content restricted | restoration recheck | Content restored only where current rules permit | Participant and file access rechecked, not recreated; original evidence kept. |
| False emergency alert | cancel by authority | Cancellation message | Documented cancel path; after-action review; stop conditions. |
| Unreachable emergency recipient | no acknowledgement | Escalation list | Manual accessible fallback path; provider acceptance never counts as acknowledged. |
| Revocation mid-conversation | per-request check | Access removed | History shows only the minimum currently authorized projection. |

---

## Rollout, Migration & Feature Flags

- **Gating**: all rows in this feature are disabled and absent in FIRST_SCHOOL_PORTAL_V1 (LB-07-COMMS; list C for the `BP-COMMS-*` ordinary rows; full-scope proposal rows otherwise). Enabling any channel is a profile increment with its own provider, legal, privacy, accessibility, cost and outcome evidence and a written owner receipt (LB-10-D10-8); emergency and every paid channel are enabled separately.
- **Migration order (expand/contract)**: (1) create new tables dormant; (2) dual-write acceptance, outbox and audit for any newly enabled channel; (3) verify parity and callback handling in staging with provider sandbox identities isolated from production; (4) cut reads; (5) retire the role-matrix authority and `read_at`-as-delivered mapping; (6) archive prototype tables after retention review.
- **Import**: prototype messages and recipients are not migrated automatically; any import needs owner approval and a provenance review (unknown purpose and relationship).
- **Flag and kill switch**: per-channel and per-operation profile flags; emergency disable (`BP-RELEASE-RECOVERY-001`) stops new dispatch and keeps existing records and in-app access; each provider has its own disable switch honored before effect.
- **Rollback**: roll back to the prior compatible artifact; additive tables remain; queued operations either complete once or are suppressed by their effect-time gates.

---

## Dependencies, Risks & Open Questions

**Upstream/downstream**: [Feature 14](feature-14-domain-persistence.md), [Feature 15](feature-15-durable-process.md) (audit atomicity, jobs, files, message edit/retract/announcement durability), [Feature 21 — Identity Relationships](feature-21-identity-relationships.md) (guardian, payer, pickup relationships), [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md), [Feature 11 — Country Profiles](feature-11-country-profiles.md) (locale, phone rules), [Feature 10 — Counseling](feature-10-counseling.md) (safeguarding disclosure boundaries), [Feature 75 — Provider Money, Messages, Identity](feature-75-provider-money-messages-identity.md) and [Feature 76 — Provider Webhook Delivery](feature-76-provider-webhook-delivery.md) (provider contracts), [Feature 40 — UX Accessibility](feature-40-ux-accessibility.md).

| Risk | Mitigation |
|------|------------|
| Prototype semantics leak into the new model (read mapped to delivered; role matrix as authority; unrestricted `POST /messages`) | Explicit retirement steps; structural tests forbid those mappings. |
| Provider cost and legality vary by country | Provider operations admitted per country profile with pricing and purpose checks; budget cutoffs. |
| Safeguarding duties differ by jurisdiction | Policy-version inputs; no defaults; counsel (LB-08). |
| Moderation staffing in small schools produces conflicts | Conflict reassignment to an external or cross-school reviewer capability. |
| Emergency over-reliance on the app | Manual fallback is part of the contract; the app is never the sole emergency control. |
| Sandbox provider PASS mistaken for production readiness | Admission requires production authority; sandbox admits nothing (`BP-RELEASE-ACTIVATION-001`). |

| Open question | Owner | Due |
|---------------|-------|-----|
| Which channels and providers does the first communication profile enable, and in which country? | Owner (OWNER-COMMS-001 follow-up, OWNER-PROVIDER-001) | after FIRST_SCHOOL_PORTAL_V1 |
| Moderation policy: categories, reporting duties, appeal bodies, retention | Counsel and school (LB-08, LB-07) | with the legal matrix |
| Emergency authority holders, alternates, templates and legal basis | School leadership and counsel | before any emergency profile |
| Consent basis for SMS/email by country | Counsel per country | with country profile evidence |
| OPEN: alert thresholds and the moderation triage deadline listed under Observability & Operations. Recommended defaults: the values stated there (1 h / 24 h indeterminate age, 10 min outbox age, 2 school days untriaged) | Engineering lead with the safeguarding lead | before the first communication profile |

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
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-09-1** (DECIDED). Which channels and providers does the first communication profile enable? **Decided value:** None in release 1: messaging, announcements, comms, event feed and push are absent from the build; Resend sends only invitation and recovery mail. A later communication profile names country, channel, provider and consent basis under OWNER-PROVIDER-001.
- **O-62-4** (DECIDED-PENDING-EVIDENCE). How is consent for communication audiences captured? **Decided value:** Purpose- and channel-specific consent records owned by feature 09, read at audience derivation and again at dispatch; the legal basis per country comes from counsel. Evidence that changes it: counsel's LB-08 consent model.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

### Decisions applied 2026-11-27

- **FR-022..FR-025 REQUIREMENT IDS** (DECIDED, delegated CTO decision (owner delegation 2026-11-25), reported to the owner). Which existing registered requirement ids may the cross-cutting rows FR-022 to FR-025 cite? **Decided value:** cite an existing registered id only where its acceptance text covers the whole row; no new id is created and `docs/product/PRODUCT_SPEC.md` and the register are unchanged. Applied: none (no row was found fully covered).
  - **Stays open:** FR-023 (candidate ids `BP-COMMS-PROVIDER-CHANNEL-001` with `BP-BLUEPRINT-0301-R02-AC-001` and `BP-BLUEPRINT-0478-R04-AC-001`; `backend/src/communication/outbox/fr-023-gate-recheck.spec.ts` covers durable acceptance, lease/CAS claim, retry recheck, the relationship, preference, quiet-hours, budget, entitlement and block gates and, since round 2, the reconciliation of an indeterminate row by an authenticated provider status of the same operation, with mutation proofs in `docs/evidence/comms-row-proofs-20261127.md`; the restriction gate is reached only on a hand-set outbox `message_id`, because the spec's outbox row names no message id and the only enqueue path is a non-conversation SMS batch with no message to carry (a conversation dispatch, `POST /communication/dispatches {message_ref}`, is not built); its test stays `NOT_PROVEN`; ids added under SUMMARY ROW IDS below); FR-022 (the cited `BP-BLUEPRINT-0281-R01-AC-001` and `BP-BLUEPRINT-0289-R01-AC-001` name only SMS, push and email and do not cover the row's per-channel provider, legal, privacy, accessibility, cost and outcome semantics; in-app, WhatsApp and voice are not covered; its tests stay `NOT_PROVEN`); FR-024 (no registered id covers it fully); FR-025 (closed by SUMMARY ROW IDS below: ids added, every write path sanitized and the attachment lifecycle enforced, whole-row proof `backend/src/communication/fr-025-whole-row.spec.ts`); FR-016 (the restored-version projection is an undecided design).
- **SUMMARY ROW IDS** (DECIDED, CTO decision 2026-11-27, supersedes the whole-row coverage test above for summary rows). A summary row whose line carried no id now carries the ids of every requirement it restates, only ids already in this spec or the one the row itself names for the file lifecycle; a row with any sentence that maps to no registered id keeps no ids. **Applied:** FR-025 carries `BP-COMMS-MESSAGE-LIFECYCLE-001` (sentence 1, sanitizer) and `BP-FILE-ATTACH-001` (sentence 2, the [Feature 15](feature-15-durable-process.md) FR-006 file-lifecycle attach requirement the row names); its whole-row proof is `backend/src/communication/fr-025-whole-row.spec.ts`. FR-023 carries `BP-BLUEPRINT-0301-R02-AC-001` and `BP-BLUEPRINT-0478-R04-AC-001` (both restated); it stays `NOT_PROVEN` because the conversation dispatch operation `POST /communication/dispatches` listed in this spec's API table is not built. FR-022 and FR-024 carry no ids: FR-022 sentence 1 (in-app, email, WhatsApp and voice as independent capabilities with their own provider, legal, privacy, accessibility, cost and outcome semantics) and FR-024 sentence 1 (every send, block, report, preference change and moderation step authorized by capability plus relationship, resource and purpose) and sentence 2 (retirement of `communication_role_permissions` as authority) map to no registered id. Mapping: `docs/evidence/rows-rows-b-comms-20261127.md` (Part 2).


---

### FR-006 every reader of a restricted message 2026-12-23

While a message-scope moderation restriction is in force on a conversation
message, or cannot be decided, every read that returns that message MUST give
only the permitted projection, its author's reads included: an empty body, no
attachment file identity or download capability, and `moderated` where the shape
carries a content type. This covers history and detail reads, every list's last
message (the parent-teacher list included), a replayed send (the same
`Idempotency-Key` or `clientMessageId`), the response to an edit and to a
retried edit, and retained version history.

A stored idempotent response is projected when it is read back. The stored row,
the replay identity and the single effect do not change: a retry never runs the
send or edit again, and a failed projection returns an error, never the stored
body. Lifting the restriction restores the ordinary view.

A moderation capability gives no wider view on these conversation routes;
evidence is read under the moderation case and evidence-hold operations (FR-004).
Stored content, versions and held evidence are not changed.

The new-message notification stored for a recipient at send time keeps a preview
of the body, so it is one of these reads. While the restriction is in force, or
cannot be decided, the notification list (both routes) and both data exports
MUST give that notification an empty body. A notification of an unrestricted
message keeps its preview. The notification records the id of its message, so
only that message's notification is withheld. A notification stored before it
did records only its conversation: it is withheld while any message of that
conversation is under a message-scope restriction in force, because which
message it previews cannot be decided. Nothing stored is rewritten, so lifting
the restriction restores the preview. A lookup that fails answers with an error,
never the stored preview. The push itself carries no message text.

An export answered again from a stored idempotent response (the same
`Idempotency-Key`) is one of these reads. Its notification bodies are projected
by the same rule as a first export, the body of a notification that can no
longer be found is empty, and a lookup that fails answers with an error.

### FR-023 bounded implementation evidence 2026-12-06

The current-state gaps recorded in the 2026-11-27 decisions above are historical,
not authorization to keep the recovered raw-body request contract. The dispatch
boundary now accepts `message_ref` and `audience_ref` as the API table requires.
An immutable backend-held `comm_dispatch_audiences` definition binds its sender,
tenant, leaf school, conversation, purpose and reviewed locale;
`comm_dispatch_audience_members` names stored purpose-specific relationships.
No automatic prototype import is introduced; the only definition writer is the
two-person publication of "Audience and quiet-hours policy lifecycles" below.
Acceptance reads the canonical `conversation_messages` source, checks current
sender/recipient participation, derives current recipients and commits its
sanitized `comm_messages` snapshot, recipient operations, audit and outbox in one
transaction. The snapshot uses the source message id, so the moderation gate
is exercised through actual acceptance rather than a hand-set outbox id.
Under INV-DATA-033, reference-dispatch outbox rows MUST retain only content
references, never a message body. The forward queue-privacy migration makes
`body` nullable and enforces NULL for rows naming a recipient operation; legacy raw-SMS batches
retain their separate non-null body contract. Rechecks resolve content from the
accepted message scoped by tenant, school, sender and purpose; the worker checks
the current source against that snapshot and sends the resolved content without
writing it back to the queue. The controlling privacy cases are in the reference
acceptance suite and `scripts/comm-dispatch-queue-privacy.pglite.test.mjs` (gate
`[73]`). Its concurrency fixture locks only when the advisory intent-lock SQL
actually runs; removal of that lock must fail the concurrent replay proof.

The typed catalogue registers `communication.dispatch.accept`; O-09-1 still
keeps it disabled, with the registered disabled refusal when unadmitted.
The portal component remains unmounted under ROUTE_CLASSIFICATION's APP
composition families. Its contradictory generic portal screen paragraph above
does not widen that boundary. No grant source, provider or profile is enabled.

**School audience and quiet-hours lifecycle (J009, J010; PROVISIONAL b1229).**
Drafting an audience and listing its member candidates are admitted by the
stored `communication.dispatch` school grant alone, on a session that proved the
second factor the capability requires. No role row is read: the grant of that
school is the recipient-link sight for the names the draft may carry (the owner
confirms this before main). Publishing stays with a school-named approver who did
not draft. The list reads are keyset paged (`LIVE_KEYSET`, `limit` <= 100,
`cursor` = the `next_cursor` of the page before). A screen may draft a successor
of a published version in force (`supersedes_audience_id`); the old version stays
in force until the successor is published. Establishing a recipient link keeps
the FR-015 role rule, and (PROVISIONAL, lane 2) the stored
`communication.dispatch` school grant also establishes, disputes, narrows and
revokes a link, on a session that proved the second factor and never in a
support session; the learner is of the grant's school. The same grant reads the
two pickers of the screen (`learner-candidates`, `guardian-candidates`): names
and admission number only, learners of the grant's school, guardians of one such
learner. The dispatchable recheck stays role-only. A screen at
`/communication/recipient-links` establishes a link from a picked learner and
guardian and has a menu entry gated on `communication.dispatch`; it offers no
dispute, narrow or revoke control. The staging capability projection,
and no release-restricted runtime, answers
`BP-COMMS-AUDIENCE-DRAFT-001` and `BP-COMMS-QUIET-HOURS-DRAFT-001` to a holder of
the stored `communication.dispatch` grant at the acting school, and
`BP-COMMS-AUDIENCE-PUBLISH-001` or `BP-COMMS-QUIET-HOURS-SIGN-001` to the named
approver of that family (PROVISIONAL b1229; presentation only).

**FR-023 effect-time gate meaning (2026-12-23).** For the `restriction` and
`budget` gates of FR-023:

- `restriction` MUST cover both FR-010 scopes in force: a `message` restriction on
  the dispatched message, and a `conversation_send` restriction on the sender in
  the dispatched conversation. Acceptance MUST refuse either with the generic
  dispatch refusal and write nothing; a queued operation MUST be suppressed as
  `MODERATION_RESTRICTED` before any provider effect.
- `budget` MUST mean that the version covering now admits the message's bytes and
  segments. Budget versions are append-only, so when the covering version is not
  the one a row was reserved under, the row MUST be sent only if the segments
  accepted inside the covering period, the segments held by every other unsettled
  row (queued, leased, dispatching or indeterminate) whenever it was queued, and
  its own segments together fit the period allowance. A row that settles while the
  count is read MUST be counted at least once. A dispatching row's segments may
  already be among the accepted ones, so a refusal that rests only on dispatching
  rows MUST NOT suppress: nothing is sent, the row returns to the queue with its
  reservation and is rechecked after the lease period. Any other overflow MUST
  suppress and release the row as `BUDGET_NOT_CURRENT`, so a lowered allowance or
  a new period releases queued rows until the remainder fits. Under the reserving
  version the locked reservation already proves the fit and MUST NOT be counted
  again.

**PROVISIONAL (owner questions, 2026-12-29).** Three choices in the `budget`
rule are safe defaults that move no money and await an owner decision: every
unsettled row, whenever queued, counts at a dispatch-time recount; a refusal that
rests only on dispatching rows requeues and does not suppress; and concurrent
workers over an over-committed allowance are neither locked nor ordered, so both
may suppress. The reservation-time count is unchanged and still counts only rows
created inside the period, so a row carried over from an earlier period is not
seen when a new batch reserves.

Local row proofs are
`backend/src/communication/outbox/comm-dispatch-effect-gates.fr-023.spec.ts`,
`comm-dispatch-effect-budget.fr-023.spec.ts`,
`backend/src/communication/outbox/comm-dispatch-reference.fr-023.spec.ts`,
`comm-dispatch-accept.row-proof-feature-09-fr-023.spec.ts` and
`fr-023-gate-recheck.spec.ts` in that directory, with real-PostgreSQL and
separate-process worker-death cases in
`comm-outbox-worker-death.postgres.integration.spec.ts`. The database/provider
doubles and isolated migration fixture are not canonical backend, live-provider,
graph-convergence or release evidence. Whole-feature FR-022/FR-024 coverage is
not claimed by this bounded FR-023 change.

### Audience and quiet-hours policy lifecycles (FR-023, FR-024, FR-026 AC-006)

Both records are versioned and append-only: a correction is a new version that
supersedes. A draft, a published audience and a signed policy are never updated or
deleted, and no window or audience is seeded or imported. Drafts are held apart
from the records the readers use, so no reader can take a draft. Every list is
paginated (100 at most), every write carries `intent_id` (a replay returns the
first result; the same `intent_id` with another body is refused
`COMM_INTENT_REUSED`), and every route stays refused in a release runtime until
the catalogue admits it. An impersonation session can neither draft nor approve.
Role names grant nothing.

Acceptance criteria of this section:

1. An audience is drafted for one purpose and published by a different,
   school-named person; a published version is superseded, never edited.
2. A quiet-hours version is drafted and signed by a different, school-named
   person; the worker applies only the signed version in force and otherwise
   suppresses.
3. Dispatch uses only the published audience version in force, never one
   published for another purpose, and otherwise refuses.
4. No record, member or policy of another tenant or school is returned or
   accepted.
5. Routes are validated and paginated, a replay is applied once, every operation
   is refused in a release runtime, and the database keeps both records
   append-only and closed to client roles.

**Audience.**

- Draft: a staff member who holds `communication.dispatch` for the school drafts
  one audience for exactly one purpose, one conversation they are a current
  participant of, one reviewed locale, and its members. The drafter is the only
  person who may later dispatch with it (`sender_principal_id`).
- Member: a recipient relationship of a learner of the school whose
  `communication.dispatch` grant the drafter holds (PROVISIONAL, J009: the grant
  is the recipient-link sight), of the same tenant and purpose, current and
  dispatchable, naming a guardian of that tenant. Anything else is refused
  `COMM_AUDIENCE_MEMBER_NOT_AVAILABLE` with one answer for every reason.
- Publish: a person the school named for family `communication.audience`, never
  the drafter. Members are checked again. With no such person named the publish
  step only is refused `COMM_APPROVER_REQUIRED_INVITE_AND_NAME`; the drafter is
  refused `COMM_SELF_APPROVAL_REFUSED`.
- Supersede: a new draft names the published audience it replaces; it keeps that
  series and purpose and takes the next version. Only the version in force can be
  superseded (`COMM_AUDIENCE_NOT_IN_FORCE`), and a version has one successor.
- Dispatch reads only the published version in force: an unpublished or superseded
  `audience_ref` is refused with the same uniform `OPERATION_NOT_PERMITTED` as an
  unknown one. A message takes its purpose from the audience; only relationships
  of that purpose receive it. A dispatch accepted under version N stays on N.

**Quiet-hours policy.**

- Draft: a staff member who holds `communication.dispatch` for the school enters
  channel, window (`none`, or `daily` start and end minute), IANA time zone,
  effective interval and reason. All values are the school's data.
- Sign: a person the school named for family `communication.quiet_hours`, never
  the drafter, with the same two refusal codes as above. A draft whose version is
  not newer than the latest signed one is refused `COMM_QUIET_HOURS_STALE_VERSION`.
- The worker reads only the signed version in force: the highest signed version
  whose `effective_from` has passed. When that version has ended, an older
  superseded version does not come back and the worker suppresses
  (`QUIET_HOURS_POLICY_NOT_SIGNED`), as it does when none was ever signed.

The grant of the two approver families is not issued here: the port's default
refuses until the school-named approver grant binds it.

## Testing Strategy & Quality Gates

Test pyramid for this feature. Every acceptance criterion has at least one executable anchor (see Test Coverage Map and `features/anchors/BPA-COMMUNICATION-MODERATION.json`); an anchor is re-pointed to an existing test only when that test is shown to prove the criterion.

| Layer | What is proven here | Where | Canonical check |
|-------|--------------------|-------|-----------------|
| Unit | D2 helpers: message-state and delivery-state machines, moderation step and capability catalogue, preview allowlist and SMS segmentation, channel-admission input, locale-pack completeness check; DTO specs for send, report, moderation, preference, dispatch and emergency bodies; callback-ordering property tests. | D2 policy-helper spec; DTO specs; pure helpers | `pnpm --filter backend test -- <file>` |
| Integration (real PostgreSQL) | Real-PostgreSQL cases: unique `(message, recipient, channel)`; unique intent keys; append-only versions and moderation steps; `appeal reviewer <> decision actor`; evidence-hold purge denial; lease/CAS under concurrent claimers; outbox commit with audit; RLS under a non-bypass role; relationship revocation visible to dispatch within one request. | D3 service specs plus the Docker-backed canonical run | `node scripts/canonical-backend-verification.mjs run` |
| Contract (OpenAPI / generated clients) | Every new or changed operation appears in `backend/openapi.json`; the TypeScript and Dart projections regenerate with no unexplained diff; a DTO change without regeneration fails. | `backend/openapi.json`, `packages/shared`, `packages/dart-sdk` | `npm run swagger:export` and the `openapi-freshness` CI gate |
| End-to-end (Playwright) | No Playwright journey for the disabled operations in the first profile. When a communication profile is enabled: send/read-ack, block-and-report, moderation appeal, preference change with queued job, emergency false-alert cancel, each as a Chromium spec in staging with sandbox providers. | `apps/portal/e2e` (only when the operation is enabled in a profile) | `pnpm --filter @brightpath/portal exec playwright test --project=chromium <spec>` |
| Device (Flutter integration) | Not applicable in the first profile. For a later native profile: Flutter integration tests for queued authoring with conflict state, push-wake-then-fetch, logout purge of local copies, and RTL rendering on the selected low-end device. | `apps/flutter/integration_test` | `cd apps/flutter && flutter test integration_test` |
| Load / performance | k6: send accept under 50 concurrent senders to 1:N audiences; dispatch worker throughput against provider rate limits; outbox drain after provider outage; thresholds from Non-Functional Requirements, frozen after LB-24. | k6 scripts under `k6/` or `load-tests/` | `k6 run <script>`; thresholds frozen from LB-24 measurement |
| Security (authz, IDOR, isolation negatives) | Forged audience and recipient lists; priority and role-label escalation; callback spoofing, replay and reordering; blind-resend attempts; cross-capability moderation shortcuts; self-review of appeal; evidence destruction through edit/retract; preview leakage; contact disclosure through groups and click-to-call; hostile rich content and file attacks. | D5 acceptance spec plus D3/D4 negative cases | canonical backend run; pentest profile on a non-production target only |

**Coverage and mutation expectations**

- Mutation targets: map read to delivered; let a callback set read; allow a priority flag to open emergency; let a reporter restrict; let the decider hear the appeal; recreate revoked access on restoration; skip the effect-time relationship recheck; resend after timeout; include debt in an SMS preview; add a tracking pixel. Each must fail a named anchor.
- Coverage: touched files meet 99/99/99/81; each state-machine edge (allowed and forbidden) has an anchor.
- Every authorization predicate (tenant, school, resource, relationship, capability) has a negative test that fails when the predicate is removed; a superset test never clears an adverse module on its own.
- Every status-code and error-code branch named in API Requirements has a test; error codes are registered in `ErrorCode` before use.

**Gates that must pass before the feature is reported done**

1. `docker info` shows a live daemon (a dead daemon makes the backend run exit 0 with an empty log); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `... check`. Coverage gate 99/99/99/81 (lines/statements/functions/branches).
2. `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only, so unit tests do not catch deploy-build type errors) and the structural gates (god-file caps: service <= 200 lines, controller <= 150, portal src <= 300, Flutter lib <= 200).
3. OpenAPI freshness: `cd backend && npm run swagger:export`, then regenerate the TypeScript and Dart projections through the pinned scripts and review the whole diff (CI gate `openapi-freshness`).
4. Semgrep invariants ratchet: `bash scripts/semgrep-invariants-ratchet.sh` (finding count may not exceed `.semgrep-baseline`).
5. Portal (when a portal file changes): `pnpm --filter @brightpath/portal test` and the type check of every touched portal file.
6. Specification contract: `python3 -B features/check_specs.py <repo-root> BPA-COMMUNICATION-MODERATION` exits 0.
7. Mutation proof recorded per guard (revert the guard, watch the anchor fail, restore, watch it pass) and the round entry in `scripts/masterpiece/state.json` carries the `spec_clauses` the feature satisfies.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-----------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Send / edit / retract message | Forged sender or participant: identity from verified principal and capability | Altering history: append-only versions | Sender denies sending: audit with intent id | Body leaks to non-recipients: server-derived audience, encrypted body | Send flood: 60/min, quotas | Priority or role label grants authority: capability required |
| Block / report | Impersonated reporter: principal bound | Editing a report: append-only | Reporter denies: audit | Reporter identity leak: minimized projection | Report spam: duplicate handling, rate limit | Reporter moderates: no capability |
| Triage / decide / restrict / appeal / restore | Fake moderator: capability + conflict check | Changing a decision: new version | Disputed decision: reasons and versions | Case data leak: minimum projection | Backlog flooding: rate limits | Cross-step shortcut: separate capabilities |
| Dispatch and provider callback | Spoofed callback: signature and account provenance | Altering recipient list after snapshot: snapshot committed | Disputed delivery: operation states and ids | Contact exposure: no other-recipient numbers | Provider outage: per-channel disable, no blind retry | Ordinary sender triggers override: none |
| Emergency incident | Fake incident actor: named authority | Altering template claims: evidence-backed templates only | Denied action: after-action audit | Unnecessary disclosure: minimum content | Alert flood: 5/min and stop conditions | Ordinary channel admission grants override: no |

**OWASP mapping**

- ASVS V4 access control, V5 validation and sanitization (rich content), V7 logging, V8 data protection, V12 files, V13 API.
- API Top 10 2023: API1 BOLA (message/case ids), API3 property-level authorization (audience, priority), API4 unrestricted resource consumption (send/dispatch cost), API5 function-level authorization, API6 sensitive business flows (broadcast, emergency), API10 unsafe consumption of APIs (provider results and callbacks).

**SAST / DAST / Semgrep**

- Semgrep invariants touched: tenant/school predicate rule, unchecked supabase-js write results, no blind retry after timeout; add rules forbidding `@SkipRoles` on communication controllers, forbidding mapping of `read_at` to a delivered status, forbidding logging of recipient contact fields (ratcheted).
- Pentest profile on a non-production target with sandbox providers: callback spoofing/replay, IDOR on message and case ids, preview leakage.

**Secrets, dependencies and release integrity**

- No secret in code, tests, fixtures, logs or OpenAPI examples; test identities are isolated fixtures (INV-SEC rules). Keys and tokens live only in the matching secret store and rotate on the OPS-KEYS-001 cadence; this feature adds no new secret class unless stated in the feature-specific bullets above.
- No new dependency is assumed beyond the existing HTML sanitizer and provider SDK clients; any new sanitizer, SMS segmentation or provider SDK needs licence, maintenance, CVE review, pinned lockfile entry and SBOM line, and an installed SDK enables nothing.
- SBOM and signed release: the change ships inside the exact artifact set bound by the release manifest (ADR-007); it adds no unsigned artifact, and a disabled operation is absent from the artifact (LB-06-F15).
- Least privilege: backend `service_role` is used only through tenant/school/resource-scoped queries; any new database role or grant is listed in the migration and reviewed; browser code receives no provider token (ADR-005).

---

## Code Quality & Consistency

**Layering**: controller (thin; DTO validation by class-validator, capability guard, idempotency interceptor, throttler) -> service (business rules, explicit tenant+school+resource predicates, transaction) -> helper (pure or query helpers, uncapped files named `*-helper.ts` / `*.helper.ts` / `*-guard.ts`). Errors are thrown as `DomainException` with a registered `ErrorCode` (DOMAIN.CATEGORY.SPECIFIC) and rendered through the shared exception filter; no ad-hoc error shapes.

**Reuse (do not re-implement)**

- `communication/` services (`communication-delivery.service.ts`, `communication-policy.ts`, `communication-recipient-attach.helper.ts`, `communication-actor-scope.helper.ts`, `comm-send-governance.helper.ts`, `communication-paid-dispatch-governance.helper.ts`), `messages/` (`messages-send.service.ts`, `conversation-participants.service.ts`, `conversation-write-concurrency.helper.ts`), `notifications/` (`notification-preferences.service.ts`, `notification-quiet-hours.helper.ts`, templates).
- `common/interceptors/idempotency.interceptor.ts`, `common/guards/app-throttler.guard.ts`, `common/guards/cron-secret.guard.ts`, `common/guards/service-role-bearer.guard.ts`, `common/guards/release-admission.guard.ts`, `common/pii-mask.util.ts`, `common/errors`.
- Durable primitives of [Feature 15](feature-15-durable-process.md): audit in transaction, jobs with lease/CAS, file lifecycle.
- Portal `MessagingCenter`, `CommunicationsHub`, `AnnouncementsPage`, `SMSBroadcast`, `NotificationCenter` and shared `PageHeader`/`ErrorState`.

**Conventions**

- Names follow the sibling modules; files stay under the god-file caps (extract rather than grow); generated files (`apps/portal/src/integrations/supabase/*`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, RLS on, `tenant_id` on tenant-scoped tables; no schema change outside `supabase/migrations/`.
- Web uses MUI v7 with `sx` or `styled()` only; Flutter (if ever added) uses Material 3/Cupertino; no cross-surface code sharing beyond generated contracts.
- Communication services are large: new logic goes into `*.helper.ts` files; no communication service or controller may grow past the caps (service <= 200, controller <= 150, portal src <= 300).
- Retire, do not extend, `@SkipRoles` on `/messages` and the role-matrix guard.

**Consistency with sibling features**

- Same capability-plus-relationship authorization and append-only step pattern as [Feature 10](feature-10-counseling.md) and [Feature 16](feature-16-employment-protected-decisions.md).
- Delivery truthfulness mirrors the activation and receipt discipline of [Feature 15](feature-15-durable-process.md).

---

## UX Content, Design System & Accessibility

Communication screens are used by teachers and administrators under time pressure and by moderators in sensitive situations. Honest status words (sent, delivered, read, being confirmed), a calm moderation tone and an unmistakable emergency console matter more than richness.

**Design system and information architecture**

- Navigation: `Communication > Messages`, `Announcements`, `Preferences`; `Safety > Moderation` only with a moderation capability; `Emergency` is a separate area available only to named authorities.
- Components: MUI `List` and virtualized thread, `Chip` status with text, `Dialog` report and confirmation, `Tabs` for moderation, `Alert` for policy notices, distinct emergency theme tokens still from the shared MUI theme.
- Patterns: not-permitted actions are absent, not disabled; destructive actions restate effect; delivery status never says Read without acknowledgement.

**Copy and microcopy** (plain language; every error says what happened and what to do next; never blames the user)

| Situation | Copy |
|-----------|------|
| Report received | "Thank you. We have your report. A trained reviewer will look at it. You may not hear back about the details." |
| Blocked | "You can no longer message this person." |
| Delivery being confirmed | "Being confirmed. We will not send it again unless it is safe to do so." |
| Retracted | "This message was removed by its sender." |
| Moderation conflict | "This case was passed to another reviewer because of a conflict." |
| Emergency cancel | "This alert was cancelled by an authorized person. If you need help now, use the school's emergency contact." |
| Preference saved | "Saved. From now on this kind of message will not be sent by text. Required safety notices may still be sent." |
| Offline | "You are offline. Nothing was saved." |

**Localisation, responsive and low-bandwidth**

- English is the only enabled UI language in the first profile (OWNER-UX-001); strings live in translation keys so that additional locales (including right-to-left Arabic with mirrored layout, Ethiopic and Latin font coverage, plural/number/date formats) are added only with human review (BLUEPRINT.md 12.3). Text expansion of 40% must not clip.
- Responsive from a 360 px phone width to desktop; route-level code splitting; no image or font beyond the shell; list views paginate at 25; the service worker is off for the first profile so no content is cached on the device.

**WCAG 2.2 AA verification** (how each is tested)

| Check | How |
|-------|-----|
| Keyboard operability and visible focus | Vitest + Testing Library keyboard walk; Playwright tab order when e2e exists |
| Screen reader names, roles, live regions | axe checks in Vitest; manual NVDA and TalkBack pass on the main flow |
| Contrast and non-color meaning | token contrast table check; status always has text or icon |
| Touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception) | component spec assertion; manual check on the selected low-end Android phone |
| Text scaling to 200% and reflow at 320 px | Playwright viewport tests |
| Error identification and recovery | scenario tests assert message text and focus placement |

---

## Compliance & Data Governance

- **Data classes and minimisation**: message and announcement bodies, recipient contact values, relationship and preference data, reports and moderation cases (special-category-adjacent), emergency incident data; previews carry the minimum (no debt, absence reason, health, conduct or credentials); contact values are revealed only under a current purpose.
- **Lawful basis and consent**: per channel and country by counsel (LB-08 matrix); consent is the basis only where approved; marketing opt-out never defines emergency or mandatory notices; quiet-hours and override rules are explicit.
- **Retention and deletion**: from the approved matrix; evidence holds and legal hold override expiry; deletion follows the tombstone ledger (LB-06-F12).
- **Subject access and export**: manual rights process in release 1 (LB-08-RIGHTS-INCIDENT); message export is a separate disabled operation (OWNER-EXPORT-001).
- **Cross-border transfer**: providers and regions per LB-08 transfer analysis and country profile; each provider is a subprocessor to be listed (LB-08-SUBPROCESSORS); no model provider receives message content.
- **Processor obligations**: data-processing addenda for each provider before enablement; no provider is a default.
- **Audit trail**: events under Security, atomic with writes; moderation case reads audited by a separate authority.
- **Links**: LB-07-COMMS, OWNER-PROVIDER-001, LB-08, LB-08-SUBPROCESSORS, LB-08-RIGHTS-INCIDENT, LB-06-F12.

---

## Documentation & Support

Updated in the same change set (a feature is not done while any item is stale):

- `docs/architecture/RBAC.md`: communication and moderation capabilities; retirement of the role matrix.
- `docs/architecture/ROUTE_CLASSIFICATION.md`: communication routes (unreleased) and provider callbacks (internal).
- `docs/api/WEBHOOKS.md` and `docs/api/OVERVIEW.md`: callback signatures, states and replay rules.
- `docs/RATE_LIMITING.md`: send, report, moderation, dispatch and emergency limits.
- `docs/admin-guide.md`: sending, reporting and moderating guides in plain language once admitted.
- `docs/incident-response.md` and `docs/LAUNCH_RUNBOOK.md`: provider outage, false alert, evidence request and cost-overrun runbooks; emergency manual fallback rehearsal.
- `docs/L10N_COVERAGE.md`: per-language template review status.
- `backend/openapi.json` and the Swagger summaries/descriptions for every operation; error codes listed per operation.
- Release notes entry that states the profile status truthfully (disabled/absent versus enabled) and never claims capability the profile does not enable.

---

## Blueprint Reconciliation

BLUEPRINT.md chapter 10 (lines 2233 to 2376) defines ordinary communication contracts (10.1 conversation and content, 10.2 audience and recipient materialization, 10.3 truthful delivery state machine, 10.4 provider channels and preferences, 10.5 moderation, blocking and safeguarding, 10.6 emergency communication, 10.7 localization, durability and evidence); 12.6 and 12.7 add reach, privacy and safeguarding; 16.4 and 17.7 add providers and durable messaging. Its preamble states that in-app, push, SMS, email, WhatsApp and voice are independent capabilities "none currently enabled or a universal fallback". PRODUCT_SPEC converts these into 21 requirement rows with 54 acceptance criteria, many derived from the same Blueprint spans.

### BLUEPRINT.md spans behind this feature

| Candidate | Requirements | BLUEPRINT.md lines and heading | Reviewed outcome |
|-----------|--------------|--------------------------------|------------------|
| `BP-CAND-0046` | `BP-COMMS-RECIPIENT-LINK-001` | L417-419 (2.3 Identity, principal, membership and relationships); L948-952 (Registration for Parents); L1705-1711 (7.3 Principal and learner relationships) | Each learner relationship grants only its approved purpose. |
| `BP-CAND-0060` | `BP-COMMS-BLOCK-001`, `BP-COMMS-EVIDENCE-PRESERVE-001`, `BP-COMMS-MESSAGE-LIFECYCLE-001`, `BP-COMMS-MODERATE-001` … | L501-506 (2.8 Conversations, recipients and durable events) | Availability, delivery and read receipts cannot be conflated. |
| `BP-CAND-0130` | `BP-COMMS-RECIPIENT-LINK-001` | L1155-1161 (4.5 Role, Relationship & Capability Model) | Relationship and assignment authority cannot be widened by staff titles. |
| `BP-CAND-0133` | `BP-COMMS-PROVIDER-CHANNEL-001` | L1173-1174 (Role assignment) | Grant notification cannot masquerade as acceptance or use. |
| `BP-CAND-0188` | `BP-COMMS-PROVIDER-CHANNEL-001` | L1601-1607 (6.6 Report-card issuance) | Report delivery is independent of publication and respects current recipients. |
| `BP-CAND-0197` | `BP-COMMS-PROVIDER-CHANNEL-001` | L1671-1672 (7.2 Admission state machine) | Admission notice preserves version, local deadline and appeal rights. |
| `BP-CAND-0199` | `BP-COMMS-PROVIDER-CHANNEL-001` | L1675-1677 (7.2 Admission state machine) | Notification failure cannot change an admission decision. |
| `BP-CAND-0203` | `BP-COMMS-RECIPIENT-LINK-001` | L1712-1716 (7.3 Principal and learner relationships) | Relationship transitions retain provenance and immediate backend revocation visibility. |
| `BP-CAND-0255` | `BP-COMMS-PROVIDER-CHANNEL-001` | L2071-2073 (9.2 Fee definition, publication and invoicing) | Invoice documents and delivery derive from committed invoice versions. |
| `BP-CAND-0267` | `BP-COMMS-PROVIDER-CHANNEL-001` | L2121-2123 (9.4 Provider settlement) | Payment receipts and notifications reflect authoritative outcomes. |
| `BP-CAND-0281` | `BP-COMMS-EMERGENCY-001`, `BP-COMMS-PROVIDER-CHANNEL-001` | L2233-2241 (10. Communication, Delivery & Moderation) | Communication channels and emergency authority are independently admitted. |
| `BP-CAND-0283` | `BP-COMMS-BLOCK-001`, `BP-COMMS-EVIDENCE-PRESERVE-001`, `BP-COMMS-MESSAGE-LIFECYCLE-001`, `BP-COMMS-MODERATE-001` … | L2251-2256 (10.1 Conversation and content contract) | Message editing and moderation preserve attributable content history. |
| `BP-CAND-0284` | `BP-COMMS-BLOCK-001` | L2257-2261 (10.1 Conversation and content contract) | Conversation history is bounded by current relationship and purpose. |
| `BP-CAND-0285` | `BP-COMMS-PROVIDER-CHANNEL-001` | L2264-2270 (10.2 Audience and recipient materialization) | Audience snapshots create exact per-recipient channel operations. |
| `BP-CAND-0286` | `BP-COMMS-PREFERENCE-001`, `BP-COMMS-PROVIDER-CHANNEL-001` | L2271-2275 (10.2 Audience and recipient materialization) | Delayed dispatch rechecks recipient revocation and purpose. |
| `BP-CAND-0287` | `BP-COMMS-PROVIDER-CHANNEL-001`, `BP-COMMS-READ-ACK-001` | L2278-2289 (10.3 Truthful delivery state machine) | Communication states distinguish availability, delivery and acknowledgement. |
| `BP-CAND-0288` | `BP-COMMS-PROVIDER-CHANNEL-001` | L2290-2296 (10.3 Truthful delivery state machine) | Ambiguous delivery remains reconcilable without blind resend. |
| `BP-CAND-0289` | `BP-COMMS-PROVIDER-CHANNEL-001` | L2299-2305 (10.4 Provider channels and preferences) | Channel profiles bind provider behavior, cost and suppression authority. |
| `BP-CAND-0290` | `BP-COMMS-SMS-DISCLOSURE-001` | L2306-2307 (10.4 Provider channels and preferences) | SMS previews reveal no sensitive school information. |
| `BP-CAND-0291` | `BP-COMMS-EMAIL-DISCLOSURE-001` | L2308-2309 (10.4 Provider channels and preferences) | Email subjects and previews preserve minimum disclosure. |
| `BP-CAND-0292` | `BP-COMMS-WHATSAPP-CUSTODY-001` | L2310-2311 (10.4 Provider channels and preferences) | WhatsApp uses approved accounts without exposing member numbers. |
| `BP-CAND-0294` | `BP-COMMS-VOICE-CONTACT-001` | L2315-2317 (10.4 Provider channels and preferences) | Voice contact and recording require distinct purpose authority. |
| `BP-CAND-0295` | `BP-COMMS-PREFERENCE-001` | L2318-2323 (10.4 Provider channels and preferences) | Channel preferences are versioned by person, relationship and purpose. |
| `BP-CAND-0296` | `BP-COMMS-BLOCK-001`, `BP-COMMS-EMERGENCY-001`, `BP-COMMS-EVIDENCE-PRESERVE-001`, `BP-COMMS-MODERATE-001` … | L2326-2338 (10.5 Moderation, blocking and safeguarding) | Moderation preserves safety, evidence and independent appeal. |
| `BP-CAND-0297` | `BP-COMMS-TELEMETRY-BOUNDARY-001` | L2339-2342 (10.5 Moderation, blocking and safeguarding) | Communication telemetry cannot infer adverse human outcomes. |
| `BP-CAND-0298` | `BP-COMMS-EMERGENCY-001` | L2345-2351 (10.6 Emergency communication) | Emergency dispatch requires verified incident authority and manual fallback. |
| `BP-CAND-0299` | `BP-COMMS-EMERGENCY-001` | L2352-2355 (10.6 Emergency communication) | Emergency templates make only evidence-backed incident claims. |
| `BP-CAND-0300` | `BP-COMMS-LOCALIZATION-001` | L2358-2362 (10.7 Localization, durability and evidence) | Communication language activation includes complete recovery content. |
| `BP-CAND-0301` | `BP-COMMS-PROVIDER-CHANNEL-001` | L2363-2367 (10.7 Localization, durability and evidence) | Communication acceptance is durable before worker dispatch. |
| `BP-CAND-0302` | `BP-COMMS-VERIFICATION-001` | L2368-2376 (10.7 Localization, durability and evidence) | Communication acceptance covers privacy, abuse, interruption and recovery. |
| `BP-CAND-0320` | `BP-COMMS-PROVIDER-CHANNEL-001` | L2483-2486 (11.4 Conflict and reconciliation semantics) | Unknown external effect survives transport loss until conclusive reconciliation. |
| `BP-CAND-0346` | `BP-COMMS-PREFERENCE-001`, `BP-COMMS-PROVIDER-CHANNEL-001` | L2696-2701 (12.6 Communications and reach) | Communication reach preserves current relationship and channel semantics. |
| `BP-CAND-0347` | `BP-COMMS-EMERGENCY-001` | L2702-2706 (12.6 Communications and reach) | Emergency reach retains a rehearsed minimum-disclosure manual fallback. |
| `BP-CAND-0349` | `BP-COMMS-RECIPIENT-LINK-001` | L2717-2724 (12.7 Privacy, residency and safeguarding) | Guardian, payer, pickup and emergency relationships grant different purpose scopes. |
| `BP-CAND-0451` | `BP-COMMS-PROVIDER-CHANNEL-001` | L3646-3651 (16.4 Communication providers) | Revalidate each recipient/channel effect and distinguish delivery evidence from human acknowledgement. |
| `BP-CAND-0452` | `BP-COMMS-PREFERENCE-001`, `BP-COMMS-PROVIDER-CHANNEL-001` | L3652-3656 (16.4 Communication providers) | Minimize localized provider message content and prohibit blind resend after ambiguous delivery. |
| `BP-CAND-0478` | `BP-COMMS-PROVIDER-CHANNEL-001`, `BP-COMMS-READ-ACK-001` | L3864-3869 (17.7 Durable messaging) | Commit messages and derived audiences before independently authorized per-recipient dispatch. |
| `BP-CAND-0479` | `BP-COMMS-BLOCK-001`, `BP-COMMS-EMERGENCY-001`, `BP-COMMS-EVIDENCE-PRESERVE-001`, `BP-COMMS-MODERATE-001` … | L3870-3874 (17.7 Durable messaging) | Separate moderation, safeguarding and emergency authority from ordinary message priority. |
| `BP-CAND-0501` | `BP-COMMS-PROVIDER-CHANNEL-001` | L4242-4254 (Use Case: Education Group with Multiple Institution Types) | Authorize network reporting, identity assignments, transfer, communication and merchant ownership separately. |
| `BP-CAND-0710` | `BP-COMMS-PROVIDER-CHANNEL-001` | L7089-7102 (Contribution Workflow) | Reconcile alumni contributions through exact provider/manual finance contracts and separate communication consent. |

### Contradictions and their resolution

| # | BLUEPRINT.md / prototype says | PRODUCT_SPEC / owner decision / profile says | Resolution |
|---|-------------------------------|-----------------------------------------------|------------|
| C1 | Prototype routes and tables for messaging, announcements, broadcasts, SMS and push exist across `communication`, `messages` and `notifications` modules. | LB-07-COMMS: messaging, announcements, events and push stay disabled and absent in V1; emergency and paid channels stay off; LB-06-F15 requires absence from the artifact. | Resolved by scope: Release Status is disabled and absent; the guard still denies compiled-but-not-enabled operations. |
| C2 | `POST /messages` is `@SkipRoles()` ("any authenticated user can use messaging") while driver and security roles cannot reserve an upload. | LB-07-COMMS: a later profile aligns the attachment route to upload roles and adds an explicit audience, consent, moderation and role matrix; "the unrestricted message route is a defect". | Resolved at enablement: capability plus relationship replaces `@SkipRoles`; recorded as a precondition in Rollout. |
| C3 | Prototype `communication_role_permissions` / `comm-send-permission.guard` authorize by role and channel (`can_send`, `can_broadcast`). | BLUEPRINT.md 10.1 and `BP-COMMS-*-AC-001`: ordinary priority and role labels grant no emergency or moderation authority; an ordinary sender, teacher or administrator is not a moderator. | Resolved by this spec (FR-024): capability plus relationship and purpose; the role matrix may only be a seed for grants. |
| C4 | Prototype inbox maps `read_at` to status `delivered` (`messages-inbox-query.service.ts`), conflating read and delivery. | BLUEPRINT.md 10.3 and `BP-COMMS-READ-ACK-AC-001`: availability, delivery and read acknowledgement are distinct; provider accepted, push wake and authenticated read are three states. | Resolved: new state model (Key Entities); the mapping is retired in the migration contract step. |
| C5 | Prototype SMS dispatch is built around one named aggregator and a billable per-recipient call. | BLUEPRINT.md 10.7 and 12.5: no embedded provider, phone number or currency; providers are independent candidates; OWNER-PROVIDER-001 enables no SMS provider. | Resolved: SMS is a provider operation admitted per country profile; the aggregator is a candidate only. |
| C6 | BLUEPRINT.md 10.5 requires blocking, reporting, triage, decision, restriction, appeal and restoration as separate capabilities; the prototype has no such model. | PRODUCT_SPEC rows exist for each step. | Resolved by new tables and API (Data Model, API). |
| C7 | Four moderation rows carry the same source spans (BP-CAND-0060, 0283, 0296) and several Blueprint-derived ACs are identical across requirements (for example 0060-R01/R02/R03). | Each AC id is owned by exactly one requirement. | Resolved: the Test Coverage Map keeps one row per (requirement, AC) so duplicated wording is proven once per owning requirement. |
| C8 | PRODUCT_SPEC assigns finance-document delivery examples (`BP-BLUEPRINT-0255-R02-AC-001` invoice version, `BP-BLUEPRINT-0267-R02-AC-001` receipt after settlement) to the generic provider-channel row. | Those criteria also concern invoice and receipt generation owned by finance features. | Resolved without narrowing either criterion: this requirement owns both ids in PRODUCT_SPEC, so their anchors assert every clause as written (the Gherkin carries each clause). Where a clause concerns the finance generator (no success artifact before reconciliation, content-addressed duplicate generation, linked correction, recipient authority at retrieval), the anchor drives the finance service through its public contract and treats it as a fixture; [Feature 18 — Finance Adjustments](feature-18-finance-adjustments.md) and [Feature 19 — Finance Collection](feature-19-finance-collection.md) own the domain behaviour and must not contradict these clauses. |
| C9 | BLUEPRINT.md 10.6 treats emergency communication as an owner-gated candidate workflow; PRODUCT_SPEC marks `BP-COMMS-EMERGENCY-001` `APPROVED_REQUIREMENT`. | Nothing is accepted before independent review (`independent_review` null). | OPEN until the independent review; activation also needs named emergency authority and legal basis (owner decision, LB-08). Spec stays Draft. |
| C10 | The declared D3 to D5 write paths list only existing prototype files and specs in `backend/src/communication`, `messages` and `notifications` (plus the new D2/D5 specs and one portal test); none lists `supabase/migrations`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/*`, yet this spec requires new moderation, evidence-hold, recipient-link and preference tables, DTOs and regenerated clients. | The task catalogue is the graph's authority; D1 cannot rewrite it. | OPEN: write-path reconciliation by the engineering lead (same mechanism as [Feature 15](feature-15-durable-process.md) C1) before D3 starts. Until then each anchor sits in the nearest declared prototype file, which is placement and not evidence that the prototype satisfies the criterion. |

---

## Acceptance Criteria (Gherkin)

**Background** (applies to every scenario below)

*   **Given** tenant A as a standalone school S1, and tenant B with a group root and two sibling leaf schools S2 and S3, exist for isolation tests (ADR-006)
*   **And** a sender teacher, a guardian recipient with a revocable relationship, a student, a moderation team (triage actor, decider, restrictor, appeal reviewer, restorer), an incident authority, and a dispatch worker are available with distinct capabilities
*   **And** a provider sandbox with signed callbacks, replay and reordering, and fault injection (timeout, response loss, worker death, process death) is available; sandbox identities are isolated from production
*   **And** every protected mutation writes its audit fact and outbox row in the same transaction

### US-09.1 — Block, report and preserve evidence without granting authority

#### Scenario: BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history
*   **Covers:** `BP-COMMS-BLOCK-001` / `BP-COMMS-BLOCK-AC-001`
*   **Given** a participant blocks another under the safeguarding policy while a group is shared, a report is open and a send is in flight
*   **When** the blocker blocks and unblocks the other participant while the in-flight send, the shared-group message and the open report race, and an emergency or legally required notice is raised
*   **Then** block races, emergency/legal exceptions, shared groups, history visibility, abuse by blocker/blockee and notice preserve safety without granting authority

#### Scenario: BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read
*   **Covers:** `BP-COMMS-BLOCK-001` / `BP-BLUEPRINT-0060-R02-AC-001` (owner BP-COMMS-BLOCK-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-BLOCK-001` is in scope: block/unblock one permitted sender/interaction under the safeguarding policy
*   **When** the provider accepts a message with no recipient acknowledgement, the sender then retracts a local view, and another participant reports the same content
*   **Then** provider acceptance without user ack cannot mark read
*   **And** retracting a local view or reporting content preserves another participant's required evidence

#### Scenario: BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search
*   **Covers:** `BP-COMMS-BLOCK-001` / `BP-BLUEPRINT-0284-R03-AC-001` (owner BP-COMMS-BLOCK-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-BLOCK-001` is in scope: block/unblock one permitted sender/interaction under the safeguarding policy
*   **When** a guardian relationship is revoked and, separately, a participant is blocked, and the affected user then searches and reloads the historical conversation
*   **Then** after guardian relationship revocation or blocking, search and historical conversation reload return only currently allowed data and no leaked hit count

#### Scenario: BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding
*   **Covers:** `BP-COMMS-BLOCK-001` / `BP-BLUEPRINT-0296-R01-AC-001` (owner BP-COMMS-BLOCK-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-BLOCK-001` is in scope: block/unblock one permitted sender/interaction under the safeguarding policy
*   **When** an abusive report is filed, a conflicted moderator tries to open the case, and an appeal then succeeds
*   **Then** an abusive report is not a finding
*   **And** conflicted moderators cannot access the case, subject/reporter data stays minimized, and successful appeal restores the appropriate version without deleting held evidence
*   **And** "the appropriate version" is tested as: the most recent message version that the upheld appeal outcome names, projected through the current audience and purpose rules (FR-009); a version the outcome does not name, or an audience the current rules exclude, is not restored

#### Scenario: BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast
*   **Covers:** `BP-COMMS-BLOCK-001` / `BP-BLUEPRINT-0479-R01-AC-001` (owner BP-COMMS-BLOCK-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-BLOCK-001` is in scope: block/unblock one permitted sender/interaction under the safeguarding policy
*   **When** the verification step is performed: Mark a message high priority and attempt emergency broadcast or safeguarding disclosure
*   **Then** ordinary priority and role labels grant neither authority
*   **And** an authorized edit or retraction appends the permitted view change while minimum held evidence and prior lawful history remain intact
*   **And** a reporter or ordinary sender cannot moderate, restore or destroy evidence by changing message priority
*   **And** each effect requires its separate current capability

#### Scenario: BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope
*   **Covers:** `BP-COMMS-REPORT-001` / `BP-COMMS-REPORT-AC-001`
*   **Given** a participant reports a message or conversation for an approved abuse or safeguarding purpose
*   **When** the participant files the report, a duplicate and a malicious report are filed, a reviewer outside the restricted scope opens the case, and a decision and an appeal are recorded
*   **Then** evidence minimum, reporter safety, restricted reviewer scope, duplicate/malicious report, retention/legal hold, decision and appeal are explicit

#### Scenario: BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read
*   **Covers:** `BP-COMMS-REPORT-001` / `BP-BLUEPRINT-0060-R03-AC-001` (owner BP-COMMS-REPORT-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-REPORT-001` is in scope: report one message/conversation for an approved abuse/safeguarding purpose
*   **When** the provider accepts a message with no recipient acknowledgement, the sender then retracts a local view, and another participant reports the same content
*   **Then** provider acceptance without user ack cannot mark read
*   **And** retracting a local view or reporting content preserves another participant's required evidence

#### Scenario: BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding
*   **Covers:** `BP-COMMS-REPORT-001` / `BP-BLUEPRINT-0296-R02-AC-001` (owner BP-COMMS-REPORT-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-REPORT-001` is in scope: report one message/conversation for an approved abuse/safeguarding purpose
*   **When** an abusive report is filed, a conflicted moderator tries to open the case, and an appeal then succeeds
*   **Then** an abusive report is not a finding
*   **And** conflicted moderators cannot access the case, subject/reporter data stays minimized, and successful appeal restores the appropriate version without deleting held evidence
*   **And** "the appropriate version" is tested as: the most recent message version that the upheld appeal outcome names, projected through the current audience and purpose rules (FR-009); a version the outcome does not name, or an audience the current rules exclude, is not restored

#### Scenario: BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast
*   **Covers:** `BP-COMMS-REPORT-001` / `BP-BLUEPRINT-0479-R02-AC-001` (owner BP-COMMS-REPORT-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-REPORT-001` is in scope: report one message/conversation for an approved abuse/safeguarding purpose
*   **When** the verification step is performed: Mark a message high priority and attempt emergency broadcast or safeguarding disclosure
*   **Then** ordinary priority and role labels grant neither authority
*   **And** an authorized edit or retraction appends the permitted view change while minimum held evidence and prior lawful history remain intact
*   **And** a reporter or ordinary sender cannot moderate, restore or destroy evidence by changing message priority
*   **And** each effect requires its separate current capability

#### Scenario: BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence
*   **Covers:** `BP-COMMS-EVIDENCE-PRESERVE-001` / `BP-COMMS-EVIDENCE-PRESERVE-AC-001`
*   **Given** a message and its files are under a safeguarding or dispute hold while its sender edits or retracts it
*   **When** the sender edits and then retracts the message, an unauthorized moderator and a referrer request the preserved content, and the hold's expiry date arrives
*   **Then** editing/retracting the user view does not destroy held evidence
*   **And** unauthorized moderators/referrers cannot read the preserved content, and expiry/legal-hold treatment is explicit

#### Scenario: BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content
*   **Covers:** `BP-COMMS-MESSAGE-LIFECYCLE-001` / `BP-COMMS-MESSAGE-LIFECYCLE-AC-001`
*   **Given** a message containing hostile rich content is edited, retracted and moderated
*   **When** the verification step is performed: Edit, retract and moderate a message containing hostile rich content
*   **Then** versioned sanitized content and lawful retained evidence survive while unauthorized viewers see only the permitted projection

---

### US-09.2 — Moderate through separate, conflict-checked capabilities

#### Scenario: BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding
*   **Covers:** `BP-COMMS-MODERATION-TRIAGE-001` / `BP-COMMS-MODERATION-TRIAGE-AC-001`
*   **Given** a report is received and triage actors, one of them conflicted, exist
*   **When** a triage actor records a triage outcome and tries to restrict the content and to resolve an appeal, and the conflicted triage actor tries to open the case
*   **Then** a report is not a finding
*   **And** a triage actor cannot restrict content or resolve an appeal without its separate current capability, and a conflicted actor cannot view the case

#### Scenario: BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction
*   **Covers:** `BP-COMMS-MODERATE-001` / `BP-COMMS-MODERATE-AC-001`
*   **Given** a report has been triaged and a reviewer with the decision capability is assigned
*   **When** a report, a category label and a model inference each try to impose a restriction, and the authorized reviewer opens the case and records a decision
*   **Then** a report/category/model inference cannot impose restriction
*   **And** the authorized reviewer sees minimum evidence and a versioned decision supports notice, appeal and restoration under policy

#### Scenario: BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction
*   **Covers:** `BP-COMMS-MODERATION-RESTRICT-001` / `BP-COMMS-MODERATION-RESTRICT-AC-001`
*   **Given** a decision supports a restriction and a reporter, a triage actor and a restrictor each act
*   **When** the reporter, the triage actor and the restrictor each try to impose the restriction, and the restrictor's authority changes before the effect is applied
*   **Then** a reporter or triage actor cannot impose restriction
*   **And** scope, reason, duration/conditions, notice and appeal are retained, and changed authority refuses the effect

#### Scenario: BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal
*   **Covers:** `BP-COMMS-MODERATION-APPEAL-001` / `BP-COMMS-MODERATION-APPEAL-AC-001`
*   **Given** a moderation decision has been made and the restricted party appeals
*   **When** the restricted party appeals, the challenged decision-maker tries to review the appeal, and a conflict-free reviewer then decides it
*   **Then** the challenged decision-maker cannot review its own appeal
*   **And** current conflict-free authority and minimum evidence determine a reasoned versioned outcome without deleting the original evidence

#### Scenario: BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant
*   **Covers:** `BP-COMMS-MODERATION-RESTORE-001` / `BP-COMMS-MODERATION-RESTORE-AC-001`
*   **Given** an appeal has succeeded and a restoration is requested
*   **When** a participant's or a file's access was revoked, the appeal succeeds, and a restoration is requested
*   **Then** a successful appeal does not silently recreate revoked participant or file access
*   **And** restoration rechecks current audience/purpose restrictions, records the remedy and preserves original evidence and decisions

---

### US-09.3 — Run emergency communication as a separately activated workflow

#### Scenario: BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile
*   **Covers:** `BP-COMMS-EMERGENCY-001` / `BP-COMMS-EMERGENCY-AC-001`
*   **Given** an incident may require an emergency communication and the test profile has not yet proved the listed emergency capabilities
*   **When** an operator tries to initiate an emergency communication under that profile
*   **Then** emergency communication remains unavailable until the profile proves authorized initiation and cancellation, false/duplicate alert containment, provider/channel degradation, unreachable recipients, acknowledgement/escalation, consent/override policy, localization and a rehearsed manual recovery path

#### Scenario: BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback
*   **Covers:** `BP-COMMS-EMERGENCY-001` / `BP-BLUEPRINT-0281-R02-AC-001` (owner BP-COMMS-EMERGENCY-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-EMERGENCY-001` is in scope: emergency initiation, audience, multi-channel escalation, override, acknowledgement and closure are a separately activated workflow with named emergency authority, lawful purpose, abuse protection, provider fallback, accessibility and after-action audit
*   **When** SMS and push are installed and their credentials are present, and an urgent message with ordinary channel admission only asks for emergency override or voice recording
*   **Then** installing SMS or push does not enable it or make it a fallback
*   **And** ordinary channel admission cannot grant emergency override or voice-recording authority

#### Scenario: BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow
*   **Covers:** `BP-COMMS-EMERGENCY-001` / `BP-BLUEPRINT-0298-R01-AC-001` (owner BP-COMMS-EMERGENCY-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-EMERGENCY-001` is in scope: emergency initiation, audience, multi-channel escalation, override, acknowledgement and closure are a separately activated workflow with named emergency authority, lawful purpose, abuse protection, provider fallback, accessibility and after-action audit
*   **When** a false alert is raised, the confirmer is absent and a recipient is unreachable, and an ordinary sender invokes an override
*   **Then** a false alert, absent confirmer and unreachable recipient follow documented cancel/exception/fallback paths
*   **And** ordinary sender capability cannot invoke an override

#### Scenario: BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed
*   **Covers:** `BP-COMMS-EMERGENCY-001` / `BP-BLUEPRINT-0299-R01-AC-001` (owner BP-COMMS-EMERGENCY-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-EMERGENCY-001` is in scope: emergency initiation, audience, multi-channel escalation, override, acknowledgement and closure are a separately activated workflow with named emergency authority, lawful purpose, abuse protection, provider fallback, accessibility and after-action audit
*   **When** an emergency template asserts that everyone is safe, that police are present, that the site is closed or a next update time without incident evidence, and a push is delivered but no person acknowledges it
*   **Then** a template cannot claim everyone safe, police present, site closed or a next update time without current incident evidence
*   **And** push delivery never satisfies human acknowledgement

#### Scenario: BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved
*   **Covers:** `BP-COMMS-EMERGENCY-001` / `BP-BLUEPRINT-0347-R01-AC-001` (owner BP-COMMS-EMERGENCY-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-EMERGENCY-001` is in scope: emergency initiation, audience, multi-channel escalation, override, acknowledgement and closure are a separately activated workflow with named emergency authority, lawful purpose, abuse protection, provider fallback, accessibility and after-action audit
*   **When** the emergency message targets a recipient who is offline or holds only a feature phone, and the provider returns acceptance
*   **Then** an offline or feature-phone recipient triggers the approved accessible manual path without exposing learner debt/health or claiming safe delivery from provider acceptance

#### Scenario: BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast
*   **Covers:** `BP-COMMS-EMERGENCY-001` / `BP-BLUEPRINT-0479-R03-AC-001` (owner BP-COMMS-EMERGENCY-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-EMERGENCY-001` is in scope: emergency initiation, audience, multi-channel escalation, override, acknowledgement and closure are a separately activated workflow with named emergency authority, lawful purpose, abuse protection, provider fallback, accessibility and after-action audit
*   **When** the verification step is performed: Mark a message high priority and attempt emergency broadcast or safeguarding disclosure
*   **Then** ordinary priority and role labels grant neither authority
*   **And** an authorized edit or retraction appends the permitted view change while minimum held evidence and prior lawful history remain intact
*   **And** a reporter or ordinary sender cannot moderate, restore or destroy evidence by changing message priority
*   **And** each effect requires its separate current capability

---

### US-09.4 — Deliver through one provider operation with one truthful outcome

#### Scenario: BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-COMMS-PROVIDER-CHANNEL-AC-001`
*   **Given** an authorized communication with a committed audience is ready to dispatch through one provider operation
*   **When** the dispatch worker sends to a recipient whose consent, preference, quiet hours, budget, locale and provider account are evaluated, the provider times out, and the job is retried
*   **Then** consent/basis, preference, quiet-hours/override, cost/budget, locale, provider/account provenance, timeout and retry preserve one per-recipient/channel outcome and never substitute provider acceptance for receipt

#### Scenario: BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0255-R02-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** a finance document (an invoice naming its exact committed version) is delivered through a provider channel
*   **When** the invoice is delivered and the delivery fails
*   **Then** a document names its exact committed invoice version
*   **And** failed delivery neither invalidates the invoice nor marks it received or paid

#### Scenario: BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0267-R02-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** a payment success redirect, an accepted request and a later authenticated settlement lead to a receipt being delivered through a provider channel
*   **When** a payment success redirect and an accepted request arrive, receipt generation is requested before reconciliation, the authenticated settlement then arrives, generation is requested twice, a correction is issued, and the receipt is sent
*   **Then** a success redirect and accepted request produce no settled receipt
*   **And** a later authenticated settlement creates one attributable document and separate recipient delivery operations
*   **And** a receipt-generation request made before authoritative reconciliation cannot issue a success artifact
*   **And** after reconciliation, duplicate generation requests resolve to one safely rendered, content-addressed receipt bound to the settlement/source version
*   **And** a correction issues a linked version and retrieval revalidates the recipient's current authority
*   **And** a send acknowledgement cannot change settlement state

#### Scenario: BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0281-R01-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** SMS and push are installed and their credentials are present, and an urgent message with ordinary channel admission only asks for emergency override or voice recording
*   **Then** installing SMS or push does not enable it or make it a fallback
*   **And** ordinary channel admission cannot grant emergency override or voice-recording authority

#### Scenario: BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0285-R03-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** a send is materialized for part of the audience, a CSV count disagrees with the committed recipients, and dispatch is replayed
*   **Then** a partially materialized audience distinguishes estimates, exclusions and committed recipients
*   **And** duplicate dispatch resumes the same recipient/channel operation and cannot trust a CSV count

#### Scenario: BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0286-R02-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** the verification step is performed: Revoke a relationship or opt-out while a job is queued
*   **Then** provider effect is suppressed unless a separately admitted mandatory/emergency basis applies to that exact purpose

#### Scenario: BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0287-R01-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** the provider-accepted callback, the push wake and the authenticated read arrive out of order and more than once
*   **Then** provider accepted, push wake and authenticated read generate three different states
*   **And** callback reordering cannot skip eligibility or invent acknowledgement

#### Scenario: BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0288-R01-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** the verification step is performed: Lose the response after provider acceptance
*   **Then** no blind resend occurs, authenticated status resolves the same account/recipient/template operation, and authorized in-app catch-up still works

#### Scenario: BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0289-R01-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** a valid SMS account whose pricing has expired, or whose purpose is unsupported, is asked to dispatch, and the email channel is used under its own admitted contract
*   **Then** a valid SMS account with expired pricing or unsupported purpose cannot dispatch
*   **And** email's separate admitted contract remains usable and only official integration paths are allowed

#### Scenario: BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0301-R02-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** the verification step is performed: Kill a Vercel worker before and after provider effect
*   **Then** durable acceptance/outbox survives, lease/CAS prevents duplicate claim, and mutable authority is rechecked before any retry effect

#### Scenario: BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0320-R03-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** the connection drops, the proxy returns a malformed response and the process dies after a possible effect, and authenticated status is then requested
*   **Then** connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate operation
*   **And** only authenticated status can resolve it

#### Scenario: BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0346-R01-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** a stored number or email exists without directory membership, and the country, the provider purpose or the quiet-hours eligibility then changes before dispatch
*   **Then** a stored number or email does not establish directory membership
*   **And** changing country/provider purpose or quiet-hours eligibility changes dispatch only through the current audience/policy contract

#### Scenario: BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0451-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** the verification step is performed: Change recipient preference/relationship after message acceptance
*   **Then** dispatch rechecks it and provider delivery never becomes a human read acknowledgement

#### Scenario: BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0452-R02-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** the verification step is performed: Send a health/debt message to lock-screen push and timeout an SMS
*   **Then** minimum-content templates omit sensitive fields and the timeout cannot trigger blind resend

#### Scenario: BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch
*   **Covers:** `BP-COMMS-PROVIDER-CHANNEL-001` / `BP-BLUEPRINT-0478-R04-AC-001` (owner BP-COMMS-PROVIDER-CHANNEL-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PROVIDER-CHANNEL-001` is in scope: dispatch one already-authorized communication through one named SMS/email/other provider operation
*   **When** the verification step is performed: Crash after message acceptance before provider dispatch
*   **Then** durable audience and recipient records survive and provider/read states remain distinct

#### Scenario: BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack
*   **Covers:** `BP-COMMS-READ-ACK-001` / `BP-COMMS-READ-ACK-AC-001`
*   **Given** a message was accepted for several recipients and provider and push events arrive
*   **When** a read acknowledgement is submitted with a forged caller identity, for another recipient's message, twice, offline with out-of-order multi-device ordering, and after revocation
*   **Then** caller identity, message/audience, duplicate/offline ack, multi-device ordering and revocation cannot mark another recipient or an unavailable message read

#### Scenario: BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read
*   **Covers:** `BP-COMMS-READ-ACK-001` / `BP-BLUEPRINT-0060-R01-AC-001` (owner BP-COMMS-READ-ACK-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-READ-ACK-001` is in scope: record one recipient read acknowledgement independently of availability/push/provider delivery
*   **When** the provider accepts a message with no recipient acknowledgement, the sender then retracts a local view, and another participant reports the same content
*   **Then** provider acceptance without user ack cannot mark read
*   **And** retracting a local view or reporting content preserves another participant's required evidence

#### Scenario: BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three
*   **Covers:** `BP-COMMS-READ-ACK-001` / `BP-BLUEPRINT-0287-R02-AC-001` (owner BP-COMMS-READ-ACK-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-READ-ACK-001` is in scope: record one recipient read acknowledgement independently of availability/push/provider delivery
*   **When** the provider-accepted callback, the push wake and the authenticated read arrive out of order and more than once
*   **Then** provider accepted, push wake and authenticated read generate three different states
*   **And** callback reordering cannot skip eligibility or invent acknowledgement

#### Scenario: BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch
*   **Covers:** `BP-COMMS-READ-ACK-001` / `BP-BLUEPRINT-0478-R05-AC-001` (owner BP-COMMS-READ-ACK-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-READ-ACK-001` is in scope: record one recipient read acknowledgement independently of availability/push/provider delivery
*   **When** the verification step is performed: Crash after message acceptance before provider dispatch
*   **Then** durable audience and recipient records survive and provider/read states remain distinct

#### Scenario: BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe
*   **Covers:** `BP-COMMS-RECIPIENT-LINK-001` / `BP-COMMS-RECIPIENT-LINK-AC-001`
*   **Given** a stored address and a guardian or payer link exist and a delayed dispatch is queued
*   **When** the delayed dispatch runs after the guardian or payer link was narrowed or revoked, with only a stored address on file
*   **Then** a stored address or guardian/payer link cannot silently subscribe a person
*   **And** current purpose, effective interval and revocation are rechecked before delayed recipient dispatch

#### Scenario: BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful
*   **Covers:** `BP-COMMS-PREFERENCE-001` / `BP-COMMS-PREFERENCE-AC-001`
*   **Given** a person has channel and purpose preferences and a job is queued
*   **When** the person changes a channel and purpose preference, withdraws consent and later re-subscribes while a queued job and a mandatory lawful notice exist
*   **Then** purpose/channel granularity, effective time, mandatory lawful notices, delayed jobs, provider suppression and re-subscription are explicit and do not erase evidence

#### Scenario: BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued
*   **Covers:** `BP-COMMS-PREFERENCE-001` / `BP-BLUEPRINT-0286-R01-AC-001` (owner BP-COMMS-PREFERENCE-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PREFERENCE-001` is in scope: set one channel/purpose preference or withdraw consent where consent is the approved basis
*   **When** the verification step is performed: Revoke a relationship or opt-out while a job is queued
*   **Then** provider effect is suppressed unless a separately admitted mandatory/emergency basis applies to that exact purpose

#### Scenario: BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy
*   **Covers:** `BP-COMMS-PREFERENCE-001` / `BP-BLUEPRINT-0295-R01-AC-001` (owner BP-COMMS-PREFERENCE-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PREFERENCE-001` is in scope: set one channel/purpose preference or withdraw consent where consent is the approved basis
*   **When** a marketing opt-out is recorded and a queued ordinary urgent message is processed when the effect-time channel policy excludes paid SMS
*   **Then** a marketing opt-out does not automatically define emergency policy
*   **And** a queued ordinary urgent message cannot silently select paid SMS when the approved effect-time channel policy excludes it

#### Scenario: BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership
*   **Covers:** `BP-COMMS-PREFERENCE-001` / `BP-BLUEPRINT-0346-R02-AC-001` (owner BP-COMMS-PREFERENCE-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PREFERENCE-001` is in scope: set one channel/purpose preference or withdraw consent where consent is the approved basis
*   **When** a stored number or email exists without directory membership, and the country, the provider purpose or the quiet-hours eligibility then changes before dispatch
*   **Then** a stored number or email does not establish directory membership
*   **And** changing country/provider purpose or quiet-hours eligibility changes dispatch only through the current audience/policy contract

#### Scenario: BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS
*   **Covers:** `BP-COMMS-PREFERENCE-001` / `BP-BLUEPRINT-0452-R01-AC-001` (owner BP-COMMS-PREFERENCE-001)
*   **Given** the Background holds and the outcome owned by `BP-COMMS-PREFERENCE-001` is in scope: set one channel/purpose preference or withdraw consent where consent is the approved basis
*   **When** the verification step is performed: Send a health/debt message to lock-screen push and timeout an SMS
*   **Then** minimum-content templates omit sensitive fields and the timeout cannot trigger blind resend

---

### US-09.5 — Minimize disclosure, tracking and channel custody

#### Scenario: BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal
*   **Covers:** `BP-COMMS-EMAIL-DISCLOSURE-001` / `BP-COMMS-EMAIL-DISCLOSURE-AC-001`
*   **Given** an email with a subject, preview and attachment link may be forwarded outside the school
*   **When** the email is forwarded outside the school, new capability issuance and renewal are requested after relationship revocation, and an already issued direct capability and a proxy range are used afterwards
*   **Then** forwarded email subjects, previews and attachments reveal no sensitive learner detail
*   **And** new document capability issuance and renewal fail after relationship revocation
*   **And** an already issued direct capability remains usable only to its approved expiry, while a proxy stops at its declared request/range/chunk boundary
*   **And** neither path claims recall of disclosed bytes

#### Scenario: BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved
*   **Covers:** `BP-COMMS-SMS-DISCLOSURE-001` / `BP-COMMS-SMS-DISCLOSURE-AC-001`
*   **Given** a sender supplies debt, absence reason, health and conduct detail to an SMS
*   **When** the SMS is rendered in Unicode scripts at the segment boundary and its preview is produced
*   **Then** Unicode segmentation and encoding tests retain the approved byte/segment budget
*   **And** previews omit debt, absence reason, health, conduct and credentials even when the sender supplied them

#### Scenario: BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch
*   **Covers:** `BP-COMMS-WHATSAPP-CUSTODY-001` / `BP-COMMS-WHATSAPP-CUSTODY-AC-001`
*   **Given** a staff member uses a personal WhatsApp account or an unofficial group to message parents
*   **When** the staff member sends through the personal account or the unofficial group, and the school then sends through an admitted official delivery
*   **Then** an ordinary staff account and unofficial group cannot dispatch school messages
*   **And** admitted official delivery reveals no other recipient number

#### Scenario: BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number
*   **Covers:** `BP-COMMS-VOICE-CONTACT-001` / `BP-COMMS-VOICE-CONTACT-AC-001`
*   **Given** click-to-call and recording are configured and a guardian relationship is revoked
*   **When** click-to-call is requested after the revocation, and recording is requested while only calling is enabled
*   **Then** a revoked guardian relationship cannot reveal a phone number for click-to-call
*   **And** enabling calling does not enable recording or permit a new purpose

#### Scenario: BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner
*   **Covers:** `BP-COMMS-TELEMETRY-BOUNDARY-001` / `BP-COMMS-TELEMETRY-BOUNDARY-AC-001`
*   **Given** recipients do not respond, open links or show sentiment in a rendered message
*   **When** recipients stay silent, open links and react, and the rendered message is scanned for pixels and fingerprinting
*   **Then** non-response, sentiment and link opening cannot create a learner risk label or alter eligibility
*   **And** unapproved pixels and fingerprinting are absent from rendered messages

#### Scenario: BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery
*   **Covers:** `BP-COMMS-LOCALIZATION-001` / `BP-COMMS-LOCALIZATION-AC-001`
*   **Given** a right-to-left language is enabled with reviewed critical and recovery templates and one template is missing
*   **When** critical and recovery templates are rendered in the right-to-left language with mixed Arabic and Latin text, and the missing template is requested
*   **Then** an enabled RTL language has reviewed critical and recovery templates with correct mixed-direction rendering
*   **And** missing text yields the approved honest fallback rather than guessed translation

#### Scenario: BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody
*   **Covers:** `BP-COMMS-VERIFICATION-001` / `BP-COMMS-VERIFICATION-AC-001`
*   **Given** the communication test suite runs under each admitted locale and channel
*   **When** the mutation suite forges an audience, changes custody, injects a rich-content and file attack, replays a callback, truncates a cohort, introduces a moderation conflict and cancels a false alert, in each admitted locale and channel
*   **Then** mutation cases must catch forged audience, changed custody, rich-content/file attacks, callback replay, partial cohorts, moderation conflicts and false-alert cancellation under each admitted locale/channel

---

## Test Coverage Map

One row per ac_map entry of every graph task (54 entries x 5 tasks = 270 rows). Anchors are the machine-readable copy in `features/anchors/BPA-COMMUNICATION-MODERATION.json`. D1 rows are proven by the requirement-trace of this specification; D2 to D5 rows name the Jest or Vitest case that the owning task authors in its declared file. Each name is a target title: the case is added to the existing declared spec (or to a listed new file) and was not matched against titles already in the live repository, so placement in a prototype spec is not evidence that the prototype satisfies the criterion; if the owning task finds an existing test that already proves the criterion it re-titles or re-points to it. New files: `backend/src/common/graph-communication-moderation-policy-helper.spec.ts`, `apps/portal/src/pages/communication/MessagingCenter.test.tsx`, `backend/src/common/graph-communication-moderation-acceptance.spec.ts`. A `VITEST-CASE` anchor (D4) proves only the visible projection of its criterion (what the screen shows, hides, disables and denies); the server-side clauses of the same criterion are proven by that criterion's D3 and D5 `JEST-CASE` anchors, and the criterion is VERIFIED only when all of its anchors pass.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-COMMS-BLOCK-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0060-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0284-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0296-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0479-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMAIL-DISCLOSURE-001` | `BP-COMMS-EMAIL-DISCLOSURE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-COMMS-EMERGENCY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0281-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0298-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0299-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0347-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0479-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EVIDENCE-PRESERVE-001` | `BP-COMMS-EVIDENCE-PRESERVE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-LOCALIZATION-001` | `BP-COMMS-LOCALIZATION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MESSAGE-LIFECYCLE-001` | `BP-COMMS-MESSAGE-LIFECYCLE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATE-001` | `BP-COMMS-MODERATE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-APPEAL-001` | `BP-COMMS-MODERATION-APPEAL-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTORE-001` | `BP-COMMS-MODERATION-RESTORE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTRICT-001` | `BP-COMMS-MODERATION-RESTRICT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-TRIAGE-001` | `BP-COMMS-MODERATION-TRIAGE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-COMMS-PREFERENCE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0286-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0295-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0346-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0452-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-COMMS-PROVIDER-CHANNEL-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0255-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0267-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0281-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0285-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0286-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0287-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0288-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0289-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0301-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0320-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0346-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0451-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0452-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0478-R04-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-COMMS-READ-ACK-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0060-R01-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0287-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0478-R05-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-RECIPIENT-LINK-001` | `BP-COMMS-RECIPIENT-LINK-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-COMMS-REPORT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0060-R03-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0296-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0479-R02-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-SMS-DISCLOSURE-001` | `BP-COMMS-SMS-DISCLOSURE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-TELEMETRY-BOUNDARY-001` | `BP-COMMS-TELEMETRY-BOUNDARY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VERIFICATION-001` | `BP-COMMS-VERIFICATION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VOICE-CONTACT-001` | `BP-COMMS-VOICE-CONTACT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch | PRODUCT-D1-BPA-COMMUNICATION-MODERATION | `BP-COMMS-WHATSAPP-CUSTODY-001` | `BP-COMMS-WHATSAPP-CUSTODY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-COMMS-BLOCK-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history` |
| BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0060-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0284-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search` |
| BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0296-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding` |
| BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0479-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMAIL-DISCLOSURE-001` | `BP-COMMS-EMAIL-DISCLOSURE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal` |
| BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-COMMS-EMERGENCY-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile` |
| BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0281-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback` |
| BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0298-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow` |
| BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0299-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed` |
| BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0347-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved` |
| BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0479-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EVIDENCE-PRESERVE-001` | `BP-COMMS-EVIDENCE-PRESERVE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence` |
| BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-LOCALIZATION-001` | `BP-COMMS-LOCALIZATION-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery` |
| BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MESSAGE-LIFECYCLE-001` | `BP-COMMS-MESSAGE-LIFECYCLE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content` |
| BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATE-001` | `BP-COMMS-MODERATE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction` |
| BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-APPEAL-001` | `BP-COMMS-MODERATION-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal` |
| BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTORE-001` | `BP-COMMS-MODERATION-RESTORE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant` |
| BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTRICT-001` | `BP-COMMS-MODERATION-RESTRICT-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction` |
| BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-TRIAGE-001` | `BP-COMMS-MODERATION-TRIAGE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding` |
| BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-COMMS-PREFERENCE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful` |
| BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0286-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued` |
| BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0295-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy` |
| BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0346-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership` |
| BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0452-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS` |
| BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-COMMS-PROVIDER-CHANNEL-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget` |
| BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0255-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version` |
| BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0267-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt` |
| BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0281-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback` |
| BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0285-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates` |
| BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0286-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued` |
| BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0287-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three` |
| BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0288-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance` |
| BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0289-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose` |
| BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0301-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect` |
| BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0320-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death` |
| BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0346-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership` |
| BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0451-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance` |
| BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0452-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS` |
| BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0478-R04-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch` |
| BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-COMMS-READ-ACK-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack` |
| BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0060-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0287-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three` |
| BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0478-R05-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch` |
| BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-RECIPIENT-LINK-001` | `BP-COMMS-RECIPIENT-LINK-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe` |
| BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-COMMS-REPORT-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope` |
| BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0060-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0296-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding` |
| BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0479-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-SMS-DISCLOSURE-001` | `BP-COMMS-SMS-DISCLOSURE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved` |
| BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-TELEMETRY-BOUNDARY-001` | `BP-COMMS-TELEMETRY-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner` |
| BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VERIFICATION-001` | `BP-COMMS-VERIFICATION-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody` |
| BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VOICE-CONTACT-001` | `BP-COMMS-VOICE-CONTACT-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number` |
| BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch | PRODUCT-D2-BPA-COMMUNICATION-MODERATION | `BP-COMMS-WHATSAPP-CUSTODY-001` | `BP-COMMS-WHATSAPP-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-policy-helper.spec.ts::graph communication moderation policy helper BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch` |
| BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-COMMS-BLOCK-AC-001` | `JEST-CASE backend/src/messages/conversation-participants.service.spec.ts::communication moderation server primitives BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history` |
| BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0060-R02-AC-001` | `JEST-CASE backend/src/messages/conversation-participants.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0284-R03-AC-001` | `JEST-CASE backend/src/messages/conversation-participants.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search` |
| BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0296-R01-AC-001` | `JEST-CASE backend/src/messages/conversation-participants.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding` |
| BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0479-R01-AC-001` | `JEST-CASE backend/src/messages/conversation-participants.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMAIL-DISCLOSURE-001` | `BP-COMMS-EMAIL-DISCLOSURE-AC-001` | `JEST-CASE backend/src/communication/email/email.service.spec.ts::communication moderation server primitives BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal` |
| BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-COMMS-EMERGENCY-AC-001` | `JEST-CASE backend/src/communication/comm-send-permission.guard.spec.ts::communication moderation server primitives BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile` |
| BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0281-R02-AC-001` | `JEST-CASE backend/src/communication/comm-send-permission.guard.spec.ts::communication moderation server primitives BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback` |
| BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0298-R01-AC-001` | `JEST-CASE backend/src/communication/comm-send-permission.guard.spec.ts::communication moderation server primitives BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow` |
| BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0299-R01-AC-001` | `JEST-CASE backend/src/communication/comm-send-permission.guard.spec.ts::communication moderation server primitives BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed` |
| BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0347-R01-AC-001` | `JEST-CASE backend/src/communication/comm-send-permission.guard.spec.ts::communication moderation server primitives BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved` |
| BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0479-R03-AC-001` | `JEST-CASE backend/src/communication/comm-send-permission.guard.spec.ts::communication moderation server primitives BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EVIDENCE-PRESERVE-001` | `BP-COMMS-EVIDENCE-PRESERVE-AC-001` | `JEST-CASE backend/src/messages/messages-send.service.spec.ts::communication moderation server primitives BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence` |
| BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-LOCALIZATION-001` | `BP-COMMS-LOCALIZATION-AC-001` | `JEST-CASE backend/src/communication/email/email-templates.service.spec.ts::communication moderation server primitives BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery` |
| BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MESSAGE-LIFECYCLE-001` | `BP-COMMS-MESSAGE-LIFECYCLE-AC-001` | `JEST-CASE backend/src/messages/messages-edge-contracts.spec.ts::communication moderation server primitives BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content` |
| BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATE-001` | `BP-COMMS-MODERATE-AC-001` | `JEST-CASE backend/src/communication/communication-approvals.service.spec.ts::communication moderation server primitives BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction` |
| BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-APPEAL-001` | `BP-COMMS-MODERATION-APPEAL-AC-001` | `JEST-CASE backend/src/communication/communication-approval-scope.helper.spec.ts::communication moderation server primitives BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal` |
| BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTORE-001` | `BP-COMMS-MODERATION-RESTORE-AC-001` | `JEST-CASE backend/src/communication/communication-actor-scope.helper.spec.ts::communication moderation server primitives BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant` |
| BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTRICT-001` | `BP-COMMS-MODERATION-RESTRICT-AC-001` | `JEST-CASE backend/src/communication/comm-send-governance.helper.spec.ts::communication moderation server primitives BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction` |
| BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-TRIAGE-001` | `BP-COMMS-MODERATION-TRIAGE-AC-001` | `JEST-CASE backend/src/communication/comm-admin.access.spec.ts::communication moderation server primitives BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding` |
| BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-COMMS-PREFERENCE-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.service.spec.ts::communication moderation server primitives BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful` |
| BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0286-R01-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued` |
| BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0295-R01-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy` |
| BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0346-R02-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership` |
| BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0452-R01-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS` |
| BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-COMMS-PROVIDER-CHANNEL-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget` |
| BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0255-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version` |
| BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0267-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt` |
| BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0281-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback` |
| BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0285-R03-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates` |
| BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0286-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued` |
| BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0287-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three` |
| BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0288-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance` |
| BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0289-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose` |
| BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0301-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect` |
| BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0320-R03-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death` |
| BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0346-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership` |
| BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0451-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance` |
| BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0452-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS` |
| BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0478-R04-AC-001` | `JEST-CASE backend/src/communication/communication-delivery.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch` |
| BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-COMMS-READ-ACK-AC-001` | `JEST-CASE backend/src/messages/messages-inbox-query.service.spec.ts::communication moderation server primitives BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack` |
| BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0060-R01-AC-001` | `JEST-CASE backend/src/messages/messages-inbox-query.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0287-R02-AC-001` | `JEST-CASE backend/src/messages/messages-inbox-query.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three` |
| BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0478-R05-AC-001` | `JEST-CASE backend/src/messages/messages-inbox-query.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch` |
| BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-RECIPIENT-LINK-001` | `BP-COMMS-RECIPIENT-LINK-AC-001` | `JEST-CASE backend/src/communication/communication-recipient-attach.helper.spec.ts::communication moderation server primitives BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe` |
| BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-COMMS-REPORT-AC-001` | `JEST-CASE backend/src/messages/messages.service.spec.ts::communication moderation server primitives BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope` |
| BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0060-R03-AC-001` | `JEST-CASE backend/src/messages/messages.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0296-R02-AC-001` | `JEST-CASE backend/src/messages/messages.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding` |
| BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0479-R02-AC-001` | `JEST-CASE backend/src/messages/messages.service.spec.ts::communication moderation server primitives BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-SMS-DISCLOSURE-001` | `BP-COMMS-SMS-DISCLOSURE-AC-001` | `JEST-CASE backend/src/communication/sms/sms.service.spec.ts::communication moderation server primitives BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved` |
| BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-TELEMETRY-BOUNDARY-001` | `BP-COMMS-TELEMETRY-BOUNDARY-AC-001` | `JEST-CASE backend/src/notifications/notifications-system.service.spec.ts::communication moderation server primitives BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner` |
| BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VERIFICATION-001` | `BP-COMMS-VERIFICATION-AC-001` | `JEST-CASE backend/src/communication/communication-current-coverage-closure.spec.ts::communication moderation server primitives BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody` |
| BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VOICE-CONTACT-001` | `BP-COMMS-VOICE-CONTACT-AC-001` | `JEST-CASE backend/src/communication/communication-actor-scope.helper.spec.ts::communication moderation server primitives BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number` |
| BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch | PRODUCT-D3-BPA-COMMUNICATION-MODERATION | `BP-COMMS-WHATSAPP-CUSTODY-001` | `BP-COMMS-WHATSAPP-CUSTODY-AC-001` | `JEST-CASE backend/src/communication/communication-settings.service.spec.ts::communication moderation server primitives BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch` |
| BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-COMMS-BLOCK-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history` |
| BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0060-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0284-R03-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search` |
| BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0296-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding` |
| BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0479-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMAIL-DISCLOSURE-001` | `BP-COMMS-EMAIL-DISCLOSURE-AC-001` | `JEST-CASE backend/src/notifications/report-card-email.controller.spec.ts::communication moderation joined journey BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal` |
| BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-COMMS-EMERGENCY-AC-001` | `JEST-CASE backend/src/communication/communication.controller.spec.ts::communication safety joined journey BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile` |
| BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0281-R02-AC-001` | `JEST-CASE backend/src/communication/communication.controller.spec.ts::communication safety joined journey BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback` |
| BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0298-R01-AC-001` | `JEST-CASE backend/src/communication/communication.controller.spec.ts::communication safety joined journey BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow` |
| BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0299-R01-AC-001` | `JEST-CASE backend/src/notifications/notification-templates.controller.spec.ts::communication safety joined journey BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed` |
| BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0347-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved` |
| BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0479-R03-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EVIDENCE-PRESERVE-001` | `BP-COMMS-EVIDENCE-PRESERVE-AC-001` | `JEST-CASE backend/src/messages/messages.integration.spec.ts::communication moderation joined journey BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence` |
| BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-LOCALIZATION-001` | `BP-COMMS-LOCALIZATION-AC-001` | `JEST-CASE backend/src/notifications/notification-templates.controller.spec.ts::communication moderation joined journey BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery` |
| BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MESSAGE-LIFECYCLE-001` | `BP-COMMS-MESSAGE-LIFECYCLE-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content` |
| BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATE-001` | `BP-COMMS-MODERATE-AC-001` | `JEST-CASE backend/src/communication/communication-approvals.controller.spec.ts::communication moderation joined journey BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction` |
| BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-APPEAL-001` | `BP-COMMS-MODERATION-APPEAL-AC-001` | `JEST-CASE backend/src/communication/communication-approvals.controller.spec.ts::communication moderation joined journey BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal` |
| BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTORE-001` | `BP-COMMS-MODERATION-RESTORE-AC-001` | `JEST-CASE backend/src/communication/communication-approvals.controller.spec.ts::communication moderation joined journey BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant` |
| BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTRICT-001` | `BP-COMMS-MODERATION-RESTRICT-AC-001` | `JEST-CASE backend/src/communication/communication-config.controller.spec.ts::communication moderation joined journey BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction` |
| BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-TRIAGE-001` | `BP-COMMS-MODERATION-TRIAGE-AC-001` | `JEST-CASE backend/src/communication/communication-approvals.controller.spec.ts::communication moderation joined journey BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding` |
| BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-COMMS-PREFERENCE-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.controller.spec.ts::communication moderation joined journey BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful` |
| BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0286-R01-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued` |
| BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0295-R01-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy` |
| BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0346-R02-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership` |
| BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0452-R01-AC-001` | `JEST-CASE backend/src/notifications/notification-preferences.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS` |
| BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-COMMS-PROVIDER-CHANNEL-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget` |
| BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0255-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version` |
| BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0267-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt` |
| BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0281-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback` |
| BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0285-R03-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates` |
| BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0286-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued` |
| BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0287-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three` |
| BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0288-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance` |
| BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0289-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose` |
| BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0301-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect` |
| BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0320-R03-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death` |
| BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0346-R01-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership` |
| BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0451-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance` |
| BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0452-R02-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS` |
| BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0478-R04-AC-001` | `JEST-CASE backend/src/communication/communication-delivery-extended.controller.spec.ts::communication moderation joined journey BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch` |
| BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-COMMS-READ-ACK-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack` |
| BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0060-R01-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0287-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three` |
| BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0478-R05-AC-001` | `JEST-CASE backend/src/messages/messages.integration.spec.ts::communication safety joined journey BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch` |
| BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-RECIPIENT-LINK-001` | `BP-COMMS-RECIPIENT-LINK-AC-001` | `JEST-CASE backend/src/communication/communications-inbox.controller.spec.ts::communication moderation joined journey BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe` |
| BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-COMMS-REPORT-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope` |
| BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0060-R03-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0296-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding` |
| BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0479-R02-AC-001` | `VITEST-CASE apps/portal/src/pages/communication/MessagingCenter.test.tsx::MessagingCenter communication safety journey BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-SMS-DISCLOSURE-001` | `BP-COMMS-SMS-DISCLOSURE-AC-001` | `JEST-CASE backend/src/communication/sms/sms.controller.spec.ts::communication moderation joined journey BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved` |
| BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-TELEMETRY-BOUNDARY-001` | `BP-COMMS-TELEMETRY-BOUNDARY-AC-001` | `JEST-CASE backend/src/notifications/notifications-system.controller.spec.ts::communication moderation joined journey BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner` |
| BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VERIFICATION-001` | `BP-COMMS-VERIFICATION-AC-001` | `JEST-CASE backend/src/communication/communication-pagination.integration.spec.ts::communication moderation joined journey BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody` |
| BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VOICE-CONTACT-001` | `BP-COMMS-VOICE-CONTACT-AC-001` | `JEST-CASE backend/src/communication/communication.controller.spec.ts::communication moderation joined journey BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number` |
| BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch | PRODUCT-D4-BPA-COMMUNICATION-MODERATION | `BP-COMMS-WHATSAPP-CUSTODY-001` | `BP-COMMS-WHATSAPP-CUSTODY-AC-001` | `JEST-CASE backend/src/communication/communication-settings.controller.spec.ts::communication moderation joined journey BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch` |
| BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-COMMS-BLOCK-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-BLOCK-AC-001: Block races, emergency/legal exceptions, shared groups, history` |
| BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0060-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0060-R02-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0284-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0284-R03-AC-001: After guardian relationship revocation or blocking, search` |
| BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0296-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0296-R01-AC-001: An abusive report is not a finding` |
| BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-BLOCK-001` | `BP-BLUEPRINT-0479-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0479-R01-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMAIL-DISCLOSURE-001` | `BP-COMMS-EMAIL-DISCLOSURE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-EMAIL-DISCLOSURE-AC-001: Forwarded email subjects, previews and attachments reveal` |
| BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-COMMS-EMERGENCY-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-EMERGENCY-AC-001: Emergency communication remains unavailable until the profile` |
| BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0281-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0281-R02-AC-001: Installing SMS or push does not enable it or make it a fallback` |
| BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0298-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0298-R01-AC-001: A false alert, absent confirmer and unreachable recipient follow` |
| BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0299-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0299-R01-AC-001: A template cannot claim everyone safe, police present, site closed` |
| BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0347-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0347-R01-AC-001: An offline or feature-phone recipient triggers the approved` |
| BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EMERGENCY-001` | `BP-BLUEPRINT-0479-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0479-R03-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-EVIDENCE-PRESERVE-001` | `BP-COMMS-EVIDENCE-PRESERVE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-EVIDENCE-PRESERVE-AC-001: Editing/retracting the user view does not destroy held evidence` |
| BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-LOCALIZATION-001` | `BP-COMMS-LOCALIZATION-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-LOCALIZATION-AC-001: An enabled RTL language has reviewed critical and recovery` |
| BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MESSAGE-LIFECYCLE-001` | `BP-COMMS-MESSAGE-LIFECYCLE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-MESSAGE-LIFECYCLE-AC-001: Edit, retract and moderate a message containing hostile rich content` |
| BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATE-001` | `BP-COMMS-MODERATE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-MODERATE-AC-001: A report/category/model inference cannot impose restriction` |
| BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-APPEAL-001` | `BP-COMMS-MODERATION-APPEAL-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-MODERATION-APPEAL-AC-001: The challenged decision-maker cannot review its own appeal` |
| BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTORE-001` | `BP-COMMS-MODERATION-RESTORE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-MODERATION-RESTORE-AC-001: A successful appeal does not silently recreate revoked participant` |
| BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-RESTRICT-001` | `BP-COMMS-MODERATION-RESTRICT-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-MODERATION-RESTRICT-AC-001: A reporter or triage actor cannot impose restriction` |
| BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-MODERATION-TRIAGE-001` | `BP-COMMS-MODERATION-TRIAGE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-MODERATION-TRIAGE-AC-001: A report is not a finding` |
| BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-COMMS-PREFERENCE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-PREFERENCE-AC-001: Purpose/channel granularity, effective time, mandatory lawful` |
| BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0286-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0286-R01-AC-001: Revoke a relationship or opt-out while a job is queued` |
| BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0295-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0295-R01-AC-001: A marketing opt-out does not automatically define emergency policy` |
| BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0346-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0346-R02-AC-001: A stored number or email does not establish directory membership` |
| BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PREFERENCE-001` | `BP-BLUEPRINT-0452-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0452-R01-AC-001: Send a health/debt message to lock-screen push and timeout an SMS` |
| BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-COMMS-PROVIDER-CHANNEL-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-PROVIDER-CHANNEL-AC-001: Consent/basis, preference, quiet-hours/override, cost/budget` |
| BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0255-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0255-R02-AC-001: A document names its exact committed invoice version` |
| BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0267-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0267-R02-AC-001: A success redirect and accepted request produce no settled receipt` |
| BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0281-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0281-R01-AC-001: Installing SMS or push does not enable it or make it a fallback` |
| BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0285-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0285-R03-AC-001: A partially materialized audience distinguishes estimates` |
| BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0286-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0286-R02-AC-001: Revoke a relationship or opt-out while a job is queued` |
| BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0287-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0287-R01-AC-001: Provider accepted, push wake and authenticated read generate three` |
| BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0288-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0288-R01-AC-001: Lose the response after provider acceptance` |
| BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0289-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0289-R01-AC-001: A valid SMS account with expired pricing or unsupported purpose` |
| BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0301-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0301-R02-AC-001: Kill a Vercel worker before and after provider effect` |
| BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0320-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0320-R03-AC-001: Connection loss, malformed proxy response and process death` |
| BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0346-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0346-R01-AC-001: A stored number or email does not establish directory membership` |
| BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0451-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0451-AC-001: Change recipient preference/relationship after message acceptance` |
| BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0452-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0452-R02-AC-001: Send a health/debt message to lock-screen push and timeout an SMS` |
| BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-PROVIDER-CHANNEL-001` | `BP-BLUEPRINT-0478-R04-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0478-R04-AC-001: Crash after message acceptance before provider dispatch` |
| BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-COMMS-READ-ACK-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-READ-ACK-AC-001: Caller identity, message/audience, duplicate/offline ack` |
| BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0060-R01-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0060-R01-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0287-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0287-R02-AC-001: Provider accepted, push wake and authenticated read generate three` |
| BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-READ-ACK-001` | `BP-BLUEPRINT-0478-R05-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0478-R05-AC-001: Crash after message acceptance before provider dispatch` |
| BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-RECIPIENT-LINK-001` | `BP-COMMS-RECIPIENT-LINK-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-RECIPIENT-LINK-AC-001: A stored address or guardian/payer link cannot silently subscribe` |
| BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-COMMS-REPORT-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-REPORT-AC-001: Evidence minimum, reporter safety, restricted reviewer scope` |
| BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0060-R03-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0060-R03-AC-001: Provider acceptance without user ack cannot mark read` |
| BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0296-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0296-R02-AC-001: An abusive report is not a finding` |
| BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-REPORT-001` | `BP-BLUEPRINT-0479-R02-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-BLUEPRINT-0479-R02-AC-001: Mark a message high priority and attempt emergency broadcast` |
| BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-SMS-DISCLOSURE-001` | `BP-COMMS-SMS-DISCLOSURE-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-SMS-DISCLOSURE-AC-001: Unicode segmentation and encoding tests retain the approved` |
| BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-TELEMETRY-BOUNDARY-001` | `BP-COMMS-TELEMETRY-BOUNDARY-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-TELEMETRY-BOUNDARY-AC-001: Non-response, sentiment and link opening cannot create a learner` |
| BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VERIFICATION-001` | `BP-COMMS-VERIFICATION-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-VERIFICATION-AC-001: Mutation cases must catch forged audience, changed custody` |
| BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-VOICE-CONTACT-001` | `BP-COMMS-VOICE-CONTACT-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-VOICE-CONTACT-AC-001: A revoked guardian relationship cannot reveal a phone number` |
| BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch | PRODUCT-D5-BPA-COMMUNICATION-MODERATION | `BP-COMMS-WHATSAPP-CUSTODY-001` | `BP-COMMS-WHATSAPP-CUSTODY-AC-001` | `JEST-CASE backend/src/common/graph-communication-moderation-acceptance.spec.ts::communication moderation acceptance BP-COMMS-WHATSAPP-CUSTODY-AC-001: An ordinary staff account and unofficial group cannot dispatch` |

---

## Agent implementation request

Copy when asking Cursor or Claude Code to implement this feature (`@` this file):

```text
Implement Feature 09 from @features/feature-09-communication-moderation.md on branch `feature/09-communication-moderation`.

Graph tasks in order: PRODUCT-D2-BPA-COMMUNICATION-MODERATION (non-activating helpers: message and delivery state machines, moderation step/capability catalogue, preview allowlists, channel-admission input), D3 (server primitives in backend/src/communication, messages, notifications), D4 (joined journeys through controllers and portal screens), D5 (acceptance, fault injection, callback ordering, mutation proofs). Author or re-point each anchor of @features/anchors/BPA-COMMUNICATION-MODERATION.json in its declared file; new files are listed in the Test Coverage Map. There are 54 acceptance criteria x 5 tasks = 270 anchors; several Blueprint-derived criteria share wording, so share fixtures but keep one named test per (requirement, AC).
Layer order: migrations (RLS with WITH CHECK, indexes, restore path) -> Prisma -> DTOs with class-validator and Swagger -> services with tenant + school + relationship + purpose predicates -> controllers (capability guards, idempotency, throttler, provider-callback signature guard) -> swagger export -> generated TS and Dart clients -> portal (MUI) -> tests.
Do not authorize by role; do not map read to delivered; do not persist or log recipient contact values; do not resend after an indeterminate result; recheck every mutable gate before an effect; retire the role matrix and @SkipRoles message route at enablement. Respect god-file caps (service <= 200 lines, controller <= 150, portal src <= 300). Run the canonical backend verification and prove each guard by mutation. Do not implement behavior not in this spec.
```

**Reference updates for this feature:** `docs/architecture/RBAC.md` (communication and moderation capabilities), `docs/architecture/ROUTE_CLASSIFICATION.md`, `docs/architecture/specs/API_DESIGN_SPEC.md` (messaging and sync), `docs/api/WEBHOOKS.md` (provider callbacks), `backend/openapi.json`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-COMMUNICATION-MODERATION.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-COMMUNICATION-MODERATION`: `backend/src/communication/communication-moderation.controller.ts`, `backend/src/communication/communication-moderation.helper.ts`, `backend/src/communication/dto/communication-moderation.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] the delivery state machine test proves provider accepted, push wake and authenticated read are distinct and that no callback ordering can set read
- [ ] a role-matrix retirement test proves no communication operation is authorized by role label alone
- [ ] previews of sensitive fixtures omit debt, absence reason, health and conduct in SMS, email and push
- [ ] the moderation capability matrix shows 100% of cross-capability shortcuts denied
- [ ] emergency workflow fixtures (false alert, absent confirmer, unreachable recipient) follow documented paths and the manual fallback is rehearsed
- [ ] the OPEN write-path reconciliation recorded in Blueprint Reconciliation (C10) is closed by the engineering lead before D3 starts, or the affected anchors stay labelled as placement in declared files

---

## Out of Scope

- Durable audit, jobs, files, announcement and message edit/retract durability primitives: [Feature 15 — Durable Process](feature-15-durable-process.md).
- Guardian, payer and pickup relationship issuance and revocation: [Feature 21 — Identity Relationships](feature-21-identity-relationships.md).
- Capability and grant issuance: [Feature 30 — Principal Capabilities](feature-30-principal-capabilities.md).
- Provider contracts, webhooks and money messages: [Feature 75 — Provider Money, Messages, Identity](feature-75-provider-money-messages-identity.md), [Feature 76 — Provider Webhook Delivery](feature-76-provider-webhook-delivery.md), [Feature 73 — Provider Custody](feature-73-provider-custody.md).
- Counseling referral and safeguarding disclosure rules: [Feature 10 — Counseling](feature-10-counseling.md).
- Employment safeguarding reports about staff: [Feature 16 — Employment Protected Decisions](feature-16-employment-protected-decisions.md).
- Locale, language and country profile policy values: [Feature 11 — Country Profiles](feature-11-country-profiles.md), [Feature 24 — Locale Policy](feature-24-locale-policy.md).
- Native (Flutter) message screens, push registration and offline queues: [Feature 25 — Native Offline Journeys](feature-25-native-offline-journeys.md), [Feature 27 — Offline Boundaries](feature-27-offline-boundaries.md).
- Event feed reads and push wake mechanics beyond what moderation needs (event feed screens).
- Payment reminders and fee notices (finance features) and report-card issuance.
- Product analytics and session replay (kept off).

---

## Release Status

| Row | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|-----|----------------------------------|-------|
| `BP-COMMS-PROVIDER-CHANNEL-001`, `BP-COMMS-READ-ACK-001`, `BP-COMMS-PREFERENCE-001`, `BP-COMMS-BLOCK-001`, `BP-COMMS-REPORT-001`, `BP-COMMS-EMERGENCY-001` | **Disabled and absent (list C)** | LB-07-COMMS: communication, emergency and paid channels stay off; absent from the artifact (LB-06-F15). |
| `BP-COMMS-MODERATE/TRIAGE/RESTRICT/APPEAL/RESTORE-001`, `BP-COMMS-EVIDENCE-PRESERVE-001`, `BP-COMMS-RECIPIENT-LINK-001` | Disabled and absent (full-scope proposal rows) | No guardian or learner users in the cohort (LB-04). |
| `BP-COMMS-EMAIL/SMS-DISCLOSURE`, `LOCALIZATION`, `TELEMETRY-BOUNDARY`, `VERIFICATION`, `VOICE-CONTACT`, `WHATSAPP-CUSTODY` and `BP-COMMS-MESSAGE-LIFECYCLE-001` | Full-scope proposal controls (`FULL_SCOPE_PROPOSAL_UNAPPROVED`); not in list A, B or C and not named in the profile's referenced-controls list; nothing is enabled | Transactional invitation/recovery email (OWNER-PROVIDER-001) is the only email in V1 and is not a communication product. |
| Waiting on owner decisions | LB-07-COMMS follow-up for a communication profile, OWNER-PROVIDER-001 (per-country providers), LB-08 (consent basis, moderation policy, retention), emergency authority and legal basis | |
| Post-launch | Per-channel profile increments; emergency workflow last | Each channel needs its own provider, legal, privacy, accessibility, cost and outcome evidence. |

**Activation blockers from the register (generated).** 21 of the 21 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature: **only for the scope the release profile enables**; every other row ends at `VERIFIED` or `FIXED-NOT-LIVE` with a named owner action, and nothing below manufactures approval, deployment or production evidence.

### 1. Specification integrity

**Evidence that this spec is the correct, current, complete-enough expression of the intended outcome** (read on 2026-10-09 from the working copy):

- PRODUCT_SPEC rows for the 21 requirements and 54 acceptance criteria, the register parents (`BP-COMMS-GOV-001`, `BP-COMMS-DELIVERY-001`, `BP-COMMS-CONVERSATION-001`) and FIRST_SCHOOL_PORTAL_V1 list B/C rows were read.
- BLUEPRINT.md chapter 10 (2233 to 2376), 12.6 to 12.7, 16.4, 17.7 and 40 reconciled candidates (BP-CAND-0046, 0060, 0130, 0133, 0188, 0197, 0199, 0203, 0255, 0267, 0281 to 0302, 0320, 0346, 0347, 0349, 0451, 0452, 0478, 0479, 0501, 0710 among them) were read.
- Owner decisions LB-07-COMMS, OWNER-PROVIDER-001, LB-04, LB-06-F15, LB-08 and OWNER-EXPORT-001 were read; none enables a communication channel in the first profile.
- Observed implementation: communication, messages and notifications modules (role-matrix send guard, `@SkipRoles` message route, `read_at` mapped to delivered, SMS aggregator coupling) and the portal communication pages were inspected as inventory only.
- Trace completeness: 21 PRODUCT_SPEC requirements, 54 acceptance criteria and 40 reviewed Blueprint candidates are all reachable from a story, a functional requirement, a Gherkin scenario and five anchor rows (the checker `features/check_specs.py` verifies ids, anchors and write-path membership).
- Status honesty: `canonical_blueprint_admission` is false for every requirement decision and `independent_review` is null in `BLUEPRINT_RECONCILIATION.json`, so this spec is `Draft`; it does not approve the requirements it traces.

**Falsifiers** (evidence that would prove this specification wrong, each with the action it triggers)

- If a school's safeguarding policy requires class teachers to triage reports, the "teacher is not automatically a moderator" rule needs a grant-based exception, which is an owner/counsel decision.
- If a real provider cannot supply delivery receipts for a channel, the Delivered state must be omitted for that channel; the state model must not invent it.
- If emergency rehearsals show the app cannot meet the stop-condition time in a school with poor connectivity, the manual fallback becomes primary and the in-app emergency path stays disabled.
- If counsel states a jurisdiction forbids the planned evidence retention or reporter-identity handling, FR text on holds and minimized identity changes.
- If mutation of the effect-time relationship recheck does not fail any anchor, the dispatch recheck requirement is untested and the anchor set is incomplete.
- Any contradiction row marked OPEN in Blueprint Reconciliation that is resolved against this text returns the work to the earliest affected phase (specification) before any anchor is made green.

### 2. Implementation conformance

Requirement to recovery chain (decision ids from `BLUEPRINT_REQUIREMENT_DECISIONS.json`; signals and recovery controls from the source scenarios in `PRODUCT_DEVELOPMENT_PLAN.md`):

| Requirement | ACs | Decision | Implementation boundary (D3/D4) | Independent evidence (D5 anchor file) | Production signal | Recovery control |
|-------------|-----|----------|----------------------------------|----------------------------------------|-------------------|------------------|
| `BP-COMMS-BLOCK-001` | 5 | `DECISION::BP-COMMS-BLOCK-001` | `backend/src/messages/conversation-participants.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-EMAIL-DISCLOSURE-001` | 1 | `DECISION::BP-COMMS-EMAIL-DISCLOSURE-001` | `backend/src/communication/email/email.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Detect prohibited preview fields and unauthorized reads | Stop unsafe delivery and supersede compromised document access |
| `BP-COMMS-EMERGENCY-001` | 6 | `DECISION::BP-COMMS-EMERGENCY-001` | `backend/src/communication/comm-send-permission.guard.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Detect unadmitted channel dispatch; Track overdue moderation/appeal and unauthorized evidence access | Cancel only unsent work and preserve actual provider-effect reconciliation; Reassign to an independent authorized moderator |
| `BP-COMMS-EVIDENCE-PRESERVE-001` | 1 | `DECISION::BP-COMMS-EVIDENCE-PRESERVE-001` | `backend/src/messages/messages-send.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-LOCALIZATION-001` | 1 | `DECISION::BP-COMMS-LOCALIZATION-001` | `backend/src/communication/email/email-templates.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Track missing translation and unsafe fallback | Suspend affected templates and use the reviewed alternative |
| `BP-COMMS-MESSAGE-LIFECYCLE-001` | 1 | `DECISION::BP-COMMS-MESSAGE-LIFECYCLE-001` | `backend/src/messages/messages-edge-contracts.spec.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-MODERATE-001` | 1 | `DECISION::BP-COMMS-MODERATE-001` | `backend/src/communication/communication-approvals.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-MODERATION-APPEAL-001` | 1 | `DECISION::BP-COMMS-MODERATION-APPEAL-001` | `backend/src/communication/communication-approval-scope.helper.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-MODERATION-RESTORE-001` | 1 | `DECISION::BP-COMMS-MODERATION-RESTORE-001` | `backend/src/communication/communication-actor-scope.helper.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-MODERATION-RESTRICT-001` | 1 | `DECISION::BP-COMMS-MODERATION-RESTRICT-001` | `backend/src/communication/comm-send-governance.helper.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-MODERATION-TRIAGE-001` | 1 | `DECISION::BP-COMMS-MODERATION-TRIAGE-001` | `backend/src/communication/comm-admin.access.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-PREFERENCE-001` | 5 | `DECISION::BP-COMMS-PREFERENCE-001` | `backend/src/notifications/notification-preferences.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Track effect-time exclusions by safe reason; Measure preference conflicts and suppressed effects | Cancel unsent recipient work and keep already-sent outcome reconciliation; Request explicit preference repair and retain mandatory-purpose evidence separately |
| `BP-COMMS-PROVIDER-CHANNEL-001` | 15 | `DECISION::BP-COMMS-PROVIDER-CHANNEL-001` | `backend/src/communication/communication-delivery.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; grant-notification backlog | Reconcile channel outcome and preserve abuse evidence; Retry permitted notification without reissuing grant |
| `BP-COMMS-READ-ACK-001` | 4 | `DECISION::BP-COMMS-READ-ACK-001` | `backend/src/messages/messages-inbox-query.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-RECIPIENT-LINK-001` | 1 | `DECISION::BP-COMMS-RECIPIENT-LINK-001` | `backend/src/communication/communication-recipient-attach.helper.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | purpose/relationship denial; wrong-purpose/expired-assignment access | Quarantine stale projections and correct disputed relation; Narrow scope and preserve history |
| `BP-COMMS-REPORT-001` | 4 | `DECISION::BP-COMMS-REPORT-001` | `backend/src/messages/messages.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | contradictory delivery/ack states; Track sanitizer rejection and unexplained version changes | Reconcile channel outcome and preserve abuse evidence; Quarantine unsafe content and restore an authorized prior projection |
| `BP-COMMS-SMS-DISCLOSURE-001` | 1 | `DECISION::BP-COMMS-SMS-DISCLOSURE-001` | `backend/src/communication/sms/sms.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Record redacted template rejection and segment-cost overflow | Retain the safe draft for approved template correction |
| `BP-COMMS-TELEMETRY-BOUNDARY-001` | 1 | `DECISION::BP-COMMS-TELEMETRY-BOUNDARY-001` | `backend/src/notifications/notifications-system.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Detect forbidden tracking fields or output dependencies | Remove the collector and quarantine affected derived data |
| `BP-COMMS-VERIFICATION-001` | 1 | `DECISION::BP-COMMS-VERIFICATION-001` | `backend/src/communication/communication-current-coverage-closure.spec.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Expose missing/stale channel cases and queue/cost anomalies | Withhold dependent completion and run invalidated evidence only |
| `BP-COMMS-VOICE-CONTACT-001` | 1 | `DECISION::BP-COMMS-VOICE-CONTACT-001` | `backend/src/communication/communication-actor-scope.helper.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Observe denied number disclosure | Refresh the relationship or use authorized human support without exposing contact data |
| `BP-COMMS-WHATSAPP-CUSTODY-001` | 1 | `DECISION::BP-COMMS-WHATSAPP-CUSTODY-001` | `backend/src/communication/communication-settings.service.ts` | `backend/src/common/graph-communication-moderation-acceptance.spec.ts` | Monitor unapproved account binding attempts | Disable that route and move to an admitted communication path |

**Detect, contain, reverse if wrong**

- **Detect**: `comm_indeterminate_age_seconds`, `comm_provider_callback_rejected_total`, `comm_outbox_oldest_age_seconds`, `moderation_conflict_blocked_total`, emergency open-time, cost spike per channel.
- **Contain**: per-channel and per-operation profile flags; per-provider disable honored before effect; emergency disable (`BP-RELEASE-RECOVERY-001`); relationship revocation and opt-out suppress queued sends at effect time.
- **Reverse**: roll back to the prior compatible artifact; additive tables remain; indeterminate operations reconcile by authenticated status; a wrong broadcast is followed by a correction message through the same audience contract; evidence holds are never released by rollback.
- Mutation proof per guard (revert, watch the anchor fail, restore, watch it pass) is recorded in the round entry of `scripts/masterpiece/state.json` with its `spec_clauses`; a superset check never clears an adverse module on its own.
- Convergence follows the workflow: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H: ledger integrity, a current Tier A receipt bound to H, and zero open critical-category hypotheses. Repeat counts and zero-finding sweeps are not stopping conditions; learning may change this contract only before the frozen zero anchor.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2 helpers, D3 primitives, D4 journeys merged with declared files; migrations applied to staging; role matrix and `read_at` mapping retired in the contract step. |
| VERIFIED | All 270 anchors green on the exact tree through the canonical backend battery; state-machine and callback-ordering suites pass; mutation proofs recorded. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H with no finding in communication, messages and notifications code. |
| RELEASE-READY | For a communication profile only: provider contracts and sandbox isolation, counsel consent basis, moderation policy and emergency authority named, signed profile listing the admitted operations, accessibility evidence for each enabled language. Not achievable under FIRST_SCHOOL_PORTAL_V1. |
| PRODUCTION-COMPLETE | Deployed under a communication profile; send, delivery-state, moderation and emergency journeys healthy through an observation window of at least 28 days from that profile's activation (the OWNER-OPS-001 convention) with zero read states set without acknowledgement, zero blind resends and every `PENDING` cell of FR-026 settled; outbox age, indeterminate age and cost signals owned by the on-call role. Not applicable to the first profile. |

**Owned follow-ups (nothing is `FIXED-NOT-LIVE` without a named owner action)**

- Owner/counsel: moderation policy, safeguarding reporting duties, retention and consent basis per country (LB-08).
- Owner: select channels and providers for the first communication profile and sign provider agreements (OWNER-PROVIDER-001 follow-up); no SMS, WhatsApp or push provider exists in V1.
- School leadership and counsel: name emergency authorities, alternates, templates and legal basis before any emergency profile.
- Product owner: schedule the communication profile after FIRST_SCHOOL_PORTAL_V1; until then no communication success path is claimed.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## Recipient links and audience conversations (PROVISIONAL, b0101)

```gherkin
Scenario: A link names only a live, undisputed guardian of that learner
  Given a guardian of the tenant with no such link to the learner
  When a dispatcher names them in a recipient link
  Then it is refused

Scenario: Recipient links are read and changed only by the stored grant
  Given a person holding a role label and no communication.dispatch grant at the school
  When they read, list or change recipient links of that school
  Then it is refused

Scenario: A change states its reason
  When a link is disputed, narrowed or revoked without a reason
  Then it is refused

Scenario: The audience form lists its own conversations
  When a drafter lists conversations for a draft
  Then each row is an id, a title and a member count of a conversation they are in
```

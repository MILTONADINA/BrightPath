# Feature: Identity, Principal Binding, Invitations and Learner Relationships

**Feature ID:** 21
**BrightPath feature:** BPA-IDENTITY-RELATIONSHIPS
**Branch pattern:** `feature/21-identity-relationships`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Keep the provider subject, the BrightPath principal, tenant and school memberships, account status and every learner relationship (guardian, payer, sponsor, pickup, emergency contact) as separate, proof-bound, effective-dated records, so that no shared contact, invitation or role label can create, merge or widen authority, and every change is revocable and visible immediately at the backend.
**Graph tasks:** PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS (spec) · PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-30](feature-30-principal-capabilities.md) `PRODUCT-D3-BPA-PRINCIPAL-CAPABILITIES` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 30, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): Platform prerequisites ADR-005 (web session BFF), ADR-006 (school authorization scope), ADR-007 (release authority), BP-IDENTITY-AUTHN-001, BP-IDENTITY-SESSION-001 and BP-LEARNER-RELATIONSHIP-001 (parent rows), BP-AUDIT-ATOMICITY-001 and BP-REVOCATION-001. This is a root feature for [Feature 17 — Employment relationships](feature-17-employment-relationships.md), [Feature 20 — ICT support](feature-20-ict-support.md), [Feature 22 — Learner membership](feature-22-learner-membership.md), [Feature 23 — Library](feature-23-library.md) and [Feature 24 — Locale and jurisdiction policy](feature-24-locale-policy.md), which all depend on it.
**Related:** PRODUCT_SPEC requirements BP-PRINCIPAL-BIND-001, BP-INVITATION-ISSUE-001, BP-INVITATION-ACCEPT-001, BP-ACCOUNT-CONTACT-001, BP-ACCOUNT-STATUS-001, BP-ACCOUNT-MULTITENANT-001, BP-ACCOUNT-AGE-TRANSITION-001, BP-GUARDIAN-LINK-001, BP-PAYER-LINK-001, BP-SPONSOR-LINK-001, BP-PICKUP-LINK-001, BP-EMERGENCY-CONTACT-LINK-001 (24 candidates, BP-CAND-0041 to 0124, 0130, 0203, 0218, 0253, 0349, 0361, 0467, 0469); BLUEPRINT.md 2.3, 3.1, 4.1 to 4.6, 7.2, 7.3, 8.1, 13.3, 17.2; ADR-005, ADR-006, ADR-007; owner packets OWNER-IDENTITY-001, OWNER-INVITE-001, OWNER-GRANT-001, OWNER-PROVIDER-001, LB-04, LB-08.

---

## User Stories

### US-21.1: Bind one verified provider subject to one principal through an authorized ceremony
**As a** invited staff member or tenant owner  
**I want to** bind my verified provider identity to exactly one BrightPath principal through an authorized ceremony  
**So that** shared contact details, caller-supplied identities, concurrent binds, subject reuse and cross-tenant swaps can never create or hijack a principal

**Priority:** P1  
**Independent test:** Present a verified email equal to another principal's contact with a different provider subject: explicit linking proof and conflict review are required, never a merge. Race two binds for one subject: one principal results.  
**Owned requirements:** BP-PRINCIPAL-BIND-001  
**Acceptance scenarios:** see US-21.1 under Acceptance Criteria

### US-21.2: Issue a hashed, scoped invitation within the inviter's current ceiling
**As a** school administrator  
**I want to** invite a staff member into a grant I am allowed to issue  
**So that** duplicate contacts, concurrent issues, privilege escalation, separation-of-duty conflicts, quota and delivery failure never create an active account or grant, and never reveal whether another identity exists

**Priority:** P1  
**Independent test:** Issue an invitation above the inviter's ceiling or into a sibling school: rejected before any notification. Issue twice concurrently: one pending invitation. A delivery failure creates no account.  
**Owned requirements:** BP-INVITATION-ISSUE-001  
**Acceptance scenarios:** see US-21.2 under Acceptance Criteria

### US-21.3: Accept an invitation once, atomically
**As a** invited person  
**I want to** accept my invitation through an enabled identity ceremony  
**So that** expiry, revocation, replay, wrong browser, subject or tenant, concurrent acceptance and a narrowed inviter produce one generic refusal or one principal and grant, never both and never a widened grant

**Priority:** P1  
**Independent test:** Race acceptance against revocation and inviter narrowing: exactly one scoped grant or one generic refusal; replay the link under another identity: nothing is created.  
**Owned requirements:** BP-INVITATION-ACCEPT-001  
**Acceptance scenarios:** see US-21.3 under Acceptance Criteria

### US-21.4: Change a login or notice contact only with proof of old and new authority
**As a** account holder  
**I want to** change my login or notice contact with risk-appropriate proof  
**So that** reused contacts, lost old channels, disputed changes, provider lag and lost responses can never enumerate, hijack or leave contradictory account and notification state

**Priority:** P3  
**Independent test:** Change a contact with a reused number and a lost old channel: refused or routed to recovery with neutral wording; a lost response retries to one state.  
**Owned requirements:** BP-ACCOUNT-CONTACT-001  
**Acceptance scenarios:** see US-21.4 under Acceptance Criteria

### US-21.5: Apply explicit account status transitions
**As a** school administrator or platform operator  
**I want to** move an account between pending, active, restricted, compromised, suspended and closed under a proven edge  
**So that** every allowed and forbidden edge, session and device effect, notice and appeal, staff exit, reactivation and retained-history outcome is independently provable

**Priority:** P3  
**Independent test:** Suspend an account with live web and native sessions: the next protected action observes the revocation scope; history is retained; a forbidden edge is refused.  
**Owned requirements:** BP-ACCOUNT-STATUS-001  
**Acceptance scenarios:** see US-21.5 under Acceptance Criteria

### US-21.6: Select or switch only among live tenant and school memberships
**As a** multi-school staff member  
**I want to** select or switch tenant and school context from my current server-authorized memberships  
**So that** switching revalidates grants and repartitions caches, queues, cursors and navigation before anything from the other context renders or sends

**Priority:** P3  
**Independent test:** Remove one membership between selection and request: that tenant is denied and unrelated memberships are preserved. Switch while requests are in flight: prior responses never render in the new partition.  
**Owned requirements:** BP-ACCOUNT-MULTITENANT-001  
**Acceptance scenarios:** see US-21.6 under Acceptance Criteria

### US-21.7: Transition a learner from minor to adult authority at an effective time
**As a** school administrator and learner  
**I want to** move a learner from guardian-mediated to adult authority at the jurisdiction-approved time  
**So that** disputed age, custody restrictions, existing consents and relationships, notice, data access and correction preserve lawful history without silently keeping or removing guardian authority

**Priority:** P3  
**Independent test:** Apply the transition at its effective time: guardian authority ends or narrows only as policy states, history is retained and a disputed age holds the transition.  
**Owned requirements:** BP-ACCOUNT-AGE-TRANSITION-001  
**Acceptance scenarios:** see US-21.7 under Acceptance Criteria

#### P3-34 PROVISIONAL guardian transition table (US-21.5, US-21.7, FR-013, FR-016)

CTO ruling 2026-12-31, PROVISIONAL (owner confirms before main). Guardian
authority of one person over one learner in one school; never the account, another
learner or another person's link. Pending registration, no release admission.
"Reviewer" is a current staff member holding the school's stored `guardian_review`
grant who is neither the guardian nor the learner of that link.

PROVISIONAL clarification: that nomination, staff membership and the learner's
current school apply equally to stored answers, with or without a request key.
A refusal proven to precede the first write frees the key. The administrator
linking a guardian must find a link to a current learner at that school or,
separately, establish that the guardian has no links at all.

| Case | Action | Who | Result |
| --- | --- | --- | --- |
| none or proposed | hold, with reason and evidence | one reviewer | held: access stops on the next request |
| none or held | propose ending | one reviewer | waiting for a second person; a proposal alone takes nothing away |
| proposal open | withdraw | its author | proposal gone; hold stays |
| proposal open | reject | another reviewer | proposal gone; hold stays |
| proposal open | confirm ending | a reviewer who neither held nor proposed | ended, for good |
| held | lift | a reviewer who neither held nor proposed | access as before, never wider |

A hold moves the link (`student_guardians`, the account link and the open
relationship records of the pair) out of every place that grants access into an
append-only copy, and the database refuses to create it again while held or ended.
It never expires and never restores by itself; after 7 days without a decision the
list marks it overdue. Legacy links are held, ended and lifted like the others. A
party that cannot be identified (no name or no record) can be held, never lifted.
Ending, narrowing pickup or custody, or deleting a linked guardian by one person is
refused with a sentence that names Guardian reviews. The held guardian is told only
that access is paused. No inferred age, global suspension or automatic
restoration; adult conversion stays unavailable until LB-08.
A hold also revokes the pair's live pickup (handover) authorities; because a
revocation cannot be undone, a lift issues them again with the same end date.
The person is recognised when the check runs, by the party of the case and the
account it has then or had at the hold, or by a verified e-mail or phone of that
account on a new record. While held or ended: the guardian record cannot be
deleted, no link, account link, relationship or pickup authority can be created or
reopened for the pair, and another held or ended case of the same person and
learner blocks a lift. A new person added to the learner after the hold, whom the
system cannot recognise, is flagged on the case. Decisions and writers lock the
learner first.

Sending: from the hold on, nothing about that learner is sent to the held
person. A queued message is suppressed at its send step with reason
`GUARDIAN_ACCESS_PAUSED`; an address typed free on the learner that is theirs is
struck from fee reminders and report cards; a queued announcement naming no
learner is dropped, with an audit row, for a held person left with no other linked
learner. A write the database fence refuses answers 409 with the sentence that
points to Guardian reviews.

Check the actual recipients after the last database step before provider
delivery and audit late suppression. A queued dispatch claim and the final
hold check are ordered together against holds; only a live claimant can
record withholding, in the same transaction as the failure.

Pickup (CTO ruling on the 20ae7ef394 findings, PROVISIONAL): a hold also
suspends the person's boarding pickup authorisations, and the handover itself
refuses a held person at the moment of the handover. Pickup authorities of the
learner that name no account (a name only, a card number, a phone reference) are
suspended with the hold although they may belong to someone else; the case lists
them; a lift gives back exactly those the hold suspended, and none that another
held or ended case of the learner also records. After a confirmed ending they stay
suspended and the school issues new ones. A free-text address that equals
(e-mail without case or spaces; phone by its last nine digits) a contact of a
held or ended person is dropped, and the drop is written to the audit log.

A lift restores only what the hold itself suspended and nobody decided about
since: a revocation or dispute made during the hold is kept beside the held row
with its audit row, and an authority whose end date passed stays ended. While a
held or ended case exists for the learner, a new or reactivated pickup authority
that names no account starts suspended, staff see why without any person being
named, the handover refuses it, and a guardian reviewer other than the holder
releases it. Records held together are lifted only with every one of them at the
version the reviewer saw and without its own open proposal; otherwise the lift is
refused and names it.

Same person, second record: guardian records linked to the learner with the same
phone or e-mail are offered to the person who holds, ticked, and held in the same
act unless unticked. Each has its own case; lifting one of the group lifts the
group. An unticked record stays linked and is named on the case.

Clause (table decisions): every table that names a person and a learner is
reached by the hold or listed with the reason it is not, in
`backend/src/identity/guardian-hold-tables.ts`; a repo-contract test holds that
list against the migrated schema, so a new table without a decision fails.

Data already on a phone cannot be recalled. The app keeps no guardian's learner
in its offline store (the sync pull omits the learner roster for guardians) and
reads the linked learners live, so the learner is gone at the next refresh.

Boundaries (PROVISIONAL): data already synced or delivered cannot be recalled.
Pending effects, however old, are checked at dispatch. A school message with
ambiguous learner scope is suppressed rather than risking disclosure.

P3-34 reviewer safeguards (PROVISIONAL): require current session proof before
reading, deciding or replaying. Responsibility follows the learner; transfer
lapses proposals, never holds. Prior holders and proposers remain disqualified
from restoring access even after withdrawal. A shared suspension cannot be
released through just one case. An ending permanently retires prior cards.

| Door | Acceptance test in guardian-review.spec.ts |
| --- | --- |
| Reviewer list, hold, replay, lift | H4 requires session proof before review and replay |
| Transfer and former-school decisions | H1 responsibility follows the learner |
| Withdrawal and lift | H4 withdrawal preserves proposer history |
| Shared pickup release and restoration | H2 grouped cards require all cases |
| Boarding and custody | H1 the handover itself refuses a held person |
| Concurrent hold and pickup | review 2: every decision locks the learner before the case |
| Transport collection | H3 locked transport rejects an unbound UUID and a held person |
| Authority periods | M1 restores distinct unexpired pickup periods |
| Link creation and import | H5 refuses a second account with a local phone spelling |
| Account link | review 3: an account linked after the hold is held too |
| Contact change and reminder addresses | H5 contact edits cannot reopen access or erase held addresses |
| Message, history, search, preview and count | H7 blocks the compatibility conversation route after hold |
| Administrator link writer | M2 only a stored administrator can create the link |
| Direct database writers | guardian-hold-tables.repo-contract.spec.ts: AC2 every writer crosses an enabled database trigger calling the person bar |
| Email and SMS | job-drain.cov.spec.ts: H6 permanently refuses a barred recipient before dispatch |
| In-app and push | push-channel-admission.NOT_PROVEN.spec.ts: H6 a held recipient gets neither in-app content nor push |

1. AC1: From the menu a reviewer picks a pair by name and holds it at once; a held
   guardian reads nothing about that learner on the next request. No typed ids.
2. AC2: Reject absent or foreign school or tenant grants, support sessions, stale
   versions, parties of the link, and unlisted edges. Replaying an intent appends
   nothing.
3. AC3: The holder cannot lift or confirm; the proposer cannot confirm or reject.
4. AC4: Lifting restores exactly the held rows; ending restores nothing, and no
   writer can re-create a held or ended link.
5. AC5: Legacy links can be held, ended and lifted.
6. AC6: No route ends or narrows a guardian link by one person.
7. AC7: The held guardian sees "access paused" without reason or evidence.
8. AC8: A guardian named by a case or held copy cannot be deleted; a later account,
   a second record, a verified contact or a pickup authority does not get the
   person back in; a stranger added afterwards is flagged.
9. AC9: No sender delivers about the learner to the held person, and a fenced
   write is a 409 pointing to Guardian reviews.
10. AC10: After a hold the person cannot collect the learner: no boarding or
    transport authority of theirs is live or can be created, and binding their
    account to another record does not bring them back.
11. AC11: A legacy account link alone can be picked, held and lifted.
12. AC12: Same-contact records are held together unless unticked.
13. AC13: Every table naming a person and a learner has a stated decision.

### US-21.8: Establish, narrow, dispute and end guardian relationships per learner and purpose
**As a** school administrator  
**I want to** establish a guardian relationship for a learner and a purpose after identity, consent, custody and dispute checks  
**So that** identity, authority, custody disputes, effective time and sibling learners each gate every projection and action independently, and disputed history is preserved

**Priority:** P2  
**Independent test:** Revoke one relationship among siblings: only that learner's projections deny; a forged child list containing a sibling-school learner returns only currently allowed learners.  
**Owned requirements:** BP-GUARDIAN-LINK-001  
**Acceptance scenarios:** see US-21.8 under Acceptance Criteria

### US-21.9: Keep payer and sponsor purposes independent of guardian authority
**As a** finance preparer and sponsor  
**I want to** establish a payer or sponsor purpose limited to delegated obligations  
**So that** a payer or sponsor sees and settles only delegated obligations and ending the purpose changes neither guardian authority nor settled history, and a sponsorship proof exposes no grades or family circumstances

**Priority:** P2  
**Independent test:** End a payer link: guardian access and settled financial history are unchanged; a payer requests pickup or clinical data: denied; a missing currency or duplicate link yields a visible per-item refusal.  
**Owned requirements:** BP-PAYER-LINK-001, BP-SPONSOR-LINK-001  
**Acceptance scenarios:** see US-21.9 under Acceptance Criteria

### US-21.10: Pickup and emergency-contact relationships grant only their own minimum purpose
**As a** school administrator and safeguarding lead  
**I want to** establish, dispute, narrow or revoke pickup and emergency-contact relationships under custody and safeguarding policy  
**So that** a payer or guardian role never authorizes pickup by itself, emergency contacts see only the minimum incident projection, and each revokes independently

**Priority:** P2  
**Independent test:** Revoke pickup while payer scope stays: pickup denies, financial access is unchanged; an emergency contact reads only the incident contact projection and no grade, health, payer or pickup data.  
**Owned requirements:** BP-PICKUP-LINK-001, BP-EMERGENCY-CONTACT-LINK-001  
**Acceptance scenarios:** see US-21.10 under Acceptance Criteria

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
- **FR-009** (BP-CAND-0077): Every protected request MUST resolve the live chain canonical principal -> selected authorized tenant membership -> exact group/leaf school and resource/purpose -> live role/relationship capability -> release profile and entitlement -> query/effect (BLUEPRINT.md 3.1); a host name, header, body, query, token role or tenant claim, route visibility or cached state can never create membership or scope.
  - *No role is not staff (FR-009.a, 2026-12-23, PROVISIONAL: CTO ruling 2026-12-23, owner confirms before main).* A guard that narrows a learner or guardian by role label (the learner-record link guard and the closed learner grade channel) MUST refuse a principal who has no role, unless the principal is a current staff member by the FR-072 rule of feature 30 at the school of every learner the request names, or, when it names none, at a school of the tenant. Label holders are unchanged. *Verified by:* `backend/src/common/guards/zero-role-fail-closed.FR-009.spec.ts`.
  - *No role is not staff below the guards (FR-009.b, 2026-12-23, PROVISIONAL: CTO ruling 2026-12-23, owner confirms before main; ledger BM-150).* The same holds for every service and controller check: the parent and child check, per-student institution records and their admissions status, payment and payer scoping, file ownership and training logbooks MUST treat a principal with no role as not staff. A check that cannot see whether the session is impersonated restricts and never admits by the grant store; an impersonated session is never admitted on its subject's membership. Label holders are unchanged. *Verified by:* `backend/src/common/guards/zero-role-service-reads.FR-009.spec.ts`.
- **FR-010** (BP-CAND-0041): Supabase Auth subject, BrightPath person/principal, tenant membership, staff employment/assignment, application role grant and learner relationship are separate records; contact email or phone is mutable, possibly shared or reassigned, and is never an identity key or silent merge key (BLUEPRINT.md 2.3).
- **FR-011** (BP-CAND-0203): Relationship create, accept, dispute, narrow, supersede and revoke are idempotent versioned transitions, and the relationship fact and its audit/outbox record MUST commit atomically, so a partial write cannot grant access without provenance or leave a revocation invisible to delayed or offline work (BLUEPRINT.md 7.3).
- **FR-012** (BP-CAND-0111): A relationship change MUST propagate to every disclosure and replay path (list and detail, grades, attendance, finance, messaging, notifications, documents, exports, downloads and any offline replay) and each path independently denies newly unauthorized access (BP-LEARNER-RELATIONSHIP-AC-001).
- **FR-013** (BP-ACCOUNT-AGE-TRANSITION-001): the system MUST ensure that move a learner from minor/guardian-mediated to the jurisdiction-approved adult authority model at an effective time. Acceptance obligations: [BP-ACCOUNT-AGE-TRANSITION-AC-001] disputed age, custody restrictions, existing consents/relationships, notice, data access and correction preserve lawful history without silently retaining or removing guardian authority. [BP-BLUEPRINT-0048-R04-AC-001] A mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing; retry cannot duplicate people or silently transfer settled history.
- **FR-014** (BP-ACCOUNT-CONTACT-001): the system MUST ensure that change one login/notice contact only after proof of old/new authority and risk-appropriate recovery. Acceptance obligations: [BP-ACCOUNT-CONTACT-AC-001] reused contact, lost old channel, disputed change, provider lag and response loss cannot enumerate, hijack or leave contradictory account/notification state. [BP-BLUEPRINT-0043-R01-AC-001] Accept an invitation with a recycled phone or shared inbox; matching contact alone cannot bind another provider subject or create household access. [BP-BLUEPRINT-0048-R02-AC-001] A mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing; retry cannot duplicate people or silently transfer settled history.
- **FR-015** (BP-ACCOUNT-MULTITENANT-001): the system MUST ensure that select/switch only among a principal's current tenant and leaf-school assignments. Acceptance obligations: [BP-ACCOUNT-MULTITENANT-AC-001] switching revalidates live grants and atomically repartitions/locks caches, queues, cursors and navigation before another scope renders or sends. [BP-BLUEPRINT-0044-R01-AC-001] Remove one membership between selection and request; deny that tenant while preserving unrelated memberships and partitioning local state. [BP-BLUEPRINT-0077-R01-AC-001] Forge host/token role/tenant input while the principal lacks membership: deny before effect despite visible navigation or a previously selected tenant. [BP-BLUEPRINT-0078-R01-AC-001] Switch tenant while requests and queue drain are in flight: rotate/rebind context and prevent prior responses from rendering or sending in the new partition. [BP-BLUEPRINT-0361-R01-AC-001] A multi-school user selects only server-authorized contexts; switching context shows no prior principal data even transiently and role labels cannot choose a broader dashboard scope.
- **FR-016** (BP-ACCOUNT-STATUS-001): the system MUST ensure that apply one explicit pending/active/restricted/compromised/suspended/closed account transition. Acceptance obligations: [BP-ACCOUNT-STATUS-AC-001] every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation and retained-history outcome is independently proven. [BP-BLUEPRINT-0048-R03-AC-001] A mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing; retry cannot duplicate people or silently transfer settled history. [BP-BLUEPRINT-0124-R02-AC-001] Reset password or suspend account while sessions exist on web/native: subsequent protected actions observe the configured revocation scope without deleting unrelated principal history.
- **FR-017** (BP-EMERGENCY-CONTACT-LINK-001): the system MUST ensure that establish, narrow or revoke one purpose-bound emergency contact relationship. Acceptance obligations: [BP-EMERGENCY-CONTACT-LINK-AC-001] An emergency contact can receive only the policy-permitted minimum incident contact projection; it grants no routine grade, health-record, payer or pickup access and revokes independently.
- **FR-018** (BP-GUARDIAN-LINK-001): the system MUST ensure that establish/narrow/end one learner relationship for an approved guardian purpose. Acceptance obligations: [BP-GUARDIAN-LINK-AC-001] identity, consent/authority, custody dispute, effective time and sibling-learner cases independently gate each projection/action and preserve disputed history. [BP-BLUEPRINT-0041-R02-AC-001] Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs; each authority requires its own verified binding. [BP-BLUEPRINT-0046-R01-AC-001] Revoke pickup while preserving payer scope; pickup and sensitive health/grade projections deny independently across sibling learners and effective-time boundaries. [BP-BLUEPRINT-0110-R01-AC-001] Forge a child list containing a sibling-school learner and revoke one real relation: response includes only currently allowed purpose-specific learners. [BP-BLUEPRINT-0111-R01-AC-001] Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay; each independently denies newly unauthorized access. [BP-BLUEPRINT-0130-R01-AC-001] A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny; support access needs its separate time-bound approval and alert. [BP-BLUEPRINT-0203-R01-AC-001] Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains; no partial grant or invisible revocation. [BP-BLUEPRINT-0349-R01-AC-001] Revoked custody removes relevant access despite an old enrollment consent box; rights/deletion preserves lawful immutable history and uses the exact country's approved deadline.
  - *Guardian reads by relationship (FR-018.a, 2026-12-23, PROVISIONAL: CTO ruling 2026-12-23, ledger BM-165, owner confirms before main; feature 96 FR-012 and feature 65 keep guardians out of release 1).* Where the role gate would refuse, a session with a live guardian-purpose relationship for the one learner a request names MUST be admitted on the routes that declare it, and held for that request to the parent restriction every later check applies; no role label or grant is read or stored for it. Every record it opens MUST be confined to the one school the admission was decided for, the learner's school where the live relationship is: a register of another school, or one with no resolved school, is never returned. It MUST be refused for another learner, an ended, revoked, disputed or other-purpose relationship, another tenant, a relationship recorded at another school, a learner who is removed or not active, an impersonated session, a release-restricted runtime and while the relationship model is off. *Verified by:* `backend/src/auth/role-grants/guardian-route.FR-018.spec.ts`, `backend/src/auth/role-grants/guardian-routes.census.spec.ts`.
- **FR-019** (BP-INVITATION-ACCEPT-001): the system MUST ensure that bind one enabled identity ceremony to one still-current pending invitation. Acceptance obligations: [BP-INVITATION-ACCEPT-AC-001] expiry, revocation, replay, wrong browser/subject/tenant, concurrent acceptance and narrowed inviter authority produce one generic refusal or one principal/grant—never both or a widened grant. [BP-BLUEPRINT-0047-R02-AC-001] Race acceptance against revocation and inviter narrowing; one hash-bound secret yields one scoped grant or generic refusal, never a random password or preaccepted role. [BP-BLUEPRINT-0469-R02-AC-001] Replay an expired/swapped-subject invitation and match the invited email under another identity; no grant or membership is created. PROVISIONAL (ledger BM-194): when acceptance through setup/complete is refused because the inviter's grant is gone, the provider account and profile already exist, hold no tenant and no grant, and the same link works again only if the inviter regains the grant.
- **FR-020** (BP-INVITATION-ISSUE-001): the system MUST ensure that issue one hashed, high-entropy, purpose/scope-bound pending invitation within the inviter's current delegation ceiling. Acceptance obligations: [BP-INVITATION-ISSUE-AC-001] duplicate contact, concurrent issue, privilege escalation, separation-of-duty conflict, quota and delivery failure do not create an active account/grant or expose whether another identity exists. [BP-BLUEPRINT-0047-R01-AC-001] Race acceptance against revocation and inviter narrowing; one hash-bound secret yields one scoped grant or generic refusal, never a random password or preaccepted role. [BP-BLUEPRINT-0108-R01-AC-001] An inviter requests sibling-school scope, conflicting duty or capability above ceiling: reject pending invitation before notification or active grant creation. [BP-BLUEPRINT-0469-R01-AC-001] Replay an expired/swapped-subject invitation and match the invited email under another identity; no grant or membership is created.
- **FR-021** (BP-PAYER-LINK-001): the system MUST ensure that establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose. Acceptance obligations: [BP-PAYER-LINK-AC-001] the payer sees/settles only delegated obligations; ending payer scope changes neither guardian authority nor settled financial history. [BP-BLUEPRINT-0041-R03-AC-001] Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs; each authority requires its own verified binding. [BP-BLUEPRINT-0046-R02-AC-001] Revoke pickup while preserving payer scope; pickup and sensitive health/grade projections deny independently across sibling learners and effective-time boundaries. [BP-BLUEPRINT-0111-R02-AC-001] Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay; each independently denies newly unauthorized access. [BP-BLUEPRINT-0130-R02-AC-001] A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny; support access needs its separate time-bound approval and alert. [BP-BLUEPRINT-0203-R02-AC-001] Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains; no partial grant or invisible revocation. [BP-BLUEPRINT-0253-R02-AC-001] Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal; no zero amount, first relationship or all-students default is substituted. [BP-BLUEPRINT-0349-R02-AC-001] Revoked custody removes relevant access despite an old enrollment consent box; rights/deletion preserves lawful immutable history and uses the exact country's approved deadline.
- **FR-022** (BP-PICKUP-LINK-001): the system MUST ensure that establish, dispute, narrow or revoke one learner pickup relationship under current custody and safeguarding policy. Acceptance obligations: [BP-PICKUP-LINK-AC-001] A payer or guardian role cannot itself authorize pickup; disputed custody, wrong learner, expired interval and revocation deny pickup while independent financial access remains unchanged.
- **FR-023** (BP-PRINCIPAL-BIND-001): the system MUST ensure that bind one verified provider subject to one BrightPath principal through an authorized ceremony. Acceptance obligations: [BP-PRINCIPAL-BIND-AC-001] contact equality, caller-supplied identity, concurrent bind, subject reuse and cross-tenant swap cannot create or hijack a principal. [BP-BLUEPRINT-0041-R01-AC-001] Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs; each authority requires its own verified binding. [BP-BLUEPRINT-0043-R02-AC-001] Accept an invitation with a recycled phone or shared inbox; matching contact alone cannot bind another provider subject or create household access. [BP-BLUEPRINT-0103-R02-AC-001] Interrupt registration after provider identity but before application commit: expose pending/recoverable state and retry one aggregate without orphan grant or direct database writes. [BP-BLUEPRINT-0104-R02-AC-001] Unknown subject and rejected credential return identity-opaque outcomes; a native provider ceremony is not falsely listed as a generated NestJS HTTP operation. [BP-BLUEPRINT-0109-R02-AC-001] Save a prospective contact and verify no principal, guardian, payer or tenant membership is created until its distinct authorized ceremony occurs. [BP-BLUEPRINT-0115-R01-AC-001] Present a verified email equal to another principal's contact with a different provider subject: require explicit linking proof and conflict review, not merge. [BP-BLUEPRINT-0218-R01-AC-001] Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account, payee or bank destination is created without distinct verified linkage. [BP-BLUEPRINT-0361-R02-AC-001] A multi-school user selects only server-authorized contexts; switching context shows no prior principal data even transiently and role labels cannot choose a broader dashboard scope. [BP-BLUEPRINT-0467-R02-AC-001] Race tenant provisioning with lost response and caller-selected owner privilege; one authorized topology/principal/entitlement result is retained and privilege injection fails.
- **FR-024** (BP-SPONSOR-LINK-001): the system MUST ensure that establish, narrow or end an effective-dated sponsor purpose independently of guardian and payer grants. Acceptance obligations: [BP-SPONSOR-LINK-AC-001] A sponsorship proof cannot expose grades, family circumstances or unrelated obligations; ending sponsorship leaves separately valid payer/guardian links intact and preserves disputed provenance.
- **FR-025** (BP-INVITATION-ISSUE-001, BP-INVITATION-ACCEPT-001, LB-06-F08, AUTH-CEREMONY-LIFETIMES): Issuing or revoking an invitation is an authority-widening/revoking operation and MUST require, in addition to the capability and ceiling checks, a fresh step-up ceremony bound to that purpose (current password plus a fresh TOTP challenge, valid 15 minutes) whenever the inviter belongs to the MFA population of OWNER-IDENTITY-001; a missing, stale or differently-purposed step-up MUST be refused before any invitation row or notification exists. Ceremony lifetimes and budgets MUST come from the reviewed configuration recorded under AUTH-CEREMONY-LIFETIMES (invitation expiry 72 h; setup link `BFF_SETUP_LINK_SECONDS=259200`, never above the invitation expiry; `BFF_CEREMONY_ISSUE_LIMIT=3` per account and purpose per `BFF_CEREMONY_ISSUE_WINDOW_SECONDS=3600`; `BFF_CEREMONY_CLAIM_ATTEMPTS=3`; `BFF_VERIFICATION_LIMIT=3` per 900 s), read through the validated config module, never hard-coded; a test MUST fail if a code constant duplicates any of them.
- **FR-026** (BP-INVITATION-ACCEPT-001, BP-INVITATION-ISSUE-001, BP-PRINCIPAL-BIND-001): Every refusal an invitee or unauthenticated caller can observe (expired, revoked, consumed, replayed, wrong subject, wrong tenant, narrowed inviter, unknown token) MUST return the same HTTP status, the same body shape and the same registered public error code, with response timing not distinguishable by refusal reason at the p95 of 100 samples per reason (difference below 50 ms in the D5 timing test); the specific reason class is recorded only in the internal redacted audit/metric label.
- **FR-027** (BP-ACCOUNT-CONTACT-001): "Risk-appropriate recovery" for a contact change is defined as all of: (a) proof of the old channel by a single-use code sent to it, or, when the old channel is lost, the operator-assisted out-of-band procedure of LB-06-F08 (call-back to the number in the signed agreement, second-administrator confirmation where one exists) recorded as evidence; (b) proof of the new channel by a single-use code; (c) a fresh re-authentication within 15 minutes; (d) a notice to the old channel (when reachable) that does not reveal the new value; (e) revocation of every other session of the principal on completion. Codes use the AUTH-CEREMONY-LIFETIMES verification budget (3 per 900 s). In FIRST_SCHOOL_PORTAL_V1 the row is disabled and a contact change is performed by revoke-and-reinvite (OWNER-IDENTITY-001); the code path MUST be absent or server-denied.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-ACCOUNT-AGE-TRANSITION-001`, `BP-ACCOUNT-CONTACT-001`, `BP-ACCOUNT-MULTITENANT-001`, `BP-ACCOUNT-STATUS-001`, `BP-GUARDIAN-LINK-001`, `BP-PAYER-LINK-001`, `BP-PRINCIPAL-BIND-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-EMERGENCY-CONTACT-LINK-001`, `BP-PICKUP-LINK-001`, `BP-SPONSOR-LINK-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-INVITATION-ACCEPT-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-INVITATION-ISSUE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..013 | none |

---

## Assumptions

- Three requirements are list A of FIRST_SCHOOL_PORTAL_V1 (PRINCIPAL-BIND row 4, INVITATION-ISSUE row 10, INVITATION-ACCEPT row 11, proposed ENABLED); ACCOUNT-STATUS, ACCOUNT-CONTACT and GUARDIAN-LINK are list B (disabled in the recommendation); ACCOUNT-AGE-TRANSITION, ACCOUNT-MULTITENANT and PAYER-LINK are list C (disabled); SPONSOR, PICKUP and EMERGENCY-CONTACT are unlisted (disabled). The first school is staff-only, so every learner-relationship row is dark in V1.
- Release decisions OWNER-IDENTITY-001, OWNER-INVITE-001 and OWNER-GRANT-001 are recorded in OWNER_DECISIONS_2026-10-07 as decided by the delegated Claude Code session under the owner's mandate; none is owner-approved until the PROFILE and TRUST receipts are signed (PROFILE-R1 by 2026-11-06, TRUST-R1 by 2026-10-30). This spec treats them as proposals, not approvals.
- The staff invitation expiry, MFA population and quota numbers in those packets (for example a 72-hour expiry) are configuration values that come from reviewed configuration, not constants of this spec (BLUEPRINT.md 4.2).
- Authentication ceremonies are mediated by NestJS under ADR-005 for the portal (opaque HttpOnly session cookie, CSRF contract, no provider token in browser JavaScript); Flutter provider-ceremony adapters are a separate contract and not part of the first profile.
- The live identity code (`users`, `guardians`, `parents`, `user_roles`, `user_invitations` and `user_invitations_v2`, `student_guardians`) is current-state evidence, not an approved design.
- Mistaken-identity merge and split (BP-IDENTITY-REPAIR-001) is a sibling requirement; this feature only specifies the relationship, status and contact requirements whose ACs reference session fencing and non-duplication.

## Edge Cases

- A verified email equals another principal's contact but the provider subject differs: discovery evidence only; the user is told linking needs proof; no merge and no automatic access.
- A recycled phone number or shared inbox accepts an invitation: matching contact alone cannot bind another subject or create household access.
- Registration is interrupted after the provider identity exists but before the application commit: a pending recoverable state is shown and one aggregate is retried, with no orphan grant and no direct database writes.
- An unknown subject and a rejected credential produce identical identity-opaque outcomes.
- The inviter is narrowed (or leaves) between issue and accept: acceptance revalidates and yields a generic refusal; an old link never yields the older, wider grant.
- Acceptance and revocation race: exactly one ordered outcome; the hash-bound secret is consumed once.
- A forged `X-Tenant`, host name or token role claim is sent while the principal lacks membership: denied before any effect even if navigation is visible.
- A membership is removed between context selection and the next request: that tenant is denied; unrelated memberships and their local state are preserved.
- A client submits a child list containing a sibling-school learner: the response includes only learners the server currently derives from live relationships.
- A payer asks for pickup or clinical data, or a teacher acts after assignment expiry: denied; support access needs its own time-bound approval and alert.
- Dispute, narrow and revoke race with an audit failure and queued disclosure: one versioned relationship and audit outcome remains; no partial grant and no invisible revocation.
- An old enrolment consent box exists but custody was revoked: access is removed; rights handling preserves lawful immutable history.
- A payer link has a missing currency, a duplicate linkage or a stale enrolment: a visible per-item refusal; no zero amount, no first relationship and no all-students default is substituted.
- A contact change arrives with response loss and provider lag: the retry yields one account and one notification state; nothing enumerates whether a contact exists.

## Success Criteria

- **SC-001**: All 12 requirements and 49 acceptance criteria have a Gherkin scenario, 245 Test Coverage Map rows and an anchor that fails when its guarantee is removed (BP-GLOBAL-AC-012).
- **SC-002**: No code path binds, links or merges identities by contact equality; a static check and negative tests assert this for email, phone and government identifier.
- **SC-003**: An invitation yields exactly one principal-and-grant or one generic refusal under every race in the ACs (stress loop), and the token is stored only as a hash.
- **SC-004**: Revoking one relationship purpose changes only that purpose for that learner, observed at the next protected boundary on every disclosure path listed in BP-LEARNER-RELATIONSHIP-AC-001.
- **SC-005**: A context switch exposes no data from the prior context in any frame (verified by a partitioning test of caches, queues, cursors and navigation).

---

## Data Ownership & Isolation

Authority is never inferred from a role label, rank or wildcard (`docs/architecture/RBAC.md`). The authoritative boundary is NestJS authorization plus explicit tenant and school/resource predicates; client navigation and guards are presentation only. Backend Prisma runs as `service_role` and bypasses RLS, so RLS independently protects non-bypassing roles but can never repair an unscoped backend query. The ADR-006 topology applies: one group root, one school per leaf, with sibling leaves isolated from each other.

| Rule | Requirement |
|---|---|
| Principal and membership | The canonical principal is resolved from the verified session; tenant and leaf memberships come from server state. A client-selected tenant is validated against live membership on every request and bound to the server-side session. |
| Invitations | Scoped to exact tenant, leaf school, role/capability ceiling and resource scope; the inviter's delegation ceiling is re-evaluated at issue and at acceptance; separation of duty and quota apply. |
| Learner relationships | One row per learner, per purpose (guardian, payer, sponsor, pickup, emergency contact, communication recipient) with proof, effective interval, dispute and custody flags and independent revocation; the visible learner set is the live union evaluated by NestJS at each protected boundary. |
| Sibling schools | A relationship at one leaf grants nothing at a sibling leaf; a multi-school guardian needs a separate relationship per learner and school. |
| Support access | Platform/support access is a separate, time-bounded, reason-required, approved and alerted path; never a wildcard or an omitted `tenant_id`. |
| Delegation | A grant or invitation may only be issued by an actor whose own current authority covers it; a role label, rank or title never confers it. |
| Audit | Bind, invitation issue/accept/revoke, status and contact change, context switch and every relationship transition write an atomic audit fact with provenance; denials are logged without protected identifiers or payloads. |

---

## Key Entities

- **ProviderSubject**: the Supabase Auth subject; verified, never a BrightPath identity by itself.
- **Principal**: the canonical BrightPath identity bound to exactly one provider subject through an authorized ceremony.
- **TenantMembership / SchoolAssignment**: independently effective tenant and leaf-school membership selected from server state.
- **Invitation**: single-use, purpose and scope-bound authorization stored as a hash, with expiry from reviewed configuration.
- **AccountStatus**: pending, active, restricted, compromised, suspended or closed, with an allowed-edge table and session effects.
- **ContactPoint**: mutable, possibly shared contact (email, phone) used for notice or login; discovery evidence only.
- **LearnerRelationship**: purpose-specific, effective-dated, versioned relationship (guardian, payer, sponsor, pickup, emergency contact, communication recipient) with proof, dispute and custody restrictions.
- **AuthorityTransition**: minor-to-adult authority change at an effective time with notice and retained history.
- **ContextSelection**: server-authorized tenant/school selection bound to the session, rotated on switch.

---

## API Requirements

NestJS is the only business API; portal login, refresh, recovery, MFA and logout are mediated by NestJS under ADR-005. The table is the target contract for the rows named; only list A rows are proposed for the first school. Lists use cursor pagination (limit 1..100) and every mutation carries an `intent_id`.

| Operation | Method and path (proposed) | Purpose | Authorization predicate | Idempotency |
|---|---|---|---|---|
| Bind provider subject | `POST /identity/principal-bindings` | Bind a verified subject to one principal through an authorized ceremony | Pending invitation or approved linking proof; subject not already bound | `ZERO_OR_ONE` by subject |
| Issue invitation | `POST /identity/invitations` | Hashed pending invitation bound to tenant, leaf, grant ceiling and contact | `invitation.issue` within the inviter's live ceiling; fresh purpose-bound step-up (FR-025, LB-06-F08); separation of duty; quota | `ZERO_OR_ONE` by intent |
| Accept / revoke invitation | `POST /identity/invitations/accept`, `POST /identity/invitations/:id/revoke` | Single-use acceptance after revalidating inviter and subject | Hash-bound secret; enabled ceremony; one outcome | `ZERO_OR_ONE` |
| Change contact | `POST /identity/contact-changes` | Proof of old and new authority; risk-appropriate recovery | Verified principal; neutral responses | `ZERO_OR_ONE` |
| Transition account status | `POST /identity/accounts/:id/status` | One allowed edge; fences sessions | `account.status.transition`; edge table | `ZERO_OR_ONE` |
| List/select contexts | `GET /identity/contexts`, `POST /identity/contexts/select` | Server-authorized memberships; rotates session binding | Live membership only | `ZERO_OR_ONE` |
| Authority transition | `POST /identity/learners/:id/authority-transition` | Minor to adult at an effective time | `identity.authority.transition`; notice and dispute checks | `ZERO_OR_ONE` |
| Learner relationships | `POST /relationships`, `PATCH /relationships/:id` (narrow, dispute, supersede), `POST /relationships/:id/revoke`, `GET /learners/:id/relationships` | Purpose-specific records with provenance | `relationship.<purpose>.write` for the learner's leaf; proof and custody checks | `ZERO_OR_ONE`; atomic with audit/outbox |

Error codes: `400` DTO, `401`, `403` capability missing, `404` uniform for out-of-scope ids, `409` bind/accept/relationship race (one outcome wins), no distinct `410` (an expired, revoked, consumed, replayed, wrong-subject, wrong-tenant or unknown invitation all return the single generic refusal of FR-026; a distinguishable status or body would be an identity/state oracle), `422` missing proof or conflicting authority, `429`. Ceremony responses are identity-opaque (unknown subject and rejected credential look alike). A native provider ceremony is not listed as a generated NestJS operation. OpenAPI regenerated through `swagger:export`; clients regenerated by the pinned scripts only.

### Existing operations in the live repository (current-state inventory, read-only evidence; not approval)

| Method | Path | Handler | Controller | Declared role/capability guard |
|---|---|---|---|---|
| `PUT` | `/profiles/:id` | `update` | `profiles.controller.ts` | ...USER_ADMIN_ROLES |
| `POST` | `/user-roles` | `assignRole` | `user-roles.controller.ts` | ...USER_ADMIN_ROLES |
| `GET` | `/user-roles/all` | `listAssignableRoles` | `user-roles.controller.ts` | ...USER_ADMIN_ROLES |
| `GET` | `/user-roles/:id` | `listRoles` | `user-roles.controller.ts` | ...USER_ADMIN_ROLES |
| `PUT` | `/user-roles/:id/account` | `updateAccount` | `user-roles.controller.ts` | ...USER_ADMIN_ROLES |
| `PUT` | `/user-roles/:id` | `setRoles` | `user-roles.controller.ts` | ...USER_ADMIN_ROLES |
| `GET` | `/users/profiles-with-roles` | `getProfilesWithRoles` | `users-admin.controller.ts` | ...USER_ADMIN_ROLES |
| `POST` | `/users` | `create` | `users-admin.controller.ts` | UserRole.ADMIN |
| `GET` | `/users` | `findAll` | `users-admin.controller.ts` | ...USER_DIRECTORY_ROLES |
| `GET` | `/users/:id/roles` | `getUserRoles` | `users-admin.controller.ts` | skipRoles |
| `GET` | `/users/:id` | `findOne` | `users-admin.controller.ts` | ...USER_ADMIN_ROLES |
| `PATCH` | `/users/:id` | `update` | `users-admin.controller.ts` | ...USER_ADMIN_ROLES |
| `DELETE` | `/users/:id` | `remove` | `users-admin.controller.ts` | UserRole.ADMIN |
| `GET` | `/users/me/notification-preferences` | `getMine` | `users-notification-preferences.controller.ts` | skipRoles |
| `POST` | `/users/notification-preferences` | `upsertSelf` | `users-notification-preferences.controller.ts` | skipRoles |
| `POST` | `/users/:userId/notification-preferences` | `upsertForUser` | `users-notification-preferences.controller.ts` | skipRoles |
| `GET` | `/users/me/organization` | `myOrganization` | `users-organization.controller.ts` | skipRoles |
| `GET` | `/users/accessibility` | `getAccessibilityPreferences` | `users-preferences.controller.ts` | skipRoles |
| `POST` | `/users/accessibility` | `updateAccessibilityPreferences` | `users-preferences.controller.ts` | skipRoles |
| `GET` | `/users/:id/locale-preference` | `getLocalePreference` | `users-preferences.controller.ts` | skipRoles |
| `PATCH` | `/users/:id/locale-preference` | `updateLocalePreference` | `users-preferences.controller.ts` | skipRoles |
| `GET` | `/users/profiles-with-roles/page` | `list` | `users-profile-pages.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER |
| `GET` | `/users/me/profile` | `getMyProfile` | `users.controller.ts` | skipRoles |
| `PATCH` | `/users/me/profile` | `updateMyProfile` | `users.controller.ts` | skipRoles |
| `PATCH` | `/users/me/consents` | `updateMyConsents` | `users.controller.ts` | skipRoles |
| `POST` | `/users/me/onboarding-complete` | `markOnboardingComplete` | `users.controller.ts` | skipRoles |
| `GET` | `/users/me/password-status` | `getPasswordStatus` | `users.controller.ts` | skipRoles |
| `POST` | `/users/me/password-changed` | `markPasswordChanged` | `users.controller.ts` | skipRoles |
| `POST` | `/guardians/import-link` | `importLink` | `guardian-import.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/guardians/link` | `linkToStudent` | `guardians-links.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `DELETE` | `/guardians/link/:studentId/:guardianId` | `unlinkFromStudent` | `guardians-links.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/guardians/:guardianId/students` | `findStudentsByGuardian` | `guardians-links.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `DELETE` | `/guardians/link/:linkId` | `deleteLinkById` | `guardians-links.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `PATCH` | `/guardians/link/:linkId` | `updateLink` | `guardians-links.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/guardians` | `create` | `guardians.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/guardians` | `findAll` | `guardians.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/guardians/student/:studentId` | `findByStudent` | `guardians.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRo |
| `GET` | `/guardians/phone/:phone` | `findByPhone` | `guardians.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `GET` | `/guardians/:id` | `findOne` | `guardians.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `PATCH` | `/guardians/:id` | `update` | `guardians.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `DELETE` | `/guardians/:id` | `remove` | `guardians.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/parents/:parentId/consents/grant-batch` | `grantBatch` | `parents-consent-batch.controller.ts` | UserRole.PARENT, UserRole.ADMIN |
| `GET` | `/parents/:parentId/consent-record-pages` | `page` | `parents-consent-batch.controller.ts` | UserRole.PARENT, UserRole.ADMIN |
| `GET` | `/parents/:parentId/consents` | `getConsents` | `parents-consents.controller.ts` | UserRole.PARENT, UserRole.ADMIN |
| `POST` | `/parents/consents/:consentId/respond` | `respondToConsent` | `parents-consents.controller.ts` | UserRole.PARENT, UserRole.ADMIN |
| `GET` | `/parents/:parentId/consent-records` | `getConsentRecords` | `parents-consents.controller.ts` | UserRole.PARENT, UserRole.ADMIN |
| `POST` | `/parents/:parentId/consents/grant` | `grantConsent` | `parents-consents.controller.ts` | UserRole.PARENT, UserRole.ADMIN |
| `GET` | `/parents/student/:studentId/class-info` | `getStudentClassInfo` | `parents-profile.controller.ts` | UserRole.PARENT, UserRole.ADMIN, UserRole.PRINCIPAL, UserRol |
| `GET` | `/parents/school/:organizationId/principal` | `getSchoolPrincipal` | `parents-profile.controller.ts` | UserRole.PARENT, UserRole.ADMIN, UserRole.PRINCIPAL, UserRol |
| `GET` | `/parents/:parentId/children` | `getChildren` | `parents.controller.ts` | UserRole.PARENT, UserRole.ADMIN |
| `GET` | `/parents/:parentId/linked-students` | `getLinkedStudents` | `parents.controller.ts` | UserRole.PARENT, UserRole.ADMIN |
| `GET` | `/parents/:parentId/children/active` | `getActiveChildren` | `parents.controller.ts` | UserRole.PARENT, UserRole.ADMIN |

### Own profile read (effect-free)

The caller reading their own profile row (`GET /users/me/profile`, "Get current user profile"). This section adds no register row and enables nothing.

- **OP-1 No effect**: the read writes nothing, for a person with a profile row and for a person without one.
- **OP-2 No profile**: without a row the answer is `404` with code `NOT_FOUND` (an alias of `RESOURCE.NOT_FOUND`), whatever the provider holds for that subject.
- **OP-3 The creating flow writes the row**: every flow that creates a person writes their row itself, before their first read: the invitation setup ceremonies, invitation acceptance, organisation onboarding, staff, staff-import, guardian-import, directory-user and bulk creation, and both first-operator bootstraps (the local one for a provider subject that has none). A sign-up made directly at the provider has no row until invitation acceptance or onboarding writes it.
- **OP-4 A refusal is not "no profile"**: the portal treats only a `404` with `NOT_FOUND` or `RESOURCE.NOT_FOUND` as "this person has no profile" and offers onboarding. Every other answer, `RELEASE.OPERATION.DISABLED` included, is unavailable or an error, never "no profile".
- **OP-5 In a release** PROVISIONAL (owner confirms before main): the read is the catalogued operation `identity.self.profile.read`, a school principal's own read. A release-restricted runtime refuses it until a signed manifest admits that id; a tenantless caller stays refused. The release list, the requirement register and the profile are the owner's (ledger BM-026).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only for the near term (MUI v7; web ceremonies are BFF-mediated; native provider adapters are separate). The D3 and D4 write paths for this feature contain backend modules only (`backend/src/users`, `backend/src/guardians`, `backend/src/parents`); no portal page is declared, so screens below are requirements, not an inventory of existing files.

| View | Content | States |
|---|---|---|
| Invite staff | Role/capability picker limited to the inviter's ceiling, leaf school, contact, expiry shown from configuration; neutral delivery result | loading; error with request id; offline banner, nothing queued; denied; quota reached |
| Accept invitation | Single-use link landing; ceremony start; generic refusal for expired/revoked/replayed/swapped | success, generic refusal (never says why), recoverable pending state |
| Account and contact | Contact change with proof steps; status view | proof pending, disputed, completed |
| Context picker | Server-authorized tenants/schools only; switching clears the prior partition before rendering | switching (blank-then-render), denied membership |
| Learner relationships | Per-learner, per-purpose list with dates, proof and dispute flags; narrow, dispute, revoke; no "parent" role shortcut | empty, disputed, revoked, conflict |
| Guardian/payer self-view | The live learner set and purposes only (later profiles) | empty, denied |

Accessibility: WCAG 2.2 AA; refusal messages in text and read by screen readers without disclosing whether an identity exists; keyboard-complete ceremonies; large touch targets; names in any script or length render fully and are never split into first/last by the UI (BP-GLOBAL-AC-009). English only in the first profile (OWNER-UX-001).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Current state (`backend/prisma/schema.prisma`): `student_guardians` is one row per (student, guardian) carrying `relationship`, `is_primary_contact`, `is_emergency_contact` (default true), `can_pickup` (default true), `custody_rights` and notes, with no purpose separation, effective interval, proof, dispute state or version; `guardians` is tenant-scoped (no school scope) and carries `national_id`, `photo_url`, phones and email, with `GET /guardians/phone/:phone` as a lookup by contact; `user_invitations` and `user_invitations_v2` store the invitation token as a plaintext unique column (`token`, `invitation_token`) and a free-text `role`; `user_roles` carries role grants set by `POST /user-roles` and `PUT /user-roles/:id`. Account status, contact change proof, authority transition and context selection have no dedicated records.

Required target (migrations only; RLS on every table; `tenant_id` and `organization_id` on every tenant-scoped row; reversible):

| Table | Key columns | Constraints |
|---|---|---|
| `identity_principals` + `identity_provider_bindings` | `principal_id`, `provider`, `subject` (unique), `bound_via` (ceremony ref), `bound_at` | unique (provider, subject); one principal per subject; contact is not a key |
| `identity_invitations` | `id`, `tenant_id`, `organization_id`, `token_hash`, `capability_ceiling_ref`, `intended_contact_digest`, `state`, `expires_at`, `issued_by`, `consumed_at` | token stored only as a hash; unique pending per (tenant, leaf, contact digest); single consumption |
| `identity_account_status_events` | `principal_id`, `from_status`, `to_status`, `effective_at`, `actor_id`, `reason` | edge CHECK against the allowed-edge table; append-only |
| `identity_contact_changes` | `id`, `principal_id`, `proof_old_ref`, `proof_new_ref`, `state` | one open change per principal |
| `learner_relationships` | `id`, `tenant_id`, `organization_id`, `learner_id`, `party_ref`, `purpose` (guardian, payer, sponsor, pickup, emergency_contact, communication), `proof_ref`, `consent_basis_ref`, `effective_from`, `effective_to`, `dispute_state`, `custody_restriction_ref`, `version` | unique active (learner, party, purpose); no default-true pickup or emergency flags; append-only versions with provenance and an outbox row in the same transaction |
| `identity_authority_transitions` | `id`, `learner_id`, `effective_at`, `jurisdiction_ref`, `state` | one pending per learner |
| `identity_context_selections` | `session_id`, `tenant_id`, `organization_id`, `selected_at` | bound to the server-side session |

Migration splits each `student_guardians` row into purpose-specific `learner_relationships` rows marked `legacy` (pickup and emergency rows are created only where the old flag was explicitly set by an actor, never from the default), re-keys invitations to hashed tokens (existing plaintext tokens are expired, not converted), and adds the school to guardians through their linked learners, quarantining unresolved rows. No generated Supabase types or client files are hand-edited.

---

## Security, Privacy & Offline

**PII and data classes:** identity subjects, contact points, national ids and photos are personal data; learner relationships reveal family structure and custody (special-category adjacent for children); invitation secrets are credentials (stored hashed only, never logged); support-access reasons may disclose sensitive context.

**Audit events:** `identity.principal.bound`, `identity.invitation.issued|accepted|revoked|refused` (reason class only), `identity.account.status_changed`, `identity.contact.changed`, `identity.context.selected`, `identity.authority.transitioned`, `relationship.created|narrowed|disputed|revoked`, `identity.access.denied` (identifier-free).

**Threats specific to this feature:** account hijack through contact equality or recycled contacts, invitation replay or swapped-subject acceptance, privilege injection at tenant provisioning, widening an invitation after the inviter is narrowed, cross-tenant and cross-school object references, identity-existence enumeration through ceremony responses, over-broad pickup or emergency access, stale relationship projections surviving revocation (including offline replay), and support access without approval.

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
- **Scale (planning, profile section 9):** up to 150 staff accounts and 1,500 learners; relationship evaluation runs on every protected request, so the live relationship union must be index-backed (tenant, learner, purpose, effective interval) with no per-request full scans; caching of the union is allowed only with revocation-aware invalidation visible within the profile's revocation bound (threshold OPEN, set at LB-33).
- **Revocation lag:** revocation is observed at the next protected boundary; the maximum acceptable propagation bound is a profile threshold, OPEN until measured, and no figure is invented here.
- **Availability and RPO/RTO:** identity ceremonies are on the critical sign-in path; failure degrades to a generic, recoverable error and never to a weaker check. Server-acknowledged bindings, grants and relationships are durable; platform backup targets apply (LB-32). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** names and contacts are stored as written; phone formats are international and not validated by a single national pattern; messages are externalised; English only in the first profile.
- **Data retention:** relationship, status and binding history is retained as lawful history; invitation secrets are removed on consumption/expiry (hash retained for replay detection for a period counsel sets, OPEN); contact points follow the data-class policy (LB-08).

---

## Observability & Operations

Every operation emits a redacted structured log line (operation id, request id, tenant and school as opaque ids, outcome class, latency; never request bodies, credentials, tokens or personal data), a counter and latency histogram by outcome, and an audit fact for protected mutations (BP-AUDIT-WRITE-001). Authorization denials are counted and logged without protected identifiers or payloads. Production signals follow BP-GLOBAL-AC-011: user-outcome success, failures, latency, traffic, saturation, queue and reconciliation age, and denials, without high-cardinality or personal-data labels. The alert owner is decided (the platform owner as solo on-call in school hours, OWNER-OPS-001-ONCALL) and alerts route through the OPS-ALERTING-001 provider; numeric alert thresholds and runbooks are profile evidence (LB-26) that stay OPEN until the owner sets them, and any recommended default in this file is a planning value; product analytics and session replay stay off for the first school (LB-26).

Feature-specific signals: counters for `identity.invitation.issued|accepted|refused` by reason class (generic outward, specific only internally), `identity.principal.bound|conflict`, `identity.context.selected|denied`, `relationship.revoked` and `relationship.revocation.lag` (time from revoke to first denial at a protected boundary); an alarm for any bind created by contact equality (must be zero). Credential-stuffing and enumeration signals (per-identifier and per-IP budgets) feed the BFF throttle (J-C10); thresholds and on-call are OPEN (OWNER-OPS-001). Runbook entries: revoke an invitation and re-issue (recovery for a wrong invitation), fence a compromised account (status transition plus revoke-all), correct a wrong relationship by appended version, and handle a custody dispute hold. Support tooling: operator audit search by principal or learner id; support access to a tenant is a separate approved, time-bound, alerted path.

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
| Registration interrupted after the provider identity exists | Pending state found on next ceremony | Recoverable pending screen; no data from another identity | One aggregate is retried by subject; no orphan grant | Resume the ceremony; operator can expire an abandoned pending state |
| Invitation accepted and revoked at the same instant | Compare-and-set on invitation state | Exactly one of: scoped grant, or generic refusal | Hash-bound secret consumed once; losing branch records the refusal reason class internally | Re-issue if the invitee was wrongly refused |
| Inviter narrowed or removed before acceptance | Ceiling re-evaluated at acceptance | Generic refusal to the invitee | No grant is created from the stale ceiling | Re-issue under the inviter's current authority |
| Relationship revoked while a queued disclosure or offline projection exists | Revocation outbox row and per-request relationship evaluation | The next request denies; queued work is refused at commit | Relationship fact and audit/outbox commit atomically; one versioned outcome | None needed; stale local projections are discarded |
| Context switch with requests in flight | Session binding rotated | No frame shows the prior context; in-flight responses are dropped | Requests are bound to the context at send time; mismatched responses are discarded | Reload into the selected context |
| Contact change response lost | Same intent id on retry | One account and notification state | Change is `ZERO_OR_ONE`; no contact enumeration | Complete or cancel the open change |
| Audit write fails during a relationship change | Atomic transaction failure | The change is refused with a retryable error | No relationship row without its audit/outbox row | Retry the same intent |

---

## Rollout, Migration & Feature Flags

Release-profile gating comes first: a requirement not named by an approved profile has no reachable success path (BP-RELEASE-AC-001), so this feature ships dark. Nothing is activated by deploying code; activation is the ADR-007 runtime envelope plus the owner's trust decisions (TRUST-R1 by 2026-10-30, TRUST-R2 by 2026-11-16, PROFILE-R1 by 2026-11-06), and no live Supabase action happens before development and testing are complete (owner policy 2026-09-29). Schema changes follow expand/contract: add nullable or new tables and backfill first, dual-read behind the flag, switch reads, then contract in a later release; every migration has a rehearsed rollback or forward-recovery path (BP-GLOBAL-AC-010). A kill switch disables the feature's routes server-side and leaves data intact.

Order: (1) add the new tables empty with RLS and `tenant_id`/`organization_id`; (2) hash invitations: new invitations are created in `identity_invitations` with token hashes, all existing pending plaintext-token invitations are expired and re-issued rather than converted; (3) backfill `learner_relationships` from `student_guardians`, creating guardian rows for every link, and pickup, emergency-contact or primary-contact rows only where the legacy flag was set by an explicit actor action (flags that equal the old defaults are dropped, not trusted); (4) dual-read comparison of the live learner set per guardian; (5) switch the relationship evaluation to the new table behind the flag; (6) replace direct `user_roles` role-string grants at hire and invite with explicit grants issued through the grant workflow; (7) contract: drop plaintext token columns and the legacy flags in a later release. Flags: `identity.hashed-invitations`, `identity.relationships`, `identity.context-selection`, each default off; account status, contact change and age transition stay absent in the first-school profile (OWNER-IDENTITY-001). Kill switch answers the standard disabled response and leaves data intact. Rollback: steps 1-4 additive; step 5 reversible by flag while the legacy tables remain authoritative. Data import from existing systems: the first school's staff arrive by invitation, never by imported credentials; pre-existing credentials are retired at cutover (owner action under OWNER-IDENTITY-001 / LB-31).

---

## Dependencies, Risks & Open Questions

**Upstream:** ADR-005 (BFF session), ADR-006 (leaf authorization), ADR-007 (catalogue and release authority), OWNER-IDENTITY-001, OWNER-INVITE-001, OWNER-GRANT-001 and OWNER-PROVIDER-001 (the single email provider), LB-04 (topology), LB-08 (consent, custody, retention), BP-REVOCATION-001, BP-AUDIT-ATOMICITY-001. **Downstream:** [Feature 17](feature-17-employment-relationships.md), [Feature 20](feature-20-ict-support.md), [Feature 22](feature-22-learner-membership.md), [Feature 23](feature-23-library.md), [Feature 24](feature-24-locale-policy.md) and the finance features ([Feature 19](feature-19-finance-collection.md), [Feature 18](feature-18-finance-adjustments.md)) for payer relationships.

| Risk | Mitigation |
|---|---|
| Plaintext invitation tokens in the database | Hash at rest; expire and re-issue existing invitations; negative test that no token column holds a usable secret |
| `can_pickup` and `is_emergency_contact` default to true and merge purposes | Purpose-specific rows; no default grants; migration drops default-derived flags |
| Contact-equality lookups (`GET /guardians/phone/:phone`) act as an enumeration and merge path | Remove lookup-by-contact as an authority path; discovery evidence only, behind a capability and neutral responses |
| Hire writes a request-supplied role and invitations carry a free-text role string | Grant workflow with delegation ceiling; grants never from request bodies |
| Revocation not propagating to offline replay or caches | Atomic outbox, per-request evaluation, queue refusal at commit; partitioned caches on switch |
| Release decisions are delegated, not owner-approved | Treated as proposals; receipts tracked; open questions below |

| Open question | Owner | Due |
|---|---|---|
| Owner approval of OWNER-IDENTITY-001, OWNER-INVITE-001 and OWNER-GRANT-001 (currently delegated decisions) | Owner | TRUST-R1 2026-10-30; PROFILE-R1 2026-11-06 |
| Jurisdiction-approved age of adult authority and custody rules for learner relationships | Counsel via LB-08 | Matrix draft 2026-11-13 |
| Whether guardian, payer and pickup rows ever enter a profile (needs a guardian cohort, LB-04 Option B) | Owner | Before any guardian-facing profile |
| Revocation propagation bound (profile threshold) | Owner via LB-33 | Before RELEASE-READY |
| Hash-retention period for consumed invitations | Counsel via LB-08 | PROFILE-R1 2026-11-06 |
| OPEN O-21-1: per-inviter and per-leaf invitation quota (no owner value exists; AUTH-CEREMONY-LIFETIMES covers ceremony issuance only). Recommended default: at most 20 invitation issues per inviter per hour, at most 150 pending invitations per leaf (the profile's staff ceiling), `429` with a neutral body beyond either, recalibrated by LB-34 | Owner via OWNER-INVITE-001 / LB-34 | PROFILE-R1 2026-11-06 |
| OPEN O-21-2: legacy `GET /guardians/phone/:phone`, `POST /users` and plaintext-token invitation routes must be absent or server-denied in FIRST_SCHOOL_PORTAL_V1 (they are lookup-by-contact and role-string paths). Recommended default: denied by the release-admission guard from the first artifact, removed in the contract step; a D5 inventory test fails if any is reachable | Engineering lead | before D3 |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **DC-3** (DECIDED). Consistency-pass change 3: feature 96 adds revocation columns to feature 21's identity_invitations instead of expanding user_invitations_v2. **Decided value:** Confirmed. Revocation and version columns live on identity_invitations (keyed-hash token, grant binding). user_invitations_v2 is contracted: no new writes after the identity_invitations cutover, pending rows cancelled and plaintext invitation_token values erased at cutover (OWNER-INVITE-001), then the table is dropped in a later contract step once a source scan shows zero readers.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **O-11-1** (DECIDED). Who owns the first_name/last_name to full_name expand/contract on students, guardians, public_users and transport_drivers (BP-LOCALE-NAMES; README structural item)? **Decided value:** Feature 24 owns the shared name-migration helper and the full_name contract (single field, UTF-8, NFC, no assumption of two parts); each record owner adds its model under its own write paths (students: 22, guardians: 21, public_users: 21, transport_drivers: 38), as expand (add full_name, dual-write), backfill, dual-read, then contract (drop NOT NULL VarChar(100) on first_name/last_name) in a later release with zero readers. Until a model lands, BP-LOCALE-NAMES-AC-001 cannot be claimed for it and the single-part-name fixture stays red.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-08-MATRIX-QUESTIONS** (DECIDED-PENDING-EVIDENCE). Jurisdiction-specific legal questions raised across specs: lawful basis and minors' data (04, 06, 07, 21, 50), consent/assent for health data and statutory emergency notification (07), confidentiality exceptions and mandatory reporting (10, 60), cross-border processing (11), employment notice/consultation/appeal and lawful applicant fields (16, 17, 29, 32), communication and marketing-mail consent (09, 47, 62), guardian custody and recipient verification (38), mentee age and guardian rules, guest minors, media consent for minors (45, 46, 48), recording lawful basis (72), device-loss exposure wording (69), irreversible-disclosure wording (74), webhook payload data classes (76), IP/user-agent pseudonymisation (78), valuation/tax treatment (18, 19, 44), conduct jurisdiction rules (60). **Decided value:** Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; BrightPath never reports to an authority automatically (07); no minor is discoverable, mentored, photographed into published media or admitted as an event guest; no consent is inferred from legacy flags (is_contactable, can_pickup); no marketing mail; no recording; no payload beyond the minimised event schema leaves BrightPath; IP and user-agent are pseudonymised at write; BrightPath computes no tax. Each answer enters as a versioned matrix row that the policy-version gate reads. Evidence that changes it: the corresponding matrix row.
- **O-21-1** (DECIDED-PENDING-EVIDENCE). Per-inviter and per-leaf invitation quota. **Decided value:** At most 20 invitation issues per inviter per hour and at most 150 pending invitations per leaf (the profile's staff ceiling); beyond either, 429 with a neutral body that does not reveal whether the address exists. Ceremony issuance limits (3 per account and purpose per hour) apply in addition. Evidence that changes it: LB-34 calibration showing legitimate onboarding waves refused.
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-18-2** (OWNER-ONLY). Owner approval of OWNER-FINANCE-001 and rows 38, 40, 42; and of OWNER-IDENTITY-001, OWNER-INVITE-001, OWNER-GRANT-001 (18, 21). **Decided value:** The decisions are made (delegated record); the owner's signature on the R1 receipt binds them. Due with R1. Stays open, owner-only.
- **O-21-2** (DECIDED). Legacy GET /guardians/phone/:phone, POST /users and plaintext-token invitation routes in FIRST_SCHOOL_PORTAL_V1. **Decided value:** Absent from the release build (router 404) from the first artifact, removed in the contract step; a D5 inventory test fails if any is reachable.
- **O-21-3** (DECIDED). Whether guardian, payer and pickup rows ever enter a profile. **Decided value:** Not in release 1; only with a guardian cohort (LB-04 Option B) and counsel's matrix.
- **OWNER-ARTIFACT-001-MIGRATIONS** (DECIDED). Feature 35 reconciles OWNER-ARTIFACT-001 ('ordered forward-only migrations applied before deploy') with BP-RELEASE-COEXISTENCE-001's 'reversible until the contract step' expand/backfill/contract discipline. Is the reconciliation accepted? **Decided value:** Accepted with this exact meaning. Every migration is an ordered, forward-only file in supabase/migrations/, applied before the deploy that needs it; production never runs down-migrations. 'Reversible' means each expand and backfill step stays backward-compatible with the previous application release, so rolling the application back needs no schema rollback, and any correction is a new forward migration. The contract step (strict constraints, column or table removal, for example O-11-1 and DC-3) is the declared point of no return. It runs only after a source scan shows zero readers and the old client has retired, is rehearsed on a restored copy, and after it only forward recovery applies.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Every executable anchor of this feature is a Jest case in the backend. The acceptance criteria are server-boundary invariants (scope refusal, idempotency, concurrency, append-only history, no automatic consequence), and under CLAUDE.md rule 8 and ADR-006 client guards and screens are presentation controls only, so NestJS is the authoritative surface that must prove them; the graph also declares no `.test.tsx`, Playwright or Flutter test path for these tasks. A portal state or accessibility anchor would need a UI-provable criterion plus a Vitest file under `new_paths` in `features/anchors/<FEATURE-ID>.json`; none is invented here, and the screen states in the Screen Requirements section are verified by the accessibility checks below and the D4/D5 review rather than by an anchor. Pyramid and ownership by graph task:

| Layer | Graph task | What it proves | Anchor files (count of cases) |
|---|---|---|---|
| Specification trace | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | every requirement and AC of this file is traceable to PRODUCT_SPEC (SPEC-CASE requirement-trace) | `requirement-trace` (49) |
| Unit: policy helper | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | the nonactivating, versioned policy-input and target-contract boundary behaves per the AC without enabling any operation | `backend/src/common/graph-identity-relationships-policy-helper.spec.ts` (49) |
| Unit and contract: server trust/data primitives | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | DTO validation, explicit tenant/school/resource predicates, idempotency and OpenAPI contract of the server primitives | `backend/src/guardians/dto/create-guardian.dto.spec.ts` (1); `backend/src/guardians/dto/link-guardian.dto.spec.ts` (8); `backend/src/guardians/dto/update-guardian-link.dto.spec.ts` (1); `backend/src/guardians/guardians-org-scope.spec.ts` (1); `backend/src/parents/parents-consents.controller.spec.ts` (2); `backend/src/parents/parents.controller.spec.ts` (8); and 6 more files |
| Integration: joined journey | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | primitives compose into the admitted portal journeys with the right states and no direct provider access | `backend/src/guardians/guardians-access-boundary.spec.ts` (1); `backend/src/guardians/guardians.service.spec.ts` (9); `backend/src/parents/parents-access-scope.helper.spec.ts` (1); `backend/src/parents/parents-consent-write-contract.spec.ts` (2); `backend/src/parents/parents.service.spec.ts` (8); `backend/src/users/user-role-membership-transaction.helper.spec.ts` (3); and 5 more files |
| Acceptance, adverse and mutation | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | the AC holds in the target environment, adverse cases are refused, and each controlling check fails when mutated | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` (49) |

Gates that must pass before any anchor is claimed (CLAUDE.md verification battery; no result is claimed by this spec):
- Backend authoritative run: verify `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; coverage gate 99/99/99/81 (lines/statements/functions/branches).
- Fast mirror `bash scripts/ci-local-gates.sh`, including the `tsc` gate (ts-jest is transpile-only, so type errors do not fail unit tests), lint, the god-file caps and the semgrep invariants ratchet (`bash scripts/semgrep-invariants-ratchet.sh`; the finding count may never exceed `.semgrep-baseline`).
- OpenAPI freshness: `cd backend && npm run swagger:export`; the `openapi-freshness` gate fails a PR that changes controllers or DTOs without the regenerated `backend/openapi.json`; the TypeScript and Dart projections are regenerated only by the pinned scripts.
- Portal pages touched by D4: `pnpm --filter @brightpath/portal test` (Vitest), MUI only, no direct Supabase business-data calls.
- Mutation proof for every controlling check (BP-GLOBAL-AC-012): revert the guard, watch the anchor fail, restore, watch it pass; the receipt is retained with the anchor, and no skip, mask or implementation-authored assertion is sole proof.
- Real database: migrations and RLS are exercised against a disposable PostgreSQL through the canonical runner, with the non-bypassing role used for RLS negatives and the service role used to prove the backend adds its own predicates; where the runner cannot supply it the item stays OPEN rather than being mocked.
- Load, device and network budgets: profile evidence (UX_SPEC section 9), OPEN until measured; Flutter and device tests are not applicable to the first-school profile.

Feature-specific cases D3 to D5 must contain: (1) a contact-equality matrix (email, phone, government identifier; shared inbox, recycled number) asserting zero binds, merges or household access; (2) invitation races (accept vs revoke, accept vs inviter narrowing, concurrent accept, replay under another subject, expired and swapped-subject) asserting one outcome and a hashed-only token; (3) a ceiling matrix (above ceiling, sibling-school scope, separation-of-duty conflict, quota, duplicate contact, delivery failure) asserting no active account or grant and identity-opaque responses; (4) a forged-tenant/host/token-role matrix and a membership-removed-between-select-and-request test; (5) a context-switch partition test over caches, queues, cursors and navigation with in-flight responses; (6) per-purpose relationship revocation across sibling learners and every disclosure path (list/detail, grades, attendance, finance, messaging, notifications, documents, exports, downloads, offline replay); (7) dispute/narrow/revoke race with injected audit failure asserting one versioned outcome; (8) payer, sponsor, pickup and emergency-contact isolation (a payer cannot pick up; an emergency contact reads the minimum projection only); (9) a missing-currency/duplicate-link/stale-enrolment payer matrix with per-item refusals. Load: the per-request relationship evaluation is exercised at planning scale for index use; no latency figure is asserted (OPEN).

---

## DevSecOps & Supply Chain

STRIDE per operation family (mitigations name the control that the anchors prove):

| Operation family | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Principal binding and ceremonies | Subject verified by the provider; binding only through an authorized ceremony; contact equality is discovery evidence | Unique (provider, subject); single binding transaction; no caller-supplied identity fields | Atomic audit of bind and every refusal class | Identity-opaque outcomes for unknown subject and rejected credential | Per-identifier and per-IP budgets that do not reveal accounts (BFF throttle) | Bind creates no grant; privilege injection at provisioning is refused |
| Invitations | Hash-bound secret; subject and tenant revalidated at acceptance | Single consumption; ceiling re-evaluated at issue and accept | Issue, accept, revoke and refusal audited | Token stored only as a hash; neutral delivery result; no existence signal | Quota per inviter and per leaf; bounded pending invitations | Cannot exceed the inviter's live ceiling; acceptance never widens |
| Tenant and school context selection | Memberships read from server state | Selection bound to the session and rotated on switch | Selection and switch audited | No frame from the prior partition; caches partitioned | Bounded contexts per principal | Forged host, header or token role cannot create membership |
| Learner relationships | Party identity verified before a relationship exists | Versioned atomic transitions with outbox; effective intervals enforced server-side | Provenance and dispute history retained | Purpose-specific projections; sibling learners isolated | Learner set derived per request with bounded cost | No generic parent role; payer, sponsor, pickup and emergency purposes never imply each other |
| Account status, contact and age transition | Proof of old and new authority | Allowed-edge table; one open change per principal | Every edge audited with actor and reason | Neutral responses; no contact enumeration | Throttled | Status edges fence sessions; restricted/compromised states cannot self-reactivate |

OWASP API Security Top 10 (2023) mapping: API1 broken object-level authorization and API5 broken function-level authorization are answered by the explicit tenant/school/resource predicate plus capability per operation and the uniform not-found; API2 broken authentication by the ADR-005 BFF session (opaque HttpOnly cookie, CSRF contract, no provider token in browser JavaScript); API3 broken object property-level authorization by per-partition response allowlists and DTO whitelisting; API4 unrestricted resource consumption by pagination (max 100), bounded payloads and per-route throttling (limits are provisional until LB-34); API6 unrestricted access to sensitive business flows by idempotent, reviewed workflows; API7 SSRF is not applicable (no server-side fetch of caller URLs in this feature); API8 security misconfiguration by Helmet and the SECURITY_SPEC header policy; API9 improper inventory management by OpenAPI as the single operation inventory and release-profile discovery (LB-12); API10 unsafe consumption of APIs by treating any provider data as untrusted and unverified until reconciled.

Tooling and supply chain: the semgrep rules live in `.claude/semgrep/brightpath-invariants.yml` and run as a ratchet; new invariants for this feature are added there, never as one-off scripts. Secrets are never in code, fixtures or logs; provider credentials stay in custody outside this feature and rotate through the provider-custody process. This feature introduces no new third-party dependency by design; if D3 needs one, record licence, maintenance status, known CVEs and a pinned lockfile entry first, and regenerate the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`). Service roles are least-privilege: the backend `service_role` is used only through the Prisma service with explicit predicates, and no client receives a service key. A signed-release impact exists only through ADR-007: this feature adds catalogue operations that stay unlisted until the owner's trust decisions.

Dependencies: none new. Secrets handling specific to this feature: invitation secrets are generated with a CSPRNG, shown once, stored only as a hash, never logged; provider credentials remain with the BFF and are never returned to the browser (ADR-005). Semgrep rules to add under `.claude/semgrep/brightpath-invariants.yml`: fail any identity lookup, bind or merge keyed on email, phone or national id; any storage of an invitation secret outside a hash column; any default-true relationship purpose flag; any read of the relationship tables without a tenant and learner/leaf predicate; and any role-label authorization in identity code (capability checks only).

---

## Code Quality & Consistency

Layering is controller -> service -> helper: controllers validate DTOs and delegate (cap 150 lines), services orchestrate (cap 200 lines), and scope predicates, transitions and policy rules live in extracted `-helper.ts` / `-guard.ts` files (uncapped); portal sources stay under 300 lines per file by extracting components and hooks. The god-files guard denies growing an over-limit file, so plan edits under the caps. Errors use the registered error envelope and codes (BP-ERROR-CONTRACT-001); ids follow BP-IDENTIFIER-CONTRACT-001. Never hand-edit generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients); regenerate through the pinned scripts and review the whole diff. Naming follows the existing module conventions (`<module>.controller.ts`, `<module>-<concern>.helper.ts`, DTOs under `dto/` with `*.dto.spec.ts`).

Existing modules to reuse and extend (from the D3 write paths): `backend/src/guardians`, `backend/src/guardians/dto`, `backend/src/parents`, `backend/src/parents/dto`, `backend/src/users`, `backend/src/users/dto`. Reuse `common/organization-scope.helper`, `common/keyset-pagination.helper` and `common/tenant-timezone.util` rather than re-implementing scope, paging or timezone logic.

Concrete reuse: keep `user-role-admin-authority.helper.ts`, `user-role-grant.helper.ts`, `user-role-membership-transaction.helper.ts` and `users-deprovision.helper.ts` as patterns; the guardian link, import and consent code under `backend/src/guardians` and `backend/src/parents` must be split into purpose-specific helpers (`relationship-transition.helper.ts`, `relationship-projection.helper.ts`, `invitation-issue.helper.ts`, `invitation-accept.helper.ts`, `context-selection.helper.ts`) rather than grown in place; role names come from the backend capability vocabulary and are generated into the clients, never duplicated hierarchies. Portal identity screens, when added, stay under 300 lines per file.

---

## UX Content, Design System & Accessibility

Web uses MUI v7 only (`sx` or `styled()`, no Tailwind in new code) with the portal theme tokens; native Material 3 is not in scope for the first-school profile. Information architecture follows ROUTE_CLASSIFICATION.md (admin workflows under `/portal/*`); navigation and discovery show only operations the active release profile lists, and a deep link to a disabled operation is denied by the server. Copy is plain language: every error says what happened and what to do next, never blames the user and never exposes internal ids or provider text (UX_SPEC). Required screen states for every view: loading, empty, partial, error, offline, stale, denied, conflict, success. Localisation and RTL readiness: strings externalised, no concatenated sentences, plural and gender formatting through the message system, long and multi-part names and non-Latin scripts supported, dates and numbers formatted by locale in the school timezone; the first profile ships English only (OWNER-UX-001). Responsive and low-bandwidth: usable at phone width on a current low-end Android in Chrome, no unbounded lists or images, skeletons instead of spinners that hide layout, and no feature depends on a service worker.

Accessibility checks (WCAG 2.2 AA, BP-GLOBAL-AC-008) and how they are tested: keyboard-only completion of each journey (Vitest plus manual script), accessible names, roles and live regions for status and conflict messages (testing-library queries by role), colour contrast of tokens (design token check), target size at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), focus order and focus return for dialogs, reduced motion, screen-reader pass on the primary journeys (NVDA with Chrome) recorded as profile evidence, and error identification in text rather than colour alone.

Copy examples: invitation refusal "This link can't be used. Ask your school to send a new one." (identical for expired, revoked, replayed and wrong account); contact change "We sent a code to your current number. If you can't get it, ask your school to help."; context picker "Choose a school. You will only see that school's information."; relationship revoke "This person can no longer see this learner's {purpose}. Their other access is unchanged." Pickup and emergency screens use neutral, safeguarding-aware wording and never present a guardian role as automatic pickup permission.

---

## Compliance & Data Governance

Governing decisions are LB-08 (legal and privacy matrix, retention, lawful basis, rights handling) and the planning default of a standalone, staff-only, English-medium day school whose country is the owner's one outstanding fact (LB-04-FACTS). No legal period, lawful basis or cross-border conclusion is asserted here; each is a planning value for counsel. The platform principles that apply to every data class below: minimise at collection, bind to a purpose, redact from telemetry, encrypt as required, retain and delete under the approved data-class policy, and keep an audit trail of protected mutations (BP-GLOBAL-AC-007).

| Data class | Treatment |
|---|---|
| Identity subject, principal and contact points | Personal data; minimised; contact is discovery evidence only; retention per account status and LB-08 |
| Invitation records | Credential-adjacent; secret stored as a hash and removed on consumption/expiry; hash retained for replay detection for a period counsel sets (OPEN) |
| Learner relationships (guardian, payer, sponsor, pickup, emergency contact) | Children's family and custody data; purpose-bound, consent/legal-basis recorded where applicable; disputes and custody restrictions override stale access |
| Account status and contact change history | Security records; retained as lawful history |
| Support-access approvals | Audit class; reason-required and alerted |
| Audit facts | Opaque ids and operation names |

Lawful basis and consent: consent is used only when valid, specific, informed, age- and authority-appropriate, versioned and withdrawable, never a blanket enrolment checkbox (BLUEPRINT.md 12.7, 15.8); the age of adult authority and custody rules are jurisdiction values from counsel's matrix (LB-08). Retention and deletion: relationship and binding history is lawful immutable history; rights handling appends corrections and reconciles copies. Subject access and export: manual through the school in V1 (LB-08-RIGHTS-INCIDENT). Cross-border: hosting region OPEN (J-C06, LB-04-FACTS). Processor obligations: Vercel, Supabase and the single transactional email provider (OWNER-PROVIDER-001) under counsel's agreement.

---

## Documentation & Support

API documentation is the generated OpenAPI/Swagger from DTO and decorator metadata (`backend/openapi.json`); every new endpoint carries summary, DTO schemas, error responses and an example. Docs to update in the same change as the code: `docs/architecture/ROUTE_CLASSIFICATION.md` for new portal routes, `docs/architecture/RBAC.md` for the capability additions, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only through the governed graph process, and the living reference for the feature. Release notes name the profile row and state plainly whether the operation is enabled. Training material and support routes are written only for operations the active profile enables; for the first school, nothing in this feature is enabled, so no end-user guide ships with it.

When enabled: an administrator guide for inviting staff and recovering a wrong invitation (revoke and re-issue), a runbook for fencing a compromised account, and a relationship reference stating each purpose's minimum projection. `docs/architecture/RBAC.md` records that a role label never grants a relationship and that guardian/payer/pickup/emergency purposes are independent. Until enabled, the Blueprint reconciliation is the only statement.

---

## Blueprint Reconciliation

Normative spans: BLUEPRINT.md 2.3 (identity, principal, membership and relationships are separate; contact is mutable and not a key; invitation is single-use and hashed), 3.1 (the principal-to-operation authority chain and server-authorized tenant selection), 4.1 to 4.3 (registration is server-authorized idempotent transitions; staff invitation; provider subject binding by explicit ceremony; matching verified email is discovery evidence), 4.5 (relationships are purpose-specific; role names are not authority; support access separate), 4.6 (protected boundary), 7.2 and 7.3 (applicant contact is not an account or guardian; relationship invariants and atomic transitions), 8.1 (explicit-proof linking for staff), 9.2 (unambiguous payer applicability), 12.7 (custody overrides stale access), 13.3 (roles do not choose scope), 17.2 (tenant bootstrap and invitations).

**Resolved points**
- Blueprint 4.2 says invitation expiry comes from reviewed configuration, not a hard-coded duration; OWNER-INVITE-001 Option A proposes 72 hours. Resolved: 72 hours is a configuration value proposed for the first school (not a constant in this spec), pending owner approval.
- Blueprint 2.3 lists "communication recipient" as a separate relationship; the PRODUCT_SPEC identity rows in this feature do not include it as its own requirement. Resolved: the relationship model supports the purpose, and its requirement is owned by the communications features.
- Blueprint lists account status, contact change, age transition and multi-tenant switching as required workflows; OWNER-IDENTITY-001 (delegated) turns all four off for release 1 and uses revoke-and-reinvite instead. Not a contradiction of the requirements: the profile narrows which rows are enabled. The requirements stay as specified.
- Blueprint 4.1 states that named Product Specification IDs in section 4 are pending candidate semantics; accepted ADR-005 and ADR-006 govern. Resolved: this spec follows the ADRs where they differ.

**Contradictions between the live code and the Blueprint spans**
- `student_guardians` merges guardian, emergency contact, pickup and primary-contact purposes and defaults `can_pickup` and `is_emergency_contact` to true, against 2.3 and 7.3 (purpose-specific, with proof and dispute state).
- `user_invitations` and `user_invitations_v2` store the token unhashed and a role string, against 2.3 and 4.2 (hashed at rest, no role assignment at issue).
- `guardians` has no school scope and `GET /guardians/phone/:phone` resolves identity by contact, against 2.3 and 7.3.
- Hire writes `user_roles` from a request-supplied role and invitations store a free-text role string, against 4.2 and 8.1 (an invitation creates no role assignment).

**OPEN items**
- OPEN (decision id `DECISION::BP-ACCOUNT-AGE-TRANSITION-001`): the jurisdiction's age of adult authority and transition rules (LB-08).
- OPEN (decision id `DECISION::BP-ACCOUNT-STATUS-001`): the allowed-edge table and appeal path (OWNER-IDENTITY-001 turns the ceremony off for release 1).
- OPEN (decision id `DECISION::BP-GUARDIAN-LINK-001`): consent basis and custody evidence classes per jurisdiction (LB-08).
- OPEN (decision id `DECISION::BP-PAYER-LINK-001`): sponsor and payer proof classes (finance features and LB-07).
- OPEN (decision id `DECISION::BP-PRINCIPAL-BIND-001`): the owner approval of the delegated OWNER-IDENTITY-001 ceremonies (TRUST-R1/PROFILE-R1).

### Source candidates and spans (from BLUEPRINT_RECONCILIATION.json)

| Candidate | Outcome | Disposition | Carried by |
|---|---|---|---|
| `BP-CAND-0041` | Contacts, people, accounts and domain relationships stay distinct. | ACCEPTED | BP-GUARDIAN-LINK-001 (FR-018), BP-PAYER-LINK-001 (FR-021), BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0043` | Shared or reassigned contact details cannot hijack identities. | ACCEPTED | BP-ACCOUNT-CONTACT-001 (FR-014), BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0044` | Multi-tenant users select only live authorized memberships. | ACCEPTED | BP-ACCOUNT-MULTITENANT-001 (FR-015) |
| `BP-CAND-0046` | Each learner relationship grants only its approved purpose. | ACCEPTED | BP-EMERGENCY-CONTACT-LINK-001 (FR-017), BP-GUARDIAN-LINK-001 (FR-018), BP-PAYER-LINK-001 (FR-021), BP-PICKUP-LINK-001 (FR-022), BP-SPONSOR-LINK-001 (FR-024) |
| `BP-CAND-0047` | Invitation acceptance atomically binds current identity and delegation. | ACCEPTED | BP-INVITATION-ACCEPT-001 (FR-019), BP-INVITATION-ISSUE-001 (FR-020) |
| `BP-CAND-0048` | Mistaken identities can be corrected without orphaning authority. | ACCEPTED | BP-ACCOUNT-AGE-TRANSITION-001 (FR-013), BP-ACCOUNT-CONTACT-001 (FR-014), BP-ACCOUNT-STATUS-001 (FR-016) |
| `BP-CAND-0077` | Each request resolves the live principal-to-operation authority chain. | ACCEPTED | BP-ACCOUNT-MULTITENANT-001 (FR-015) |
| `BP-CAND-0078` | Tenant switching fences prior data before another scope renders. | ACCEPTED | BP-ACCOUNT-MULTITENANT-001 (FR-015) |
| `BP-CAND-0103` | Registration is recoverable server-authorized state, not client write choreography. | ACCEPTED | BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0104` | Approved credential ceremonies bind identity without exposing secrets. | ACCEPTED | BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0108` | Inviters cannot delegate beyond current authority. | ACCEPTED | BP-INVITATION-ISSUE-001 (FR-020) |
| `BP-CAND-0109` | Admissions contact is not an authenticated account or guardian. | ACCEPTED | BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0110` | Multi-learner access is the live union of authorized relationships. | ACCEPTED | BP-GUARDIAN-LINK-001 (FR-018) |
| `BP-CAND-0111` | Relationship changes propagate across every disclosure and replay path. | ACCEPTED | BP-GUARDIAN-LINK-001 (FR-018), BP-PAYER-LINK-001 (FR-021) |
| `BP-CAND-0115` | Provider subject linking never relies on email equality. | ACCEPTED | BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0124` | Security and account changes invalidate applicable sessions. | ACCEPTED | BP-ACCOUNT-STATUS-001 (FR-016) |
| `BP-CAND-0130` | Relationship and assignment authority cannot be widened by staff titles. | ACCEPTED | BP-EMERGENCY-CONTACT-LINK-001 (FR-017), BP-GUARDIAN-LINK-001 (FR-018), BP-PAYER-LINK-001 (FR-021), BP-PICKUP-LINK-001 (FR-022), BP-SPONSOR-LINK-001 (FR-024) |
| `BP-CAND-0203` | Relationship transitions retain provenance and immediate backend revocation visibility. | ACCEPTED | BP-EMERGENCY-CONTACT-LINK-001 (FR-017), BP-GUARDIAN-LINK-001 (FR-018), BP-PAYER-LINK-001 (FR-021), BP-PICKUP-LINK-001 (FR-022), BP-SPONSOR-LINK-001 (FR-024) |
| `BP-CAND-0218` | People, employment, accounts and payees are linked only by explicit proof. | ACCEPTED | BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0253` | Each invoice line proves unambiguous payer and fee applicability. | ACCEPTED | BP-PAYER-LINK-001 (FR-021) |
| `BP-CAND-0349` | Guardian, payer, pickup and emergency relationships grant different purpose scopes. | ACCEPTED | BP-EMERGENCY-CONTACT-LINK-001 (FR-017), BP-GUARDIAN-LINK-001 (FR-018), BP-PAYER-LINK-001 (FR-021), BP-PICKUP-LINK-001 (FR-022), BP-SPONSOR-LINK-001 (FR-024) |
| `BP-CAND-0361` | Context selection and dashboard data derive from authorized assignments. | ACCEPTED | BP-ACCOUNT-MULTITENANT-001 (FR-015), BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0467` | Provision tenant topology and bootstrap grants idempotently after an approved identity ceremony. | ACCEPTED | BP-PRINCIPAL-BIND-001 (FR-023) |
| `BP-CAND-0469` | Issue and accept invitations as single-use scoped authorizations without implicit identity linkage. | ACCEPTED | BP-INVITATION-ACCEPT-001 (FR-019), BP-INVITATION-ISSUE-001 (FR-020) |

| Span | BLUEPRINT.md location | Classification | Excerpt | Candidate |
|---|---|---|---|---|
| `BP-SPAN-0065` | ## 2.2 Tenant and organization topology > ## 2.3 Identity, principal, membership and relationships | NORMATIVE | Supabase Auth subject, BrightPath person/principal, tenant membership, staff employment/assignment, application role grant and learner relationship are separate: | `BP-CAND-0041` |
| `BP-SPAN-0329` | ## 7.2 Admission state machine > ## 7.3 Principal and learner relationships | NORMATIVE | Applicant contact, Supabase subject, BrightPath principal, learner identity, guardian, payer, sponsor, pickup, emergency contact and communication recipient are independently verified records. Shared/reassigned email or phone, a... | `BP-CAND-0041` |
| `BP-SPAN-0067` | ## 2.2 Tenant and organization topology > ## 2.3 Identity, principal, membership and relationships | NORMATIVE | - Contact email/phone is mutable, possibly shared/reassigned, and cannot be the identity primary key or silent merge key. | `BP-CAND-0043` |
| `BP-SPAN-0174` | ### Registration for Staff Members (Invitation-Based) > ### Registration for Parents | NORMATIVE | 2. Account invitation and acceptance use the single-use identity binding above. Neither matching email nor phone automatically creates or joins a principal, relationship or household. Contact reassignment, recycled numbers... | `BP-CAND-0043` |
| `BP-SPAN-0068` | ## 2.2 Tenant and organization topology > ## 2.3 Identity, principal, membership and relationships | NORMATIVE | - A principal may hold independently effective tenant/school memberships. The selected tenant context is authorized from server state. | `BP-CAND-0044` |
| `BP-SPAN-0070` | ## 2.2 Tenant and organization topology > ## 2.3 Identity, principal, membership and relationships | NORMATIVE | - Guardian, payer, sponsor, pickup, emergency contact and communication recipient are separate purpose-specific, effective-dated learner relationships with proof, dispute/custody restrictions and revocation. | `BP-CAND-0046` |
| `BP-SPAN-0173` | ### Registration for Staff Members (Invitation-Based) > ### Registration for Parents | NORMATIVE | 1. An authorized workflow establishes a purpose-specific, effective-dated learner relationship only after the configured identity, consent, custody, safeguarding and dispute checks. Guardian, emergency contact, pickup... | `BP-CAND-0046` |
| `BP-SPAN-0330` | ## 7.2 Admission state machine > ## 7.3 Principal and learner relationships | NORMATIVE | Each relationship has tenant and applicable school/learner/purpose scope, provenance, effective interval, consent/legal basis where applicable, dispute and custody/safeguarding restrictions, and independent revocation.... | `BP-CAND-0046` |
| `BP-SPAN-0071` | ## 2.2 Tenant and organization topology > ## 2.3 Identity, principal, membership and relationships | NORMATIVE | - Invitation/linking is a durable single-use authorization that is hashed at rest and consumed atomically only after provider identity and issuer authority are revalidated. It does not create a random password or active grant. | `BP-CAND-0047` |
| `BP-SPAN-0169` | ### Registration Flow for School Owner (Tenant Creation) > ### Registration for Staff Members (Invitation-Based) | NORMATIVE | 2. The invitation stores only a hash of a high-entropy, purpose-bound, single-use secret. Its expiry comes from reviewed configuration rather than a hard-coded duration. Creating an invitation does not create an active user... | `BP-CAND-0047` |
| `BP-SPAN-0072` | ## 2.2 Tenant and organization topology > ## 2.3 Identity, principal, membership and relationships | NORMATIVE | Merge/split mistaken person identities, orphan provider/application records, contact change, account compromise, staff exit and minor/adult transition need explicit versioned workflows before the identity model is... | `BP-CAND-0048` |
| `BP-SPAN-0116` | # 3. Tenancy, Organization & Entitlement > ## 3.1 Tenant and leaf-school topology | NORMATIVE | Every request/action resolves: ```text canonical principal → selected authorized tenant membership → exact group/leaf-school and resource/purpose → live role/relationship capability → release profile + entitlement/quota/elevation... | `BP-CAND-0077` |
| `BP-SPAN-0183` | ## 4.3 Login & Authentication Flows > ### Common ceremony requirements | NORMATIVE | 4. After authentication, NestJS resolves current principal status, every authorized tenant/leaf-school choice, relationship/resource scope, subscription/profile capability, elevation and revocation. A host name, client-supplied... | `BP-CAND-0077` |
| `BP-SPAN-0223` | ## 4.6 Authorization Enforcement > ### Protected boundary | NORMATIVE | 2. Resolve the live BrightPath principal and selected tenant context. Tenant membership comes from server state, not host text, request body or token role claims. | `BP-CAND-0077` |
| `BP-SPAN-0117` | # 3. Tenancy, Organization & Entitlement > ## 3.1 Tenant and leaf-school topology | NORMATIVE | A host/subdomain, request header/body/query, client token role/tenant claim, route visibility or cached state cannot create membership or scope. Multi-tenant selection is server-authorized and session-bound; changing it rotates/... | `BP-CAND-0078` |
| `BP-SPAN-0184` | ## 4.3 Login & Authentication Flows > ### Common ceremony requirements | NORMATIVE | 5. Multiple valid memberships produce an authorized tenant-selection step. The selected context is bound to the server-side portal session or validated on each Flutter request; switching context rotates/rebinds state and cannot... | `BP-CAND-0078` |
| `BP-SPAN-0159` | ## 4.1 Identity-provider and session boundary > ## 4.2 User Registration & Onboarding | NORMATIVE | The named Product Specification IDs in this section are pending candidate semantics, not current authority; accepted ADR-005/ADR-006 govern their exact decisions. Generated OpenAPI inventories implemented HTTP shapes but cannot... | `BP-CAND-0103` |
| `BP-SPAN-0161` | ## 4.2 User Registration & Onboarding > ### Registration Flow for School Owner (Tenant Creation) | NORMATIVE | 1. The user starts only an owner-approved identity ceremony. Every NestJS wire operation is exposed by the generated contract; an approved native provider ceremony follows its separately reviewed adapter contract. Once the... | `BP-CAND-0104` |
| `BP-SPAN-0168` | ### Registration Flow for School Owner (Tenant Creation) > ### Registration for Staff Members (Invitation-Based) | NORMATIVE | 1. A currently authorized delegator creates a durable pending invitation for an exact tenant, leaf school, role/capability ceiling, resource scope and intended contact. NestJS validates delegation authority, separation of duty... | `BP-CAND-0108` |
| `BP-SPAN-0172` | ### Registration for Staff Members (Invitation-Based) > ### Registration for Parents | NORMATIVE | Admissions may record a prospective contact, but that record is not an account, authenticated identity, guardian authority or payment authority. | `BP-CAND-0109` |
| `BP-SPAN-0175` | ### Registration for Staff Members (Invitation-Based) > ### Registration for Parents | NORMATIVE | 3. Multi-learner access requires a separately authorized relationship for each learner and school. The server derives the visible learner set on every protected request; a client-provided child list or prior offline projection... | `BP-CAND-0110` |
| `BP-SPAN-0176` | ### Registration for Staff Members (Invitation-Based) > ### Registration for Parents | NORMATIVE | 4. Added, narrowed, expired, disputed and revoked relationships are tested across list/detail, grades, attendance, finance, messaging, notifications, documents, exports, downloads and offline replay as required by... | `BP-CAND-0111` |
| `BP-SPAN-0182` | ## 4.3 Login & Authentication Flows > ### Common ceremony requirements | NORMATIVE | 3. A provider subject is bound to a BrightPath principal only through an explicit, auditable linking or invitation ceremony. Matching verified email addresses is discovery evidence, not authorization to merge accounts. | `BP-CAND-0115` |
| `BP-SPAN-0204` | ### Native and authorized non-browser sessions > ### Refresh, logout, and bounded revocation propagation | NORMATIVE | 2. Logout, compromise, password reset/change, account suspension, tenant suspension, and role removal revoke or invalidate the applicable Supabase sessions and BrightPath BFF sessions. | `BP-CAND-0124` |
| `BP-SPAN-0212` | ### Refresh, logout, and bounded revocation propagation > ## 4.5 Role, Relationship & Capability Model | NORMATIVE | Guardian, payer, sponsor, pickup, emergency-contact and learner authority comes from current purpose-specific relationships, not a generic “parent” role. Teacher/class/subject and staff/department assignments are effective-dated... | `BP-CAND-0130` |
| `BP-SPAN-0331` | ## 7.2 Admission state machine > ## 7.3 Principal and learner relationships | NORMATIVE | Create, accept, dispute, narrow, supersede and revoke are idempotent versioned transitions. The relationship fact and its required audit/outbox record commit atomically, so a partial write cannot grant access without provenance... | `BP-CAND-0203` |
| `BP-SPAN-0354` | # 8. Staff & HR Management > ## 8.1 Staff identity, employment and access boundaries | NORMATIVE | A person, provider identity, applicant, employment relationship, school assignment, professional credential, application role, payroll payee and bank destination are separate records: - A stable person/principal link is... | `BP-CAND-0218` |
| `BP-SPAN-0403` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | 2. Resolve each learner/payer obligation and every exact line independently; stale enrollment, duplicate relationship, missing currency or ambiguous applicability fails visibly rather than defaulting. | `BP-CAND-0253` |
| `BP-SPAN-0547` | ## 12.6 Communications and reach > ## 12.7 Privacy, residency and safeguarding | NORMATIVE | Guardian, payer, pickup and emergency-contact relationships are purpose-specific and custody/safeguarding restrictions override stale access. Consent is not a blanket enrollment checkbox; minor/adult authority and withdrawal are... | `BP-CAND-0349` |
| `BP-SPAN-0570` | ## 13.2 Surface boundaries > ## 13.3 Capability-driven information architecture | NORMATIVE | Role names choose neither a dashboard nor data scope. A user with multiple assignments selects only server-authorized tenant/school context, and context change purges/repartitions projections before rendering. Public roadmap... | `BP-CAND-0361` |
| `BP-SPAN-0736` | ## 17.1 Required state-machine definition > ## 17.2 Tenant bootstrap, identity and invitation | NORMATIVE | Tenant creation starts after an approved Supabase identity ceremony and accepts one versioned idempotent NestJS command. It atomically establishes/reconciles the tenant, organization topology, school profile, principal, bootstrap... | `BP-CAND-0467` |
| `BP-SPAN-0738` | ## 17.1 Required state-machine definition > ## 17.2 Tenant bootstrap, identity and invitation | NORMATIVE | Staff/guardian invitations are pending, scope/purpose-bound, single-use authorizations. They create no active user, random password or role. Acceptance binds a verified provider subject only after revalidating inviter authority... | `BP-CAND-0469` |

### Requirement decisions (from BLUEPRINT_REQUIREMENT_DECISIONS.json)

| Requirement | Decision id | Disposition | Register parent | Source refs | Candidates |
|---|---|---|---|---|---|
| `BP-ACCOUNT-AGE-TRANSITION-001` | `DECISION::BP-ACCOUNT-AGE-TRANSITION-001` | APPROVED_REQUIREMENT | BP-IDENTITY-AUTHN-001|BP-IDENTITY-SESSION-001 | BLUEPRINT.md§4\|BLUEPRINT.md§17.2 | BP-CAND-0048 |
| `BP-ACCOUNT-CONTACT-001` | `DECISION::BP-ACCOUNT-CONTACT-001` | APPROVED_REQUIREMENT | BP-IDENTITY-AUTHN-001|BP-IDENTITY-SESSION-001 | BLUEPRINT.md§4\|BLUEPRINT.md§17.2 | BP-CAND-0043, BP-CAND-0048 |
| `BP-ACCOUNT-MULTITENANT-001` | `DECISION::BP-ACCOUNT-MULTITENANT-001` | APPROVED_REQUIREMENT | BP-IDENTITY-AUTHN-001|BP-IDENTITY-SESSION-001 | BLUEPRINT.md§4\|BLUEPRINT.md§17.2 | BP-CAND-0044, BP-CAND-0077, BP-CAND-0078, BP-CAND-0361 |
| `BP-ACCOUNT-STATUS-001` | `DECISION::BP-ACCOUNT-STATUS-001` | APPROVED_REQUIREMENT | BP-IDENTITY-AUTHN-001|BP-IDENTITY-SESSION-001 | BLUEPRINT.md§4\|BLUEPRINT.md§17.2 | BP-CAND-0048, BP-CAND-0124 |
| `BP-EMERGENCY-CONTACT-LINK-001` | `DECISION::BP-EMERGENCY-CONTACT-LINK-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§2\|BLUEPRINT.md#BP-CAND-0046\|BLUEPRINT.md#BP-CAND-0130\|BLUEPRINT.md#BP-CAND-0203\|BLUEPRINT.md#BP-CAND-0349 | BP-CAND-0046, BP-CAND-0130, BP-CAND-0203, BP-CAND-0349 |
| `BP-GUARDIAN-LINK-001` | `DECISION::BP-GUARDIAN-LINK-001` | APPROVED_REQUIREMENT | BP-LEARNER-RELATIONSHIP-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5 | BP-CAND-0041, BP-CAND-0046, BP-CAND-0110, BP-CAND-0111, BP-CAND-0130, BP-CAND-0203, BP-CAND-0349 |
| `BP-INVITATION-ACCEPT-001` | `DECISION::BP-INVITATION-ACCEPT-001` | APPROVED_REQUIREMENT | BP-IDENTITY-AUTHN-001|BP-IDENTITY-SESSION-001 | BLUEPRINT.md§4\|BLUEPRINT.md§17.2 | BP-CAND-0047, BP-CAND-0469 |
| `BP-INVITATION-ISSUE-001` | `DECISION::BP-INVITATION-ISSUE-001` | APPROVED_REQUIREMENT | BP-IDENTITY-AUTHN-001|BP-IDENTITY-SESSION-001 | BLUEPRINT.md§4\|BLUEPRINT.md§17.2 | BP-CAND-0047, BP-CAND-0108, BP-CAND-0469 |
| `BP-PAYER-LINK-001` | `DECISION::BP-PAYER-LINK-001` | APPROVED_REQUIREMENT | BP-LEARNER-RELATIONSHIP-001 | BLUEPRINT.md§6\|BLUEPRINT.md§7\|BLUEPRINT.md§17.3-17.5 | BP-CAND-0041, BP-CAND-0046, BP-CAND-0111, BP-CAND-0130, BP-CAND-0203, BP-CAND-0253, BP-CAND-0349 |
| `BP-PICKUP-LINK-001` | `DECISION::BP-PICKUP-LINK-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§2\|BLUEPRINT.md#BP-CAND-0046\|BLUEPRINT.md#BP-CAND-0130\|BLUEPRINT.md#BP-CAND-0203\|BLUEPRINT.md#BP-CAND-0349 | BP-CAND-0046, BP-CAND-0130, BP-CAND-0203, BP-CAND-0349 |
| `BP-PRINCIPAL-BIND-001` | `DECISION::BP-PRINCIPAL-BIND-001` | APPROVED_REQUIREMENT | BP-IDENTITY-AUTHN-001|BP-IDENTITY-SESSION-001 | BLUEPRINT.md§4\|BLUEPRINT.md§17.2 | BP-CAND-0041, BP-CAND-0043, BP-CAND-0103, BP-CAND-0104, BP-CAND-0109, BP-CAND-0115, BP-CAND-0218, BP-CAND-0361, BP-CAND-0467 |
| `BP-SPONSOR-LINK-001` | `DECISION::BP-SPONSOR-LINK-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§2\|BLUEPRINT.md#BP-CAND-0046\|BLUEPRINT.md#BP-CAND-0130\|BLUEPRINT.md#BP-CAND-0203\|BLUEPRINT.md#BP-CAND-0349 | BP-CAND-0046, BP-CAND-0130, BP-CAND-0203, BP-CAND-0349 |

Every decision above carries `implementation_approval: false`, `activation_approval: false` and `canonical_blueprint_admission: false`; none selects a policy value, provider, threshold or profile. Draft status of this file follows from that.

---

## Acceptance Criteria (Gherkin)

### US-21.1 — Bind one verified provider subject to one principal through an authorized ceremony

#### Scenario: Contact equality, caller-supplied identity, concurrent bind, subject reuse and cross-tenant swap cannot create (BP-PRINCIPAL-BIND-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** contact equality, caller-supplied identity, concurrent bind, subject reuse and cross-tenant swap cannot create or hijack a principal

#### Scenario: Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs (BP-BLUEPRINT-0041-R01-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the case under test is: Reuse one contact for applicant, staff and payer records
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs
*   **And** each authority requires its own verified binding

#### Scenario: Accept an invitation with a recycled phone or shared inbox (BP-BLUEPRINT-0043-R02-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** accept an invitation with a recycled phone or shared inbox
*   **And** matching contact alone cannot bind another provider subject or create household access

#### Scenario: Interrupt registration after provider identity but before application commit: expose pending/recoverable state (BP-BLUEPRINT-0103-R02-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the case under test is: Interrupt registration after provider identity but before application commit
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** interrupt registration after provider identity but before application commit: expose pending/recoverable state and retry one aggregate without orphan grant or direct database writes

#### Scenario: Unknown subject and rejected credential return identity-opaque outcomes (BP-BLUEPRINT-0104-R02-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** unknown subject and rejected credential return identity-opaque outcomes
*   **And** A native provider ceremony is not falsely listed as a generated NestJS HTTP operation

#### Scenario: Save a prospective contact and verify no principal, guardian, payer (BP-BLUEPRINT-0109-R02-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** save a prospective contact and verify no principal, guardian, payer or tenant membership is created until its distinct authorized ceremony occurs

#### Scenario: Present a verified email equal to another principal's contact with a different provider subject: require explicit (BP-BLUEPRINT-0115-R01-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the case under test is: Present a verified email equal to another principal's contact with a different provider subject
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** present a verified email equal to another principal's contact with a different provider subject: require explicit linking proof and conflict review, not merge

#### Scenario: Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account (BP-BLUEPRINT-0218-R01-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the case under test is: Recruit two applicants sharing email/name/government identifier evidence
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account, payee or bank destination is created without distinct verified linkage

#### Scenario: A multi-school user selects only server-authorized contexts (BP-BLUEPRINT-0361-R02-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** A multi-school user selects only server-authorized contexts
*   **And** switching context shows no prior principal data even transiently and role labels cannot choose a broader dashboard scope

#### Scenario: Race tenant provisioning with lost response and caller-selected owner privilege (BP-BLUEPRINT-0467-R02-AC-001)
*   **Given** a pending invitation for tenant A, a verified provider subject, and a different principal whose contact email equals the subject's email
*   **And** the operation or boundary of `BP-PRINCIPAL-BIND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one verified provider subject to one BrightPath principal through an authorized ceremony
*   **Then** race tenant provisioning with lost response and caller-selected owner privilege
*   **And** one authorized topology/principal/entitlement result is retained and privilege injection fails

---

### US-21.2 — Issue a hashed, scoped invitation within the inviter's current ceiling

#### Scenario: Duplicate contact, concurrent issue, privilege escalation, separation-of-duty conflict, quota (BP-INVITATION-ISSUE-AC-001)
*   **Given** an administrator with a delegation ceiling at leaf S1, a sibling leaf S2, and an invitee contact already present as another identity
*   **And** the operation or boundary of `BP-INVITATION-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one hashed, high-entropy, purpose/scope-bound pending invitation within the inviter's current delegation ceiling
*   **Then** duplicate contact, concurrent issue, privilege escalation, separation-of-duty conflict, quota and delivery failure do not create an active account/grant or expose whether another identity exists

#### Scenario: Race acceptance against revocation and inviter narrowing (BP-BLUEPRINT-0047-R01-AC-001)
*   **Given** an administrator with a delegation ceiling at leaf S1, a sibling leaf S2, and an invitee contact already present as another identity
*   **And** the operation or boundary of `BP-INVITATION-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one hashed, high-entropy, purpose/scope-bound pending invitation within the inviter's current delegation ceiling
*   **Then** race acceptance against revocation and inviter narrowing
*   **And** one hash-bound secret yields one scoped grant or generic refusal, never a random password or preaccepted role

#### Scenario: An inviter requests sibling-school scope, conflicting duty or capability above ceiling: reject pending invitation (BP-BLUEPRINT-0108-R01-AC-001)
*   **Given** an administrator with a delegation ceiling at leaf S1, a sibling leaf S2, and an invitee contact already present as another identity
*   **And** the case under test is: An inviter requests sibling-school scope, conflicting duty or capability above ceiling
*   **And** the operation or boundary of `BP-INVITATION-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one hashed, high-entropy, purpose/scope-bound pending invitation within the inviter's current delegation ceiling
*   **Then** an inviter requests sibling-school scope, conflicting duty or capability above ceiling: reject pending invitation before notification or active grant creation

#### Scenario: Replay an expired/swapped-subject invitation and match the invited email under another identity (BP-BLUEPRINT-0469-R01-AC-001)
*   **Given** an administrator with a delegation ceiling at leaf S1, a sibling leaf S2, and an invitee contact already present as another identity
*   **And** the operation or boundary of `BP-INVITATION-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one hashed, high-entropy, purpose/scope-bound pending invitation within the inviter's current delegation ceiling
*   **Then** replay an expired/swapped-subject invitation and match the invited email under another identity
*   **And** no grant or membership is created

---

### US-21.3 — Accept an invitation once, atomically

#### Scenario: Expiry, revocation, replay, wrong browser/subject/tenant, concurrent acceptance (BP-INVITATION-ACCEPT-AC-001)
*   **Given** one pending single-use invitation, an inviter whose authority is narrowed mid-flight, and a second identity using the same email
*   **And** the operation or boundary of `BP-INVITATION-ACCEPT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one enabled identity ceremony to one still-current pending invitation
*   **Then** expiry, revocation, replay, wrong browser/subject/tenant, concurrent acceptance and narrowed inviter authority produce one generic refusal or one principal/grant—never both or a widened grant

#### Scenario: Race acceptance against revocation and inviter narrowing (BP-BLUEPRINT-0047-R02-AC-001)
*   **Given** one pending single-use invitation, an inviter whose authority is narrowed mid-flight, and a second identity using the same email
*   **And** the operation or boundary of `BP-INVITATION-ACCEPT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one enabled identity ceremony to one still-current pending invitation
*   **Then** race acceptance against revocation and inviter narrowing
*   **And** one hash-bound secret yields one scoped grant or generic refusal, never a random password or preaccepted role

#### Scenario: Replay an expired/swapped-subject invitation and match the invited email under another identity (BP-BLUEPRINT-0469-R02-AC-001)
*   **Given** one pending single-use invitation, an inviter whose authority is narrowed mid-flight, and a second identity using the same email
*   **And** the operation or boundary of `BP-INVITATION-ACCEPT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: bind one enabled identity ceremony to one still-current pending invitation
*   **Then** replay an expired/swapped-subject invitation and match the invited email under another identity
*   **And** no grant or membership is created

---

### US-21.4 — Change a login or notice contact only with proof of old and new authority

#### Scenario: Reused contact, lost old channel, disputed change, provider lag and response loss cannot enumerate, hijack (BP-ACCOUNT-CONTACT-AC-001)
*   **Given** an account whose old contact is unreachable and a new contact that another account already uses
*   **And** the operation or boundary of `BP-ACCOUNT-CONTACT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: change one login/notice contact only after proof of old/new authority and risk-appropriate recovery
*   **Then** reused contact, lost old channel, disputed change, provider lag and response loss cannot enumerate, hijack or leave contradictory account/notification state

#### Scenario: Accept an invitation with a recycled phone or shared inbox (BP-BLUEPRINT-0043-R01-AC-001)
*   **Given** an account whose old contact is unreachable and a new contact that another account already uses
*   **And** the operation or boundary of `BP-ACCOUNT-CONTACT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: change one login/notice contact only after proof of old/new authority and risk-appropriate recovery
*   **Then** accept an invitation with a recycled phone or shared inbox
*   **And** matching contact alone cannot bind another provider subject or create household access

#### Scenario: A mistaken merge must support evidence-reviewed split with per-record provenance (BP-BLUEPRINT-0048-R02-AC-001)
*   **Given** an account whose old contact is unreachable and a new contact that another account already uses
*   **And** the operation or boundary of `BP-ACCOUNT-CONTACT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: change one login/notice contact only after proof of old/new authority and risk-appropriate recovery
*   **Then** A mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing
*   **And** retry cannot duplicate people or silently transfer settled history

---

### US-21.5 — Apply explicit account status transitions

#### Scenario: Every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation (BP-ACCOUNT-STATUS-AC-001)
*   **Given** an active account with live sessions on web and native and a status transition table
*   **And** the operation or boundary of `BP-ACCOUNT-STATUS-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one explicit pending/active/restricted/compromised/suspended/closed account transition
*   **Then** every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation and retained-history outcome is independently proven

#### Scenario: A mistaken merge must support evidence-reviewed split with per-record provenance (BP-BLUEPRINT-0048-R03-AC-001)
*   **Given** an active account with live sessions on web and native and a status transition table
*   **And** the operation or boundary of `BP-ACCOUNT-STATUS-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one explicit pending/active/restricted/compromised/suspended/closed account transition
*   **Then** A mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing
*   **And** retry cannot duplicate people or silently transfer settled history

#### Scenario: Reset password or suspend account while sessions exist on web/native: subsequent protected actions observe the (BP-BLUEPRINT-0124-R02-AC-001)
*   **Given** an active account with live sessions on web and native and a status transition table
*   **And** the case under test is: Reset password or suspend account while sessions exist on web/native
*   **And** the operation or boundary of `BP-ACCOUNT-STATUS-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one explicit pending/active/restricted/compromised/suspended/closed account transition
*   **Then** reset password or suspend account while sessions exist on web/native: subsequent protected actions observe the configured revocation scope without deleting unrelated principal history

---

### US-21.6 — Select or switch only among live tenant and school memberships

#### Scenario: Switching revalidates live grants and atomically repartitions/locks caches, queues, cursors (BP-ACCOUNT-MULTITENANT-AC-001)
*   **Given** a principal with memberships in two tenants, in-flight requests, and a forged host/token tenant claim
*   **And** the operation or boundary of `BP-ACCOUNT-MULTITENANT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: select/switch only among a principal's current tenant and leaf-school assignments
*   **Then** switching revalidates live grants and atomically repartitions/locks caches, queues, cursors and navigation before another scope renders or sends

#### Scenario: Remove one membership between selection and request (BP-BLUEPRINT-0044-R01-AC-001)
*   **Given** a principal with memberships in two tenants, in-flight requests, and a forged host/token tenant claim
*   **And** the operation or boundary of `BP-ACCOUNT-MULTITENANT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: select/switch only among a principal's current tenant and leaf-school assignments
*   **Then** remove one membership between selection and request
*   **And** deny that tenant while preserving unrelated memberships and partitioning local state

#### Scenario: Forge host/token role/tenant input while the principal lacks membership: deny before effect despite visible navigation (BP-BLUEPRINT-0077-R01-AC-001)
*   **Given** a principal with memberships in two tenants, in-flight requests, and a forged host/token tenant claim
*   **And** the case under test is: Forge host/token role/tenant input while the principal lacks membership
*   **And** the operation or boundary of `BP-ACCOUNT-MULTITENANT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: select/switch only among a principal's current tenant and leaf-school assignments
*   **Then** forge host/token role/tenant input while the principal lacks membership: deny before effect despite visible navigation or a previously selected tenant

#### Scenario: Switch tenant while requests and queue drain are in flight: rotate/rebind context (BP-BLUEPRINT-0078-R01-AC-001)
*   **Given** a principal with memberships in two tenants, in-flight requests, and a forged host/token tenant claim
*   **And** the case under test is: Switch tenant while requests and queue drain are in flight
*   **And** the operation or boundary of `BP-ACCOUNT-MULTITENANT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: select/switch only among a principal's current tenant and leaf-school assignments
*   **Then** switch tenant while requests and queue drain are in flight: rotate/rebind context and prevent prior responses from rendering or sending in the new partition

#### Scenario: A multi-school user selects only server-authorized contexts (BP-BLUEPRINT-0361-R01-AC-001)
*   **Given** a principal with memberships in two tenants, in-flight requests, and a forged host/token tenant claim
*   **And** the operation or boundary of `BP-ACCOUNT-MULTITENANT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: select/switch only among a principal's current tenant and leaf-school assignments
*   **Then** A multi-school user selects only server-authorized contexts
*   **And** switching context shows no prior principal data even transiently and role labels cannot choose a broader dashboard scope

---

### US-21.7 — Transition a learner from minor to adult authority at an effective time

#### Scenario: Disputed age, custody restrictions, existing consents/relationships, notice, data access (BP-ACCOUNT-AGE-TRANSITION-AC-001)
*   **Given** a learner whose adult-authority date arrives, an active guardian relationship and a custody restriction
*   **And** the operation or boundary of `BP-ACCOUNT-AGE-TRANSITION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: move a learner from minor/guardian-mediated to the jurisdiction-approved adult authority model at an effective time
*   **Then** disputed age, custody restrictions, existing consents/relationships, notice, data access and correction preserve lawful history without silently retaining or removing guardian authority

#### Scenario: A mistaken merge must support evidence-reviewed split with per-record provenance (BP-BLUEPRINT-0048-R04-AC-001)
*   **Given** a learner whose adult-authority date arrives, an active guardian relationship and a custody restriction
*   **And** the operation or boundary of `BP-ACCOUNT-AGE-TRANSITION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: move a learner from minor/guardian-mediated to the jurisdiction-approved adult authority model at an effective time
*   **Then** A mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing
*   **And** retry cannot duplicate people or silently transfer settled history

---

### US-21.8 — Establish, narrow, dispute and end guardian relationships per learner and purpose

#### Scenario: Identity, consent/authority, custody dispute, effective time (BP-GUARDIAN-LINK-AC-001)
*   **Given** a guardian related to two siblings in different schools of the tenant, one relationship under custody dispute
*   **And** the operation or boundary of `BP-GUARDIAN-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner relationship for an approved guardian purpose
*   **Then** identity, consent/authority, custody dispute, effective time and sibling-learner cases independently gate each projection/action and preserve disputed history

#### Scenario: Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs (BP-BLUEPRINT-0041-R02-AC-001)
*   **Given** a guardian related to two siblings in different schools of the tenant, one relationship under custody dispute
*   **And** the case under test is: Reuse one contact for applicant, staff and payer records
*   **And** the operation or boundary of `BP-GUARDIAN-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner relationship for an approved guardian purpose
*   **Then** reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs
*   **And** each authority requires its own verified binding

#### Scenario: Revoke pickup while preserving payer scope (BP-BLUEPRINT-0046-R01-AC-001)
*   **Given** a guardian related to two siblings in different schools of the tenant, one relationship under custody dispute
*   **And** the operation or boundary of `BP-GUARDIAN-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner relationship for an approved guardian purpose
*   **Then** revoke pickup while preserving payer scope
*   **And** pickup and sensitive health/grade projections deny independently across sibling learners and effective-time boundaries

#### Scenario: Forge a child list containing a sibling-school learner and revoke one real relation: response includes only currently (BP-BLUEPRINT-0110-R01-AC-001)
*   **Given** a guardian related to two siblings in different schools of the tenant, one relationship under custody dispute
*   **And** the case under test is: Forge a child list containing a sibling-school learner and revoke one real relation
*   **And** the operation or boundary of `BP-GUARDIAN-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner relationship for an approved guardian purpose
*   **Then** forge a child list containing a sibling-school learner and revoke one real relation: response includes only currently allowed purpose-specific learners

#### Scenario: Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay (BP-BLUEPRINT-0111-R01-AC-001)
*   **Given** a guardian related to two siblings in different schools of the tenant, one relationship under custody dispute
*   **And** the operation or boundary of `BP-GUARDIAN-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner relationship for an approved guardian purpose
*   **Then** expire or dispute one relationship before grades, finance, messages, documents, events and offline replay
*   **And** each independently denies newly unauthorized access

#### Scenario: A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny (BP-BLUEPRINT-0130-R01-AC-001)
*   **Given** a guardian related to two siblings in different schools of the tenant, one relationship under custody dispute
*   **And** the case under test is: A payer requests pickup/clinical data or a teacher acts after assignment expiry
*   **And** the operation or boundary of `BP-GUARDIAN-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner relationship for an approved guardian purpose
*   **Then** A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny
*   **And** support access needs its separate time-bound approval and alert

#### Scenario: Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains (BP-BLUEPRINT-0203-R01-AC-001)
*   **Given** a guardian related to two siblings in different schools of the tenant, one relationship under custody dispute
*   **And** the case under test is: Race dispute/narrow/revoke with audit failure and queued disclosure
*   **And** the operation or boundary of `BP-GUARDIAN-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner relationship for an approved guardian purpose
*   **Then** race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains
*   **And** no partial grant or invisible revocation

#### Scenario: Revoked custody removes relevant access despite an old enrollment consent box (BP-BLUEPRINT-0349-R01-AC-001)
*   **Given** a guardian related to two siblings in different schools of the tenant, one relationship under custody dispute
*   **And** the operation or boundary of `BP-GUARDIAN-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner relationship for an approved guardian purpose
*   **Then** revoked custody removes relevant access despite an old enrollment consent box
*   **And** rights/deletion preserves lawful immutable history and uses the exact country's approved deadline

---

### US-21.9 — Keep payer and sponsor purposes independent of guardian authority

#### Scenario: The payer sees/settles only delegated obligations (BP-PAYER-LINK-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the operation or boundary of `BP-PAYER-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose
*   **Then** the payer sees/settles only delegated obligations
*   **And** ending payer scope changes neither guardian authority nor settled financial history

#### Scenario: Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs (BP-BLUEPRINT-0041-R03-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the case under test is: Reuse one contact for applicant, staff and payer records
*   **And** the operation or boundary of `BP-PAYER-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose
*   **Then** reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs
*   **And** each authority requires its own verified binding

#### Scenario: Revoke pickup while preserving payer scope (BP-BLUEPRINT-0046-R02-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the operation or boundary of `BP-PAYER-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose
*   **Then** revoke pickup while preserving payer scope
*   **And** pickup and sensitive health/grade projections deny independently across sibling learners and effective-time boundaries

#### Scenario: Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay (BP-BLUEPRINT-0111-R02-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the operation or boundary of `BP-PAYER-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose
*   **Then** expire or dispute one relationship before grades, finance, messages, documents, events and offline replay
*   **And** each independently denies newly unauthorized access

#### Scenario: A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny (BP-BLUEPRINT-0130-R02-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the case under test is: A payer requests pickup/clinical data or a teacher acts after assignment expiry
*   **And** the operation or boundary of `BP-PAYER-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose
*   **Then** A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny
*   **And** support access needs its separate time-bound approval and alert

#### Scenario: Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains (BP-BLUEPRINT-0203-R02-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the case under test is: Race dispute/narrow/revoke with audit failure and queued disclosure
*   **And** the operation or boundary of `BP-PAYER-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose
*   **Then** race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains
*   **And** no partial grant or invisible revocation

#### Scenario: Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal (BP-BLUEPRINT-0253-R02-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the operation or boundary of `BP-PAYER-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose
*   **Then** missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal
*   **And** no zero amount, first relationship or all-students default is substituted

#### Scenario: Revoked custody removes relevant access despite an old enrollment consent box (BP-BLUEPRINT-0349-R02-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the operation or boundary of `BP-PAYER-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish/narrow/end one learner-obligation relationship for an external payer/sponsor purpose
*   **Then** revoked custody removes relevant access despite an old enrollment consent box
*   **And** rights/deletion preserves lawful immutable history and uses the exact country's approved deadline

#### Scenario: A sponsorship proof cannot expose grades, family circumstances or unrelated obligations (BP-SPONSOR-LINK-AC-001)
*   **Given** a payer who is not a guardian, a sponsor with a proof, and a learner with delegated obligations in one currency
*   **And** the operation or boundary of `BP-SPONSOR-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish, narrow or end an effective-dated sponsor purpose independently of guardian and payer grants
*   **Then** A sponsorship proof cannot expose grades, family circumstances or unrelated obligations
*   **And** ending sponsorship leaves separately valid payer/guardian links intact and preserves disputed provenance

---

### US-21.10 — Pickup and emergency-contact relationships grant only their own minimum purpose

#### Scenario: A payer or guardian role cannot itself authorize pickup (BP-PICKUP-LINK-AC-001)
*   **Given** a learner with a guardian, a payer and an emergency contact, a custody dispute and an expired pickup interval
*   **And** the operation or boundary of `BP-PICKUP-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish, dispute, narrow or revoke one learner pickup relationship under current custody and safeguarding policy
*   **Then** A payer or guardian role cannot itself authorize pickup
*   **And** disputed custody, wrong learner, expired interval and revocation deny pickup while independent financial access remains unchanged

#### Scenario: An emergency contact can receive only the policy-permitted minimum incident contact projection (BP-EMERGENCY-CONTACT-LINK-AC-001)
*   **Given** a learner with a guardian, a payer and an emergency contact, a custody dispute and an expired pickup interval
*   **And** the operation or boundary of `BP-EMERGENCY-CONTACT-LINK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: establish, narrow or revoke one purpose-bound emergency contact relationship
*   **Then** an emergency contact can receive only the policy-permitted minimum incident contact projection
*   **And** it grants no routine grade, health-record, payer or pickup access and revokes independently

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPA-IDENTITY-RELATIONSHIPS.json`. D1 rows prove the specification trace; D2 the nonactivating policy-input and target-contract boundary; D3 the server trust/data primitive; D4 the joined journey across admitted surfaces; D5 target acceptance, adverse cases, mutation and recovery evidence.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| US-21.7 Disputed age, custody restrictions, existing consents/relationships, notice, data access | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-ACCOUNT-AGE-TRANSITION-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.7 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-BLUEPRINT-0048-R04-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.4 Reused contact, lost old channel, disputed change, provider lag and response loss cannot enumerate, hijack | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-ACCOUNT-CONTACT-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.4 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0043-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.4 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0048-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.6 Switching revalidates live grants and atomically repartitions/locks caches, queues, cursors | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-ACCOUNT-MULTITENANT-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.6 Remove one membership between selection and request | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0044-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.6 Forge host/token role/tenant input while the principal lacks membership: deny before effect despite visible navigation | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0077-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.6 Switch tenant while requests and queue drain are in flight: rotate/rebind context | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0078-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.6 A multi-school user selects only server-authorized contexts | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0361-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.5 Every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-ACCOUNT-STATUS-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.5 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0048-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.5 Reset password or suspend account while sessions exist on web/native: subsequent protected actions observe the | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0124-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.10 An emergency contact can receive only the policy-permitted minimum incident contact projection | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-EMERGENCY-CONTACT-LINK-001 | BP-EMERGENCY-CONTACT-LINK-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.8 Identity, consent/authority, custody dispute, effective time | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-GUARDIAN-LINK-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.8 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0041-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.8 Revoke pickup while preserving payer scope | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0046-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.8 Forge a child list containing a sibling-school learner and revoke one real relation: response includes only currently | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0110-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.8 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0111-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.8 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0130-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.8 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0203-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.8 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0349-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.3 Expiry, revocation, replay, wrong browser/subject/tenant, concurrent acceptance | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-INVITATION-ACCEPT-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.3 Race acceptance against revocation and inviter narrowing | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0047-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.3 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0469-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.2 Duplicate contact, concurrent issue, privilege escalation, separation-of-duty conflict, quota | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-INVITATION-ISSUE-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.2 Race acceptance against revocation and inviter narrowing | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0047-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.2 An inviter requests sibling-school scope, conflicting duty or capability above ceiling: reject pending invitation | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0108-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.2 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0469-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 The payer sees/settles only delegated obligations | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-PAYER-LINK-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0041-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 Revoke pickup while preserving payer scope | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0046-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0111-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0130-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0203-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0253-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0349-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.10 A payer or guardian role cannot itself authorize pickup | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PICKUP-LINK-001 | BP-PICKUP-LINK-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Contact equality, caller-supplied identity, concurrent bind, subject reuse and cross-tenant swap cannot create | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-PRINCIPAL-BIND-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0041-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0043-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Interrupt registration after provider identity but before application commit: expose pending/recoverable state | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0103-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Unknown subject and rejected credential return identity-opaque outcomes | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0104-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Save a prospective contact and verify no principal, guardian, payer | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0109-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Present a verified email equal to another principal's contact with a different provider subject: require explicit | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0115-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0218-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 A multi-school user selects only server-authorized contexts | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0361-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.1 Race tenant provisioning with lost response and caller-selected owner privilege | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0467-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.9 A sponsorship proof cannot expose grades, family circumstances or unrelated obligations | PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS | BP-SPONSOR-LINK-001 | BP-SPONSOR-LINK-AC-001 | `SPEC-CASE requirement-trace` |
| US-21.7 Disputed age, custody restrictions, existing consents/relationships, notice, data access | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-ACCOUNT-AGE-TRANSITION-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-ACCOUNT-AGE-TRANSITION-AC-001 disputed age, custody restrictions, existing consents/relationships` |
| US-21.7 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-BLUEPRINT-0048-R04-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0048-R04-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.4 Reused contact, lost old channel, disputed change, provider lag and response loss cannot enumerate, hijack | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-ACCOUNT-CONTACT-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-ACCOUNT-CONTACT-AC-001 reused contact, lost old channel, disputed change, provider lag` |
| US-21.4 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0043-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0043-R01-AC-001 accept an invitation with a recycled phone or shared inbox` |
| US-21.4 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0048-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0048-R02-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.6 Switching revalidates live grants and atomically repartitions/locks caches, queues, cursors | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-ACCOUNT-MULTITENANT-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-ACCOUNT-MULTITENANT-AC-001 switching revalidates live grants and atomically repartitions/locks` |
| US-21.6 Remove one membership between selection and request | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0044-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0044-R01-AC-001 remove one membership between selection and request` |
| US-21.6 Forge host/token role/tenant input while the principal lacks membership: deny before effect despite visible navigation | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0077-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0077-R01-AC-001 forge host/token role/tenant input while the principal lacks` |
| US-21.6 Switch tenant while requests and queue drain are in flight: rotate/rebind context | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0078-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0078-R01-AC-001 switch tenant while requests and queue drain are in flight` |
| US-21.6 A multi-school user selects only server-authorized contexts | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0361-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0361-R01-AC-001 a multi-school user selects only server-authorized contexts` |
| US-21.5 Every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-ACCOUNT-STATUS-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-ACCOUNT-STATUS-AC-001 every allowed and forbidden edge, session/device effect` |
| US-21.5 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0048-R03-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0048-R03-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.5 Reset password or suspend account while sessions exist on web/native: subsequent protected actions observe the | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0124-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0124-R02-AC-001 reset password or suspend account while sessions exist on web/native` |
| US-21.10 An emergency contact can receive only the policy-permitted minimum incident contact projection | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-EMERGENCY-CONTACT-LINK-001 | BP-EMERGENCY-CONTACT-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-EMERGENCY-CONTACT-LINK-AC-001 an emergency contact can receive only the policy-permitted minimum` |
| US-21.8 Identity, consent/authority, custody dispute, effective time | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-GUARDIAN-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-GUARDIAN-LINK-AC-001 identity, consent/authority, custody dispute, effective time` |
| US-21.8 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0041-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0041-R02-AC-001 reuse one contact for applicant, staff` |
| US-21.8 Revoke pickup while preserving payer scope | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0046-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0046-R01-AC-001 revoke pickup while preserving payer scope` |
| US-21.8 Forge a child list containing a sibling-school learner and revoke one real relation: response includes only currently | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0110-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0110-R01-AC-001 forge a child list containing a sibling-school learner` |
| US-21.8 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0111-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0111-R01-AC-001 expire or dispute one relationship before grades, finance, messages` |
| US-21.8 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0130-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0130-R01-AC-001 a payer requests pickup/clinical data` |
| US-21.8 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0203-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0203-R01-AC-001 race dispute/narrow/revoke with audit failure` |
| US-21.8 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0349-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0349-R01-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-21.3 Expiry, revocation, replay, wrong browser/subject/tenant, concurrent acceptance | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-INVITATION-ACCEPT-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-INVITATION-ACCEPT-AC-001 expiry, revocation, replay, wrong browser/subject/tenant` |
| US-21.3 Race acceptance against revocation and inviter narrowing | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0047-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0047-R02-AC-001 race acceptance against revocation and inviter narrowing` |
| US-21.3 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0469-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0469-R02-AC-001 replay an expired/swapped-subject invitation` |
| US-21.2 Duplicate contact, concurrent issue, privilege escalation, separation-of-duty conflict, quota | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-INVITATION-ISSUE-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-INVITATION-ISSUE-AC-001 duplicate contact, concurrent issue, privilege escalation` |
| US-21.2 Race acceptance against revocation and inviter narrowing | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0047-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0047-R01-AC-001 race acceptance against revocation and inviter narrowing` |
| US-21.2 An inviter requests sibling-school scope, conflicting duty or capability above ceiling: reject pending invitation | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0108-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0108-R01-AC-001 an inviter requests sibling-school scope, conflicting duty` |
| US-21.2 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0469-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0469-R01-AC-001 replay an expired/swapped-subject invitation` |
| US-21.9 The payer sees/settles only delegated obligations | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-PAYER-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-PAYER-LINK-AC-001 the payer sees/settles only delegated obligations` |
| US-21.9 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0041-R03-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0041-R03-AC-001 reuse one contact for applicant, staff` |
| US-21.9 Revoke pickup while preserving payer scope | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0046-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0046-R02-AC-001 revoke pickup while preserving payer scope` |
| US-21.9 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0111-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0111-R02-AC-001 expire or dispute one relationship before grades, finance, messages` |
| US-21.9 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0130-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0130-R02-AC-001 a payer requests pickup/clinical data` |
| US-21.9 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0203-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0203-R02-AC-001 race dispute/narrow/revoke with audit failure` |
| US-21.9 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0253-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0253-R02-AC-001 missing currency, duplicate payer linkage` |
| US-21.9 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0349-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0349-R02-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-21.10 A payer or guardian role cannot itself authorize pickup | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PICKUP-LINK-001 | BP-PICKUP-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-PICKUP-LINK-AC-001 a payer or guardian role cannot itself authorize pickup` |
| US-21.1 Contact equality, caller-supplied identity, concurrent bind, subject reuse and cross-tenant swap cannot create | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-PRINCIPAL-BIND-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-PRINCIPAL-BIND-AC-001 contact equality, caller-supplied identity, concurrent bind` |
| US-21.1 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0041-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0041-R01-AC-001 reuse one contact for applicant, staff` |
| US-21.1 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0043-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0043-R02-AC-001 accept an invitation with a recycled phone or shared inbox` |
| US-21.1 Interrupt registration after provider identity but before application commit: expose pending/recoverable state | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0103-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0103-R02-AC-001 interrupt registration after provider identity` |
| US-21.1 Unknown subject and rejected credential return identity-opaque outcomes | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0104-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0104-R02-AC-001 unknown subject and rejected credential return identity-opaque` |
| US-21.1 Save a prospective contact and verify no principal, guardian, payer | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0109-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0109-R02-AC-001 save a prospective contact and verify no principal, guardian` |
| US-21.1 Present a verified email equal to another principal's contact with a different provider subject: require explicit | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0115-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0115-R01-AC-001 present a verified email equal to another principal's contact with a` |
| US-21.1 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0218-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0218-R01-AC-001 recruit two applicants sharing email/name/government identifier` |
| US-21.1 A multi-school user selects only server-authorized contexts | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0361-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0361-R02-AC-001 a multi-school user selects only server-authorized contexts` |
| US-21.1 Race tenant provisioning with lost response and caller-selected owner privilege | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0467-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-BLUEPRINT-0467-R02-AC-001 race tenant provisioning with lost response` |
| US-21.9 A sponsorship proof cannot expose grades, family circumstances or unrelated obligations | PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS | BP-SPONSOR-LINK-001 | BP-SPONSOR-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-policy-helper.spec.ts::IdentityRelationships policy helper BP-SPONSOR-LINK-AC-001 a sponsorship proof cannot expose grades, family circumstances` |
| US-21.7 Disputed age, custody restrictions, existing consents/relationships, notice, data access | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-ACCOUNT-AGE-TRANSITION-AC-001 | `JEST-CASE backend/src/parents/parents-consents.controller.spec.ts::IdentityRelationships D3 server primitive BP-ACCOUNT-AGE-TRANSITION-AC-001 disputed age, custody restrictions, existing consents/relationships` |
| US-21.7 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-BLUEPRINT-0048-R04-AC-001 | `JEST-CASE backend/src/parents/parents-consents.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0048-R04-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.4 Reused contact, lost old channel, disputed change, provider lag and response loss cannot enumerate, hijack | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-ACCOUNT-CONTACT-AC-001 | `JEST-CASE backend/src/users/profiles.controller.spec.ts::IdentityRelationships D3 server primitive BP-ACCOUNT-CONTACT-AC-001 reused contact, lost old channel, disputed change, provider lag` |
| US-21.4 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0043-R01-AC-001 | `JEST-CASE backend/src/users/profiles.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0043-R01-AC-001 accept an invitation with a recycled phone or shared inbox` |
| US-21.4 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0048-R02-AC-001 | `JEST-CASE backend/src/users/profiles.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0048-R02-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.6 Switching revalidates live grants and atomically repartitions/locks caches, queues, cursors | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-ACCOUNT-MULTITENANT-AC-001 | `JEST-CASE backend/src/users/users-organization.controller.spec.ts::IdentityRelationships D3 server primitive BP-ACCOUNT-MULTITENANT-AC-001 switching revalidates live grants and atomically repartitions/locks` |
| US-21.6 Remove one membership between selection and request | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0044-R01-AC-001 | `JEST-CASE backend/src/users/users-organization.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0044-R01-AC-001 remove one membership between selection and request` |
| US-21.6 Forge host/token role/tenant input while the principal lacks membership: deny before effect despite visible navigation | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0077-R01-AC-001 | `JEST-CASE backend/src/users/users-organization.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0077-R01-AC-001 forge host/token role/tenant input while the principal lacks` |
| US-21.6 Switch tenant while requests and queue drain are in flight: rotate/rebind context | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0078-R01-AC-001 | `JEST-CASE backend/src/users/users-organization.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0078-R01-AC-001 switch tenant while requests and queue drain are in flight` |
| US-21.6 A multi-school user selects only server-authorized contexts | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0361-R01-AC-001 | `JEST-CASE backend/src/users/users-organization.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0361-R01-AC-001 a multi-school user selects only server-authorized contexts` |
| US-21.5 Every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-ACCOUNT-STATUS-AC-001 | `JEST-CASE backend/src/users/user-roles.controller.spec.ts::IdentityRelationships D3 server primitive BP-ACCOUNT-STATUS-AC-001 every allowed and forbidden edge, session/device effect` |
| US-21.5 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0048-R03-AC-001 | `JEST-CASE backend/src/users/user-roles.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0048-R03-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.5 Reset password or suspend account while sessions exist on web/native: subsequent protected actions observe the | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0124-R02-AC-001 | `JEST-CASE backend/src/users/user-roles.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0124-R02-AC-001 reset password or suspend account while sessions exist on web/native` |
| US-21.10 An emergency contact can receive only the policy-permitted minimum incident contact projection | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-EMERGENCY-CONTACT-LINK-001 | BP-EMERGENCY-CONTACT-LINK-AC-001 | `JEST-CASE backend/src/guardians/dto/create-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-EMERGENCY-CONTACT-LINK-AC-001 an emergency contact can receive only the policy-permitted minimum` |
| US-21.8 Identity, consent/authority, custody dispute, effective time | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-GUARDIAN-LINK-AC-001 | `JEST-CASE backend/src/guardians/dto/link-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-GUARDIAN-LINK-AC-001 identity, consent/authority, custody dispute, effective time` |
| US-21.8 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0041-R02-AC-001 | `JEST-CASE backend/src/guardians/dto/link-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0041-R02-AC-001 reuse one contact for applicant, staff` |
| US-21.8 Revoke pickup while preserving payer scope | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0046-R01-AC-001 | `JEST-CASE backend/src/guardians/dto/link-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0046-R01-AC-001 revoke pickup while preserving payer scope` |
| US-21.8 Forge a child list containing a sibling-school learner and revoke one real relation: response includes only currently | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0110-R01-AC-001 | `JEST-CASE backend/src/guardians/dto/link-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0110-R01-AC-001 forge a child list containing a sibling-school learner` |
| US-21.8 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0111-R01-AC-001 | `JEST-CASE backend/src/guardians/dto/link-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0111-R01-AC-001 expire or dispute one relationship before grades, finance, messages` |
| US-21.8 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0130-R01-AC-001 | `JEST-CASE backend/src/guardians/dto/link-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0130-R01-AC-001 a payer requests pickup/clinical data` |
| US-21.8 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0203-R01-AC-001 | `JEST-CASE backend/src/guardians/dto/link-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0203-R01-AC-001 race dispute/narrow/revoke with audit failure` |
| US-21.8 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0349-R01-AC-001 | `JEST-CASE backend/src/guardians/dto/link-guardian.dto.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0349-R01-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-21.3 Expiry, revocation, replay, wrong browser/subject/tenant, concurrent acceptance | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-INVITATION-ACCEPT-AC-001 | `JEST-CASE backend/src/users/user-roles-step-up.integration.spec.ts::IdentityRelationships D3 server primitive BP-INVITATION-ACCEPT-AC-001 expiry, revocation, replay, wrong browser/subject/tenant` |
| US-21.3 Race acceptance against revocation and inviter narrowing | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0047-R02-AC-001 | `JEST-CASE backend/src/users/user-roles-step-up.integration.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0047-R02-AC-001 race acceptance against revocation and inviter narrowing` |
| US-21.3 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0469-R02-AC-001 | `JEST-CASE backend/src/users/user-roles-step-up.integration.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0469-R02-AC-001 replay an expired/swapped-subject invitation` |
| US-21.2 Duplicate contact, concurrent issue, privilege escalation, separation-of-duty conflict, quota | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-INVITATION-ISSUE-AC-001 | `JEST-CASE backend/src/users/user-role-grant.helper.spec.ts::IdentityRelationships D3 server primitive BP-INVITATION-ISSUE-AC-001 duplicate contact, concurrent issue, privilege escalation` |
| US-21.2 Race acceptance against revocation and inviter narrowing | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0047-R01-AC-001 | `JEST-CASE backend/src/users/user-role-grant.helper.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0047-R01-AC-001 race acceptance against revocation and inviter narrowing` |
| US-21.2 An inviter requests sibling-school scope, conflicting duty or capability above ceiling: reject pending invitation | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0108-R01-AC-001 | `JEST-CASE backend/src/users/user-role-grant.helper.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0108-R01-AC-001 an inviter requests sibling-school scope, conflicting duty` |
| US-21.2 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0469-R01-AC-001 | `JEST-CASE backend/src/users/user-role-grant.helper.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0469-R01-AC-001 replay an expired/swapped-subject invitation` |
| US-21.9 The payer sees/settles only delegated obligations | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-PAYER-LINK-AC-001 | `JEST-CASE backend/src/parents/parents.controller.spec.ts::IdentityRelationships D3 server primitive BP-PAYER-LINK-AC-001 the payer sees/settles only delegated obligations` |
| US-21.9 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0041-R03-AC-001 | `JEST-CASE backend/src/parents/parents.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0041-R03-AC-001 reuse one contact for applicant, staff` |
| US-21.9 Revoke pickup while preserving payer scope | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0046-R02-AC-001 | `JEST-CASE backend/src/parents/parents.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0046-R02-AC-001 revoke pickup while preserving payer scope` |
| US-21.9 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0111-R02-AC-001 | `JEST-CASE backend/src/parents/parents.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0111-R02-AC-001 expire or dispute one relationship before grades, finance, messages` |
| US-21.9 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0130-R02-AC-001 | `JEST-CASE backend/src/parents/parents.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0130-R02-AC-001 a payer requests pickup/clinical data` |
| US-21.9 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0203-R02-AC-001 | `JEST-CASE backend/src/parents/parents.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0203-R02-AC-001 race dispute/narrow/revoke with audit failure` |
| US-21.9 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0253-R02-AC-001 | `JEST-CASE backend/src/parents/parents.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0253-R02-AC-001 missing currency, duplicate payer linkage` |
| US-21.9 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0349-R02-AC-001 | `JEST-CASE backend/src/parents/parents.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0349-R02-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-21.10 A payer or guardian role cannot itself authorize pickup | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PICKUP-LINK-001 | BP-PICKUP-LINK-AC-001 | `JEST-CASE backend/src/guardians/guardians-org-scope.spec.ts::IdentityRelationships D3 server primitive BP-PICKUP-LINK-AC-001 a payer or guardian role cannot itself authorize pickup` |
| US-21.1 Contact equality, caller-supplied identity, concurrent bind, subject reuse and cross-tenant swap cannot create | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-PRINCIPAL-BIND-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-PRINCIPAL-BIND-AC-001 contact equality, caller-supplied identity, concurrent bind` |
| US-21.1 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0041-R01-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0041-R01-AC-001 reuse one contact for applicant, staff` |
| US-21.1 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0043-R02-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0043-R02-AC-001 accept an invitation with a recycled phone or shared inbox` |
| US-21.1 Interrupt registration after provider identity but before application commit: expose pending/recoverable state | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0103-R02-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0103-R02-AC-001 interrupt registration after provider identity` |
| US-21.1 Unknown subject and rejected credential return identity-opaque outcomes | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0104-R02-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0104-R02-AC-001 unknown subject and rejected credential return identity-opaque` |
| US-21.1 Save a prospective contact and verify no principal, guardian, payer | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0109-R02-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0109-R02-AC-001 save a prospective contact and verify no principal, guardian` |
| US-21.1 Present a verified email equal to another principal's contact with a different provider subject: require explicit | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0115-R01-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0115-R01-AC-001 present a verified email equal to another principal's contact with a` |
| US-21.1 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0218-R01-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0218-R01-AC-001 recruit two applicants sharing email/name/government identifier` |
| US-21.1 A multi-school user selects only server-authorized contexts | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0361-R02-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0361-R02-AC-001 a multi-school user selects only server-authorized contexts` |
| US-21.1 Race tenant provisioning with lost response and caller-selected owner privilege | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0467-R02-AC-001 | `JEST-CASE backend/src/users/users.controller.spec.ts::IdentityRelationships D3 server primitive BP-BLUEPRINT-0467-R02-AC-001 race tenant provisioning with lost response` |
| US-21.9 A sponsorship proof cannot expose grades, family circumstances or unrelated obligations | PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS | BP-SPONSOR-LINK-001 | BP-SPONSOR-LINK-AC-001 | `JEST-CASE backend/src/guardians/dto/update-guardian-link.dto.spec.ts::IdentityRelationships D3 server primitive BP-SPONSOR-LINK-AC-001 a sponsorship proof cannot expose grades, family circumstances` |
| US-21.7 Disputed age, custody restrictions, existing consents/relationships, notice, data access | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-ACCOUNT-AGE-TRANSITION-AC-001 | `JEST-CASE backend/src/parents/parents-consent-write-contract.spec.ts::IdentityRelationships D4 joined journey BP-ACCOUNT-AGE-TRANSITION-AC-001 disputed age, custody restrictions, existing consents/relationships` |
| US-21.7 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-BLUEPRINT-0048-R04-AC-001 | `JEST-CASE backend/src/parents/parents-consent-write-contract.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0048-R04-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.4 Reused contact, lost old channel, disputed change, provider lag and response loss cannot enumerate, hijack | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-ACCOUNT-CONTACT-AC-001 | `JEST-CASE backend/src/users/users-password-change.helper.spec.ts::IdentityRelationships D4 joined journey BP-ACCOUNT-CONTACT-AC-001 reused contact, lost old channel, disputed change, provider lag` |
| US-21.4 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0043-R01-AC-001 | `JEST-CASE backend/src/users/users-password-change.helper.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0043-R01-AC-001 accept an invitation with a recycled phone or shared inbox` |
| US-21.4 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0048-R02-AC-001 | `JEST-CASE backend/src/users/users-password-change.helper.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0048-R02-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.6 Switching revalidates live grants and atomically repartitions/locks caches, queues, cursors | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-ACCOUNT-MULTITENANT-AC-001 | `JEST-CASE backend/src/users/users-organization.service.spec.ts::IdentityRelationships D4 joined journey BP-ACCOUNT-MULTITENANT-AC-001 switching revalidates live grants and atomically repartitions/locks` |
| US-21.6 Remove one membership between selection and request | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0044-R01-AC-001 | `JEST-CASE backend/src/users/users-organization.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0044-R01-AC-001 remove one membership between selection and request` |
| US-21.6 Forge host/token role/tenant input while the principal lacks membership: deny before effect despite visible navigation | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0077-R01-AC-001 | `JEST-CASE backend/src/users/users-organization.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0077-R01-AC-001 forge host/token role/tenant input while the principal lacks` |
| US-21.6 Switch tenant while requests and queue drain are in flight: rotate/rebind context | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0078-R01-AC-001 | `JEST-CASE backend/src/users/users-organization.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0078-R01-AC-001 switch tenant while requests and queue drain are in flight` |
| US-21.6 A multi-school user selects only server-authorized contexts | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0361-R01-AC-001 | `JEST-CASE backend/src/users/users-organization.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0361-R01-AC-001 a multi-school user selects only server-authorized contexts` |
| US-21.5 Every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-ACCOUNT-STATUS-AC-001 | `JEST-CASE backend/src/users/users-deprovision.organization-scope.spec.ts::IdentityRelationships D4 joined journey BP-ACCOUNT-STATUS-AC-001 every allowed and forbidden edge, session/device effect` |
| US-21.5 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0048-R03-AC-001 | `JEST-CASE backend/src/users/users-deprovision.organization-scope.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0048-R03-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.5 Reset password or suspend account while sessions exist on web/native: subsequent protected actions observe the | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0124-R02-AC-001 | `JEST-CASE backend/src/users/users-deprovision.organization-scope.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0124-R02-AC-001 reset password or suspend account while sessions exist on web/native` |
| US-21.10 An emergency contact can receive only the policy-permitted minimum incident contact projection | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-EMERGENCY-CONTACT-LINK-001 | BP-EMERGENCY-CONTACT-LINK-AC-001 | `JEST-CASE backend/src/parents/parents-access-scope.helper.spec.ts::IdentityRelationships D4 joined journey BP-EMERGENCY-CONTACT-LINK-AC-001 an emergency contact can receive only the policy-permitted minimum` |
| US-21.8 Identity, consent/authority, custody dispute, effective time | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-GUARDIAN-LINK-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-GUARDIAN-LINK-AC-001 identity, consent/authority, custody dispute, effective time` |
| US-21.8 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0041-R02-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0041-R02-AC-001 reuse one contact for applicant, staff` |
| US-21.8 Revoke pickup while preserving payer scope | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0046-R01-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0046-R01-AC-001 revoke pickup while preserving payer scope` |
| US-21.8 Forge a child list containing a sibling-school learner and revoke one real relation: response includes only currently | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0110-R01-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0110-R01-AC-001 forge a child list containing a sibling-school learner` |
| US-21.8 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0111-R01-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0111-R01-AC-001 expire or dispute one relationship before grades, finance, messages` |
| US-21.8 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0130-R01-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0130-R01-AC-001 a payer requests pickup/clinical data` |
| US-21.8 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0203-R01-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0203-R01-AC-001 race dispute/narrow/revoke with audit failure` |
| US-21.8 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0349-R01-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0349-R01-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-21.3 Expiry, revocation, replay, wrong browser/subject/tenant, concurrent acceptance | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-INVITATION-ACCEPT-AC-001 | `JEST-CASE backend/src/users/user-role-membership-transaction.helper.spec.ts::IdentityRelationships D4 joined journey BP-INVITATION-ACCEPT-AC-001 expiry, revocation, replay, wrong browser/subject/tenant` |
| US-21.3 Race acceptance against revocation and inviter narrowing | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0047-R02-AC-001 | `JEST-CASE backend/src/users/user-role-membership-transaction.helper.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0047-R02-AC-001 race acceptance against revocation and inviter narrowing` |
| US-21.3 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0469-R02-AC-001 | `JEST-CASE backend/src/users/user-role-membership-transaction.helper.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0469-R02-AC-001 replay an expired/swapped-subject invitation` |
| US-21.2 Duplicate contact, concurrent issue, privilege escalation, separation-of-duty conflict, quota | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-INVITATION-ISSUE-AC-001 | `JEST-CASE backend/src/users/users-roles-admin.service.spec.ts::IdentityRelationships D4 joined journey BP-INVITATION-ISSUE-AC-001 duplicate contact, concurrent issue, privilege escalation` |
| US-21.2 Race acceptance against revocation and inviter narrowing | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0047-R01-AC-001 | `JEST-CASE backend/src/users/users-roles-admin.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0047-R01-AC-001 race acceptance against revocation and inviter narrowing` |
| US-21.2 An inviter requests sibling-school scope, conflicting duty or capability above ceiling: reject pending invitation | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0108-R01-AC-001 | `JEST-CASE backend/src/users/users-roles-admin.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0108-R01-AC-001 an inviter requests sibling-school scope, conflicting duty` |
| US-21.2 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0469-R01-AC-001 | `JEST-CASE backend/src/users/users-roles-admin.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0469-R01-AC-001 replay an expired/swapped-subject invitation` |
| US-21.9 The payer sees/settles only delegated obligations | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-PAYER-LINK-AC-001 | `JEST-CASE backend/src/parents/parents.service.spec.ts::IdentityRelationships D4 joined journey BP-PAYER-LINK-AC-001 the payer sees/settles only delegated obligations` |
| US-21.9 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0041-R03-AC-001 | `JEST-CASE backend/src/parents/parents.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0041-R03-AC-001 reuse one contact for applicant, staff` |
| US-21.9 Revoke pickup while preserving payer scope | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0046-R02-AC-001 | `JEST-CASE backend/src/parents/parents.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0046-R02-AC-001 revoke pickup while preserving payer scope` |
| US-21.9 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0111-R02-AC-001 | `JEST-CASE backend/src/parents/parents.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0111-R02-AC-001 expire or dispute one relationship before grades, finance, messages` |
| US-21.9 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0130-R02-AC-001 | `JEST-CASE backend/src/parents/parents.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0130-R02-AC-001 a payer requests pickup/clinical data` |
| US-21.9 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0203-R02-AC-001 | `JEST-CASE backend/src/parents/parents.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0203-R02-AC-001 race dispute/narrow/revoke with audit failure` |
| US-21.9 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0253-R02-AC-001 | `JEST-CASE backend/src/parents/parents.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0253-R02-AC-001 missing currency, duplicate payer linkage` |
| US-21.9 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0349-R02-AC-001 | `JEST-CASE backend/src/parents/parents.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0349-R02-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-21.10 A payer or guardian role cannot itself authorize pickup | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PICKUP-LINK-001 | BP-PICKUP-LINK-AC-001 | `JEST-CASE backend/src/guardians/guardians.service.spec.ts::IdentityRelationships D4 joined journey BP-PICKUP-LINK-AC-001 a payer or guardian role cannot itself authorize pickup` |
| US-21.1 Contact equality, caller-supplied identity, concurrent bind, subject reuse and cross-tenant swap cannot create | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-PRINCIPAL-BIND-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-PRINCIPAL-BIND-AC-001 contact equality, caller-supplied identity, concurrent bind` |
| US-21.1 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0041-R01-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0041-R01-AC-001 reuse one contact for applicant, staff` |
| US-21.1 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0043-R02-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0043-R02-AC-001 accept an invitation with a recycled phone or shared inbox` |
| US-21.1 Interrupt registration after provider identity but before application commit: expose pending/recoverable state | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0103-R02-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0103-R02-AC-001 interrupt registration after provider identity` |
| US-21.1 Unknown subject and rejected credential return identity-opaque outcomes | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0104-R02-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0104-R02-AC-001 unknown subject and rejected credential return identity-opaque` |
| US-21.1 Save a prospective contact and verify no principal, guardian, payer | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0109-R02-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0109-R02-AC-001 save a prospective contact and verify no principal, guardian` |
| US-21.1 Present a verified email equal to another principal's contact with a different provider subject: require explicit | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0115-R01-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0115-R01-AC-001 present a verified email equal to another principal's contact with a` |
| US-21.1 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0218-R01-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0218-R01-AC-001 recruit two applicants sharing email/name/government identifier` |
| US-21.1 A multi-school user selects only server-authorized contexts | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0361-R02-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0361-R02-AC-001 a multi-school user selects only server-authorized contexts` |
| US-21.1 Race tenant provisioning with lost response and caller-selected owner privilege | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0467-R02-AC-001 | `JEST-CASE backend/src/users/users.service.spec.ts::IdentityRelationships D4 joined journey BP-BLUEPRINT-0467-R02-AC-001 race tenant provisioning with lost response` |
| US-21.9 A sponsorship proof cannot expose grades, family circumstances or unrelated obligations | PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS | BP-SPONSOR-LINK-001 | BP-SPONSOR-LINK-AC-001 | `JEST-CASE backend/src/guardians/guardians-access-boundary.spec.ts::IdentityRelationships D4 joined journey BP-SPONSOR-LINK-AC-001 a sponsorship proof cannot expose grades, family circumstances` |
| US-21.7 Disputed age, custody restrictions, existing consents/relationships, notice, data access | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-ACCOUNT-AGE-TRANSITION-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-ACCOUNT-AGE-TRANSITION-AC-001 disputed age, custody restrictions, existing consents/relationships` |
| US-21.7 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-AGE-TRANSITION-001 | BP-BLUEPRINT-0048-R04-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0048-R04-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.4 Reused contact, lost old channel, disputed change, provider lag and response loss cannot enumerate, hijack | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-ACCOUNT-CONTACT-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-ACCOUNT-CONTACT-AC-001 reused contact, lost old channel, disputed change, provider lag` |
| US-21.4 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0043-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0043-R01-AC-001 accept an invitation with a recycled phone or shared inbox` |
| US-21.4 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-CONTACT-001 | BP-BLUEPRINT-0048-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0048-R02-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.6 Switching revalidates live grants and atomically repartitions/locks caches, queues, cursors | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-ACCOUNT-MULTITENANT-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-ACCOUNT-MULTITENANT-AC-001 switching revalidates live grants and atomically repartitions/locks` |
| US-21.6 Remove one membership between selection and request | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0044-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0044-R01-AC-001 remove one membership between selection and request` |
| US-21.6 Forge host/token role/tenant input while the principal lacks membership: deny before effect despite visible navigation | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0077-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0077-R01-AC-001 forge host/token role/tenant input while the principal lacks` |
| US-21.6 Switch tenant while requests and queue drain are in flight: rotate/rebind context | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0078-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0078-R01-AC-001 switch tenant while requests and queue drain are in flight` |
| US-21.6 A multi-school user selects only server-authorized contexts | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-MULTITENANT-001 | BP-BLUEPRINT-0361-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0361-R01-AC-001 a multi-school user selects only server-authorized contexts` |
| US-21.5 Every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-ACCOUNT-STATUS-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-ACCOUNT-STATUS-AC-001 every allowed and forbidden edge, session/device effect` |
| US-21.5 A mistaken merge must support evidence-reviewed split with per-record provenance | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0048-R03-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0048-R03-AC-001 a mistaken merge must support evidence-reviewed split with per-record` |
| US-21.5 Reset password or suspend account while sessions exist on web/native: subsequent protected actions observe the | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-ACCOUNT-STATUS-001 | BP-BLUEPRINT-0124-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0124-R02-AC-001 reset password or suspend account while sessions exist on web/native` |
| US-21.10 An emergency contact can receive only the policy-permitted minimum incident contact projection | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-EMERGENCY-CONTACT-LINK-001 | BP-EMERGENCY-CONTACT-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-EMERGENCY-CONTACT-LINK-AC-001 an emergency contact can receive only the policy-permitted minimum` |
| US-21.8 Identity, consent/authority, custody dispute, effective time | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-GUARDIAN-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-GUARDIAN-LINK-AC-001 identity, consent/authority, custody dispute, effective time` |
| US-21.8 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0041-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0041-R02-AC-001 reuse one contact for applicant, staff` |
| US-21.8 Revoke pickup while preserving payer scope | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0046-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0046-R01-AC-001 revoke pickup while preserving payer scope` |
| US-21.8 Forge a child list containing a sibling-school learner and revoke one real relation: response includes only currently | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0110-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0110-R01-AC-001 forge a child list containing a sibling-school learner` |
| US-21.8 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0111-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0111-R01-AC-001 expire or dispute one relationship before grades, finance, messages` |
| US-21.8 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0130-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0130-R01-AC-001 a payer requests pickup/clinical data` |
| US-21.8 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0203-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0203-R01-AC-001 race dispute/narrow/revoke with audit failure` |
| US-21.8 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-GUARDIAN-LINK-001 | BP-BLUEPRINT-0349-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0349-R01-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-21.3 Expiry, revocation, replay, wrong browser/subject/tenant, concurrent acceptance | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-INVITATION-ACCEPT-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-INVITATION-ACCEPT-AC-001 expiry, revocation, replay, wrong browser/subject/tenant` |
| US-21.3 Race acceptance against revocation and inviter narrowing | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0047-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0047-R02-AC-001 race acceptance against revocation and inviter narrowing` |
| US-21.3 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ACCEPT-001 | BP-BLUEPRINT-0469-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0469-R02-AC-001 replay an expired/swapped-subject invitation` |
| US-21.2 Duplicate contact, concurrent issue, privilege escalation, separation-of-duty conflict, quota | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-INVITATION-ISSUE-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-INVITATION-ISSUE-AC-001 duplicate contact, concurrent issue, privilege escalation` |
| US-21.2 Race acceptance against revocation and inviter narrowing | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0047-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0047-R01-AC-001 race acceptance against revocation and inviter narrowing` |
| US-21.2 An inviter requests sibling-school scope, conflicting duty or capability above ceiling: reject pending invitation | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0108-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0108-R01-AC-001 an inviter requests sibling-school scope, conflicting duty` |
| US-21.2 Replay an expired/swapped-subject invitation and match the invited email under another identity | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-INVITATION-ISSUE-001 | BP-BLUEPRINT-0469-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0469-R01-AC-001 replay an expired/swapped-subject invitation` |
| US-21.9 The payer sees/settles only delegated obligations | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-PAYER-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-PAYER-LINK-AC-001 the payer sees/settles only delegated obligations` |
| US-21.9 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0041-R03-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0041-R03-AC-001 reuse one contact for applicant, staff` |
| US-21.9 Revoke pickup while preserving payer scope | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0046-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0046-R02-AC-001 revoke pickup while preserving payer scope` |
| US-21.9 Expire or dispute one relationship before grades, finance, messages, documents, events and offline replay | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0111-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0111-R02-AC-001 expire or dispute one relationship before grades, finance, messages` |
| US-21.9 A payer requests pickup/clinical data or a teacher acts after assignment expiry: deny | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0130-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0130-R02-AC-001 a payer requests pickup/clinical data` |
| US-21.9 Race dispute/narrow/revoke with audit failure and queued disclosure: one versioned relationship/audit outcome remains | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0203-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0203-R02-AC-001 race dispute/narrow/revoke with audit failure` |
| US-21.9 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0253-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0253-R02-AC-001 missing currency, duplicate payer linkage` |
| US-21.9 Revoked custody removes relevant access despite an old enrollment consent box | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PAYER-LINK-001 | BP-BLUEPRINT-0349-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0349-R02-AC-001 revoked custody removes relevant access despite an old enrollment` |
| US-21.10 A payer or guardian role cannot itself authorize pickup | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PICKUP-LINK-001 | BP-PICKUP-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-PICKUP-LINK-AC-001 a payer or guardian role cannot itself authorize pickup` |
| US-21.1 Contact equality, caller-supplied identity, concurrent bind, subject reuse and cross-tenant swap cannot create | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-PRINCIPAL-BIND-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-PRINCIPAL-BIND-AC-001 contact equality, caller-supplied identity, concurrent bind` |
| US-21.1 Reuse one contact for applicant, staff and payer records: no silent merge or added learner access occurs | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0041-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0041-R01-AC-001 reuse one contact for applicant, staff` |
| US-21.1 Accept an invitation with a recycled phone or shared inbox | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0043-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0043-R02-AC-001 accept an invitation with a recycled phone or shared inbox` |
| US-21.1 Interrupt registration after provider identity but before application commit: expose pending/recoverable state | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0103-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0103-R02-AC-001 interrupt registration after provider identity` |
| US-21.1 Unknown subject and rejected credential return identity-opaque outcomes | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0104-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0104-R02-AC-001 unknown subject and rejected credential return identity-opaque` |
| US-21.1 Save a prospective contact and verify no principal, guardian, payer | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0109-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0109-R02-AC-001 save a prospective contact and verify no principal, guardian` |
| US-21.1 Present a verified email equal to another principal's contact with a different provider subject: require explicit | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0115-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0115-R01-AC-001 present a verified email equal to another principal's contact with a` |
| US-21.1 Recruit two applicants sharing email/name/government identifier evidence: no automatic person merge, employee account | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0218-R01-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0218-R01-AC-001 recruit two applicants sharing email/name/government identifier` |
| US-21.1 A multi-school user selects only server-authorized contexts | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0361-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0361-R02-AC-001 a multi-school user selects only server-authorized contexts` |
| US-21.1 Race tenant provisioning with lost response and caller-selected owner privilege | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-PRINCIPAL-BIND-001 | BP-BLUEPRINT-0467-R02-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-BLUEPRINT-0467-R02-AC-001 race tenant provisioning with lost response` |
| US-21.9 A sponsorship proof cannot expose grades, family circumstances or unrelated obligations | PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS | BP-SPONSOR-LINK-001 | BP-SPONSOR-LINK-AC-001 | `JEST-CASE backend/src/common/graph-identity-relationships-acceptance.spec.ts::IdentityRelationships acceptance BP-SPONSOR-LINK-AC-001 a sponsorship proof cannot expose grades, family circumstances` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 21 (BPA-IDENTITY-RELATIONSHIPS) from @features/feature-21-identity-relationships.md on branch `feature/21-identity-relationships`.
Work strictly layer by layer, one graph task at a time, and only after the previous task's evidence is retained:
  D1 PRODUCT-D1-BPA-IDENTITY-RELATIONSHIPS: keep the requirement trace (SPEC-CASE requirement-trace) true; do not edit requirements to fit code.
  D2 PRODUCT-D2-BPA-IDENTITY-RELATIONSHIPS: add the nonactivating policy helper and its spec at backend/src/common/graph-identity-relationships-policy-helper.spec.ts; it enables no operation and carries no secret, provider or tenant value.
  D3 PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS: implement the server-side trust/data primitives behind NestJS DTOs with explicit tenant plus school/resource predicates; regenerate OpenAPI and the TypeScript and Dart client projections through the pinned scripts only.
  D4 PRODUCT-D4-BPA-IDENTITY-RELATIONSHIPS: compose the D3 primitives into the portal journeys named under Screen Requirements (MUI, same-origin /api BFF); no direct Supabase business-data calls.
  D5 PRODUCT-D5-BPA-IDENTITY-RELATIONSHIPS: write the acceptance, adverse-case and mutation proofs at backend/src/common/graph-identity-relationships-acceptance.spec.ts and retain environment evidence; infer no deployment or production success.
Map every Gherkin scenario to its Test Coverage Map anchor and make each anchor a real, passing case in its canonical check (backend: node scripts/canonical-backend-verification.mjs run, then check, with the Docker daemon verified first).
Respect the god-file caps (service <= 200 lines, controller <= 150) by extracting -helper.ts files; never hand-edit generated files; every schema change is a migration with RLS and tenant_id.
Do not implement behavior not in this spec. Where this spec says OPEN, stop and record the owner decision instead of choosing a value.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-IDENTITY-RELATIONSHIPS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS`: `backend/src/users/identity-relationships.controller.ts`, `backend/src/users/identity-relationships.helper.ts`, `backend/src/users/dto/identity-relationships.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all 27 functional requirements (FR-001..FR-027) and Success Criteria SC-001..SC-005 satisfied
- [ ] Test Coverage Map complete: 245 anchors across the five graph tasks in `features/anchors/BPA-IDENTITY-RELATIONSHIPS.json`, none renamed or weakened to pass
- [ ] no code path binds, links or merges identities by contact equality (static check plus negative matrix for email, phone and government identifier)
- [ ] the invitation race suite yields exactly one principal-and-grant or one generic refusal, and the token is stored only as a hash
- [ ] per-purpose relationship revocation is proven at the next protected boundary on every disclosure path, and a context switch exposes no prior-context data (partition test)
- [ ] isolation evidence uses two tenants and at least two sibling leaves, with separately constructed authorized and forbidden actors (profile section 1)
- [ ] rows outside list A (account status/contact, guardian, payer, sponsor, pickup, emergency contact, age transition, multi-tenant) are absent from navigation, OpenAPI discovery and the SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof, and the delegated owner decisions are either owner-approved or the dependent rows remain disabled

---

## Out of Scope

- The mistaken-identity merge/split workflow itself (`BP-IDENTITY-REPAIR-001`) and identity recovery ceremonies (owned by BPA-AUTH-CEREMONIES). This is not a drop of required behaviour: `BP-BLUEPRINT-0048-R02/R03/R04-AC-001` are owned by `BP-ACCOUNT-CONTACT-001`, `BP-ACCOUNT-STATUS-001` and `BP-ACCOUNT-AGE-TRANSITION-001` and stay in scope here, so a contact change, status transition or age transition must keep per-record provenance, explicit relationship reassignment and session fencing intact so that a later evidence-reviewed split remains possible and cannot duplicate people or silently transfer settled history.
- Password policy, MFA enrolment and challenge, step-up, session creation, refresh and revocation mechanics (BFF session features, ADR-005); this feature only requires that status and contact changes fence sessions.
- Grant issue, narrowing and revocation (`BP-GRANT-*`, owned by BPA-PRINCIPAL-CAPABILITIES; OWNER-GRANT-001); employment relationships and staff data partitions ([Feature 17 — Employment relationships](feature-17-employment-relationships.md)).
- Admissions, enrolment and learner membership transitions ([Feature 22 — Learner membership](feature-22-learner-membership.md)).
- Communication preferences, delivery, consent receipts and the communication-recipient requirement.
- Obligations, invoices and settlement that payers act on ([Feature 19 — Finance collection](feature-19-finance-collection.md), [Feature 18 — Finance adjustments](feature-18-finance-adjustments.md)).
- OAuth, passkeys, magic links and self-service sign-up (disabled in every option of OWNER-IDENTITY-001).
- Native-app provider ceremonies and forced-update (separate contracts).

---

## Release Status

Profile positions come from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (itself a DRAFT, unapproved proposal). Nothing in this table enables an operation; enabling needs the ADR-007 envelope and the owner's trust decisions.

| Requirement | Register profile | Record kind | FIRST_SCHOOL_PORTAL_V1 position |
|---|---|---|---|
| `BP-ACCOUNT-AGE-TRANSITION-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-ACCOUNT-CONTACT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (OWNER-IDENTITY-001); disabled unless the packet enables it |
| `BP-ACCOUNT-MULTITENANT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-ACCOUNT-STATUS-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (OWNER-IDENTITY-001); disabled unless the packet enables it |
| `BP-EMERGENCY-CONTACT-LINK-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-GUARDIAN-LINK-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (LB-04, LB-08); disabled unless the packet enables it |
| `BP-INVITATION-ACCEPT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-INVITATION-ISSUE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-PAYER-LINK-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-PICKUP-LINK-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-PRINCIPAL-BIND-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-SPONSOR-LINK-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |

**FIRST_SCHOOL_PORTAL_V1:** `BP-PRINCIPAL-BIND-001` (row 4), `BP-INVITATION-ISSUE-001` (row 10) and `BP-INVITATION-ACCEPT-001` (row 11) are list A, proposed ENABLED, depending on OWNER-IDENTITY-001, OWNER-INVITE-001 and OWNER-PROVIDER-001. `BP-ACCOUNT-STATUS-001`, `BP-ACCOUNT-CONTACT-001` (OWNER-IDENTITY-001) and `BP-GUARDIAN-LINK-001` (LB-04, LB-08) are list B, disabled in the recommendation; `BP-ACCOUNT-AGE-TRANSITION-001`, `BP-ACCOUNT-MULTITENANT-001` and `BP-PAYER-LINK-001` are list C, disabled; `BP-SPONSOR-LINK-001`, `BP-PICKUP-LINK-001` and `BP-EMERGENCY-CONTACT-LINK-001` are not listed and disabled. The first school is staff-only: staff exit is grant revocation plus session revocation, and a changed email is a re-invitation.

**Waiting on owner decisions:** OWNER-IDENTITY-001, OWNER-INVITE-001, OWNER-GRANT-001, OWNER-PROVIDER-001 (all currently delegated, not owner-approved), LB-04 (guardian cohort), LB-08 (consent, custody, age).

**Post-launch rows:** the nine disabled rows, in the order account boundary and contexts (multi-school staff), guardian link, payer and sponsor, pickup and emergency contact, contact change, status, age transition.

**Activation blockers from the register (generated).** 12 of the 12 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows a release profile enables, and only after the evidence below exists; this file is a Draft control hypothesis, not an approval (every governing decision carries `implementation_approval: false`).

### 1. Specification integrity

Evidence that this file is the correct, current, complete-enough expression of the outcome: it traces 12 PRODUCT_SPEC requirements and 49 acceptance criteria (each cited by id in Functional Requirements, Gherkin and the Test Coverage Map) to 24 accepted Blueprint candidates and 32 normative Blueprint spans (Blueprint Reconciliation), to the release-profile position of every row (Release Status) and to the owner decisions named under Related. Facts cite their source; assumptions are labelled under Assumptions; every material unknown is an OPEN item with a decision id or an owner and due date (Dependencies, Risks & Open Questions), and none is resolved by invention.

Evidence that would prove this specification wrong (falsifiers; any one returns the work to the earliest affected phase and repairs the clause before code or tests are made green against it):

1. The first school turns out to need guardian or learner access at launch (LB-04 Option B): the relationship rows (currently dark) become profile-critical and need counsel's custody, consent and age matrix before D3.
2. Observed administrator practice shows staff share one inbox for several accounts: the unique pending invitation per contact digest would need to be per (tenant, leaf, intended principal reference) instead.
3. The delegated OWNER-IDENTITY-001 is changed by the owner (for example to allow contact changes in release 1): ACCOUNT-CONTACT and ACCOUNT-STATUS move from list B to list A and their open questions must close first.
4. A live-code review finds that existing tokens or role grants were already issued from plaintext invitations: the cutover quarantine would have to retire those principals, not just the tokens.
5. Counsel finds that a payer record may not be created without a guardian relationship in the jurisdiction: payer independence would need an explicit legal override list.

### 2. Implementation conformance

Chain per requirement: requirement -> acceptance criteria -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control. Detection is the anchor set plus the production signals; containment is the release-profile gate (no row is reachable unless a profile names it), the per-feature flag and the server-side kill switch; reversal is the expand/contract rollback or forward-recovery path in Rollout, Migration & Feature Flags.

| Requirement | ACs | Decision | Implementation boundary (graph tasks) | Independent evidence (D5 acceptance anchors) | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-ACCOUNT-AGE-TRANSITION-001` | 2 | `DECISION::BP-ACCOUNT-AGE-TRANSITION-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | pending authority transitions by age | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-ACCOUNT-CONTACT-001` | 3 | `DECISION::BP-ACCOUNT-CONTACT-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | `identity.contact.changed`; open changes by age | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-ACCOUNT-MULTITENANT-001` | 5 | `DECISION::BP-ACCOUNT-MULTITENANT-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | `identity.context.selected\|denied` | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-ACCOUNT-STATUS-001` | 3 | `DECISION::BP-ACCOUNT-STATUS-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | `identity.account.status_changed` by edge | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-EMERGENCY-CONTACT-LINK-001` | 1 | `DECISION::BP-EMERGENCY-CONTACT-LINK-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | emergency projection reads (aggregate) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-GUARDIAN-LINK-001` | 8 | `DECISION::BP-GUARDIAN-LINK-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | `relationship.revocation.lag`; denials by purpose | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-INVITATION-ACCEPT-001` | 3 | `DECISION::BP-INVITATION-ACCEPT-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | `identity.invitation.accepted\|refused` by internal reason class | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-INVITATION-ISSUE-001` | 4 | `DECISION::BP-INVITATION-ISSUE-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | `identity.invitation.issued` by outcome; quota refusals | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYER-LINK-001` | 8 | `DECISION::BP-PAYER-LINK-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | per-item payer refusals (currency, duplicate, stale) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PICKUP-LINK-001` | 1 | `DECISION::BP-PICKUP-LINK-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | `relationship.revoked` (pickup); pickup denials | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PRINCIPAL-BIND-001` | 10 | `DECISION::BP-PRINCIPAL-BIND-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | `identity.principal.bound\|conflict`; contact-equality bind alarm (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-SPONSOR-LINK-001` | 1 | `DECISION::BP-SPONSOR-LINK-001` | PRODUCT-D2..D5-BPA-IDENTITY-RELATIONSHIPS | `backend/src/common/graph-identity-relationships-acceptance.spec.ts` | sponsor link events (aggregate) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |

A check counts as evidence only if it exercises the authoritative NestJS boundary, can fail (mutation proof, BP-GLOBAL-AC-012), and is bound to the exact tree and environment claimed; a green unit test, a contained release guard or a dormant route is not conformance evidence for the code behind it.

### 3. Completion path

- **IMPLEMENTED**: code written for D2 to D4; verification may still be open.
- **VERIFIED**: every anchor in the Test Coverage Map is green on the exact tree through the canonical backend battery.
- **CODE-CONVERGED**: the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; this proves repository convergence only.
- **RELEASE-READY**: exact artifact, migration, configuration, recovery, security and operational evidence ready for promotion under a named profile.
- **PRODUCTION-COMPLETE**: deployed, the critical journeys below and their SLO signals healthy through the observation window, follow-ups owned.
- **FIXED-NOT-LIVE**: repository work verified but a declared owner action (profile approval, counsel matrix, provider decision, deployment) remains; it is never called deployed or closed, and each such item has a named owner in Open Questions.

Critical journeys that define completion for this feature:

- An administrator issues a hashed invitation within their ceiling; the invitee accepts once through the enabled ceremony and receives exactly the scoped grant.
- A principal binds one provider subject once; a shared contact never binds or merges anything.
- A multi-school staff member switches context and sees no data from the prior context at any moment.
- A relationship (guardian, payer, pickup, emergency) is revoked and every disclosure path denies at the next protected boundary (when a profile enables learner relationships).

Observation window, SLO thresholds and the on-call owner are profile evidence and stay OPEN until the owner sets them (OWNER-OPS-001); no number is claimed here.

Reachability: the three list A rows (principal bind, invitation issue, invitation accept) are the staff-onboarding path of the first school and are the only rows of this feature that can become RELEASE-READY and PRODUCTION-COMPLETE there, and only after the delegated owner decisions are signed, the ADR-005 BFF ceremonies are enabled (BFF_CEREMONIES_ENABLED) and the profile is approved. The nine other requirements are disabled or unlisted and can reach at most VERIFIED/CODE-CONVERGED as dark target code. The live identity code is admitted code; its plaintext tokens, merged guardian purposes and contact lookups are in audit scope and are not conformance evidence. FIXED-NOT-LIVE items and owners: owner receipts for OWNER-IDENTITY-001, OWNER-INVITE-001, OWNER-GRANT-001 and OWNER-PROVIDER-001 (owner, 2026-10-30 / 2026-11-06), legal matrix for age, custody and consent (counsel, LB-08), legacy credential retirement at cutover (owner action under LB-31).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

# Feature: Identity and Enrolment Workflows (per-learner batch outcomes, invitation revocation, no implicit identity linkage)

**Feature ID:** 96
**BrightPath feature:** BPB-WORKFLOW-IDENTITY-ENROLMENT
**Branch pattern:** `feature/96-workflow-identity-enrolment`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A school administrator can enrol a roster in a bounded batch whose every learner keeps an independent outcome, and can revoke an unused staff invitation so that revoke/accept races, stale links and look-alike identities never create a grant, membership or identity link.
**Graph tasks:** PRODUCT-D1-BPB-WORKFLOW-IDENTITY-ENROLMENT (spec) · PRODUCT-D2..D5-BPB-WORKFLOW-IDENTITY-ENROLMENT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-04](feature-04-admissions.md) `PRODUCT-D3-BPA-ADMISSIONS` (before this feature's D4/D5); [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-14](feature-14-domain-persistence.md) `PRODUCT-D3-BPA-DOMAIN-PERSISTENCE` (before this feature's D4/D5); [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-22](feature-22-learner-membership.md) `PRODUCT-D3-BPA-LEARNER-MEMBERSHIP` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-36](feature-36-tenancy-lifecycle.md) `PRODUCT-D3-BPA-TENANCY-LIFECYCLE` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [feature-94](feature-94-workflow-contract.md) (transition contract, identifiers, typed errors); BPA-IDENTITY-RELATIONSHIPS, BPA-AUTH-CEREMONIES (BFF ceremonies, ADR-005), BPA-LEARNER-MEMBERSHIP and BPA-PRINCIPAL-CAPABILITIES (grants/ceilings) as graph features owned by other lanes.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0472-001`, `BP-INVITATION-REVOKE-001` (with `BP-BLUEPRINT-0469-R03-AC-001`), `BP-INVITATION-ISSUE-001`, `BP-INVITATION-ACCEPT-001`, `BP-ENROLMENT-CREATE-001`, `BP-PROGRESSION-WITHDRAW-001`; BLUEPRINT.md sections 17.2 and 17.3; owner decisions OWNER-INVITE-001, OWNER-GRANT-001, OWNER-IDENTITY-001, LB-06-F01, LB-06-ACCOUNT-STATUS, OWNER-API-001, OWNER-FILE-001; ADR-005, ADR-006; FIRST_SCHOOL_PORTAL_V1 list A rows 10-12 and 21-22.

---

## User Stories

### US-96.1: Per-learner outcomes in a batch enrolment
**As a** school administrator onboarding an existing roster  
**I want to** submit a bounded batch (typed or pasted, at most 1,500 items) and see, for each learner, an independent committed, rejected, conflicted or indeterminate outcome  
**So that** a learner whose capacity or policy changed mid-batch does not hide, fail or silently re-do the others, and no academic or financial history is rewritten

**Priority:** P1  
**Independent test:** Submit a 5-learner batch where one learner's target section reaches capacity during processing: four items are `committed`, one is `rejected` with a reasoned code, and the batch is reported as completed with failures, never "committed"  
**Acceptance scenarios:** see ### US-96.1 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0472-AC-001`

### US-96.2: Revoke an unused invitation with one ordered outcome
**As a** school administrator (or platform operator for an administrator invitation)  
**I want to** revoke a pending invitation immediately, even while the invitee is trying to accept it  
**So that** a wrong or lost invitation is recoverable, a delivered stale link cannot succeed, and the audit and notice expose no more identity data than necessary

**Priority:** P1  
**Independent test:** Race revoke against accept on the same pending invitation: exactly one wins in a stable order, the other fails generically; the old emailed link then fails; the audit entry holds ids only  
**Acceptance scenarios:** see ### US-96.2 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-INVITATION-REVOKE-AC-001`

### US-96.3: Replayed or look-alike invitations create no grant or link
**As a** platform security reviewer  
**I want to** an expired, replayed or swapped-subject invitation, and a user who merely matches the invited e-mail text under another identity, to obtain nothing  
**So that** matching contact text never links an identity and no grant or membership appears from a failed acceptance

**Priority:** P1  
**Independent test:** Replay an expired token, then accept a valid token with a different verified provider subject, then sign in with the same e-mail under another identity; no principal, grant or membership is created and each failure looks identical  
**Acceptance scenarios:** see ### US-96.3 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0469-R03-AC-001`

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0472-001`): A batch (enrolment/onboarding of existing learners) MUST carry one stable identity per learner item (item id plus the school learner number as the unique key; a name-only match MUST NOT merge) and MUST persist one independent outcome per item: `committed`, `rejected` (reasoned code), `conflicted`, `indeterminate`, or `skipped_duplicate`. Each item's effect creates or reconciles the learner record and then the membership through `BP-ENROLMENT-CREATE-001` (LB-06-F01 amendment).
- **FR-002** (`BP-BLUEPRINT-0472-001`): The batch aggregate MUST NOT be reported as committed unless every item is `committed`; otherwise its state is `completed_with_failures` (or `processing`/`cancelled`), the per-item outcome list is retained, and a partial failure MUST NOT roll back or hide already committed items.
- **FR-003** (`BP-BLUEPRINT-0472-001`): A change in capacity, enrolment policy version or target-period state between validation and commit MUST be evaluated per item at its commit (Serializable, recount-then-insert); an item that no longer satisfies the rule MUST be `rejected` or `conflicted` with the policy version and reason recorded, and MUST NOT alter other items.
- **FR-004** (`BP-BLUEPRINT-0472-001`): Batch execution MUST be validate-then-commit: a no-effect validation pass reports duplicates and format errors per item; commit carries the batch `intent_id` and is idempotent and restartable (resume from the first non-terminal item; committed items are never re-applied); effect cardinality is a bounded per-item graph (OWNER-API-001).
- **FR-005** (`BP-BLUEPRINT-0472-001`): Correction, exception and appeal on a batch item MUST append a reasoned superseding outcome; academic and financial history (enrolments, attendance, grades, invoices, settlements) MUST never be rewritten, and a mistaken enrolment is corrected by withdraw then re-enrol (LB-06-F01).
- **FR-006** (`BP-BLUEPRINT-0472-001`): The batch accepts minimum data only (name, school learner number, period, cohort, status; date of birth or sex only if the LB-08 matrix requires them); it MUST NOT import history, national ids, health, photos, addresses, guardian or payer data, logins or notifications; it MUST NOT accept a file (OWNER-FILE-001: no uploads in release 1).
- **FR-007** (`BP-INVITATION-REVOKE-001`): A school administrator (for staff invitations within their own school) or the platform operator (for administrator invitations) MUST be able to revoke one unused invitation immediately; revocation targets only that invitation and MUST NOT alter any independently active principal, grant or session.
- **FR-008** (`BP-INVITATION-REVOKE-001`): Revoke and accept MUST be ordered by a compare-and-set on the invitation version/status inside one transaction; the loser MUST fail generically, and no outcome may leave both a revoked invitation and a created grant/membership.
- **FR-009** (`BP-INVITATION-REVOKE-001`): After revocation any delivered link MUST fail with the same generic response as any other invalid link; "re-send" MUST be revoke plus re-issue (a delivered token is never extended, OWNER-INVITE-001), and an invitation token MUST be stored only as a keyed hash (>= 128 bits of randomness, bound to e-mail, tenant, school and intended grant, 72-hour expiry fixed at issue).
- **FR-010** (`BP-INVITATION-REVOKE-001`): Audit and notice for revocation MUST record invitation id, actor, school, intended-grant id, time and reason class only; they MUST NOT contain the invitee address, display name or token, and logs MUST redact the same.
- **FR-011** (`BP-INVITATION-REVOKE-001`): Revocation MUST re-check the actor's current authority and delegation ceiling (the school administrator may revoke only grants they may themselves issue; never an administrator or operator invitation) and MUST be rate-limited and idempotent by `intent_id`.
- **FR-012** (`BP-INVITATION-REVOKE-001`): Staff-only scope: guardian and student invitations are not in release 1 (`BP-GUARDIAN-LINK-001` disabled); the revoke operation MUST refuse any invitation whose class is not enabled in the active profile.
- **FR-013** (`BP-ENROLMENT-CREATE-001`): The portal single-learner enrolment action MUST send one request to the published `POST /enrolment-memberships` operation with exactly the DTO fields (the signed-in person's school, learner, published cohort version, start date, authorized prerequisite record, intent id), the intent id also sent as `Idempotency-Key`; the backend behaviour is owned by Feature 31 FR-021..FR-023.
- **FR-014** (`BP-ENROLMENT-CREATE-001`): The portal prerequisite authorization MUST send one request to the published `POST /enrolment-prerequisites` operation with exactly the DTO fields (school, learner, kind matching `^[A-Z][A-Z0-9_]{0,63}$`, intent id), the intent id also sent as `Idempotency-Key`; the backend behaviour is owned by Feature 31 FR-021. A successful authorization hands the returned record id and learner to the enrolment action.

**Portal screen behaviour for FR-013 and FR-014.**

- The projection key is `BP-ENROLMENT-CREATE-001`. While the capability projection loads the screen shows loading; when it is unavailable or does not admit the operation, or the server answers `RELEASE.OPERATION.DISABLED` or a release-authority code, the screen shows "not available". Neither the loading nor the not-admitted state makes a request. The server authorizes every request.
- The school is the signed-in person's current school; the screen has no school or tenant field. With no current school it says so and makes no request.
- Learner and class choices come from the published learner list and cohort list operations only. Each list is its own guarded operation: it is read only when the projection admits its capability (`BP-LEARNER-ONBOARD-BATCH-001` for learners; `BP-ACADEMIC-COHORT-001` or `BP-LEARNER-ONBOARD-001` for classes), otherwise no request is made and the record id is typed by hand. An admitted list has a loading, empty and error state; when it cannot be read the screen shows the refusal and accepts the typed id.
- No request path is written by hand: each comes from the generated operation table of `@brightpath/shared/api`.
- The learner list is asked for the current school only, with `organization_id` on `GET /students` (INV-TENANCY-003). The server never trusts that value by itself: a school outside what the caller may read (their route-authorizing school-wide and teacher role rows, or the schools of the admitting grant) is refused with 403, and for a readable school the filter is added to the caller's own scope, so it narrows the list and never widens it. A request without the parameter is unchanged.
- The class choice lists published cohort versions only, following the list cursor. A class or learner list that is cut short says so on screen.
- A successful enrolment clears what it sent. A prerequisite record authorized while that enrolment was pending, and its learner, stay in the form.
- A write disables its control while pending, is refused offline, and changes nothing on screen before the server answers. A refusal is shown in plain words with its server code.
- An unknown outcome (no answer, 408, 429, 5xx, a generic in-progress conflict) keeps the intent id, so sending again cannot act twice. A definite refusal takes a new intent id on the next send, because the server holds a refused key as indeterminate. `IDEMPOTENCY_OUTCOME_INDETERMINATE` keeps the key and offers an explicit "start a new request" action.
- Both writes are sent from the one place that mints their intent id, and that unit is in the INV-VERIFY-217 receipt census with a G5.2 suite (INV-VERIFY-191): after a 5xx, a 408 or no answer the outcome is shown as unknown and the retry reuses the intent; nothing shows as done before a 2xx.
- Every control has an accessible name, headings run in order (page, then panel), the flow works by keyboard, and a field error is tied to its field.
- Not published by the server today, so typed by hand: the list of authorized prerequisite records and the published policy's kinds.

#### Current enrolments (owner decision 2026-12-22: one store, memberships, in slices behind one read helper)

The membership is the one Feature 31 FR-021 (`BP-ENROLMENT-CREATE-001`) creates. These requirements add no release admission: every operation they introduce stays refused in a release runtime until catalogued.

- **FR-013** (`BP-ENROLMENT-CREATE-001`, cohort-to-section link): A school links a cohort version to one class section through a versioned record of that school. A staff member holding the enrolment capability for the school drafts it; a different person whom the school named as approver of `cohort_section_link` publishes it, and while no approver is named publication is refused. The section's class MUST belong to the same school and to the academic year of the cohort version's calendar. A published link is never edited or deleted; a later publication supersedes it, or the named approver ends it (FR-013.c). The database enforces the draft-first, different-publisher, same-school and immutability rules.
  - *Routes (FR-013.a, 2026-12-23, PROVISIONAL, ledger BM-085).* `POST`, `POST …/:linkId/publication` and `GET` under `/api/v1/enrolment/schools/:organizationId/cohort-section-links`. Drafting requires the enrolment capability at the path school; publication requires the person named for `cohort_section_link` at that school, asked again inside the writing transaction; the list admits either. Every route MUST refuse an impersonated session and MUST answer only the path school. The two writes require `intent_id` and an `Idempotency-Key`; a repeated draft of the same pair by the same person returns the open draft. `GET …/section-options?cohort_version_id=` lists, for a holder of the enrolment capability at the path school, the active sections of that school in the academic year of the cohort version. Both lists are keyset-paged by id (at most 100, `pagination: LIVE_KEYSET`), and each listed link carries its cohort and section names. A cursor is bound to the rows its query lists, so a cursor from another school or another academic year is refused; two cohort versions of one academic year list the same sections, so a cursor carries between them by design. Their four catalogue rows cite `BP-ENROLMENT-SECTION-LINK-001`, PENDING REGISTRATION (supervisor ruling 2026-12-23, owner confirms before main; ledger BM-147, which replaces the ruling in BM-133; review file: `merge-receipts/verifier-section-link-pending-id-b3695919f9.json`). It is pending because no release selector reads a disabled marker: a row whose requirement is on release list A is enabled by every signed profile built from that list, so only a requirement on no list keeps these routes out. In a release-restricted runtime each MUST be refused; in development and test each is served. *Verified by:* `backend/src/enrolment-read/cohort-section-link.routes.repo-contract.test.ts`.
  - *Capacity and year (FR-013.e, AC3).* In the placing transaction under the cohort lock, refuse a full cohort (`ENROLMENT_COHORT_FULL`) or a published target section at its own capacity (`ENROLMENT_SECTION_FULL`) and store nothing. Serialize the last seat across all cohorts sharing a section. Neither ended memberships nor deleted learners hold seats in either count. A class section of another academic year than the cohort's calendar MUST NOT be linked (`ENROLMENT_SECTION_LINK_TARGET_INVALID`).
  - *Learner options (FR-013.f, AC1–2).* Enrolment and placement MUST use `GET /enrolment/learners`, never `GET /students`. Require the stored enrolment grant in the session tenant and refuse ambiguous school scope, support sessions and label-only access. Return at most 100 non-deleted learners per page with only id, name, admission number, status and current class by FR-015. `BP-ENROLMENT-LEARNERS-001` is pending registration and disabled in release.
  - *Placement journeys (AC4).* J001 and P1-54 MUST each demonstrate a separately approved link, placement, read-back, withdrawal and reuse of the released seat through HTTP.
- **FR-014** (`BP-PROGRESSION-WITHDRAW-001`, end of membership): A membership is never updated or deleted (Feature 31 FR-021). It ends by appending one end-of-membership fact (membership, end day, effective time, reason, actor, intent). Withdrawal of a membership writes that fact; withdrawal of a stored legacy enrolment also writes it for the learner's memberships of the same academic year. A repeat of the same intent returns the same result. The answer for a withdrawn membership, and its read-back, carry `ended_on`, the end day as a date (`YYYY-MM-DD`, never a timestamp).
- **FR-015** (current enrolments rule): For a learner, a class section or a school, the current enrolments are: every membership in force (not ended, and its cohort version has a published link, which places it in that section); and, for a learner who has no membership for an academic year, the stored legacy enrolment of that year exactly as readers see it. A learner with both is returned once, from the membership. A membership whose cohort version has no published link is placed in no section and is reported as unplaced; a section is never guessed, and until the link is published the learner's legacy row of that year is read (ruling 2026-12-22): no learner leaves a roster, a fee run or the student list because a link is unpublished. A fee run that cannot place a learner of its year (unplaced, no legacy row) records a refused item for that learner. An ended membership still supersedes the legacy row of its year, unless another open membership of that year is unplaced. A withdrawn membership therefore wins over a legacy row that still says enrolled (decision 2026-12-23): the learner leaves all five journeys, the withdrawal's bed and transport cascade stands, no stored row is rewritten, and a fee run whose legacy predicate matches that row records a refused item with the reason `withdrawn_membership_old_row_enrolled`, whether the membership was withdrawn before capture or between capture and issue. In a term fee run, an open membership that begins after the term ends does not supersede that term's legacy row; an ended membership still does. Every query carries tenant and school predicates, and lists are paged.
- **FR-016** (readers): Withdrawal, the attendance roster, the grade roster, fee obligation capture and issue, and the student list MUST resolve enrolments by FR-015. For a school with no membership their results are unchanged. A learner is captured at most once in a fee run. No stored legacy enrolment or membership is backfilled, copied, rewritten or deleted. The withdrawal route admits a membership id under the same school and teaching scope as a legacy id, and a teacher's relationship to a learner includes a current-year membership placed in a section the teacher holds.
  - *Derived sections take no stored legacy enrolment (FR-016.a, 2026-12-23, PROVISIONAL, ledger BM-085).* A section derived from a cohort (Feature 31 FR-005.b) receives learners through memberships and the FR-013 link only. Every route that writes a stored legacy enrolment MUST refuse such a section (409). The learner batch records the item as rejected with its invalid-target code instead, and its option list MUST leave the section out. *Verified by:* `backend/src/academic-versions/feature31-FR-005b.cohort-class.repo-contract.test.ts`.
- **FR-020** (`BP-ENROLMENT-CREATE-001`, no second enrolment): Every write that would create or count a stored legacy enrolment MUST read both stores by FR-015, with tenant and school predicates. A learner-year for which the membership store holds any membership, in force (placed or unplaced) or ended, is held by it: the learner batch, single create, creating a learner's first class, class assignment, transfer, bulk enrolment (by rows and by learners) and promotion MUST NOT write a stored enrolment for it, because FR-015 would hide that row. (The learner batch's stored-enrolment committer is reached by no route today: the roster batch is learner-only and writes no enrolment; the rule binds it all the same.) A withdrawn membership therefore wins over an old row that still says enrolled. A section's capacity count MUST be the stored rows of learner-years the membership store does not hold plus the live members placed in the section. A school with no membership is unchanged. A refusal for a learner whose enrolment of the year was withdrawn says so, never that the learner is already enrolled, and carries no identifier. An id is the same id in any letter case: every id a request carries into these writes is validated as a UUID and brought to lower case before any use, so no spelling passes a refusal, hides a placed member from a capacity count, or counts one learner twice.
- **FR-021** (`BP-PROGRESSION-WITHDRAW-001`, old rows of a held year): A legacy enrolment route that changes the status of a stored enrolment (withdraw, complete, transfer, batch withdrawal, class assignment, promotion) or deletes one MUST leave a row of a held learner-year unchanged: it refuses the row, or skips it among other rows. The withdrawal operation of FR-014, which ends the memberships itself, is unaffected, and so are the learner lifecycle cascades (erasure, removal and learner status changes), which no reader of a held year sees. A withdrawal ends the learner's active bed allocation and transport seat unless an enrolment that readers still see (FR-015) remains: an old row the membership store hides keeps neither.
- **FR-022** (`BP-PROGRESSION-WITHDRAW-001`, unplaced membership; PROVISIONAL, ledger BM-145): a learner-year with a membership that no published section places yet is held all the same: the legacy routes refuse to complete or transfer its old row, and a withdrawal goes through the FR-014 exit. One writer decides a learner's year, and a refusal is safe where a second writer is not. What rosters read under FR-015 is unchanged.
- **FR-023** (`BP-ENROLMENT-CREATE-001`, one enrolment per learner-year under concurrency; PROVISIONAL, ledger BM-145): a membership create (single or batch item) refuses with `ENROLMENT_DUPLICATE_ACTIVE` a learner who has another open membership of the cohort's academic year, whatever the cohort. An enrolled old row committed before it never refuses a placement: it is superseded (FR-015) and nothing is backfilled. A legacy writer that races a placement of the same learner and year loses: it MUST NOT commit a stored enrolment, or a change to one, that did not see the placement. Which writers take the year lock: every writer that can leave a learner-year with an open membership (a membership with no end fact, or an enrolled stored row) that it did not have before MUST take one lock per tenant, learner and year, in sorted order (`lockLearnerYears`): single and batch membership create, legacy single create, bulk enrolment by rows and by learners, transfer, section and batch promotion, the learner batch (a learner it creates in the same transaction has no one to race) and class assignment. Legacy withdraw, complete, batch withdrawal and delete only end or remove a row and take it too, deciding after it. A writer that can only end or remove a membership cannot break "at most one open" and is exempt, by name: the FR-014 exit, by legacy id and by membership id (`writeEnrolmentExit`, `appendMembershipEnd`); the other-year closes of class assignment (`closeUnheldEnrollments`); the learner status transition (`student-status-transition.helper`); the removal cascade, over REST and sync (`softDeleteStudentCascade`); erasure (`GdprErasureService`); the provisioning cleanup delete (`ProvisioningCleanupService`). One more is exempt for its own reason: a student created with a first class (`StudentsCreateHelpersService.attachEnrollment`), whose learner row is created in the same transaction. Backup restore is not a writer of these tables: it refuses a backup that carries them, with nothing written. A writer of these tables that is neither locked nor listed here fails the census test. Lock order, on every path: the learner-year locks (after the single create's intent lock) come before the cohort capacity lock and before any write or exclusive row lock (a `FOR SHARE` lock on the academic year, which no holder of a year lock takes exclusively, may precede them). SERIALIZABLE writers make up to three attempts, on a serialization failure or deadlock whether it arrives as `P2034` or, from a raw statement, as `P2010` carrying `40001` or `40P01`; legacy withdraw, complete and batch withdrawal run READ COMMITTED. When the attempts run out the answer is a 409 to retry later with nothing written, and a repeated single create with the same intent returns the first result. The two-connection race on real PostgreSQL has not run; from `backend/`, with a local database named `brightpath_enrolment_race_*`, it runs only as `BP_ENROLMENT_RACE_POSTGRES_URL=<url> npx jest --testRegex 'enrolment-race\.postgres\.live\.test\.ts$' enrolment-race.postgres.live`.

#### Placing onboarded learners (PROVISIONAL, ledger BM-091: the owner confirms before main)

  - *Enrolment lists (FR-016.b, 2026-12-30, PROVISIONAL; owner confirms before main).* `GET /enrollments`, `GET /enrollments/student/:studentId` (and `/detailed`) and `GET /enrollments/class/:classSectionId` (and `/detailed`) MUST resolve current enrolments by FR-015. A placed membership is listed as an `enrolled` row under its membership id; a stored legacy row that still says enrolled for a learner-year the membership store owns (a withdrawn membership included) is not listed; every other stored row stays readable and no stored row is moved or changed. The reader's tenant, school and relationship scope applies to membership rows as it does to stored rows. For a school with no membership the answers are unchanged. The counts of `GET /enrollments/stats` and of a class's `/stats` and `/count` are not part of this rule. Each listed row MUST say what it is in `record_kind` (`membership` or `enrolment`, a stored legacy row), and its `id` is the id that kind's own actions take: a membership id is ended only through the withdrawal or exit path (`/enrollments/:id/withdraw`, `/exit`), a stored row id serves the `/enrollments/:id` routes. A screen over these lists MUST offer only the actions of the row's kind: on a membership row no delete and no promotion, and the withdrawal link only when the projection admits the withdrawal operation. Acceptance (B1230-AC7): every list names each row's kind; on the Enrollments screen a membership row shows no delete and, with the capability, a link to its withdrawal; bulk promotion offers no membership row. Acceptance (B1230-AC8): after a learner is enrolled and the cohort linked, the next run of a published fee policy gives that learner exactly one obligation, a second run adds none, and a learner with no membership and no stored row gets none.
    - **B1230-AC1** A learner with a published link is in the class roster lists and in `GET /enrollments` of that section once, also when a stored enrolled row of the same year exists.
    - **B1230-AC2** A withdrawn membership wins over a stored row that still says enrolled; a stored withdrawn row is still listed.
    - **B1230-AC3** Another school and another tenant read none of these rows.
  - *Link screen (FR-013.b, 2026-12-30, PROVISIONAL; owner confirms before main).* The Classes and cohorts screen MUST let a staff member draft a link by choosing a published cohort version and one of the sections the server offers, list the school's links by cohort and section name, and publish a draft. No record id is typed. The publish control is not offered to the drafter; the server alone decides whether the caller is the named approver, and its refusal is shown. A failed list is never shown as empty. The approver is named on the School access page, "Approvers", family `cohort_section_link`.
  - *Ending a link (FR-013.c, 2026-12-31, PROVISIONAL; owner confirms before main).* `POST …/cohort-section-links/:linkId/end` MUST let the person the school named for `cohort_section_link` end a published link, asked again inside the writing transaction, and MUST refuse an impersonated session, another school and a link that is not published (409 `ENROLMENT_SECTION_LINK_NOT_PUBLISHED`). The write requires `intent_id` and an `Idempotency-Key`. The write also requires a reason of 1 to 500 characters. The link moves from published to superseded and records who ended it, when and why, once; nothing else on the row changes, the database refuses any later change, and the school's link list shows the record. No new link is needed to end one and no record is deleted; an ended link no longer places the cohort on any roster.
  - *Class placement screen (FR-013.d, 2026-12-31, PROVISIONAL; owner confirms before main).* A menu entry "Class Placement", bound to the enrolment capability, MUST open one screen that shows the school's links (draft, publish, end), enrols a learner into a cohort chosen from a list, and shows for the chosen cohort its learners and the class it is linked to. It reuses the FR-013.b link panel and the single enrolment form; no record id is typed and no second enrolment form exists. A class that cannot be determined from the loaded links is never reported as "not linked". The school capability guard admits role grants only, and the one role holding the enrolment capability also holds the cohort capability that the cohort list asks for.
  - *Seats, authority and repeats (FR-013.g, 2027-01-01, PROVISIONAL; owner confirms before main).* One database function counts the live seats of a section from both stores: members placed in it, and stored legacy enrolments of the section's own rows that the membership store does not supersede (FR-015); a learner in both is counted once. A placement, and the publication or replacement of a link, take the section lock and are refused with `ENROLMENT_SECTION_FULL` when the projected number is above the capacity, also where the section is already above it; a section with no capacity has no limit. Publish and end require the named approver and this session's second factor before the request is reserved and before a stored answer is given; draft requires the second factor. Draft, publish, end and single placement read the grant or nomination and the second factor again inside the writing transaction. A refusal raised before the commit frees the request, so the same request succeeds once after its cause is gone. Each link act stores its intent with person, school, act and content; the same intent with other content is refused. A draft that is no longer the newest version of its cohort MUST NOT be published (409 `ENROLMENT_SECTION_LINK_SUPERSEDED`), and the screen offers publication for the newest draft only. The list names the person who ended a link only while they are current staff of that school. *Verified by:* `backend/src/enrolment-read/cohort-section-link.round3.repo-contract.test.ts`.
    - **B1230-AC4** The drafter chooses a cohort and a section from server lists and sends their ids.
    - **B1230-AC5** A second person publishes a listed draft; the drafter is offered no publish control; a refusal for a person not named is shown.
    - **B1230-AC6** An enrolled learner of a linked cohort is on the attendance roster and in the grade cohort (the whole journey).
- **FR-017** (`BP-ENROLMENT-BATCH-001`, existing learner record): An enrolment batch item MAY omit the prerequisite record. Commit then authorizes one record of the reserved kind `EXISTING_LEARNER_RECORD` (the "existing learner record" named under Assumptions) inside that item's own transaction and consumes it with the membership (Feature 31 FR-021). The platform defines the kind and it is never a default: it applies only when the school's currently published prerequisite policy lists it, checked at validation and again at commit, and otherwise the item is refused `ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED`. The same administrator's commit may authorize it: no second person is required, a stated choice. Such a batch needs the actor to hold `BP-ENROLMENT-CREATE-001` at the school as well as the batch requirement, because placing creates an enrolment. A learner who already holds an open membership in the cohort's academic year is refused `ENROLMENT_DUPLICATE_ACTIVE`, so placing one batch twice never places a learner twice. The database itself refuses only a second active membership in the same cohort version; the one-per-year rule is a check inside the serializable item transaction, with no constraint behind it. A refused item leaves no prerequisite record, no membership and no other effect. An item that names a record behaves as before.
- **FR-018** (`BP-ENROLMENT-BATCH-001`, onboard then place): Onboarding creates learner records only; placement is the separate enrolment batch (owner decision K14 O-3, 2026-11-07, batch row 55). FR-001 says each onboarding item also creates the membership and O-96-2 records one composite row: this build follows the later O-3 split, and the owner is asked to confirm it. From a finished onboarding batch the administrator chooses one published cohort version and a start day; the learners are that batch's committed learners, so no identifier is typed.

- **FR-019** (`BP-LEARNER-ONBOARD-BATCH-001`, the school's batches; PROVISIONAL, ledger BM-095): A holder of the batch requirement at a school can list that school's onboarding batches, newest first, under the same requirement as the reads of one batch: any such holder, not only the person who made it. Pages are keyset pages of at most 100, by `limit` and `cursor` only; the cursor is bound to the caller, the tenant and the school. Each row carries only the batch id, the created time, the creator's display name, the state and three counts: `total` (learners the batch created), `placed` (those with an open membership) and `unplaced`. No learner name, number or other personal data appears. A school outside the caller's grants answers as one that does not exist. On the roster batch screen a finished batch with unplaced learners offers **Place learners** (FR-018).

### Global acceptance contract (register cells, `BP-GLOBAL-AC-001`..`013`)

PRODUCT_SPEC section 6 makes each `BP-GLOBAL-AC-0NN` cell of `PRODUCT_REQUIREMENT_REGISTER.csv` binding per requirement: `APPLIES` (A) creates an evidence obligation that this feature MUST discharge for that requirement, and `PENDING` (P) blocks approval and activation of the named profile until a competent decision settles applicability. This file asserts no `N/A`; a bare "where applicable" is not traceability (`BP-GLOBAL-AC-013`). Cells are copied from the register and MUST be re-copied if the register changes through a governed rebind.

| Requirement | Kind | Profile | 001 | 002 | 003 | 004 | 005 | 006 | 007 | 008 | 009 | 010 | 011 | 012 | 013 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0472-001` | control | `FULL_SCOPE_PROPOSAL_UNAPPROVED` | P | P | P | P | P | P | P | P | P | P | P | P | A |
| `BP-INVITATION-REVOKE-001` | atomic | `PILOT_TEMPLATE_UNAPPROVED` | A | A | A | A | P | A | A | A | A | A | A | A | A |

Where each criterion is discharged in this file (the evidence for every A cell is the named section plus its Test Coverage Map anchors; a requirement is not VERIFIED while any of its A cells lacks evidence):

| Criterion | Discharged in |
|---|---|
| `BP-GLOBAL-AC-001` | API Requirements; Acceptance Criteria |
| `BP-GLOBAL-AC-002` | API Requirements (DTO validation, bounds); Security, Privacy & Offline |
| `BP-GLOBAL-AC-003` | Data Ownership & Isolation; Testing Strategy (security row) |
| `BP-GLOBAL-AC-004` | API Requirements (idempotency); Failure Modes & Recovery |
| `BP-GLOBAL-AC-005` | Security, Privacy & Offline (offline boundary); Screen Requirements |
| `BP-GLOBAL-AC-006` | Non-Functional Requirements (localisation); Data Model Requirements |
| `BP-GLOBAL-AC-007` | Security, Privacy & Offline; Compliance & Data Governance |
| `BP-GLOBAL-AC-008` | UX Content, Design System & Accessibility |
| `BP-GLOBAL-AC-009` | UX Content, Design System & Accessibility (localisation); Non-Functional Requirements |
| `BP-GLOBAL-AC-010` | Rollout, Migration & Feature Flags |
| `BP-GLOBAL-AC-011` | Observability & Operations |
| `BP-GLOBAL-AC-012` | Testing Strategy & Quality Gates (mutation proof) |
| `BP-GLOBAL-AC-013` | this table |

PENDING cells (`BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012`) are recorded as an OPEN item in Dependencies, Risks & Open Questions; no profile may activate an atomic requirement of this feature while one of its cells is PENDING, and a control prerequisite with a PENDING cell cannot be cited as satisfied by any dependent row being activated. PENDING never relaxes implementation: every section named above is still built and tested to its strictest reading, so the evidence exists when the cell is settled.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0472-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-INVITATION-REVOKE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 is portal-only, online-only, staff-only, one standalone school (LB-04, LB-06-F07); no learner, guardian or applicant accounts exist, so a "learner" here is a school record, not a user.
- The existing roster enters by typed or pasted rows in a portal screen, no file reaches the server (LB-06-F01 Path 1, OWNER-FILE-001); the batch also enrols through `BP-ENROLMENT-CREATE-001` whose prerequisite is "an accepted offer, or an existing learner record of this school whose status permits a membership in the period". The independent reviewer may split enrolment into a third batch row; this spec holds in both cases (OPEN, decision id LB-06-F01).
- Invitation rules are those of OWNER-INVITE-001 (DECIDED, amended by J-C11): staff-only e-mail, single-use, hashed token, 72-hour expiry, no shared mailbox, one account per address across the deployment, operator invites only administrators.
- Authority derives only from grants (BP-AUTHZ-001); `BP-ACCOUNT-STATUS-001` stays disabled (LB-06-ACCOUNT-STATUS), so staff exit is grant revoke plus session revoke, not a status machine.
- Identifier contract (`catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id`) and typed error envelope of OWNER-API-001 apply; operation ids are assigned by LB-09 and are not invented here.

## Edge Cases

- Duplicate school learner number inside one batch: first item proceeds, later items are `skipped_duplicate`; duplicate against an existing learner reconciles to that learner when status permits, otherwise `conflicted`.
- Name-only match with a different learner number: never merged; a new item is created only under its own number.
- Target section capacity reached by a concurrent single enrolment between validate and commit: that item is `rejected CAPACITY_CHANGED`; items after it still run.
- Batch of exactly 1,500 items succeeds; 1,501 is refused by the DTO before any effect; list pages never exceed 100 rows.
- Crash after item 700 committed and before the response: restart resumes at the first non-terminal item and reports items 1-700 as already committed with their original effect ids.
- Revoke arrives after accept committed: revoke returns generic "no longer revocable" and the grant stays; grant revocation is a separate operation (`BP-GRANT-REVOKE-001`).
- Revoke an invitation that already expired: terminal state `expired` is retained and the call is a no-op with the same generic response; audit notes the no-op.
- Invitation e-mail matches an existing active principal in another tenant: refused at issue (no multi-tenant accounts in release 1); at accept the same generic failure applies.
- Clock skew between instances: expiry is evaluated server-side in the database transaction using database time, never client time.

## Success Criteria

- **SC-001**: A mixed-outcome batch of >= 20 items (capacity, policy, duplicate and format failures) yields exactly one retained outcome per item and zero changes to prior enrolments, attendance, grades or ledgers (verified by before/after row counts).
- **SC-002**: Restarting a crashed 1,500-item batch applies each item at most once: the set of `effect_id`s after restart equals the set after an uninterrupted run.
- **SC-003**: In 1,000 randomized revoke/accept interleavings (test harness), exactly one of revoked-with-no-grant or accepted-with-grant is observed, never both and never neither with a usable link.
- **SC-004**: After revocation, replay of the emailed link, an expired token, a swapped-subject token and an e-mail look-alike all return byte-identical generic responses and create no principal, grant or membership.
- **SC-005**: No audit row, log line or notice for revocation contains an e-mail address, name or token (verified by the PII-scan test).

---

## Data Ownership & Isolation

Every invitation and batch item belongs to exactly one tenant and one leaf school (ADR-006). The backend predicates tenant plus school plus resource on every read and write; Prisma runs as `service_role` and bypasses RLS, so RLS is a second line, never the first (CLAUDE.md rule 8). Role labels never create authority: capability, scope and effective dates in the grant do.

| Rule | Requirement |
|------|-------------|
| **Invitation scope** | An invitation is bound at issue to e-mail, tenant, leaf school and the intended grant; revoke and accept both re-validate inviter authority and current scope. A cross-tenant or cross-school id answers the same generic result as "not found". |
| **Delegation ceiling** | School administrators revoke/issue only grants they may themselves issue (teacher, finance preparer, finance approver, exam officer); only the platform operator touches administrator invitations (OWNER-INVITE-001, OWNER-GRANT-001). |
| **Batch scope** | A batch is created by the school administrator for exactly one leaf school and academic period; every item's student, section, grade level and year are verified in-tenant and in-school before and again at commit (`enrollment-bulk-fk-guard`). |
| **Operator exclusion** | The platform operator has no school-content capability: they cannot create, view or retry a learner batch (LB-06-F09, OWNER-GRANT-001). |
| **Identity linkage** | A provider subject is bound to a principal only through an enabled ceremony after revalidating inviter authority; contact text (e-mail, phone, name) never links an identity. |
| **Denial logging** | Authorization denials are logged without identifiers or payloads; revoke/accept failures log `invitation_id` and failure class only. |

## Key Entities

- **Invitation**: pending, scope-bound, single-use authorization: tenant, leaf school, intended grant, keyed token hash, version, status (`pending|accepted|revoked|expired`), expiry, issuer. Creates no user, password or role by itself.
- **InvitationRevocation**: immutable fact: invitation id, base version, actor, reason class, time, `intent_id`; one per invitation.
- **LearnerBatch**: aggregate for a bounded roster batch: tenant, leaf school, period, creator, `intent_id`, idempotency key, request fingerprint, state, counts per outcome, contract version.
- **LearnerBatchItem**: one learner in a batch: item id, school learner number, outcome (`committed|rejected|conflicted|indeterminate|skipped_duplicate`), error code, policy/capacity snapshot, `effect_id`, resulting student and enrolment ids.
- **Enrolment (membership)**: exactly one school/period/cohort membership; grants no guardian or payer authority and decides no progression (BLUEPRINT 17.3).
- **ProviderSubjectBinding**: verified provider subject bound to a principal by an enabled ceremony; never inferred from contact text.

---

## API Requirements

Existing routes are shown with their target change. Names marked (proposed) are placeholders until LB-09 assigns `catalogue_operation_id`s; request fields are class-validator DTOs; reads are paged at most 100 rows.

| Method | Endpoint | Auth / predicate | DTO and response | Errors, idempotency, limits |
|--------|----------|------------------|------------------|-----------------------------|
| `GET` | `/invitations` | Admin/operator within ceiling; tenant + school predicate | Paged (<= 100) list of invitations without token or e-mail beyond what the actor already sees | Throttled; typed error envelope |
| `POST` | `/invitations/:id/revoke` (proposed; replaces `:id/cancel`, `:id/resend`) | Re-checks actor authority and ceiling; tenant + school + invitation predicate | Body: `intent_id`, `base_version`, `reason_class`; 200 returns `{invitation_id, status:"revoked", version}` | 404-shaped generic for unknown/foreign; 409 `INVITATION.NOT_REVOCABLE` generic; idempotent by `intent_id`; rate limited per actor and per IP |
| `POST` | `/onboarding/invitations` | Issue within delegation ceiling (feature scope: revocation interaction) | Returns invitation id and expiry only; token goes only to the single mail operation | Delivery failure leaves no active invitation effect that bypasses revoke |
| `GET` | `/onboarding/invitation/:token` (current; target: `POST /onboarding/invitation/preview` with the token in the body) | Public preview, pre-principal class | Generic valid/invalid answer; never reveals revoked vs expired vs swapped | Heavily throttled; constant-time compare of the keyed hash (`crypto.timingSafeEqual` over equal-length digests); the token MUST NOT appear in any request path or query once the target route ships (see Security) |
| `POST` | `/onboarding/invitation/accept` | Pre-principal ceremony via BFF (ADR-005) | Verified provider subject + token; revalidates inviter authority and scope; CAS on invitation version | Revoked/expired/replayed/swapped-subject return the same generic failure; no principal/grant created |
| `GET` | `/enrollments/batches/options?organization_id={uuid}` | Live `BP-LEARNER-ONBOARD-BATCH-001` school grant; requested school must be in route scope (INV-AUTHZ-046) | Required reference choices only: academic years and class sections, each deterministically ordered and bounded at 100; tenant plus school predicates through `classes` (neither reference model has `organization_id`) | 403 without grant or for a sibling school; no general academic read admission |
| `POST` | `/enrollments/batches` (proposed) | School administrator; tenant + school + period predicate | Validate pass (no effect); returns per-item validation list and `batch_id`; <= 1,500 items; DTO caps | 400 on > 1,500 or malformed; idempotent by `idempotency_key` |
| `POST` | `/enrollments/batches/:batchId/commit` (proposed) | Same predicate; re-evaluates authority and policy per item | Starts/resumes processing; returns state counts | Restartable; each item at most once; replay returns the same effect ids |
| `GET` | `/enrollments/batches/:batchId` and `/items` (proposed) | Creator's school administrators only | State, counts and paged items (<= 100) with outcome, code, effect id | Stable-snapshot total only if completeness is claimed (`BP-PAGE-COMPLETENESS-001`) |
| `POST` | `/enrollments/batches/:batchId/cancel` (proposed) | Same | Stops further items; committed items remain | Idempotent; never rolls back committed items |

**Current-state delta (verified):** the public invitation preview returns username, display name, e-mail, role, status and expiry; `POST /enrollments/bulk` returns only `{count}` after a Serializable verify-then-write with a 100-item DTO cap; `POST /invitations/:id/cancel` soft-cancels by setting `status = cancelled`; `POST /invitations/:id/resend` re-emails the same token and extends expiry by 7 days; `user_invitations_v2.invitation_token` is stored in plain text. This feature changes all four (per-item outcomes up to 1,500, `revoked` state with version CAS, revoke-and-reissue, hashed tokens with 72-hour expiry).
**Error codes (extend `ErrorCode`):** `INVITATION.NOT_REVOCABLE`, `INVITATION.INVALID` (single generic code for revoked/expired/replayed/swapped), `ENROLMENT.BATCH.ITEM_REJECTED`, `ENROLMENT.BATCH.CAPACITY_CHANGED`, `ENROLMENT.BATCH.DUPLICATE_LEARNER_NUMBER`, plus `WORKFLOW.*` from feature 94.

**Rate-limit contract (SECURITY_SPEC 1.2; applies to every operation above).** Limits are keyed by the verified principal, `tenant_id` and `catalogue_operation_id` (anonymous or pre-principal routes by normalized trusted-proxy IP plus route), never by the caller-controlled `X-BrightPath-Surface` header. Counters are atomic and shared across Vercel instances; a counter-store failure fails closed with `503` and never resets a caller to zero. An exceeded limit answers `429` with `Retry-After` and the shared error envelope, and its body never reveals whether an account, case or resource exists. Numeric values stated in this file are provisional planning values; the enforced numbers are the ones LB-34 calibrates for a school behind one shared NAT and records in the release profile, and a load/abuse test MUST show legitimate catch-up succeeds while one actor cannot exhaust another actor's budget. Each `429` increments a per-operation counter (no identifiers in labels).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), `Students` and onboarding area:** a roster batch screen with a paste/typed grid (no file input, no drag-drop upload), a **Validate** step showing per-row findings, a **Commit** step, and an outcome table (learner number, name, outcome chip with text label + icon, reason, retry action for retryable codes). Pagination 25/50/100 per page. States: loading skeleton; empty ("No batch yet"); error alert; validation findings; processing with progress and **Resume** after reload; completed-with-failures banner (never a success banner); denied (no capability); offline: explicit "You are offline - nothing was saved" with no local queue (profile is online-only).
**Portal invitations list:** row actions **Revoke** and **Re-issue** (re-issue = revoke then new invitation), confirm dialog stating "the emailed link will stop working immediately", status chips (Pending, Accepted, Revoked, Expired) with text, aria-labelled icon buttons, focus returned to the row after action, error text with the stable code. Actors without authority see the action absent, and a direct call is denied by the server.
**Accept screen (BFF ceremony):** one generic failure message for every invalid-link cause, no hint about revoked vs expired; for a valid pending invitation the form shows school name, role label and a masked address (for example `j***@example.org`), never the full address, username or display name.
**Native (Flutter):** none in this feature or profile; native acceptance ceremonies are outside FIRST_SCHOOL_PORTAL_V1.
**Accessibility:** WCAG 2.2 AA; outcome status never conveyed by colour alone; the table is keyboard navigable; progress announced via live region; long and multi-part names wrap (BP-GLOBAL-AC-009 fixtures).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Invitation store (cross-spec reconciliation 2026-10-09): the one invitation table is `identity_invitations`, owned and migrated by feature 21 (BPA-IDENTITY-RELATIONSHIPS, which owns issue and accept: `id`, `tenant_id`, `organization_id`, `token_hash`, `capability_ceiling_ref`, `intended_contact_digest`, `state`, `expires_at`, `issued_by`, `consumed_at`); this feature adds only its revocation columns through that migration and does not expand the legacy `user_invitations_v2`, whose pending rows are expired and whose plaintext tokens are erased at cutover. Revocation columns on `identity_invitations`: `token_key_version smallint` (key id of the keyed HMAC), `version integer not null default 1`, `revoked_at timestamptz`, `revoked_by uuid`, `revocation_reason text` (class only), status check constraint (`pending|accepted|revoked|expired`), with feature 21's unique pending index per (tenant, leaf, contact digest). Contract step for the legacy tables: drop `user_invitations_v2.invitation_token` after cutover; at cutover every pending invitation is cancelled and legacy plaintext tokens are erased (OWNER-INVITE-001). RLS stays enabled; backend predicates tenant + school regardless.
`learner_batches` (new, tenant-scoped transactional): `id`, `tenant_id`, `organization_id` (leaf school), `academic_period_id`, `created_by`, `intent_id`, `idempotency_key char(64)`, `request_fingerprint char(64)`, `state`, `total_items <= 1500` (check), counters per outcome, `contract_version`, timestamps; unique `(tenant_id, created_by, idempotency_key)`. Alternative: extend `bulk_import_jobs` (already has `owner_token`, `next_row`, per-row `bulk_import_row_effects`); D3 chooses one and records it.
`learner_batch_items` (new): `(tenant_id, batch_id, item_index)` pk; `item_id uuid`, `learner_number`, `outcome`, `error_code`, `policy_version`, `capacity_snapshot jsonb`, `effect_id uuid unique`, `student_id`, `enrollment_id`; unique `(tenant_id, batch_id, learner_number)`; RLS enabled, no browser grants.
History tables (`enrollment_history`, attendance, grades, invoices) are append-only from this feature's perspective; no UPDATE of historical rows is introduced. Migrations are reversible and named `YYYYMMDDHHMMSS_*.sql` under `supabase/migrations/`.

---

## Security, Privacy & Offline

**Threats:** invitation replay, token theft from the database or logs (hence keyed hash and redaction), revoke/accept race producing a ghost grant, enumeration of invited addresses via differing responses, privilege escalation by inviting beyond the ceiling, batch abuse to fan out writes, duplicate effects on retry. **Controls:** CAS version, generic responses, hashed tokens, ceiling re-check at accept and revoke, per-actor/IP throttles, DTO caps, idempotent restartable batch.
**PII classes:** invitee e-mail/name (staff contact, sensitive), learner name and number (child data), none of which may appear in audit text or logs of revocation; the batch stores only the minimum fields listed in FR-006. Learner data minimization follows the LB-08 legal matrix.
**Audit events (same transaction):** `invitation.issued|revoked|accepted|rejected`, `learner_batch.validated|committed_item|completed_with_failures|cancelled`, ids and classes only.
**Offline:** online-only. No offline portion in FIRST_SCHOOL_PORTAL_V1; the portal offline mutation queue is disabled and purged (LB-18); unsaved pasted rows are lost on tab loss and the UI says so. No native/offline queue exists for either operation.
**Session boundary:** all portal calls go through the same-origin `/api` BFF (ADR-005); the accept ceremony is BFF-mediated; no provider token in browser JavaScript.
**Invitation token in URLs:** today the preview route carries the token in its path, so it can reach server and proxy access logs, Vercel request logs, browser history and `Referer`. The token MUST NOT be written to any log, trace, metric label or error report (redact `/onboarding/invitation/*` path segments at the logger and at the Vercel log drain), the accept page MUST send `Referrer-Policy: no-referrer`, and the target contract moves the token out of the path (OPEN item 3). A seeded-canary test proves the token string is absent from logs and telemetry after preview, accept and revoke.

---

## Non-Functional Requirements

Budgets and thresholds below are targets to be measured and versioned as profile evidence (CLAUDE.md rule 7); none is an invented guarantee. Reference device: a current, obtainable low-end Android phone (2-3 GB RAM) over a constrained 3G-class network for every phone-reachable journey; desktop budgets are measured on the portal in current Chrome/Edge.

- **Throughput:** a 1,500-item batch is processed in bounded chunks (<= 100 items per Serializable transaction) by a durable, restartable worker; total duration and per-chunk p95 are measured on the staging project and recorded; the portal never blocks on a single long request.
- **Scale:** 1,500 active enrolments and 150 staff per school (profile limits); invitation table small (hundreds); batch items retained for the audit retention class of the enrolment records.
- **Phone budget:** the batch entry screen is desktop-first (Chrome/Edge); the outcome list and invitations list must render on a low-end Android over 3G with <= 100 rows per page; measured data cost per page recorded.
- **Availability / RPO-RTO:** server holds every acknowledged commit (platform recovery is the OWNER-OPS-001-TARGETS evidence-gated target only (RTO 4 h / RPO 24 h claimable only while the backup heartbeat is green (<= 26 h since last success), a real-artifact restore receipt on the production topology is <= 35 days old and paper registers run until PITR is live); until that evidence exists no RTO/RPO figure is stated to a school or in release documents); a worker crash is recovered by lease reclaim and restart; unsaved pasted input is lost with the tab.
- **Localisation:** English only in V1; learner names are free text with long and multi-part forms and non-Latin scripts; dates in the school timezone/calendar from LB-04.
- **Accessibility:** WCAG 2.2 AA; **Retention:** invitation hashes and revocation facts retained as audit records per the LB-08 retention class; expired plain invitations purged by schedule.

---

## Observability & Operations

- **Logs/traces:** `invitation_id`, `batch_id`, `item_index`, outcome class, error code, `request_id`; never names, e-mails, tokens or learner numbers beyond what is necessary (hash the learner number in logs).
- **Metrics:** `invitation_revoke_total{result}`, `invitation_accept_failure_total{class}`, `learner_batch_item_total{outcome}`, `learner_batch_age_seconds`, `learner_batch_indeterminate_open`.
- **Alerts:** a spike in generic accept failures after a revoke wave (user confusion, wrong target), items stuck `processing` beyond the lease, rising `indeterminate`. Thresholds are measured; recommended defaults are in OPEN question 4; owner and runbook named.
- **Authorization denials:** `invitation_authz_denied_total{operation, reason_class}` and `learner_batch_authz_denied_total{reason_class}`; denial log lines carry operation id and reason class only.
- **Runbooks:** "wrong invitation sent" (revoke, re-issue, confirm by call-back for the bootstrap invitation), "batch stalled/restart", "duplicate learner number conflict".
- **Support tooling:** operator can see invitation status counts for the control plane but no school content; school administrator sees own-school items only.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation and recovery |
|---------|-----------|------------------------|--------------------------------------------|
| Network loss during batch commit | Client request timeout; batch state query | Banner "Commit status unknown - reload"; Resume button | Same `intent_id`/idempotency key returns the stored state; items already committed keep effect ids; worker continues |
| Worker crash mid-batch | Lease expiry on batch (owner token reclaim) | Progress pauses then continues | Reclaimed worker resumes at first non-terminal item; no item applied twice |
| Capacity or policy changed mid-batch | Per-item Serializable recount fails | Item shows Rejected with reason; batch Completed with failures | Other items unaffected; administrator fixes target and submits a new item or correction |
| Duplicate learner number | Unique key violation caught per item | Item Skipped/Conflicted | Reconcile to existing learner only when status permits; never merge by name |
| Revoke and accept collide | CAS loses on version | Loser sees the generic invalid-link/not-revocable message | Exactly one ordered outcome; audit records both attempts; if accept won, revoke the grant separately |
| Invitation e-mail delivery failure | Mail operation error/timeout | Issue shows "delivery not confirmed" | No active account or grant is created; reconcile delivery before retry; revoke and re-issue instead of resend |
| Revoked access mid-flow (admin demoted during batch) | Authority re-check at each item commit | Batch stops with Denied; completed items retained | Re-authorize and resume or cancel; denial logged without identifiers |
| Provider (Supabase Auth) outage during accept | Provider call fails | Generic "try again later" | No binding is created; invitation remains pending until expiry; retry is idempotent |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** invitation revoke is list A row 12 of FIRST_SCHOOL_PORTAL_V1 (enabled only after owner approval and R1/R2 receipts); the learner batch rows are the LB-06-F01 additions (new catalogue ids by LB-09); `BP-BLUEPRINT-0472-001` is a full-scope control prerequisite and stays disabled outside the profile.
- **Migration order:** (1) add the revocation columns to feature 21's `identity_invitations` (nullable) and create batch tables; (2) route revoke to `identity_invitations` only (legacy `user_invitations_v2` rows are never revocable targets once cutover starts); (3) cutover: cancel all pending invitations and erase plaintext tokens in one governed step inside the LB-31 quarantine receipt; (4) contract: drop the legacy `user_invitations_v2.invitation_token`. Each step reversible until step 4.
- **Data import:** the existing roster is entered through this batch (no file, no history, no balances); the school keeps paper for earlier periods and the agreement says so (LB-06-F01).
- **Flag / kill-switch:** operations are disabled by absence from the signed/approved profile (server-side); no client flag. A containment switch that stops batch workers and invitation accept is the tenant restriction operation (`BP-TENANT-RESTRICT-001`).
- **Rollback:** additive migrations; if the batch is faulty, cancel batches (committed items remain, corrected by withdraw/re-enrol); if hashed-token cutover fails before step 4, plaintext lookup remains readable by the backend only.

---

## Dependencies, Risks & Open Questions

- **Upstream:** feature 94 contract; BFF ceremonies (BPA-AUTH-CEREMONIES); grant issue/revoke (`BP-GRANT-ISSUE-001`/`BP-GRANT-REVOKE-001`); mail provider (OWNER-PROVIDER-001: Resend only). **Downstream:** attendance rosters, grades and finance statements depend on correct enrolments.
- **Risk: spec gap on onboarding existing learners** (profile section 9) - mitigated by LB-06-F01 Path 1; blocks the profile until the independent review rules on the composite batch row.
- **Risk: token storage migration leaves legacy plaintext** - mitigated by the cutover erase step and a DB scan test.
- **Risk: batch fan-out and Serializable retries under load** - mitigated by <= 100 per transaction and measured calibration (LB-33/LB-34).
- **OPEN question 1:** does revocation send any message to the invitee? Default: none (minimum data); owner decision id OWNER-INVITE-001 follow-up, owner: product, due before LB-20.
- **OPEN question 2:** composite batch row vs a separate enrolment batch row - decision id LB-06-F01 (independent reviewer rules once); due before D3; default: composite row as specified here.
- **OPEN question 3:** invitation link format. Recommended default: the e-mailed link carries the token in the URL fragment (`/accept#t=<token>`, never sent to the server by the browser), the portal reads it and calls `POST /onboarding/invitation/preview` and `.../accept` with the token in the body; the legacy path route is removed at the same cutover that cancels pending invitations (OWNER-INVITE-001). Owner: product with security review (OWNER-INVITE-001 follow-up); due before LB-20.
- **OPEN question 4:** alert thresholds (recommended defaults until measured: generic accept failures above 5 per invitation per hour or 3x the trailing 7-day rate; any batch item `processing` beyond 2 lease periods; any `indeterminate` item older than 1 hour). Owner: OWNER-OPS-001 on-call owner; due before release-ready.

- **Write boundary (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared paths; the module and test paths named here are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not yet landed):** the declared D3-D5 write ceilings of this feature cover only `backend/src/enrollments`, `backend/src/onboarding`, `backend/src/students` and seven `apps/portal/src` files, plus the D2/D5 spec files named in `new_paths`. No task in `PRODUCT_DEVELOPMENT_TASKS.json` or `PRODUCT_TASK_BOUNDARIES.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, and generated contract files are tracked separately (`GENERATED_CONTRACT_PATHS.json`). The tables, columns and routes proposed in this spec (`learner_batches`, `learner_batch_items`, the `identity_invitations` revocation and version columns) therefore cannot be delivered inside the current boundary. Before D3 starts the engineering lead must either widen the ceiling or add a migration task for this feature, or reduce the data model to what the ceiling permits. Owner: engineering lead (graph lane); no owner-decision id exists (this is a boundary revision, not a queue item).

**Global acceptance applicability (OWNER-ONLY, STRUCT-GLOBAL-AC-PENDING; the disposition rule below is decided and binding, the cell values are owner and independent-review acts):** the register holds PENDING cells for `BP-GLOBAL-AC-001`, `BP-GLOBAL-AC-002`, `BP-GLOBAL-AC-003`, `BP-GLOBAL-AC-004`, `BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006`, `BP-GLOBAL-AC-007`, `BP-GLOBAL-AC-008`, `BP-GLOBAL-AC-009`, `BP-GLOBAL-AC-010`, `BP-GLOBAL-AC-011`, `BP-GLOBAL-AC-012` on this feature's requirements (see Requirements, Global acceptance contract). Owner: product owner with the competent reviewer per PRODUCT_SPEC section 6. Recommended default: activate no atomic requirement of this feature, and cite no control prerequisite of it as satisfied for a dependent row, until each cell is APPLIES (with evidence) or `N/A:<decision-receipt-ref>`; never infer N/A from a feature being disabled. Due: before any profile proposes enabling a requirement of this feature.

**Graph write scope (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared schema, migration, OpenAPI, client-projection and reference-document paths; the module and test paths named in this paragraph are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not by this file, and not yet landed):** `graph_scope_policy.py` admits a product change only when its path is in the task's exact `write_paths` ("proposal exceeds current graph-declared scope"), and those lists name existing files only. Outside them today: `apps/portal/src/pages/students/useStudentBatchActions.test.ts` (D4); every new implementation file named under Code Quality & Consistency that is not in a write path; and the `supabase/migrations/<timestamp>_*.sql` files the Data Model Requirements need (no D3 task of any feature declares a migration path). `new_paths` in `features/anchors/BPB-WORKFLOW-IDENTITY-ENROLMENT.json` satisfies `check_specs.py` but does not widen graph scope. Owner: graph owner. Recommended default: a governed GRAPH-TASKS rebind adds each exact path to the owning D2-D5 task before that task starts; until then the task cannot be marked IMPLEMENTED, and no criterion may be satisfied by putting its logic or test into an unrelated existing file. Due: before PRODUCT-D2-BPB-WORKFLOW-IDENTITY-ENROLMENT starts.

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **DC-3** (DECIDED). Consistency-pass change 3: feature 96 adds revocation columns to feature 21's identity_invitations instead of expanding user_invitations_v2. **Decided value:** Confirmed. Revocation and version columns live on identity_invitations (keyed-hash token, grant binding). user_invitations_v2 is contracted: no new writes after the identity_invitations cutover, pending rows cancelled and plaintext invitation_token values erased at cutover (OWNER-INVITE-001), then the table is dropped in a later contract step once a source scan shows zero readers.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **O-21-1** (DECIDED-PENDING-EVIDENCE). Per-inviter and per-leaf invitation quota. **Decided value:** At most 20 invitation issues per inviter per hour and at most 150 pending invitations per leaf (the profile's staff ceiling); beyond either, 429 with a neutral body that does not reveal whether the address exists. Ceremony issuance limits (3 per account and purpose per hour) apply in addition. Evidence that changes it: LB-34 calibration showing legitimate onboarding waves refused.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-22-5** (DECIDED). How existing learners enter the first school's roster (22, 31 Q1; profile section 9 gap). **Decided value:** LB-06-F01 Path 1: BP-LEARNER-ONBOARD-001 and BP-LEARNER-ONBOARD-BATCH-001 (at most 1,500 items, validate then commit, restartable, composite create-and-enrol subject to the second reviewer), school administrator only, typed or pasted, no file, minimum data, nothing historical imported.
- **OWNER-ARTIFACT-001-MIGRATIONS** (DECIDED). Feature 35 reconciles OWNER-ARTIFACT-001 ('ordered forward-only migrations applied before deploy') with BP-RELEASE-COEXISTENCE-001's 'reversible until the contract step' expand/backfill/contract discipline. Is the reconciliation accepted? **Decided value:** Accepted with this exact meaning. Every migration is an ordered, forward-only file in supabase/migrations/, applied before the deploy that needs it; production never runs down-migrations. 'Reversible' means each expand and backfill step stays backward-compatible with the previous application release, so rolling the application back needs no schema rollback, and any correction is a new forward migration. The contract step (strict constraints, column or table removal, for example O-11-1 and DC-3) is the declared point of no return. It runs only after a source scan shows zero readers and the old client has retired, is rehearsed on a restored copy, and after it only forward recovery applies.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **O-96-1** (DECIDED). Does invitation revocation send a message to the invitee? **Decided value:** No (minimum data).
- **O-96-2** (DECIDED). Composite batch row vs separate enrolment batch row. **Decided value:** Composite create-and-enrol batch row as specified; if the independent LB-06 reviewer rejects it, a third batch row with the same actor (13 more cells).
- **O-96-3** (DECIDED). Invitation link format. **Decided value:** Token in the URL fragment (/accept#t=<token>), never sent to the server by the browser; the portal posts it in the body to POST /onboarding/invitation/preview and .../accept; the legacy path route is removed at the cutover that cancels pending invitations.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | decision functions for every AC, no I/O | `backend/src/common/graph-workflow-identity-enrolment-policy-helper.spec.ts` | JEST via canonical backend battery |
| Service / integration | domain behaviour, concurrency, scope predicates; real PostgreSQL for compare-and-set, uniqueness and Serializable cases (existing `*.integration.spec.ts` pattern) | D3 spec files named in the Test Coverage Map | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Contract | DTO bounds, OpenAPI document, generated TypeScript (`packages/shared`) and Dart (`packages/dart-sdk`) clients | DTO specs, `backend/openapi.json`, SDK contract checks | CI `openapi-freshness` (`cd backend && npm run swagger:export`), `scripts/check-openapi-freshness.mjs` |
| Surface (portal / native) | screens and states, denied/empty/error/offline, accessibility | D4 anchors (Vitest `pnpm --filter @brightpath/portal test`; Playwright where named; Flutter `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`) | portal and Flutter suites |
| Acceptance | every PRODUCT_SPEC acceptance criterion as one scenario | `backend/src/common/graph-workflow-identity-enrolment-acceptance.spec.ts` | graph D5 completion |
| Load / performance | list and batch endpoints at the profile limits on a constrained network profile | `k6/` and `load-tests/` scripts | calibrated by LB-33 / LB-34, not invented here |
| Security | wrong tenant / school / resource, stale or revoked authority, role-label-only claims, replay with changed payload, PII-in-logs scan | negative cases inside the D3/D4/D5 specs | `INV-AUTHZ-*` and `INV-VERIFY-*` clauses; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, which matters because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); `node scripts/check-migration-only-ddl.mjs` for migrations; the mutation proof (revert, watch fail, restore, watch pass) is the conformance proof for each controlling guard.

---

## DevSecOps & Supply Chain

**STRIDE (per operation family):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | attacker presents an old or stolen invitation link, or signs in with a look-alike e-mail | single-use hashed token bound to e-mail, tenant, school, grant; provider subject bound only through the BFF ceremony; generic failure |
| Tampering | altered batch payload or replay with changed rows under the same key | request fingerprint + idempotency key; changed payload under same key is a conflict; per-item server-side validation |
| Repudiation | who revoked or committed what | audit rows in the same transaction: invitation id, actor, school, grant id, reason class; batch item outcomes retained |
| Information disclosure | responses or audit leak invitee address, revoked-vs-expired state or learner data | one generic invalid-link response; PII-free audit/log; minimum learner fields |
| Denial of service | mass revoke/accept attempts or a 1,500-item batch holding locks | per-actor/IP throttles, chunks of <= 100 per Serializable transaction, DTO caps, restartable worker |
| Elevation of privilege | invite beyond the delegation ceiling, or accept to gain an unintended grant | ceiling re-check at issue, revoke and accept; grant is the one bound at issue; operator has no school-content capability |

**OWASP mapping:** OWASP API Top 10 2023: API1 BOLA (tenant+school+invitation predicate), API2 broken authentication (single-use hashed tokens, ceremony via BFF), API4 resource consumption (batch caps), API5 function-level authorization (ceiling), API6 business flows (revoke/accept race). ASVS V2 authentication, V3 session, V4 access control, V8 data protection, V11 business logic.

- **SAST/DAST:** new invariants go into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and are held by the ratchet; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed; any DAST pass uses the authorized pentest profile against a local/non-production target only.
- **Secrets:** none in code, tests or fixtures; keys, cron secret, mail and provider credentials live in environment/secret stores with rotation per OPS-KEYS-001; test fixtures use synthetic values; logs and audit rows carry ids, never secrets.
- **Dependencies:** no new runtime dependency is expected; if one is proposed it needs licence review, maintenance status, CVE check, exact pinned version and lockfile update (pnpm / backend lockfile) before merge.
- **SBOM / signed release:** no change to the SBOM shape expected; any new package, migration or generated artifact enters the artifact manifest (ADR-007) and the build provenance; hand-edited generated files fail the freshness gates.
- **Least privilege:** workers and controllers use the narrowest service role and explicit tenant/school predicates; browser roles have no table grants on the new tables; control-plane operations are operator-only with no school-content capability.

---

## Code Quality & Consistency

- **Layering:** controller (thin, DTO-validated, Swagger-decorated) -> service (<= 200 lines) -> helper/guard (uncapped, single responsibility); errors only through `DomainException` / the registered `ErrorCode` set and the typed envelope; no ad-hoc `HttpException` strings.
- **Reuse (named):** `InvitationsManagementService` (cancelInvitation -> revoke), `onboarding-invitation-acceptance.guard`/`.service`, `invitation-role-ceiling`, `invitation-resend.guard` (to be replaced by revoke-and-reissue), `onboarding-invitation-audit.helper`, `EnrollmentsBulkService`, `enrollment-bulk-fk-guard`, `enrollment-bulk-capacity-guard`, `runEnrollmentSerializableTransaction`, `bulk_import_jobs`/`bulk_import_row_effects`, `student-bulk-import-effect.helper`, portal `useStudentBatchActions` and `Students.tsx`; new code goes into helper files to respect the god-file caps.
- **Naming:** snake_case tables/columns (Prisma/PostgreSQL), kebab-case files, `*.helper.ts` / `*-guard.ts` for extracted logic, spec files beside the unit; operation ids follow the catalogue convention assigned by LB-09.
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; regenerate through the pinned scripts and review the whole diff.
- **Consistency with siblings:** same idempotency, pagination (<= 100), error-envelope and audit-in-transaction patterns as the neighbouring features listed under Depends on; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 with `sx`/`styled()` on web (no Tailwind, no other UI kit); Material 3 / Cupertino on native; shared tokens (spacing, colour, typography) from the existing theme; no new colour used as the only carrier of meaning.
- **Roster batch screen:** step indicator (Enter rows -> Validate -> Commit -> Review outcomes); validation findings listed per row with a plain reason; outcome chips use text (Committed, Rejected, Conflicted, Needs confirmation, Skipped duplicate) plus icon; a completed-with-failures banner states counts ("1,496 saved, 4 need attention").
- **Copy:** "Nothing was saved because you are offline." / "4 learners were not saved. Fix them and add them again; the other 1,496 are safe." / revoke dialog "This link will stop working immediately. The person will not be notified." (final wording subject to the OWNER-INVITE-001 follow-up) / accept failure "This link is no longer valid. Ask your administrator for a new invitation."
- **Microcopy rules:** plain language, say what happened and what to do next, no internal ids or stack text, no blame; error text maps from the registered error code; destructive actions state their consequence before confirm.
- **Localisation / RTL:** strings externalised; English only in FIRST_SCHOOL_PORTAL_V1; layout uses logical properties so right-to-left scripts and long, multi-part names do not break; dates, numbers and currency formatted per locale from exact values.
- **Responsive / low bandwidth:** works at phone width with a 16px gutter and no horizontal page scroll; lists paged (<= 100); no large images; skeletons instead of spinners that block; data cost per screen measured on the reference constrained network.
- **WCAG 2.2 AA checks and how tested:** keyboard-only path through every action (Playwright/Vitest user-event), visible focus, focus return after dialogs, programmatic names and roles for icon buttons, status/error announced via live regions, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), no motion-only cues; automated axe pass in the component tests plus a manual screen-reader pass recorded in the PR.

---

## Compliance & Data Governance

- **Data classes:** invitee contact (staff personal data), learner name and school learner number (child data); date of birth or sex only if the LB-08 matrix requires them; no national id, health, photo, address, guardian or payer data (FIRST_SCHOOL_PORTAL_V1 section 5).
- **Lawful basis / roles:** the school is controller and BrightPath processor (OWNER-COMMERCIAL-001 term sheet); consent is not used as the basis for staff invitations; minors' data minimised.
- **Retention / deletion:** invitation hashes and revocation facts retained as audit records; plaintext legacy tokens erased at cutover; batch items follow the enrolment retention class; no import of history.
- **Subject access / export:** a rights case can locate invitations by principal and batch items by learner number; exports remain disabled in release 1 (OWNER-EXPORT-001) and are handled manually through the school if counsel accepts.
- **Cross-links:** legal matrix, minimum fields, lawful basis, DPO duties and retention are decided in LB-08 (OWNER-LEGAL-001) and are not invented here; telemetry limits follow LB-26; exports and data return follow OWNER-EXPORT-001 and the LB-06-F12 increment. Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every endpoint, regenerated `backend/openapi.json`, request/response examples with exact-money strings and error codes; living reference files listed under Agent implementation request.
- **Admin guide:** "Entering your existing roster" (typing/pasting, validate, commit, reading outcomes, fixing failures) and "Revoking or re-issuing an invitation"; **runbook:** wrong invitation sent, batch stalled.
- **Release notes:** hashed tokens, 72-hour expiry, revoke-and-reissue replace resend; batch outcomes per learner.
- **Release notes / training / support:** a release-note entry per profile enablement; a one-page staff guide per enabled screen; support routes follow the OWNER-OPS-001 on-call decision (solo, school hours); runbook links are added to `docs/LAUNCH_RUNBOOK.md` when a runbook above is new.

---

## Blueprint Reconciliation

BLUEPRINT.md section 17.2 (tenant bootstrap, identity and invitation) and 17.3 (admission, enrollment, transfer and progression) are the sources. Reconciled through BP-CAND-0469 (invitations) and BP-CAND-0472 (batch). `BP-INVITATION-REVOKE-001` is a `PILOT_TEMPLATE_UNAPPROVED` row (list A #12); `BP-BLUEPRINT-0472-001` is `FULL_SCOPE_PROPOSAL_UNAPPROVED` with all `BP_GLOBAL_AC` cells unresolved.

### Blueprint spans behind this feature

| Requirement | Register profile / source class | Candidate | Span | BLUEPRINT.md lines | Class |
|-------------|-------------------------------|-----------|------|--------------------|-------|
| `BP-BLUEPRINT-0472-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0472` | `BP-SPAN-0742` | 3816-3820 | NORMATIVE |
| `BP-INVITATION-REVOKE-001` | PILOT_TEMPLATE_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0469` | `BP-SPAN-0738` | 3796-3802 | NORMATIVE |

Note: the reconciliation ledger names `BP-INVITATION-ISSUE-001` as the primary requirement of `BP-CAND-0469`; `BP-INVITATION-REVOKE-001` shares the span through the owner-bound criterion `BP-BLUEPRINT-0469-R03-AC-001`. The LB-06-F01 batch rows are named `BP-LEARNER-ONBOARD-001` and `BP-LEARNER-ONBOARD-BATCH-001` in the profile amendment; they are not yet rows of PRODUCT_SPEC, and `BP-BLUEPRINT-0472-001` carries the batch contract until they are.

### Contradictions and resolutions

| # | BLUEPRINT.md says | Conflicts with | Resolution |
|---|-------------------|----------------|------------|
| BR-01 | 3796-3802: "Staff/guardian invitations are pending, scope/purpose-bound, single-use authorizations." | FIRST_SCHOOL_PORTAL_V1 is staff-only; `BP-GUARDIAN-LINK-001` disabled; OWNER-INVITE-001 excludes student/guardian invitations | Resolved: guardian invitations are out of release 1 and refused by the revoke/accept operations until a separate profile (OWNER-INVITE-001 option C requires LB-04 B and LB-08). Decision id: OWNER-INVITE-001 (DECIDED). |
| BR-02 | 3796-3802: invitations "create no active user, random password or role" | OWNER-INVITE-001 facts: three delivery paths exist today, including Supabase `inviteUserByEmail` through hosted Auth e-mail, which creates a provider user at invitation time | Resolved by FR-009 and the data model: acceptance is the only binding step; the single NestJS mail operation replaces the other paths and any pre-provisioned provider user from legacy flows is removed at cutover (LB-17, LB-20). |
| BR-03 | 3816-3820: "Batch execution carries one stable identity per learner." | LB-06-F01: unique key is the school learner number and "a name-only match never merges" | Consistent; the learner number is the stable identity, `item_id` the per-batch identity. No contradiction. |
| BR-04 | 3816-3820 batch with exception and appeal | FIRST_SCHOOL_PORTAL_V1 section 9: no atomic onboarding row existed; LB-06-F01 adds batch rows that also enrol | OPEN: whether the composite batch row is accepted or split into a separate enrolment batch row. Decision id: LB-06-F01 (DECIDED path; reviewer ruling pending). |
| BR-05 | 3796-3802: revoked/expired/replayed/swapped fail "generically" | The public preview `GET /onboarding/invitation/:token` returns username, display name, e-mail, role, `status` and `expires_at` (verified in `invitation-preview.helper.ts`), so revoked/expired states and the full invitee address are visible to any token holder | Resolved: preview and accept return one generic outcome for every non-pending state; for a pending invitation preview returns school name, role label and a masked address only (FR-009). |
| BR-06 | 3816-3820: transfers close/create explicit scope; Blueprint 17.3 lists admissions chain | Release profile disables admissions (`BP-APPLICATION-SUBMIT-001`, `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001`) | Resolved: out of scope here; the batch uses the "existing learner record" prerequisite of `BP-ENROLMENT-CREATE-001`. |

---

## Acceptance Criteria (Gherkin)

### US-96.1 — Per-learner outcomes in a batch enrolment

#### Scenario: A learner whose capacity changed fails alone; the batch is not "committed" (`BP-BLUEPRINT-0472-AC-001`, requirement `BP-BLUEPRINT-0472-001`)
*   **Given** I am a school administrator with a validated batch of five learners targeting the same section
*   **And** the section can take only four more learners by the time item 3 is processed
*   **When** I commit the batch
*   **Then** items 1, 2, 4 and 5 are `committed` with their own `effect_id`s
*   **And** item 3 is `rejected` with `ENROLMENT.BATCH.CAPACITY_CHANGED` and the policy/capacity snapshot
*   **And** the batch state is `completed_with_failures` and is never shown as committed
*   **And** no existing enrolment, attendance, grade or invoice row of any learner is modified

#### Scenario: A policy change mid-batch is applied per item with its own version (`BP-BLUEPRINT-0472-AC-001`, requirement `BP-BLUEPRINT-0472-001`)
*   **Given** an enrolment policy version changes between item 2 and item 3
*   **When** the batch continues
*   **Then** each item records the policy version it was decided under
*   **And** an item that no longer qualifies is `conflicted` or `rejected` without altering the others
*   **And** a reasoned exception or appeal appends a superseding outcome and leaves the original outcome visible

#### Scenario: Restart after a crash applies each item at most once (`BP-BLUEPRINT-0472-AC-001`, requirement `BP-BLUEPRINT-0472-001`)
*   **Given** the worker crashed after item 700 committed and before the response
*   **When** the batch is resumed with the same `intent_id`
*   **Then** items 1-700 report their original effect ids and are not re-applied
*   **And** processing continues at item 701 and the final counts equal an uninterrupted run

---

### US-96.2 — Revoke an unused invitation with one ordered outcome

#### Scenario: Revoke races accept and exactly one outcome wins (`BP-INVITATION-REVOKE-AC-001`, requirement `BP-INVITATION-REVOKE-001`)
*   **Given** a pending staff invitation at version 1 and the invitee presenting the emailed link
*   **When** the administrator revokes while the invitee accepts concurrently
*   **Then** the invitation reaches exactly one terminal state in a stable order
*   **And** if revoke wins, accept fails with the generic invalid-link response and no grant or membership exists
*   **And** if accept wins, revoke returns the generic not-revocable response and the grant remains until separately revoked

#### Scenario: A delivered stale link cannot succeed after revocation (`BP-INVITATION-REVOKE-AC-001`, requirement `BP-INVITATION-REVOKE-001`)
*   **Given** an invitation that was emailed and then revoked
*   **When** the invitee opens the old link and submits it
*   **Then** the response is byte-identical to any other invalid link
*   **And** nothing is created and the token hash is never echoed

#### Scenario: Audit and notice reveal no unnecessary identity data (`BP-INVITATION-REVOKE-AC-001`, requirement `BP-INVITATION-REVOKE-001`)
*   **Given** a revocation has committed
*   **When** I read the audit entry, the log line and any notice
*   **Then** they contain invitation id, actor, school, intended-grant id, time and reason class only
*   **And** no invitee e-mail, name or token appears, and an independently active principal with the same e-mail is unchanged

---

### US-96.3 — Replayed or look-alike invitations create no grant or link

#### Scenario: Replaying an expired or swapped-subject invitation creates nothing (`BP-BLUEPRINT-0469-R03-AC-001`, requirement `BP-INVITATION-REVOKE-001`)
*   **Given** an invitation that has expired, and a second still-pending invitation whose acceptance ceremony was started by verified provider subject A
*   **When** the expired token is replayed, and then the pending token is completed by a different verified provider subject B (a swapped subject)
*   **Then** both attempts fail with the same generic response
*   **And** no principal, grant, membership or provider-subject binding is created, and the pending invitation is not consumed

#### Scenario: Matching the invited e-mail under another identity links nothing (`BP-BLUEPRINT-0469-R03-AC-001`, requirement `BP-INVITATION-REVOKE-001`)
*   **Given** a pending invitation for `invitee@example.org`
*   **When** a different identity signs in with an e-mail address that matches the invited text
*   **Then** no invitation is consumed and no authority is granted
*   **And** the inviter is not told which identity attempted acceptance

---

## Test Coverage Map

Every row below is one `ac_map` entry of one graph task, in `ac_map` order; the same anchors are machine-readable in `features/anchors/BPB-WORKFLOW-IDENTITY-ENROLMENT.json`. D1 is the specification trace; D2 is the pure policy helper; D3 is backend domain behaviour; D4 is the surface (controller contract, portal, native) behaviour; D5 is the cross-cutting acceptance proof.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-96.1 A learner whose capacity changed fails alone; the batch is not "committed" | `PRODUCT-D1-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-BLUEPRINT-0472-001` | `BP-BLUEPRINT-0472-AC-001` | `SPEC-CASE requirement-trace` |
| US-96.2 Revoke races accept and exactly one outcome wins | `PRODUCT-D1-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-INVITATION-REVOKE-AC-001` | `SPEC-CASE requirement-trace` |
| US-96.3 Replaying an expired or swapped-subject invitation creates nothing | `PRODUCT-D1-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-BLUEPRINT-0469-R03-AC-001` | `SPEC-CASE requirement-trace` |
| US-96.1 A learner whose capacity changed fails alone; the batch is not "committed" | `PRODUCT-D2-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-BLUEPRINT-0472-001` | `BP-BLUEPRINT-0472-AC-001` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-policy-helper.spec.ts::Graph workflow-identity-enrolment policy helper BP-BLUEPRINT-0472-AC-001 keeps each learner outcome independent and never reports a partial batch as committed` |
| US-96.2 Revoke races accept and exactly one outcome wins | `PRODUCT-D2-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-INVITATION-REVOKE-AC-001` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-policy-helper.spec.ts::Graph workflow-identity-enrolment policy helper BP-INVITATION-REVOKE-AC-001 orders revoke and accept to one outcome, fails stale links generically and audits ids only` |
| US-96.3 Replaying an expired or swapped-subject invitation creates nothing | `PRODUCT-D2-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-BLUEPRINT-0469-R03-AC-001` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-policy-helper.spec.ts::Graph workflow-identity-enrolment policy helper BP-BLUEPRINT-0469-R03-AC-001 creates no grant or membership for expired, swapped-subject or look-alike invitations` |
| US-96.1 A learner whose capacity changed fails alone; the batch is not "committed" | `PRODUCT-D3-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-BLUEPRINT-0472-001` | `BP-BLUEPRINT-0472-AC-001` | `JEST-CASE backend/src/enrollments/enrollments-bulk.service.spec.ts::EnrollmentsBulkService BP-BLUEPRINT-0472-AC-001 keeps each learner outcome independent and never reports a partial batch as committed` |
| US-96.2 Revoke races accept and exactly one outcome wins | `PRODUCT-D3-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-INVITATION-REVOKE-AC-001` | `JEST-CASE backend/src/onboarding/invitations-management.service.spec.ts::InvitationsManagementService BP-INVITATION-REVOKE-AC-001 orders revoke and accept to one outcome, fails stale links generically and audits ids only` |
| US-96.3 Replaying an expired or swapped-subject invitation creates nothing | `PRODUCT-D3-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-BLUEPRINT-0469-R03-AC-001` | `JEST-CASE backend/src/onboarding/onboarding-invitation-acceptance.service.spec.ts::OnboardingInvitationAcceptanceService BP-BLUEPRINT-0469-R03-AC-001 creates no grant or membership for expired, swapped-subject or look-alike invitations` |
| US-96.1 A learner whose capacity changed fails alone; the batch is not "committed" | `PRODUCT-D4-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-BLUEPRINT-0472-001` | `BP-BLUEPRINT-0472-AC-001` | `VITEST-CASE apps/portal/src/pages/students/useStudentBatchActions.test.ts::useStudentBatchActions BP-BLUEPRINT-0472-AC-001 keeps each learner outcome independent and never reports a partial batch as committed` |
| US-96.2 Revoke races accept and exactly one outcome wins | `PRODUCT-D4-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-INVITATION-REVOKE-AC-001` | `JEST-CASE backend/src/onboarding/invitations.controller.spec.ts::InvitationsController BP-INVITATION-REVOKE-AC-001 orders revoke and accept to one outcome, fails stale links generically and audits ids only` |
| US-96.3 Replaying an expired or swapped-subject invitation creates nothing | `PRODUCT-D4-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-BLUEPRINT-0469-R03-AC-001` | `JEST-CASE backend/src/onboarding/onboarding-validation.controller.spec.ts::OnboardingValidationController BP-BLUEPRINT-0469-R03-AC-001 creates no grant or membership for expired, swapped-subject or look-alike invitations` |
| US-96.1 A learner whose capacity changed fails alone; the batch is not "committed" | `PRODUCT-D5-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-BLUEPRINT-0472-001` | `BP-BLUEPRINT-0472-AC-001` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-acceptance.spec.ts::Graph workflow-identity-enrolment acceptance BP-BLUEPRINT-0472-AC-001 keeps each learner outcome independent and never reports a partial batch as committed` |
| US-96.2 Revoke races accept and exactly one outcome wins | `PRODUCT-D5-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-INVITATION-REVOKE-AC-001` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-acceptance.spec.ts::Graph workflow-identity-enrolment acceptance BP-INVITATION-REVOKE-AC-001 orders revoke and accept to one outcome, fails stale links generically and audits ids only` |
| US-96.3 Replaying an expired or swapped-subject invitation creates nothing | `PRODUCT-D5-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `BP-INVITATION-REVOKE-001` | `BP-BLUEPRINT-0469-R03-AC-001` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-acceptance.spec.ts::Graph workflow-identity-enrolment acceptance BP-BLUEPRINT-0469-R03-AC-001 creates no grant or membership for expired, swapped-subject or look-alike invitations` |

---

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 96 from @features/feature-96-workflow-identity-enrolment.md on branch `feature/96-workflow-identity-enrolment` (branch from current `dev`; PR to `dev` only).

Work graph tasks PRODUCT-D2..D5-BPB-WORKFLOW-IDENTITY-ENROLMENT in order. For each, make every anchor in the Test Coverage Map and in features/anchors/BPB-WORKFLOW-IDENTITY-ENROLMENT.json real: write the failing test first at the named path and full name, watch it fail, then implement, then watch it pass. Never edit a generated file by hand (Supabase types/client, supabase/config.toml, generated OpenAPI clients); regenerate through the pinned scripts (`cd backend && npm run swagger:export`) and review the whole diff.
Respect CLAUDE.md: tenant plus school/resource predicates in every backend query (Prisma bypasses RLS), validated class-validator DTOs on every endpoint, pages of at most 100, MUI v7 only on web, Flutter Material 3/Cupertino native only, no direct Supabase business-data calls from any client, no queued arbitrary HTTP mutations, god-file caps (service <= 200 lines, controller <= 150, portal src <= 300; extract helpers).
Run the canonical backend verification (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`) and the relevant portal/Flutter suites before claiming anything is fixed. Record the round in scripts/masterpiece/state.json with spec_clauses.
Do not implement behaviour not in this spec. A choice marked OPEN in Blueprint Reconciliation stays unimplemented (the operation stays absent or denied at the server) until its decision id is DECIDED.
```

**Reference updates for this feature:** `backend/openapi.json` and the generated projections (revoke, batch routes, error codes; regenerated, never hand-edited), `docs/database-schema.md` (`identity_invitations` revocation columns, `learner_batches`, `learner_batch_items`), `docs/architecture/RBAC.md` (revoke and batch capabilities, delegation ceiling) and `docs/architecture/ROUTE_CLASSIFICATION.md` (batch and invitation routes). Revoke/accept ordering and batch outcome semantics live in this file; no `features/reference/` directory exists and none is created.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-WORKFLOW-IDENTITY-ENROLMENT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-WORKFLOW-IDENTITY-ENROLMENT`: `backend/src/onboarding/workflow-identity-enrolment.controller.ts`, `backend/src/onboarding/workflow-identity-enrolment.helper.ts`, `backend/src/onboarding/dto/workflow-identity-enrolment.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map and `features/anchors/BPB-WORKFLOW-IDENTITY-ENROLMENT.json` implemented and passing in its canonical check (JEST via the canonical backend verification; VITEST/PLAYWRIGHT/DART as named)
- [ ] Backend, portal and native work implemented per this spec (every **FR-00N** satisfied); success criteria **SC-00N** met
- [ ] migrations applied and reversible (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`, RLS enabled, `tenant_id` on tenant-scoped tables); OpenAPI (`backend/openapi.json`) and generated TypeScript/Dart clients regenerated and freshness-checked
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong resource, stale or revoked authority, role-label-only claim)
- [ ] UX states (loading, empty, error, offline or online-only, denied, conflict, stale) and accessibility (WCAG 2.2 AA) verified for every enabled screen; list pages capped at 100 rows
- [ ] each mutation of the listed transitions proven by the mutation drill: remove one controlling guard, watch the named anchor fail, restore, watch it pass
- [ ] docs and living reference updated in the same PR (`docs/database-schema.md`, `docs/architecture/RBAC.md`, `docs/architecture/ROUTE_CLASSIFICATION.md`, regenerated OpenAPI)
- [ ] graph product completion recorded for D2..D5; release-profile status updated (see Release Status); no release claim made beyond that status
- [ ] legacy plaintext `invitation_token` values erased at cutover and proven absent by a database scan test
- [ ] mutation drill: drop the CAS version predicate on accept, watch `BP-INVITATION-REVOKE-AC-001` anchors fail, restore, watch pass
- [ ] seeded-canary test proves the invitation token never appears in logs, traces, metric labels, error reports or `Referer` after preview, accept and revoke
- [ ] `bash scripts/ci-local-gates.sh` green and the canonical backend receipt `check` current for the exact tree; every `BP-GLOBAL-AC` A cell has evidence

---

## Out of Scope

- Guardian and student invitations, guardian linking, payer linking (disabled in release 1; later profile, LB-04 B and LB-08).
- The admissions chain (`BP-APPLICATION-SUBMIT-001`, `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001`) - see BPA-ADMISSIONS and BPB-TERTIARY-ADMISSION-PROGRESSION.
- Promotion, repeat, graduation and re-entry transitions (`BP-PROGRESSION-*`, BPB-TERTIARY-ADMISSION-PROGRESSION); only withdraw-then-re-enrol correction is in scope.
- File/CSV roster import (OWNER-FILE-001; needs a named scanner policy and D3-FILE ingestion): [feature-95](feature-95-workflow-files-offline-jobs.md).
- Account status machine, identity link/unlink and contact change (`BP-ACCOUNT-STATUS-001`, `BP-IDENTITY-LINK-001`): [feature-93](feature-93-workflow-account-release-recovery.md) and BPA-IDENTITY-RELATIONSHIPS.
- Transition contract mechanics: [feature-94](feature-94-workflow-contract.md). Native acceptance ceremonies and offline invitation handling: BPA-WEB-NATIVE-CREDENTIALS, BPA-NATIVE-SESSION-CUSTODY.

---

## Release Status

- FIRST_SCHOOL_PORTAL_V1 list A: `BP-INVITATION-REVOKE-001` (#12) with `BP-INVITATION-ISSUE-001` (#10) and `BP-INVITATION-ACCEPT-001` (#11); `BP-ENROLMENT-CREATE-001` (#21) and `BP-PROGRESSION-WITHDRAW-001` (#22) carry the enrolment effect. The LB-06-F01 batch rows are additions pending the independent review.
- Waiting on owner decisions: LB-06-F01 reviewer ruling on the composite batch row; OWNER-INVITE-001 follow-up on revoke notice; PROFILE-R1/R2 receipts; LB-09 operation ids; LB-17 mail delivery and LB-20 people-and-access evidence.
- `BP-BLUEPRINT-0472-001` and the 0469-R03 criterion are full-scope control wording; they are exercised in staging evidence but claim nothing beyond the profile.
- Post-launch: guardian/student invitations, multi-tenant accounts, file import, progression batches.

**Activation blockers from the register (generated).** 2 of the 2 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only together with the evidence, owner actions and observation window below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- FRs cite `BP-BLUEPRINT-0472-001` and `BP-INVITATION-REVOKE-001`; scenarios cite `BP-BLUEPRINT-0472-AC-001`, `BP-INVITATION-REVOKE-AC-001` and `BP-BLUEPRINT-0469-R03-AC-001`; BLUEPRINT.md 3796-3820 and candidates BP-CAND-0469/0472 are listed.
- Invitation rules are the DECIDED OWNER-INVITE-001 / OWNER-GRANT-001 / LB-06-F01 text; current-state deltas (plaintext token, 7-day resend extension, `{count}` bulk result) were read from the live repo on 2026-10-09.
- Profile facts (list A rows 10-12, 21-22; staff-only; online-only; no files) come from FIRST_SCHOOL_PORTAL_V1 and OWNER_DECISIONS_2026-10-07.md.

**Evidence that would prove the specification wrong (falsifiers):**

- A real roster contains learners with no school learner number or with duplicate numbers at scale, making the unique-key rule unworkable for the first school.
- Staff cannot receive and act on an invitation within 72 hours in staging (OWNER-INVITE-001 "reverses if").
- The independent reviewer rejects the composite batch row or LB-06-F01 Path 1 (the batch design would be split or replaced).
- A race test finds both a revoked invitation and a created grant, or a differing response that distinguishes revoked from expired.

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-------------------|------------------------|
| `BP-BLUEPRINT-0472-001` | `BP-BLUEPRINT-0472-AC-001` | `DECISION::BP-BLUEPRINT-0472-001` | `PRODUCT-D3-BPB-WORKFLOW-IDENTITY-ENROLMENT` / `PRODUCT-D4-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-acceptance.spec.ts::Graph workflow-identity-enrolment acceptance BP-BLUEPRINT-0472-AC-001 keeps each learner outcome independent and never reports a partial batch as committed` | `invitation_revoke_total`, `invitation_accept_failure_total`, `learner_batch_item_total{outcome}`, `learner_batch_indeterminate_open` | revoke and re-issue; resume or cancel the batch; withdraw then re-enrol a mistaken enrolment |
| `BP-INVITATION-REVOKE-001` | `BP-INVITATION-REVOKE-AC-001` | `DECISION::BP-INVITATION-REVOKE-001` | `PRODUCT-D3-BPB-WORKFLOW-IDENTITY-ENROLMENT` / `PRODUCT-D4-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-acceptance.spec.ts::Graph workflow-identity-enrolment acceptance BP-INVITATION-REVOKE-AC-001 orders revoke and accept to one outcome, fails stale links generically and audits ids only` | `invitation_revoke_total`, `invitation_accept_failure_total`, `learner_batch_item_total{outcome}`, `learner_batch_indeterminate_open` | revoke and re-issue; resume or cancel the batch; withdraw then re-enrol a mistaken enrolment |
| `BP-INVITATION-REVOKE-001` | `BP-BLUEPRINT-0469-R03-AC-001` | `DECISION::BP-INVITATION-REVOKE-001` | `PRODUCT-D3-BPB-WORKFLOW-IDENTITY-ENROLMENT` / `PRODUCT-D4-BPB-WORKFLOW-IDENTITY-ENROLMENT` | `JEST-CASE backend/src/common/graph-workflow-identity-enrolment-acceptance.spec.ts::Graph workflow-identity-enrolment acceptance BP-BLUEPRINT-0469-R03-AC-001 creates no grant or membership for expired, swapped-subject or look-alike invitations` | `invitation_revoke_total`, `invitation_accept_failure_total`, `learner_batch_item_total{outcome}`, `learner_batch_indeterminate_open` | revoke and re-issue; resume or cancel the batch; withdraw then re-enrol a mistaken enrolment |

**Detect, contain, reverse:** detect via the signals and the PII-scan test; contain with tenant restriction (stops workers and accept) or removing the operations from the profile; reverse by revoking invitations, cancelling batches (committed items remain and are corrected by withdraw and re-enrol) and restoring plaintext lookup only until the contract step.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2-D5 code and migrations written on `feature/96-workflow-identity-enrolment`; every anchor exists at its named path and full name |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery (and portal/Flutter suites where named); mutation drills recorded; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | the exact artifact, expand-only migrations with the cutover erase step rehearsed, mail delivery path (LB-17) and people-and-access evidence (LB-20) ready, batch restart rehearsal at 1,500 items, and race-test evidence recorded |
| PRODUCTION-COMPLETE | the first school's invitations and roster batch complete in production with correct per-learner outcomes, no ghost grant, and the observation window (28 days from S3) healthy with follow-ups owned |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Independent reviewer rules once on the composite batch row (LB-06-F01) - owner: reviewer lane / owner.
- Decide whether revocation notifies the invitee (OWNER-INVITE-001 follow-up) - owner: product.
- Confirm the bootstrap invitation by call-back and sign PROFILE-R1/R2 - owner: accountable owner.
- Cut over production Supabase (LB-31) and run the governed cancel-and-erase step - owner: owner + operations.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
